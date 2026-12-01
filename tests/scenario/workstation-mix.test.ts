// Plan L7 (2026-12-01), acceptance (4) and the plan's Lifecycle: the mix played on the machine. Earmarked money (the rent
// pool, tier 0; designated credits, tier 1) pays only its own row; general money (tier 2) pays whatever is left, oldest
// first. And the lanes, one address away (`&ledger=lanes`): the arrangement of yesterday, booted from its spec.
import { describe, expect, test } from 'vitest';
import { BENCH } from './line-helpers.ts';
import { wsWorld, ws, fx, loc, bounced, cupOf, isRight, until, dockLedger, toCup, toBounced, toFunnel, flagged, allDown, lever, runOut, press, placeAt, cupPoint, W, PS, TOKENS, CRATE } from './workstation-helpers.ts';
import { withWorkstation, LEDGER_FIXTURE_SPEC } from '../../src/workshop/sim/scenes/bench.ts';
import { ledgerFixture, LEDGER_FIXTURE_TUNING } from '../../src/workshop/sim/machines/ledger-fixture.ts';
import { LEDGER_LANES, payments, rightAnswer } from '../../src/workshop/sim/machines/shared/ledger-rail.ts';
import { WORKSTATION_TUNING } from '../../src/workshop/sim/machines/workstation.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Location } from '../../src/workshop/sim/types.ts';

const CHECK = steps(LEDGER_FIXTURE_TUNING.check) + 2;
const top = (w: World) => w.undoStack().at(-1);
/** Every token's place and bounce, to compare after an undo. */
const snap = (w: World): { locs: Location[]; bs: boolean[] } => ({ locs: TOKENS.map((id) => loc(w, id)), bs: TOKENS.map((_, i) => bounced(w, i)) });
/** The earliest month reading wrong (its flag down), or -1. */
const earliestWrong = (w: World): number => fx(w)!.months.findIndex((m) => !m.right);
/** Pull UNDO until the stack is `n` long (a lever pulled at another month is two actions: the handwheel's turn, then the lever). */
function undoTo(w: World, t: Awaited<ReturnType<typeof wsWorld>>['t'], n: number): void {
  for (let k = 0; k < 6 && w.undoStack().length > n; k++) {
    w.dispatch({ type: 'undo' });
    t.run(30);
  }
  expect(w.undoStack()).toHaveLength(n);
}
/** No cup holds two. */
const noDoubles = (w: World): boolean => {
  for (let m = 0; m < 4; m++) for (let r = 0; r < 3; r++) if (TOKENS.filter((_, i) => cupOf(w, i)?.month === m && cupOf(w, i)?.rank === r).length > 1) return false;
  return true;
};
/** Docked, the first deal and bounce over, repaired from the earliest wrong month, checked: the mix's board, right. */
async function repaired(seed: string): ReturnType<typeof wsWorld> {
  const { w, t } = await wsWorld(seed);
  dockLedger(w, t);
  lever(w, t, earliestWrong(w));
  expect(runOut(w, t)).toBe(true);
  t.run(CHECK);
  expect(isRight(w)).toBe(true);
  return { w, t };
}

describe('plan L7 the mix on the machine (acceptance 4)', () => {
  test('the default arrangement is the mix: tier 2 is general money; the first deal puts month two\'s general money in month two\'s credit cup, and every month reads right before the bounce', async () => {
    expect(PS.map((p) => p.general)).toEqual([false, false, true, false, true, false, false, true, false]);
    const { w, t } = await wsWorld('mix-first');
    dockLedger(w, t);
    expect(fx(w)!.payments.map((p) => p.general)).toEqual(PS.map((p) => p.general));
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 1 });
    expect(cupOf(w, 7)).toEqual({ month: 1, rank: 2 });
    // the first bounce: month two's rent (payment 3), as in the lanes
    expect(TOKENS.map((_, i) => bounced(w, i))).toEqual(TOKENS.map((_, i) => i === 3));
    expect(earliestWrong(w)).toBe(1);
    // its repair: general money (4) covers the rent; month three's credit (6) moves back a month into its own row
    lever(w, t, 1);
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 0 });
    expect(cupOf(w, 6)).toEqual({ month: 1, rank: 1 });
    w.dispose();
  }, 60_000);

  test('a designated credit bounced by hand, the lever pulled from the earliest wrong month: the board is right with general money on the credit\'s row; UNDO puts everything back, a step at a time', async () => {
    const { w, t } = await repaired('mix-credit');
    const s0 = snap(w);
    const n1 = w.undoStack().length;
    // payment 1, month one's credit, dropped in the bounced cup
    toBounced(w, t, 1);
    expect(bounced(w, 1)).toBe(true);
    t.run(CHECK);
    const s1 = snap(w);
    const n2 = w.undoStack().length;
    expect(earliestWrong(w)).toBe(0);
    lever(w, t, 0);
    const lv = top(w)!.id;
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    // general money (payment 2, month one's) now pays month one's credit charge; the others moved up after it
    expect(cupOf(w, 2)).toEqual({ month: 0, rank: 1 });
    expect(cupOf(w, 4)).toEqual({ month: 0, rank: 2 });
    expect(PS[2]!.general && PS[4]!.general).toBe(true);
    t.run(CHECK);
    expect(fx(w)!.months.every((m) => m.right && !m.flagged)).toBe(true);
    // pulls of UNDO: the repair back (the board as the bounce left it; the carriage's turn with it); then the bounce back
    expect(top(w)!.id).toBe(lv);
    undoTo(w, t, n2);
    expect(snap(w)).toEqual(s1);
    undoTo(w, t, n1);
    expect(snap(w)).toEqual(s0);
    expect(isRight(w)).toBe(true);
    expect(noDoubles(w)).toBe(true);
    w.dispose();
  }, 60_000);

  test('an earmarked token put in the other earmarked row is wrong; the lever puts it back in its own; UNDO puts everything back, a step at a time', async () => {
    const { w, t } = await repaired('mix-row');
    const s0 = snap(w);
    const n1 = w.undoStack().length;
    // payment 5, month three's rent, into month three's credit cup (empty: month three has no credit after the repair)
    expect(cupOf(w, 5)).toEqual({ month: 2, rank: 0 });
    toCup(w, t, 5, 2, 1);
    expect(cupOf(w, 5)).toEqual({ month: 2, rank: 1 });
    t.run(CHECK);
    const s1 = snap(w);
    const n2 = w.undoStack().length;
    expect(fx(w)!.months.map((m) => m.right)).toEqual([true, true, false, true]);
    lever(w, t, earliestWrong(w));
    expect(runOut(w, t)).toBe(true);
    expect(cupOf(w, 5)).toEqual({ month: 2, rank: 0 });
    expect(isRight(w)).toBe(true);
    undoTo(w, t, n2);
    expect(snap(w)).toEqual(s1);
    undoTo(w, t, n1);
    expect(snap(w)).toEqual(s0);
    w.dispose();
  }, 60_000);
});

describe('plan L7 the mix: the Lifecycle cases the plan names (the rule now crosses rows)', () => {
  // (review 6, item 1: the one scenario where only `bounceMonths` raises the older month. Payment 7 is month three's
  // general money paying month two's charge; sent to stock first, no cup of month two is touched by the hand, so with
  // the old wiring (its own month on) month two's flag would stay down: [false, false, true, true].)
  test('a bounce of month three\'s general money, dropped from stock, raises month two (older than its own) and on; UNDO raises it again; every flag comes down', async () => {
    const { w, t } = await wsWorld('mix-older-flag');
    dockLedger(w, t);
    expect(cupOf(w, 7)).toEqual({ month: 1, rank: 2 });
    toFunnel(w, t, 7);
    expect(until(t, w, () => fx(w)!.payments[7]!.place === 'stock', 60)).toBe(true);
    expect(until(t, w, () => allDown(w), CHECK * 3)).toBe(true);
    toBounced(w, t, 7);
    expect(bounced(w, 7)).toBe(true);
    expect([0, 1, 2, 3].map((m) => flagged(w, m))).toEqual([false, true, true, true]);
    expect(until(t, w, () => allDown(w), CHECK * 3)).toBe(true);
    w.dispatch({ type: 'undo' });
    t.run(2);
    expect(flagged(w, 1)).toBe(true);
    expect(until(t, w, () => allDown(w), CHECK * 3)).toBe(true);
    w.dispose();
  }, 60_000);

  test('a repair started while general money sits in an earmarked cup that a newer action then changes: the run leaves that cup (and the one it was put in) alone; a second pull makes the board right', async () => {
    const { w, t } = await wsWorld('mix-skip');
    dockLedger(w, t);
    // payment 4 (general) in (1, 1), month two's credit cup, as the first deal left it
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 1 });
    lever(w, t, 0);
    const lv = top(w)!.id;
    // a newer action, before the run reaches month two: payment 4 out of (1, 1) into (3, 2)
    placeAt(w, t, TOKENS[4]!, cupPoint(3, 2), 3);
    const hand = top(w)!.id;
    expect(hand).not.toBe(lv);
    expect(cupOf(w, 4)).toEqual({ month: 3, rank: 2 });
    expect(ws(w).run).not.toBeNull();
    expect(runOut(w, t)).toBe(true);
    // the run dealt nothing into (1, 1) (the newer action's), and left payment 4 where the hand put it
    expect(TOKENS.filter((_, i) => cupOf(w, i)?.month === 1 && cupOf(w, i)?.rank === 1)).toEqual([]);
    expect(cupOf(w, 4)).toEqual({ month: 3, rank: 2 });
    expect(w.writer(TOKENS[4]!, 'location')).toBe(hand);
    expect(noDoubles(w)).toBe(true);
    // the second pull, from the earliest wrong month: right
    t.run(CHECK);
    lever(w, t, earliestWrong(w));
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    w.dispose();
  }, 60_000);

  test('a bounce during a repair: the run deals on with the new bounce from where it is; the bounced token stays in the bounced cup; a pull from the earliest wrong month makes it right', async () => {
    const { w, t } = await wsWorld('mix-bounce-mid');
    dockLedger(w, t);
    lever(w, t, 0);
    // let the run reach month three
    expect(until(t, w, () => (ws(w).run as { month?: number } | null) !== null && fx(w)!.run !== null && fx(w)!.run!.month >= 2, 900)).toBe(true);
    // month one's credit (payment 1, in (0, 1): a month the run has done) to the bounced cup
    toBounced(w, t, 1);
    expect(bounced(w, 1)).toBe(true);
    expect(fx(w)!.payments[1]!.place).toBe('bounced');
    expect(runOut(w, t)).toBe(true);
    expect(fx(w)!.payments[1]!.place).toBe('bounced');
    expect(noDoubles(w)).toBe(true);
    t.run(CHECK);
    expect(earliestWrong(w)).toBe(0);
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    expect(cupOf(w, 2)).toEqual({ month: 0, rank: 1 });
    w.dispose();
  }, 60_000);

  test('UNDO of a repair that moved tokens across rows puts each back in the cup it came from', async () => {
    const { w, t } = await wsWorld('mix-undo-rows');
    dockLedger(w, t);
    const s0 = snap(w);
    lever(w, t, 1);
    expect(runOut(w, t)).toBe(true);
    // payment 4 crossed from the credit row to the rent row, payment 6 from month three's credit cup to month two's
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 0 });
    expect(cupOf(w, 6)).toEqual({ month: 1, rank: 1 });
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(snap(w)).toEqual(s0);
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 1 });
    expect(cupOf(w, 6)).toEqual({ month: 2, rank: 1 });
    w.dispose();
  }, 60_000);

  test('the same lever pulled twice: in one step, one run; again on a right board, it moves tokens out and back and leaves it as it was, right', async () => {
    const { w, t } = await wsWorld('mix-twice');
    dockLedger(w, t);
    const n = w.undoStack().length;
    w.dispatch({ type: 'turn', id: W.handwheel, value: 0 });
    t.run(1);
    w.dispatch({ type: 'press', id: W.lever });
    w.dispatch({ type: 'press', id: W.lever });
    const ev = t.run(1);
    expect(ev.filter((e) => e.type === 'workstation.run' && e.phase === 'started')).toHaveLength(1);
    expect(w.undoStack()).toHaveLength(n + 1);
    // pulled again while it runs: refused, the run goes on
    t.run(steps(WORKSTATION_TUNING.firstBeat) + 2);
    press(w, t, W.lever, 1);
    expect(w.undoStack()).toHaveLength(n + 1);
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    const s1 = snap(w);
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    expect(snap(w)).toEqual(s1);
    w.dispose();
  }, 60_000);
});

describe('plan L7 X5 the lanes, one address away', () => {
  test('the lanes spec boots yesterday\'s arrangement: every tier earmarked, yesterday\'s rail; the first bounce repaired as yesterday (later rent back a month in its own row)', async () => {
    const lanes = { ...LEDGER_FIXTURE_SPEC, arrangement: LEDGER_LANES };
    const LP = payments(LEDGER_LANES);
    const { w, t } = await wsWorld('lanes-boot', withWorkstation(BENCH, [ledgerFixture(lanes)]));
    dockLedger(w, t);
    expect(fx(w)!.payments.map((p) => [p.tier, p.month, p.general])).toEqual(LP.map((p) => [p.tier, p.month, false]));
    TOKENS.forEach((_, i) => expect(cupOf(w, i)).toEqual({ month: LP[i]!.month, rank: LP[i]!.tier }));
    expect(TOKENS.map((_, i) => bounced(w, i))).toEqual(TOKENS.map((_, i) => i === 3));
    lever(w, t, 1);
    expect(runOut(w, t)).toBe(true);
    const right = rightAnswer(LP, TOKENS.map((_, i) => i === 3));
    TOKENS.forEach((_, i) => {
      const r = right[i]!;
      if (r === 'bounced') expect(fx(w)!.payments[i]!.place).toBe('bounced');
      else expect(cupOf(w, i)).toEqual(r);
    });
    expect(cupOf(w, 6)).toEqual({ month: 1, rank: 0 });
    expect(cupOf(w, 8)).toEqual({ month: 2, rank: 0 });
    expect(ws(w).crate).toBe(CRATE);
    w.dispose();
  }, 60_000);
});
