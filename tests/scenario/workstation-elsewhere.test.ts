// Plan L1, fix round 1, item 8: where a token can go that the plan's six places do not name, and the rule to hold: no
// token is ever lost for good. Tokens are loose parts (kind `tool`), so the bench's ways of taking a loose part away
// apply to them. For each: what `where()` says, whether the repair treats it as not on the machine (L8), whether eject
// gathers it, and whether the visitor can get the board whole again without "Reset the workshop".
// - Set on the belt: it rides (another machine's: `loose`), ships through the dock (`loose`), and the dock sends a tool
//   back up the chute onto its pad, where it lands, a loose part again.
// - Thrown off the bench: down the chute (`loose`), and back onto the pad.
// - Revert: puts away crates only (sim/crew/revert.ts `sweepable`, `onLeaves`); a token is never swept.
// - Fetch: carries crates only (his rounds read the stack and the pad); his body may push a token on his tape (a knock,
//   § E5 D8), never take it.
// In every case the repair skips it while it is off the machine, and once it is back on the bench the visitor carries it
// to the funnel. Eject gathers it at once if it is on the bench, in the air or down the chute; riding the belt, shipped
// or in a hand, it goes back into the crate as soon as it comes to rest on the bench (the fixture, while away).
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld, fx, ws, loc, placeOf, cupOf, isRight, until, placeAt, dockLedger, toFunnel, lever, runOut, press, W, F, TOKENS } from './workstation-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Tape } from './line-helpers.ts';
import type { SimEvent } from '../../src/workshop/sim/types.ts';

const CREW = withWorkstation(FULL_BENCH);
const where = (w: World, i: number): string => fx(w)!.payments[i]!.place;

/** Wait until token `i` is a free part at rest on the bench, then the visitor carries it to the funnel. */
function bringBack(w: World, t: Tape, i: number, max = steps(30)): void {
  expect(until(t, w, () => w.mode(TOKENS[i]!) === 'free' && loc(w, TOKENS[i]!).at === 'rest', max), `token ${i} back on the bench`).toBe(true);
  toFunnel(w, t, i);
  expect(where(w, i)).toBe('stock');
}
/** The repair from month one, and the board is right. */
function mend(w: World, t: Tape): void {
  lever(w, t, 0);
  expect(runOut(w, t)).toBe(true);
  expect(isRight(w)).toBe(true);
}

describe('fix round 1, item 8: no token is ever lost for good', () => {
  test('set on the belt: rides (loose), ships (loose), comes back up the chute onto the pad; the repair skips it meanwhile; the visitor brings it back', async () => {
    const { w, t } = await wsWorld('ws-x-belt');
    dockLedger(w, t);
    expect(w.setting('belt', 'running')).toBe(true);
    const i = 8;
    placeAt(w, t, TOKENS[i]!, 'belt', 3);
    expect(until(t, w, () => loc(w, TOKENS[i]!).at === 'in' && placeOf(loc(w, TOKENS[i]!)) === null, 60), 'on the belt').toBe(true);
    expect(where(w, i)).toBe('loose');
    // the repair while it rides: not on the machine, not dealt; its cup stays empty
    lever(w, t, 0);
    runOut(w, t);
    expect(cupOf(w, i)).toBeNull();
    expect(isRight(w)).toBe(false);
    // shipped, then sent back up the chute onto the pad
    expect(until(t, w, () => loc(w, TOKENS[i]!).at === 'shipped', steps(30)), 'shipped').toBe(true);
    expect(where(w, i)).toBe('loose');
    bringBack(w, t, i);
    mend(w, t);
    w.dispose();
  }, 120_000);

  test('riding the belt when the crate is ejected: when it comes back and lands, it goes back into the crate', async () => {
    const { w, t } = await wsWorld('ws-x-belt-eject');
    dockLedger(w, t);
    const i = 8;
    placeAt(w, t, TOKENS[i]!, 'belt', 3);
    expect(until(t, w, () => loc(w, TOKENS[i]!).at === 'in' && placeOf(loc(w, TOKENS[i]!)) === null, 60)).toBe(true);
    press(w, t, W.eject, 2);
    expect(ws(w).crate).toBeNull();
    // (another machine has it: eject leaves it to the belt; the belt and the dock bring it back to the bench)
    expect(w.mode(TOKENS[i]!)).toBe('machine');
    const n = t.events.length;
    expect(until(t, w, () => w.mode(TOKENS[i]!) === 'gone' && placeOf(loc(w, TOKENS[i]!))?.at === 'stock', steps(40)), 'gathered into its crate').toBe(true);
    expect(t.events.slice(n).map((x) => x.e)).toContainEqual({ type: 'ledger.gathered', id: F.id, part: TOKENS[i] });
    // docked again, it is on the rail
    placeAt(w, t, 'crate-1', W.chuck, 1);
    until(t, w, () => ws(w).crate === 'crate-1', 120);
    expect(where(w, i)).toBe('stock');
    mend(w, t);
    w.dispose();
  }, 120_000);

  test('thrown off the bench: down the chute (loose), back onto the pad; eject while it is in the chute gathers it at once', async () => {
    const { w, t } = await wsWorld('ws-x-off');
    dockLedger(w, t);
    const throwOff = (i: number): void => {
      w.dispatch({ type: 'grab', id: TOKENS[i]!, grip: w.motion(TOKENS[i]!)!.pose.p });
      t.run(3);
      w.dispatch({ type: 'release', velocity: [0, 4, 14] });
      expect(until(t, w, () => w.mode(TOKENS[i]!) === 'chute', steps(4)), `token ${i} down the chute`).toBe(true);
    };
    throwOff(0);
    expect(where(w, 0)).toBe('loose');
    lever(w, t, 0);
    runOut(w, t);
    // (in flight and down the chute its recorded place is still (0, 0): being in the air is motion, not a place, § E5; the
    // repair deals nothing into a cup its token still claims, and it is not on the machine: the cup is empty)
    expect(where(w, 0)).toBe('loose');
    expect(fx(w)!.payments.filter((p) => p.place === 'cup' && p.cup?.month === 0 && p.cup.rank === 0)).toEqual([]);
    bringBack(w, t, 0);
    mend(w, t);
    // again, and eject while it is down the chute: back in the crate with it, at once
    throwOff(1);
    press(w, t, W.eject, 2);
    expect(w.mode(TOKENS[1]!)).toBe('gone');
    expect(placeOf(loc(w, TOKENS[1]!))).toEqual({ at: 'stock' });
    t.run(steps(6));
    expect(w.mode(TOKENS[1]!)).toBe('gone');
    w.dispose();
  }, 120_000);

  test('with the crew on their rounds: Revert never puts a token away, Fetch never carries one; one left on his tape is pushed at most, and comes home by itself (plan L3, H1)', async () => {
    const { w, t } = await wsWorld('ws-x-crew', CREW);
    dockLedger(w, t);
    // payment 6 on the bench in front of the machine, payment 7 on Fetch's tape (his front run)
    placeAt(w, t, TOKENS[6]!, [-0.4, 0, 1.2], 3);
    placeAt(w, t, TOKENS[7]!, [-1.0, 0, 2.78], 3);
    const seen: SimEvent[] = [];
    for (let k = 0; k < steps(45); k++) {
      seen.push(...t.run(1));
      for (const i of [6, 7]) expect(w.mode(TOKENS[i]!), `token ${i} never in the crew's hands`).not.toBe('crew');
    }
    expect(seen.some((e) => (e.type === 'put-away' && TOKENS.includes(e.id)) || (e.type === 'revert.sweep' && TOKENS.includes(e.part)))).toBe(false);
    // (plan L3, H1: each comes home by itself once it is at rest: no hand need bring it back)
    for (const i of [6, 7]) expect(where(w, i)).toBe('stock');
    expect(seen.filter((e) => e.type === 'ledger.homed').map((e) => (e as { part: string }).part).sort()).toEqual([TOKENS[6]!, TOKENS[7]!].sort());
    mend(w, t);
    w.dispose();
  }, 180_000);
});
