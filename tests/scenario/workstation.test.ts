// Plan L1 (2026-11-30): the workstation and its first fixture, the ledger, in the simulation only, behind
// `withWorkstation` (off). One test for each rule, named after it (W1 to W6, L1 to L9), then the plan's Lifecycle: each
// state's guard and the failure modes (an illegal transition, a repeat call, a stale result, an interrupted run), and the
// races it names. The property test of L7 is workstation-property.test.ts; the soak is workstation-soak.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BENCH, tape, benchWorld, type Tape } from './line-helpers.ts';
import { wsWorld, ws, fx, loc, bounced, flagged, allDown, carriage, placeOf, cupOf, board, isRight, until, placeAt, dockLedger, cupPoint, bouncedPoint, toCup, toBounced, toFunnel, toBench, press, lever, runOut, W, F, IDS, PS, CRATE, TOKENS, WS_SCENE, CARRIAGE, BOUNCED } from './workstation-helpers.ts';
import { bench, withWorkstation, LEDGER_FIXTURE_SPEC } from '../../src/workshop/sim/scenes/bench.ts';
import { ledgerFixture, LEDGER_FIXTURE_TUNING, MONTH_NEXT, MONTH_STATES, type LedgerFixture } from '../../src/workshop/sim/machines/ledger-fixture.ts';
import { DOCK_NEXT, DOCK_STATES, RUN_NEXT, RUN_STATES, WORKSTATION_IDS, WORKSTATION_TUNING } from '../../src/workshop/sim/machines/workstation.ts';
import { monthRight, rightAnswer } from '../../src/workshop/sim/machines/shared/ledger-rail.ts';
import type { Fixture, FixtureFactory, FixtureRun, FixtureView } from '../../src/workshop/sim/machines/shared/fixture.ts';
import type { MachineUnit, SimContext } from '../../src/workshop/sim/context.ts';
import type { SceneDesc, UnitFactory } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, SimEvent } from '../../src/workshop/sim/types.ts';
import { steps } from '../../src/workshop/sim/clock.ts';

const S = WORKSTATION_IDS.slip;
const slips = (ev: readonly SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { type: 'card' }> => e.type === 'card' && e.by === W.unit).map((e) => e.content);
const top = (w: World) => w.undoStack().at(-1);
const CHECK = steps(LEDGER_FIXTURE_TUNING.check) + 2;

/** The scene with the ledger fixture captured (its one writers are called directly by the lifecycle tests). */
function captured(): { scene: SceneDesc; fixture: () => LedgerFixture; unit: () => MachineUnit } {
  let f: LedgerFixture | null = null;
  let u: MachineUnit | null = null;
  const make: FixtureFactory = (host) => {
    f = ledgerFixture(LEDGER_FIXTURE_SPEC)(host) as LedgerFixture;
    return f;
  };
  const s = withWorkstation(BENCH, [make]);
  const units: UnitFactory[] = (s.units ?? []).map((mk) => (ctx: SimContext) => {
    const x = mk(ctx);
    if (x.id === W.unit) u = x as MachineUnit;
    return x;
  });
  return { scene: { ...s, units }, fixture: () => f!, unit: () => u! };
}

describe('the switch', () => {
  test('off: the bench has no workstation, no tokens, no new mouths, and its id is the same; on, the scene is another', async () => {
    expect(bench.id).toBe('bench');
    expect(bench.parts.some((p) => p.id.startsWith('ledger-pay-'))).toBe(false);
    expect((bench.mouths ?? []).some((m) => m.machine === W.unit)).toBe(false);
    expect(bench.statics.some((s) => s.id.startsWith('ws-'))).toBe(false);
    expect(WS_SCENE.id).not.toBe(BENCH.id);
    // (plan L4: no opening stand in the workstation's scene: a crate with a fixture opens by docking)
    expect(withWorkstation(bench).id).toBe('bench+workstation');
    expect(withWorkstation(bench).openingStand).toBeUndefined();
    const w = await benchWorld('ws-off');
    expect(w.machine(W.unit)).toBeUndefined();
    expect(w.interactable(W.lever)).toBeUndefined();
    w.dispose();
  }, 60_000);
});

describe('the machine (W1 to W6)', () => {
  test('W1 dock: the ledger crate set down in the chuck is taken in under that placing; one pull of UNDO puts it back where it was', async () => {
    const { w, t } = await wsWorld('ws-w1');
    const was = loc(w, CRATE);
    placeAt(w, t, CRATE, W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === CRATE, 120)).toBe(true);
    const tx = top(w)!;
    expect(loc(w, CRATE)).toEqual({ at: 'in', station: W.station, mouth: W.chuck });
    expect(w.mode(CRATE)).toBe('machine');
    expect(w.writer(CRATE, 'location')).toBe(tx.id);
    // its first deal (L9) runs under the same placing: run it through, then one pull takes the lot back
    expect(until(t, w, () => ws(w).run === null && TOKENS.some((_, i) => bounced(w, i)), 600)).toBe(true);
    // the hand cannot take the docked crate (eject is the way out)
    w.dispatch({ type: 'grab', id: CRATE, grip: w.motion(CRATE)!.pose.p });
    t.run(2);
    expect(w.holding()).toBeNull();
    t.run(CHECK);
    expect(w.undoStack().map((x) => x.id)).toEqual([tx.id]);
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(ws(w).crate).toBeNull();
    expect(loc(w, CRATE)).toEqual(was);
    for (let i = 0; i < TOKENS.length; i++) {
      expect(loc(w, TOKENS[i]!)).toEqual({ at: 'in', station: W.station, mouth: IDS.stock });
      expect(w.mode(TOKENS[i]!)).toBe('gone');
      expect(bounced(w, i)).toBe(false);
    }
    for (let m = 0; m < 4; m++) expect(flagged(w, m)).toBe(false);
    expect(w.undoStack()).toHaveLength(0);
    w.dispose();
  }, 60_000);

  test('W1 one at a time; a crate with no fixture; anything not a crate; a crate placed by nobody: none docks', async () => {
    const c = captured();
    const { w, t } = await wsWorld('ws-w1b', c.scene);
    // a crate with no fixture: it stays standing on the collar where it was put (plan L4, M6: never thrown aside), under
    // the placing, with a slip
    const was3 = loc(w, 'crate-3');
    placeAt(w, t, 'crate-3', W.chuck, 1);
    let ev = t.run(60);
    expect(ws(w).crate).toBeNull();
    expect(slips(ev)).toContain(S.noFixture);
    expect(ev.some((e) => e.type === 'workstation.aside')).toBe(false);
    const p3 = w.motion('crate-3')!.pose.p;
    expect(Math.hypot(p3[0] - W.collar[0], p3[2] - W.collar[2])).toBeLessThan(0.05);
    expect(p3[1]).toBeCloseTo(W.collar[1] + 0.225, 1);
    expect(w.mode('crate-3')).toBe('free');
    expect(w.writer('crate-3', 'location')).toBe(top(w)!.id);
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(loc(w, 'crate-3')).toEqual(was3);
    // a second crate while the ledger is docked: one at a time (it stays where it was put, on the docked crate's top)
    dockLedger(w, t);
    placeAt(w, t, 'crate-4', W.chuck, 1);
    ev = t.run(60);
    expect(ws(w).crate).toBe(CRATE);
    expect(slips(ev)).toContain(S.oneAtATime);
    expect(w.mode('crate-4')).toBe('free');
    // anything that is not a crate rests where it is (a tool set on the collar)
    placeAt(w, t, 'tool-sql', W.chuck, 1);
    ev = t.run(60);
    expect(ev.some((e) => e.type === 'workstation.aside' && e.part === 'tool-sql')).toBe(false);
    expect(ws(w).crate).toBe(CRATE);
    // a crate brought by nobody's placing (the crew's, a knock: the world tells the chuck `system`) does not dock, is not
    // moved, and nothing is said (plan L4: it rests where it is)
    t.run(30);
    w.dispatch({ type: 'undo' });
    w.dispatch({ type: 'undo' });
    w.dispatch({ type: 'undo' });
    t.run(40);
    expect(ws(w).crate).toBeNull();
    const p4 = w.motion(CRATE)!.pose.p;
    const r = c.unit().accept(w.part(CRATE)!, 'system', W.chuck);
    expect(r.ok).toBe(true);
    ev = t.run(60);
    expect(ws(w).crate).toBeNull();
    const q4 = w.motion(CRATE)!.pose.p;
    expect(Math.hypot(q4[0] - p4[0], q4[1] - p4[1], q4[2] - p4[2])).toBeLessThan(0.01);
    expect(slips(ev)).toEqual([]);
    w.dispose();
  }, 90_000);

  test('W2 the carriage: the handwheel turns it, durably, one gesture one transaction; a press steps it; UNDO turns it back', async () => {
    const { w, t } = await wsWorld('ws-w2');
    expect(carriage(w)).toBe(0);
    // nothing docked: the machine's own five stops
    expect(ws(w).stops).toBe(W.stops);
    for (const v of [0.25, 0.5, 0.75]) {
      w.dispatch({ type: 'turn', id: W.handwheel, value: v });
      t.run(1);
    }
    expect(carriage(w)).toBe(3);
    expect(w.undoStack()).toHaveLength(1);
    expect(top(w)!.kind).toBe('turn');
    t.run(steps(1));
    press(w, t, W.handwheel);
    expect(carriage(w)).toBe(4);
    expect(w.undoStack()).toHaveLength(2);
    w.dispatch({ type: 'undo' });
    t.run(2);
    expect(carriage(w)).toBe(3);
    w.dispatch({ type: 'undo' });
    t.run(2);
    expect(carriage(w)).toBe(0);
    // docked, the handwheel ranges over the fixture's four months
    dockLedger(w, t);
    expect(ws(w).stops).toBe(4);
    w.dispatch({ type: 'turn', id: W.handwheel, value: 1 });
    t.run(1);
    expect(carriage(w)).toBe(3);
    w.dispose();
  }, 60_000);

  test('W3 the lever: the fixture runs at the carriage\'s stop under the press; a press while running, with nothing docked, or past the trays gets a slip', async () => {
    const { w, t } = await wsWorld('ws-w3');
    // nothing docked
    w.dispatch({ type: 'press', id: W.lever });
    let ev = t.run(1);
    expect(slips(ev)).toEqual([S.empty]);
    expect(w.undoStack()).toHaveLength(0);
    // the carriage past the ledger's four trays (set with nothing docked), then docked: no tray there
    w.dispatch({ type: 'turn', id: W.handwheel, value: 1 });
    t.run(2);
    expect(carriage(w)).toBe(4);
    dockLedger(w, t);
    const n = w.undoStack().length;
    w.dispatch({ type: 'press', id: W.lever });
    ev = t.run(1);
    expect(slips(ev)).toEqual([S.noTray]);
    expect(w.undoStack()).toHaveLength(n);
    // at month two: the run is the press's
    lever(w, t, 1);
    const tx = top(w)!;
    expect(tx.kind).toBe('press');
    expect(tx.subject).toBe(W.lever);
    expect(ws(w).run).toMatchObject({ fixture: F.id, stop: 1 });
    expect(tx.pending).toContain(W.unit);
    // a press while it runs: refused, nothing opened
    w.dispatch({ type: 'press', id: W.lever });
    ev = t.run(1);
    expect(slips(ev)).toEqual([S.running]);
    expect(top(w)!.id).toBe(tx.id);
    expect(runOut(w, t)).toBe(true);
    // everything it moved is the press's (the rest still the docking's first deal)
    const docking = w.undoStack().find((x) => x.subject === CRATE)!.id;
    for (const id of TOKENS) expect([tx.id, docking]).toContain(w.writer(id, 'location'));
    expect(w.undoStack().find((x) => x.id === tx.id)!.entries.length).toBeGreaterThan(0);
    w.dispose();
  }, 60_000);

  test('W4 eject: the run is cancelled, loose tokens gathered, the fixture back in the crate, the crate up on the collar, shut, waiting (plan L4); UNDO docks it again as it was', async () => {
    const { w, t } = await wsWorld('ws-w4');
    dockLedger(w, t);
    lever(w, t, 0);
    t.run(steps(0.6));
    expect(ws(w).run).not.toBeNull();
    // (plan L3, H1: a token left on the bench comes home a moment after it comes to rest: the eject is inside that moment)
    toBench(w, t, 7);
    expect(until(t, w, () => loc(w, TOKENS[7]!).at === 'rest', 120)).toBe(true);
    expect(fx(w)!.payments[7]!.place).toBe('loose');
    const before = TOKENS.map((id) => loc(w, id));
    w.dispatch({ type: 'press', id: W.eject });
    const ev = t.run(2);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.run', phase: 'cancelled', why: 'eject' }));
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.undocked', crate: CRATE, how: 'eject' }));
    const tx = top(w)!;
    expect(tx.subject).toBe(W.eject);
    expect(ws(w).crate).toBeNull();
    expect(ws(w).run).toBeNull();
    expect(w.setting(CRATE, 'open')).toBe(false);
    for (const id of TOKENS) expect(w.mode(id)).toBe('gone');
    // the loose one went back to stock with it; the others keep their places, away in the crate
    expect(placeOf(loc(w, TOKENS[7]!))).toEqual({ at: 'stock' });
    TOKENS.forEach((id, i) => { if (i !== 7) expect(loc(w, id)).toEqual(before[i]); });
    t.run(40);
    // (plan L4, M6) it stands on the collar's top, waiting for the hand, not docked
    const p = w.motion(CRATE)!.pose.p;
    expect(Math.hypot(p[0] - W.collar[0], p[2] - W.collar[2])).toBeLessThan(0.02);
    expect(p[1]).toBeCloseTo(W.collar[1] + 0.4, 1);
    expect(w.mode(CRATE)).toBe('free');
    expect(ws(w).crate).toBeNull();
    expect(w.writer(CRATE, 'location')).toBe(tx.id);
    // UNDO: docked again as it was (the run stays cancelled: its own transaction is next on the stack)
    w.dispatch({ type: 'undo' });
    t.run(4);
    expect(ws(w).crate).toBe(CRATE);
    expect(w.mode(CRATE)).toBe('machine');
    TOKENS.forEach((id, i) => {
      expect(loc(w, id)).toEqual(i === 7 ? before[7] : before[i]);
      if (placeOf(before[i]!)) expect(w.mode(id)).toBe('machine');
    });
    expect(w.mode(TOKENS[7]!)).toBe('free');
    expect(ws(w).run).toBeNull();
    w.dispose();
  }, 60_000);

  test('W5 the funnel: a token goes back to stock, its own place on the rail; anything else comes back out; with nothing docked, everything does', async () => {
    const { w, t } = await wsWorld('ws-w5');
    // nothing docked: a small crate comes back out in front of the funnel, with a slip, under the placing
    let n = t.events.length;
    placeAt(w, t, 'crate-3', W.funnelMouth, 60);
    let ev = t.events.slice(n).map((x) => x.e);
    expect(slips(ev)).toContain(S.notWanted);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.aside', part: 'crate-3', where: 'funnel', wanted: S.notWanted }));
    const ps = w.motion('crate-3')!.pose.p;
    expect(Math.hypot(ps[0] - W.funnel.out[0], ps[2] - W.funnel.out[2])).toBeLessThan(0.6);
    expect(w.writer('crate-3', 'location')).toBe(top(w)!.id);
    dockLedger(w, t);
    toFunnel(w, t, 2);
    expect(placeOf(loc(w, TOKENS[2]!))).toEqual({ at: 'stock' });
    expect(fx(w)!.payments[2]!.place).toBe('stock');
    expect(w.writer(TOKENS[2]!, 'location')).toBe(top(w)!.id);
    // its own place on the rail: the third
    const rail = w.motion(TOKENS[2]!)!.pose.p;
    const u = (2 + 0.5) / TOKENS.length;
    expect(rail[0]).toBeCloseTo(W.rail.from[0] + (W.rail.to[0] - W.rail.from[0]) * u, 5);
    // docked, a crate is still not the ledger's: it comes back out
    n = t.events.length;
    placeAt(w, t, 'crate-3', W.funnelMouth, 60);
    ev = t.events.slice(n).map((x) => x.e);
    expect(slips(ev)).toContain(S.notWanted);
    expect(w.mode('crate-3')).toBe('free');
    // and with nothing docked, even a token comes back out (one in a hand as its crate is ejected)
    w.dispatch({ type: 'grab', id: TOKENS[0]!, grip: w.motion(TOKENS[0]!)!.pose.p });
    t.run(1);
    press(w, t, W.eject);
    expect(ws(w).crate).toBeNull();
    n = t.events.length;
    w.dispatch({ type: 'place', at: W.funnelMouth });
    t.run(40);
    ev = t.events.slice(n).map((x) => x.e);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.aside', part: TOKENS[0], where: 'funnel' }));
    expect(fx(w)).toBeNull();
    // (fix round 1, item 8) and, its crate away, it goes back into the crate as it lands: no token is left out for good
    expect(until(t, w, () => w.mode(TOKENS[0]!) === 'gone', 120)).toBe(true);
    expect(t.events.slice(n).map((x) => x.e)).toContainEqual({ type: 'ledger.gathered', id: F.id, part: TOKENS[0] });
    expect(placeOf(loc(w, TOKENS[0]!))).toEqual({ at: 'stock' });
    w.dispose();
  }, 60_000);

  test('W6 the seam: a second fixture is a new file, one line in the scene and its view in types.ts, and the workstation is not changed', async () => {
    // the workstation names no fixture and imports none; and (fix round 1, item 4) the fixture names none of the machine's
    // slips: a stop past the fixture's trays is the machine's to refuse, before it asks the fixture
    const src = readFileSync(new URL('../../src/workshop/sim/machines/workstation.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/ledger/i);
    expect(src).not.toMatch(/from '\.\/(?!shared\/)/);
    const fsrc = readFileSync(new URL('../../src/workshop/sim/machines/ledger-fixture.ts', import.meta.url), 'utf8');
    expect(fsrc).not.toMatch(/slip\.workstation/);
    // a stand-in fixture in t-components' crate: no parts, two stops, a run of three beats that counts on its own field
    const standIn: FixtureFactory = (host) => {
      const id = 'standin-fixture';
      host.ctx.defineSetting(id, 'count', 0, (v) => typeof v === 'number');
      let arrived = 0;
      const f: Fixture = {
        id,
        crate: 'crate-3',
        stops: 2,
        parts: [],
        arrive: () => (arrived++, null),
        gather: () => [],
        depart: () => {},
        feed: () => false,
        run: (k) => {
          let n = 0;
          const r: FixtureRun = {
            state: { stop: k, phase: 'counting' },
            cancel: () => {},
            beat: (commit) => {
              commit([{ target: id, field: 'count', after: (host.ctx.setting(id, 'count') as number) + 1 }]);
              return ++n >= 3 ? 'done' : 'beat';
            },
          };
          return r;
        },
        pre: () => {},
        lost: () => {},
        restored: () => {},
        reset: () => {},
        heard: () => {},
        bracket: () => {},
        // (a second fixture adds its own view to `FixtureView` in sim/types.ts, as a machine adds its view to `MachineView`;
        // this stand-in lives in a test only, so it says what it is and is cast rather than added there)
        view: () => ({ kind: 'standin-fixture', id, count: host.ctx.setting(id, 'count') }) as unknown as FixtureView,
      };
      void arrived;
      return f;
    };
    const scene = withWorkstation(BENCH, [ledgerFixture(LEDGER_FIXTURE_SPEC), standIn]);
    const w = await benchWorld('ws-w6', { scene });
    const t = tape(w);
    t.run(10);
    placeAt(w, t, 'crate-3', W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === 'crate-3', 120)).toBe(true);
    expect(ws(w).stops).toBe(2);
    press(w, t, W.lever);
    expect(runOut(w, t, 300)).toBe(true);
    expect(w.setting('standin-fixture', 'count')).toBe(3);
    w.dispatch({ type: 'undo' });
    t.run(2);
    expect(w.setting('standin-fixture', 'count')).toBe(0);
    press(w, t, W.eject);
    expect(ws(w).crate).toBeNull();
    w.dispose();
  }, 60_000);
});

describe('the ledger (L1 to L9)', () => {
  test('L1 the tokens are loose parts, one a payment, each with its place on the rail and a tier; twelve cups and the bounced cup; fewer payments than cups', async () => {
    const { w, t } = await wsWorld('ws-l1');
    for (const id of TOKENS) {
      expect(w.part(id)!.kind).toBe('tool');
      expect(w.mode(id)).toBe('gone');
      expect(loc(w, id)).toEqual({ at: 'in', station: W.station, mouth: IDS.stock });
      expect(w.interactable(id)?.affordances).toContain('grab');
    }
    dockLedger(w, t);
    const v = fx(w)!;
    expect(v.payments.map((p) => [p.tier, p.month])).toEqual(PS.map((p) => [p.tier, p.month]));
    expect(v.months).toHaveLength(4);
    expect(TOKENS.length).toBeLessThan(4 * 3);
    w.dispose();
  }, 60_000);

  test('L2 the right answer is a pure function of the rail and of which payments bounced: the repaired board equals it', async () => {
    const { w, t } = await wsWorld('ws-l2');
    dockLedger(w, t);
    const bs = TOKENS.map((_, i) => bounced(w, i));
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    const right = rightAnswer(PS, bs);
    TOKENS.forEach((_, i) => {
      const r = right[i]!;
      if (r === 'bounced') expect(fx(w)!.payments[i]!.place).toBe('bounced');
      else expect(cupOf(w, i)).toEqual(r);
    });
    w.dispose();
  }, 60_000);

  test('L3 a hand may take any token: into an empty cup (caught), not into a taken one, into the bounced cup (bounced, durably), the funnel (stock), the bench (loose)', async () => {
    const { w, t } = await wsWorld('ws-l3');
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(CHECK);
    // (plan L7, the mix) (2, 1) is empty after the repair (the bounce moved month three's credit back a month): payment 8
    // from (3, 0) to it
    expect(cupOf(w, 8)).toEqual({ month: 3, rank: 0 });
    toCup(w, t, 8, 2, 1);
    expect(cupOf(w, 8)).toEqual({ month: 2, rank: 1 });
    expect(w.mode(TOKENS[8]!)).toBe('machine');
    const placed = top(w)!.id;
    expect(w.writer(TOKENS[8]!, 'location')).toBe(placed);
    // a taken cup does not take another (plan L3, H2: over a tray, its nearest EMPTY cup): payment 0 let go over (0, 1),
    // payment 1's, goes into (0, 0), the one it came out of; over a full tray (month two's), it lands and comes home (H1)
    toCup(w, t, 0, 0, 1);
    expect(cupOf(w, 0)).toEqual({ month: 0, rank: 0 });
    expect(cupOf(w, 1)).toEqual({ month: 0, rank: 1 });
    toCup(w, t, 0, 1, 1);
    expect(fx(w)!.payments[0]!.place).not.toBe('cup');
    expect(until(t, w, () => fx(w)!.payments[0]!.place === 'stock', steps(3))).toBe(true);
    // (plan L7: payment 4, month two's general money, covers month two's bounced rent)
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 0 });
    // the bounced cup: payment 4 bounced, durably, with its place, under the one placing
    toBounced(w, t, 4);
    expect(bounced(w, 4)).toBe(true);
    expect(fx(w)!.payments[4]!.place).toBe('bounced');
    expect(w.writer(TOKENS[4]!, BOUNCED)).toBe(w.writer(TOKENS[4]!, 'location'));
    // the funnel and the bench
    toFunnel(w, t, 5);
    expect(fx(w)!.payments[5]!.place).toBe('stock');
    // the bench (plan L3, H1): it lies there a moment, then comes home to its place on the rail
    toBench(w, t, 6);
    expect(until(t, w, () => loc(w, TOKENS[6]!).at === 'rest', 120)).toBe(true);
    expect(fx(w)!.payments[6]!.place).toBe('loose');
    expect(until(t, w, () => fx(w)!.payments[6]!.place === 'stock', steps(3))).toBe(true);
    w.dispose();
  }, 60_000);

  test('L4 a hand\'s change raises its month\'s flag at once (as the hand lifts the token, and while it holds it); a bounce raises every month from the earliest whose right answer it changes to the last (bounceMonths: its own month on, in the lanes; in the mix it may be older); nothing durable is written for it', async () => {
    const { w, t } = await wsWorld('ws-l4');
    dockLedger(w, t);
    const durableBefore = w.durable().length;
    // payment 4 lifted out of (1, 1): month two's flag goes up in the step the hand takes it
    w.dispatch({ type: 'grab', id: TOKENS[4]!, grip: w.motion(TOKENS[4]!)!.pose.p });
    const ev = t.run(1);
    expect([0, 1, 2, 3].map((m) => flagged(w, m))).toEqual([false, true, false, false]);
    expect(ev).toContainEqual({ type: 'ledger.flagged', id: F.id, month: 1 });
    // and stays up while it is in the hand, long after a moment
    t.run(CHECK * 3);
    expect(flagged(w, 1)).toBe(true);
    // let go on the bench: still up as it lands, then its moment
    w.dispatch({ type: 'place', at: [-4.2, 0, 1.2] });
    t.run(2);
    expect(flagged(w, 1)).toBe(true);
    expect(until(t, w, () => !flagged(w, 1), CHECK + 30)).toBe(true);
    // a bounce (payment 1, month one) by hand: months one to four
    toBounced(w, t, 1);
    expect([0, 1, 2, 3].map((m) => flagged(w, m))).toEqual([true, true, true, true]);
    // the flag is transient: no durable field was added for it, and none written
    expect(w.durable().length).toBe(durableBefore);
    expect(w.durable().some((d) => /month|flag/.test(`${d.target}.${d.field}`))).toBe(false);
    w.dispose();
  }, 60_000);

  test('L5 a moment later the month is checked: the flag comes down and the month reads wrong or right', async () => {
    const { w, t } = await wsWorld('ws-l5');
    dockLedger(w, t);
    toBench(w, t, 0);
    until(t, w, () => flagged(w, 0), 60);
    const n0 = t.events.length;
    // (up as the hand lifts it; its moment counted from where it lands)
    expect(until(t, w, () => loc(w, TOKENS[0]!).at === 'rest', 120)).toBe(true);
    expect(flagged(w, 0)).toBe(true);
    expect(until(t, w, () => !flagged(w, 0), CHECK + 2)).toBe(true);
    const checked = t.events.slice(n0).map((x) => x.e).filter((e) => e.type === 'ledger.checked');
    expect(checked).toEqual([{ type: 'ledger.checked', id: F.id, month: 0, right: false }]);
    expect(fx(w)!.months[0]).toEqual({ flagged: false, right: false });
    // put back: flagged, then right
    toCup(w, t, 0, 0, 0);
    expect(flagged(w, 0)).toBe(true);
    t.run(CHECK);
    expect(fx(w)!.months[0]).toEqual({ flagged: false, right: true });
    w.dispose();
  }, 60_000);

  test('L6 the lever at month m wipes and deals each month from m to the last, a beat a token, under one transaction; one pull of UNDO takes it all back; UNDO during it stops it', async () => {
    const { w, t } = await wsWorld('ws-l6');
    dockLedger(w, t);
    const was = TOKENS.map((id) => loc(w, id));
    const wasB = TOKENS.map((_, i) => bounced(w, i));
    const n0 = t.events.length;
    lever(w, t, 1);
    const tx = top(w)!.id;
    expect(runOut(w, t)).toBe(true);
    const beats = t.events.slice(n0).map((x) => x.e).filter((e): e is Extract<SimEvent, { type: 'workstation.beat' }> => e.type === 'workstation.beat');
    // month one untouched; a beat a token; month two's wipe first
    expect(beats.every((b) => !b.from.endsWith('-cup-0-0') && !b.from.endsWith('-cup-0-1') && !b.from.endsWith('-cup-0-2'))).toBe(true);
    expect(beats[0]!.to).toBe(IDS.stock);
    // one step between two beats at least a beat's length
    const steps0 = t.events.slice(n0).filter((x) => x.e.type === 'workstation.beat').map((x) => x.step);
    for (let k = 1; k < steps0.length; k++) expect(steps0[k]! - steps0[k - 1]!).toBeGreaterThanOrEqual(steps(WORKSTATION_TUNING.beat));
    expect(isRight(w)).toBe(true);
    for (const id of TOKENS) if (JSON.stringify(loc(w, id)) !== JSON.stringify(was[TOKENS.indexOf(id)])) expect(w.writer(id, 'location')).toBe(tx);
    // one pull: the board as it was before the lever
    w.dispatch({ type: 'undo' });
    t.run(2);
    TOKENS.forEach((id, i) => expect(loc(w, id)).toEqual(was[i]));
    TOKENS.forEach((_, i) => expect(bounced(w, i)).toBe(wasB[i]));
    // UNDO during a run stops it: nothing more moves, and the board is as before it
    lever(w, t, 0);
    t.run(steps(0.7));
    expect(ws(w).run).not.toBeNull();
    w.dispatch({ type: 'undo' });
    const ev = t.run(2);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.run', phase: 'cancelled', why: 'undo' }));
    expect(ws(w).run).toBeNull();
    TOKENS.forEach((id, i) => expect(loc(w, id)).toEqual(was[i]));
    const after = t.run(steps(2));
    expect(after.some((e) => e.type === 'workstation.beat')).toBe(false);
    w.dispose();
  }, 60_000);

  test('L7 after the lever at month one with every token on the machine, the board equals the right answer, whatever was done to it', async () => {
    const { w, t } = await wsWorld('ws-l7');
    dockLedger(w, t);
    // a mess: payments in each other's cups, one bounced by hand, two in stock
    toFunnel(w, t, 0);
    toFunnel(w, t, 4);
    toBounced(w, t, 7);
    toBench(w, t, 8, 1);
    t.run(30);
    toCup(w, t, 8, 0, 0);
    toFunnel(w, t, 6);
    toCup(w, t, 6, 1, 1);
    expect(isRight(w)).toBe(false);
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    expect(isRight(w)).toBe(true);
    t.run(CHECK);
    expect(fx(w)!.months.every((m) => m.right && !m.flagged)).toBe(true);
    w.dispose();
  }, 60_000);

  test('L8 (amended by plan L3, H6) it conjures nothing: a token in a hand is not dealt, its cup stays empty and its month reads wrong until it comes back; one left on the bench comes home and is dealt', async () => {
    const { w, t } = await wsWorld('ws-l8');
    dockLedger(w, t);
    // payment 2 left on the bench: it comes home (H1), so it is on the machine again and the repair deals it
    toBench(w, t, 2);
    expect(until(t, w, () => fx(w)!.payments[2]!.place === 'stock', steps(3))).toBe(true);
    // payment 4 in the hand all through the repair
    w.dispatch({ type: 'grab', id: TOKENS[4]!, grip: w.motion(TOKENS[4]!)!.pose.p });
    t.run(2);
    lever(w, t, 0);
    expect(runOut(w, t)).toBe(true);
    expect(fx(w)!.payments[2]!.place).toBe('cup');
    expect(fx(w)!.payments[4]!.place).toBe('hand');
    const b = board(w);
    const bs = TOKENS.map((_, i) => bounced(w, i));
    expect(monthRight(PS, bs, b, 1)).toBe(false); // payment 4's (1, 1): still claimed by it, in the hand, and nothing else dealt there
    expect(TOKENS.filter((_, i) => i !== 4 && cupOf(w, i)?.month === 1 && cupOf(w, i)?.rank === 1)).toEqual([]);
    t.run(CHECK);
    expect(fx(w)!.months[1]!.right).toBe(false);
    // back it comes: the repair again makes it right
    w.dispatch({ type: 'place', at: cupPoint(1, 1) });
    t.run(3);
    lever(w, t, 0);
    runOut(w, t);
    t.run(CHECK);
    expect(isRight(w)).toBe(true);
    expect(fx(w)!.months.every((m) => m.right)).toBe(true);
    w.dispose();
  }, 60_000);

  test('L9 the first docking deals the board, then one payment bounces, so there is something wrong to mend', async () => {
    const { w, t } = await wsWorld('ws-l9');
    placeAt(w, t, CRATE, W.chuck, 1);
    until(t, w, () => ws(w).crate === CRATE, 120);
    const tx = top(w)!.id;
    expect(ws(w).run).toMatchObject({ stop: 0 });
    expect(until(t, w, () => ws(w).run === null, 600)).toBe(true);
    // dealt as if nothing had bounced; then payment F.firstBounce bounced, its token left in its cup
    const fresh = rightAnswer(PS, PS.map(() => false));
    TOKENS.forEach((_, i) => expect(cupOf(w, i)).toEqual(fresh[i]));
    // (plan L7, the mix: each earmarked payment in its own month and row; month two's general money in month two's credit cup)
    expect(cupOf(w, 4)).toEqual({ month: 1, rank: 1 });
    expect(TOKENS.map((_, i) => bounced(w, i))).toEqual(TOKENS.map((_, i) => i === F.firstBounce));
    expect(w.writer(TOKENS[F.firstBounce]!, BOUNCED)).toBe(tx);
    const m = PS[F.firstBounce]!.month;
    // (the bounce raises its month's flag and every later one's; the earlier months had their moment as each was dealt)
    for (let k = m; k < 4; k++) expect(flagged(w, k)).toBe(true);
    t.run(CHECK);
    expect(allDown(w)).toBe(true);
    // (plan L7, the mix: month two's rent bounced; months two and three read wrong (general money and month three's credit
    // must move), month four right: its rent is still its own)
    expect(fx(w)!.months.map((x) => x.right)).toEqual([true, false, false, true]);
    // a second docking (after an eject) does not deal again: the board is not as it started
    press(w, t, W.eject, 30);
    placeAt(w, t, CRATE, W.chuck, 1);
    until(t, w, () => ws(w).crate === CRATE, 120);
    t.run(30);
    expect(ws(w).run).toBeNull();
    w.dispose();
  }, 60_000);
});

describe('the lifecycles (plan Lifecycle)', () => {
  test('Dock: declared once; a dock when docked and an eject when empty are refused by name; eject twice', async () => {
    expect(DOCK_STATES).toEqual(['empty', 'docked']);
    expect(DOCK_NEXT).toEqual({ empty: ['docked'], docked: ['empty'] });
    const { w, t } = await wsWorld('ws-lc-dock');
    w.dispatch({ type: 'press', id: W.eject });
    expect(slips(t.run(1))).toEqual([S.empty]);
    expect(w.undoStack()).toHaveLength(0);
    dockLedger(w, t);
    // eject twice in one step: the second finds it empty
    w.dispatch({ type: 'press', id: W.eject });
    w.dispatch({ type: 'press', id: W.eject });
    const ev = t.run(1);
    expect(ev.filter((e) => e.type === 'workstation.undocked')).toHaveLength(1);
    expect(slips(ev)).toEqual([S.empty]);
    w.dispose();
  }, 60_000);

  test('Run: declared once; the lever twice; UNDO, eject and reset in the middle of a run; never resumed', async () => {
    expect(RUN_STATES).toEqual(['idle', 'running']);
    expect(RUN_NEXT).toEqual({ idle: ['running'], running: ['idle'] });
    const { w, t } = await wsWorld('ws-lc-run');
    dockLedger(w, t);
    // the lever twice in one step: one run, one transaction
    const n = w.undoStack().length;
    w.dispatch({ type: 'press', id: W.lever });
    w.dispatch({ type: 'press', id: W.lever });
    const ev = t.run(1);
    expect(ev.filter((e) => e.type === 'workstation.run' && e.phase === 'started')).toHaveLength(1);
    expect(slips(ev)).toEqual([S.running]);
    expect(w.undoStack()).toHaveLength(n + 1);
    // reset in the middle: cancelled, everything as the visit began, nothing more moves
    t.run(steps(0.5));
    w.dispatch({ type: 'reset' });
    const rv = t.run(2);
    expect(rv).toContainEqual(expect.objectContaining({ type: 'workstation.run', phase: 'cancelled', why: 'reset' }));
    expect(ws(w).crate).toBeNull();
    for (const id of TOKENS) {
      expect(w.mode(id)).toBe('gone');
      expect(loc(w, id)).toEqual({ at: 'in', station: W.station, mouth: IDS.stock });
    }
    expect(t.run(steps(2)).some((e) => e.type === 'workstation.beat')).toBe(false);
    // a run is never resumed: after an eject cancels one, docking again starts nothing
    dockLedger(w, t);
    lever(w, t, 0);
    t.run(steps(0.5));
    press(w, t, W.eject, 2);
    expect(ws(w).run).toBeNull();
    placeAt(w, t, CRATE, W.chuck, 1);
    until(t, w, () => ws(w).crate === CRATE, 120);
    expect(t.run(steps(2)).some((e) => e.type === 'workstation.beat' || (e.type === 'workstation.run' && e.phase === 'started'))).toBe(false);
    w.dispose();
  }, 90_000);

  test('Race: a hand takes a token while the repair deals it (skipped, its cup left empty); a cup a newer action changed is left alone; a refused commit is handled', async () => {
    const c = captured();
    const { w, t } = await wsWorld('ws-lc-race', c.scene);
    dockLedger(w, t);
    // everything to stock, so the repair has to deal every token
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) if (fx(w)!.payments[i]!.place !== 'stock') toFunnel(w, t, i);
    lever(w, t, 0);
    // payment 1 (month one, deal's second) taken from the rail just before the repair reaches it
    t.run(steps(WORKSTATION_TUNING.firstBeat));
    w.dispatch({ type: 'grab', id: TOKENS[1]!, grip: w.motion(TOKENS[1]!)!.pose.p });
    t.run(1);
    // and a newer action into a cup the repair has not reached: payment 7 by hand into (3, 0)
    w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    t.run(1);
    toCup(w, t, 7, 3, 0);
    const newer = top(w)!.id;
    expect(cupOf(w, 7)).toEqual({ month: 3, rank: 0 });
    expect(runOut(w, t)).toBe(true);
    // payment 1 was not dealt (it was in a hand, then on the bench); its cup empty
    expect(cupOf(w, 1)).toBeNull();
    expect(TOKENS.some((_, i) => cupOf(w, i)?.month === 0 && cupOf(w, i)?.rank === 1)).toBe(false);
    // the newer action's cup kept what it put there; payment 7 is still the newer action's
    expect(cupOf(w, 7)).toEqual({ month: 3, rank: 0 });
    expect(w.writer(TOKENS[7]!, 'location')).toBe(newer);
    // a commit the history refuses (rule 7) is handled, not thrown: the run's own writer, asked to move a token a newer
    // transaction owns, under an older cause, says so by name
    const older = w.undoStack()[0]!.id;
    const r = c.fixture().moveToken(7, { at: 'stock' }, older);
    expect(r).toEqual({ ok: false, refused: 'token.changed-since' });
    w.dispose();
  }, 60_000);

  // (The soak's session 52 found a cup filled under an older placing than the action that had emptied it, and undoing
  // the newer action then put a second token in the cup. Review 2 found the short sequence below, and a guard, "only
  // the visitor's newest action catches", made it pass. Plan L3 took the route away: the catch now runs only at the
  // moment of release, inside the release's window (§ E5 D2 charges it to the newest action), and a token lying still
  // is never caught but comes home (H1). So the guard's "newest" half is gone (review 3: nothing could prove it); this
  // sequence stays as the regression test of the fault itself: payment 8 is never caught under the older placing, and
  // one pull leaves no cup holding two.)
  test('Race (the soak\'s session 52, the catch guard): a token lying loose since an older placing is not caught into a cup a newer action emptied; undoing the newer finds the cup holding one', async () => {
    const { w, t } = await wsWorld('rv-catch');
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(CHECK);
    expect(cupOf(w, 0)).toEqual({ month: 0, rank: 0 });
    // A: payment 8 set down onto (0, 0) on top of payment 0 (a full tray: plan L3, H2 sends it home): it lands, lies a
    // moment, and comes home under A (H1: the homing is charged to the placing that left it there); long enough that
    // its placing's window has closed
    toCup(w, t, 8, 0, 0);
    t.run(450);
    expect(fx(w)!.payments[8]!.place).toBe('stock');
    const ta = w.writer(TOKENS[8]!, 'location');
    expect(ta).toBe(w.undoStack().at(-1)!.id);
    // B: the lever at month one; its wipe empties (0, 0), then (0, 1), and payment 8 slides into (0, 1)'s room
    lever(w, t, 0);
    let caughtUnder: string | null = null;
    for (let k = 0; k < 400 && ws(w).run !== null; k++) {
      t.run(1);
      if (cupOf(w, 8) && caughtUnder === null) caughtUnder = String(w.writer(TOKENS[8]!, 'location'));
    }
    expect(caughtUnder, 'payment 8 is never caught under the older placing').not.toBe(ta);
    // one pull: the repair taken back; no cup holds two
    w.dispatch({ type: 'undo' });
    t.run(30);
    const doubles: string[] = [];
    for (let m = 0; m < 4; m++) for (let r = 0; r < 3; r++) {
      const inCup = TOKENS.filter((_, i) => cupOf(w, i)?.month === m && cupOf(w, i)?.rank === r);
      if (inCup.length > 1) doubles.push(`(${m},${r}): ${inCup.join(' ')}`);
    }
    expect(doubles).toEqual([]);
    w.dispose();
  }, 60_000);

  // (Plan L3: the catch is made at the moment of release, inside the release's window, which § E5 D2 charges to the
  // newest action. So a token let go in the very step the lever is pulled is caught under the LEVER's transaction: the
  // run leaves that cup alone (it is a newer action's, `skipCups`), and one pull takes the catch and the repair back
  // together, no cup holding two.)
  test('Race (plan L3): a token let go in the step the lever is pulled is caught under the newest action; the repair leaves its cup alone; one pull takes both back, no cup holding two', async () => {
    const { w, t } = await wsWorld('rv-catch-release');
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(CHECK);
    // (plan L7, the mix: payment 8 in (3, 0), carried to (2, 1), empty after the repair)
    expect(cupOf(w, 8)).toEqual({ month: 3, rank: 0 });
    const was = loc(w, TOKENS[8]!);
    w.dispatch({ type: 'grab', id: TOKENS[8]!, grip: w.motion(TOKENS[8]!)!.pose.p });
    t.run(2);
    w.dispatch({ type: 'carry', target: cupPoint(2, 1) });
    t.run(30);
    expect(w.holding()?.id).toBe(TOKENS[8]);
    w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    w.dispatch({ type: 'press', id: W.lever });
    t.run(2);
    const lv = top(w)!.id;
    expect(cupOf(w, 8)).toEqual({ month: 2, rank: 1 });
    expect(w.writer(TOKENS[8]!, 'location')).toBe(lv);
    expect(runOut(w, t)).toBe(true);
    expect(cupOf(w, 8)).toEqual({ month: 2, rank: 1 });
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(loc(w, TOKENS[8]!)).toEqual(was);
    for (let m = 0; m < 4; m++) for (let r = 0; r < 3; r++) expect(TOKENS.filter((_, i) => cupOf(w, i)?.month === m && cupOf(w, i)?.rank === r).length).toBeLessThan(2);
    w.dispose();
  }, 60_000);

  test('Token: exactly one of six places; the one writer refuses an illegal move by name', async () => {
    const c = captured();
    const { w, t } = await wsWorld('ws-lc-token', c.scene);
    const f = c.fixture();
    // away: nothing moves
    expect(f.where(0)).toBe('away');
    expect(f.moveToken(0, { at: 'cup', month: 0, rank: 0 }, 'system')).toEqual({ ok: false, refused: 'token.away-to-cup' });
    dockLedger(w, t);
    const tx = top(w)!.id;
    expect(f.where(0)).toBe('cup');
    // a cup that is taken
    expect(f.moveToken(4, { at: 'cup', month: 0, rank: 0 }, tx)).toEqual({ ok: false, refused: 'token.cup-taken' });
    // out of the bounced cup: only a hand
    toBounced(w, t, 0);
    expect(f.where(0)).toBe('bounced');
    expect(f.moveToken(0, { at: 'stock' }, top(w)!.id)).toEqual({ ok: false, refused: 'token.bounced-to-stock' });
    // in a hand: let it go first
    w.dispatch({ type: 'grab', id: TOKENS[5]!, grip: w.motion(TOKENS[5]!)!.pose.p });
    t.run(1);
    expect(f.where(5)).toBe('hand');
    expect(f.moveToken(5, { at: 'stock' }, top(w)!.id)).toEqual({ ok: false, refused: 'token.hand-to-stock' });
    w.dispatch({ type: 'place', at: [-4.2, 0, 1.2] });
    t.run(30);
    expect(f.where(5)).toBe('loose');
    // (let go over its own cup instead, it is caught back there: a cup a token claims is free to that token)
    w.dispatch({ type: 'grab', id: TOKENS[6]!, grip: w.motion(TOKENS[6]!)!.pose.p });
    t.run(1);
    w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    t.run(30);
    expect(f.where(6)).toBe('cup');
    // every token in exactly one place, and the view agrees
    const places = TOKENS.map((_, i) => f.where(i));
    expect(fx(w)!.payments.map((p) => p.place)).toEqual(places);
    w.dispose();
  }, 60_000);

  test('Payment: bounced false to true only, never back but by UNDO or reset; the same bounce twice is one', async () => {
    const c = captured();
    const { w, t } = await wsWorld('ws-lc-pay', c.scene);
    dockLedger(w, t);
    const f = c.fixture();
    expect(f.bounceChange(F.firstBounce, false)).toEqual({ refused: 'payment.unbounce' });
    expect(f.bounceChange(F.firstBounce, true)).toEqual({ refused: 'payment.bounced' });
    expect(f.bounceChange(0, true)).toEqual({ target: TOKENS[0], field: BOUNCED, after: true });
    // a bounced payment in the bounced cup, taken out and fed back: still bounced
    lever(w, t, 0);
    runOut(w, t);
    toFunnel(w, t, F.firstBounce);
    expect(bounced(w, F.firstBounce)).toBe(true);
    // twice into the bounced cup: bounced once (one effect on the field)
    toBounced(w, t, 0);
    const e1 = w.writer(TOKENS[0]!, BOUNCED);
    toFunnel(w, t, 0);
    toBounced(w, t, 0);
    expect(w.writer(TOKENS[0]!, BOUNCED)).toBe(e1);
    // back only by UNDO (the placing that bounced it) or reset
    while (w.writer(TOKENS[0]!, BOUNCED) !== 'settled' && w.undoStack().length > 0) {
      w.dispatch({ type: 'undo' });
      t.run(2);
    }
    expect(bounced(w, 0)).toBe(false);
    w.dispatch({ type: 'reset' });
    t.run(2);
    expect(TOKENS.every((_, i) => !bounced(w, i))).toBe(true);
    w.dispose();
  }, 60_000);

  // (Fix round 1, blocking 1: the month's flag was a durable field, and an undo could bring it back up with no check
  // pending, for good. It is transient now (the plan's Lifecycle "Month", amended): these hold it.)
  test('Month A: two hand changes to month one in quick succession, both moments out, one pull: the flag goes up, comes down, and the month reads as the board says', async () => {
    expect(MONTH_STATES).toEqual(['clean', 'flagged']);
    expect(MONTH_NEXT).toEqual({ clean: ['flagged'], flagged: ['flagged', 'clean'] });
    const { w, t } = await wsWorld('rv-flag2');
    dockLedger(w, t);
    toBench(w, t, 0, 1);
    toBench(w, t, 1, 2);
    t.run(steps(2));
    expect(flagged(w, 0)).toBe(false);
    expect(fx(w)!.months[0]!.right).toBe(false);
    w.dispatch({ type: 'undo' });
    t.run(2);
    // payment 1 back in (0, 1): a change to month one, its moment
    expect(cupOf(w, 1)).toEqual({ month: 0, rank: 1 });
    expect(flagged(w, 0)).toBe(true);
    expect(until(t, w, () => !flagged(w, 0), CHECK)).toBe(true);
    // (it reads as the board says: here right, because payment 0 was still falling when the second placing was made, so
    // that placing took it over, § E5 D2, and the one pull brought both back)
    expect(fx(w)!.months[0]!.right).toBe(monthRight(PS, TOKENS.map((_, i) => bounced(w, i)), board(w), 0));
    t.run(steps(10));
    expect(flagged(w, 0)).toBe(false);
    w.dispose();
  }, 60_000);

  test('Month B: a hand change raises a month\'s flag; the lever\'s run deals it; one pull: up for its moment, then down, and it reads as the board says', async () => {
    const { w, t } = await wsWorld('rv-flag');
    dockLedger(w, t);
    lever(w, t, 0);
    runOut(w, t);
    t.run(CHECK);
    // payment 5 (month three's rent) to the bench: month three's flag; at once the lever at month three: the run deals it
    toBench(w, t, 5, 3);
    expect(until(t, w, () => flagged(w, 2), 60)).toBe(true);
    lever(w, t, 2);
    expect(flagged(w, 2)).toBe(true);
    expect(runOut(w, t)).toBe(true);
    t.run(CHECK * 2);
    expect(flagged(w, 2)).toBe(false);
    w.dispatch({ type: 'undo' });
    t.run(2);
    expect(until(t, w, () => !flagged(w, 2), CHECK)).toBe(true);
    expect(fx(w)!.months[2]!.right).toBe(monthRight(PS, TOKENS.map((_, i) => bounced(w, i)), board(w), 2));
    t.run(500);
    expect(flagged(w, 2)).toBe(false);
    w.dispose();
  }, 60_000);

  test('Month: no stuck state: after an undo, an eject, a reset, a cancelled run, every flag is down within a second', async () => {
    const { w, t } = await wsWorld('ws-lc-stuck');
    const second = steps(1);
    dockLedger(w, t);
    // an undo of a hand's change
    toBounced(w, t, 0);
    w.dispatch({ type: 'undo' });
    t.run(1);
    expect(until(t, w, () => allDown(w), second)).toBe(true);
    // a run cancelled by an undo of its own transaction, in its middle
    lever(w, t, 0);
    t.run(steps(0.6));
    expect(flagged(w, 3)).toBe(true);
    w.dispatch({ type: 'undo' });
    t.run(1);
    expect(ws(w).run).toBeNull();
    expect(until(t, w, () => allDown(w), second)).toBe(true);
    // an eject in the middle of a run, then the crate docked again (the board as it was left)
    lever(w, t, 1);
    t.run(steps(0.6));
    press(w, t, W.eject, 2);
    placeAt(w, t, CRATE, W.chuck, 1);
    until(t, w, () => ws(w).crate === CRATE, 120);
    expect(until(t, w, () => allDown(w), second)).toBe(true);
    // a reset in the middle of a run
    lever(w, t, 0);
    t.run(steps(0.4));
    w.dispatch({ type: 'reset' });
    t.run(2);
    dockLedger(w, t);
    expect(until(t, w, () => allDown(w), second)).toBe(true);
    w.dispose();
  }, 90_000);

  test('Month: the Button\'s bracket freezes a moment; it runs out when the rung has played', async () => {
    const { w, t } = await wsWorld('ws-lc-freeze');
    dockLedger(w, t);
    // (the token landed before the rung: its moment is the landing's, and nothing of it is still in the air)
    toBench(w, t, 0);
    expect(until(t, w, () => loc(w, TOKENS[0]!).at === 'rest', 120)).toBe(true);
    t.run(2);
    expect(flagged(w, 0)).toBe(true);
    w.dispatch({ type: 'press', id: 'button' });
    t.run(1);
    expect(w.bracketed).toBe(true);
    let rung = 0;
    while (w.bracketed && rung < 2000) {
      t.run(1);
      rung++;
      // (the view's flag holds still while the rung plays)
      expect(flagged(w, 0)).toBe(true);
    }
    expect(rung).toBeGreaterThan(CHECK);
    // the moment resumes where it was: still up just after the rung, down within one moment
    expect(flagged(w, 0)).toBe(true);
    expect(until(t, w, () => !flagged(w, 0), CHECK)).toBe(true);
    w.dispose();
  }, 60_000);

  test('Snapshot: the visit remembers none of the new fields (the layout of loose parts is not saved, § E10)', async () => {
    const { w, t } = await wsWorld('ws-lc-saved');
    const before = w.saved() as unknown as Record<string, unknown>;
    dockLedger(w, t);
    toBounced(w, t, 0);
    w.dispatch({ type: 'turn', id: W.handwheel, value: 1 });
    t.run(2);
    const after = w.saved() as unknown as Record<string, unknown>;
    // nothing of the machine or the fixture is in it
    expect(JSON.stringify(after)).not.toMatch(/ledger|workstation|carriage|flagged|bounced|ws-/);
    // and nothing in it changed but the stations the visitor has used (the Button's record of discoveries, § B3): the
    // crate docked, a token bounced and the carriage turned left the snapshot as it was
    const { used: _u0, ...b } = before;
    const { used: _u1, ...a } = after;
    expect(a).toEqual(b);
    void CARRIAGE;
    w.dispose();
  }, 60_000);

  test('the Button\'s bracket (fix round 1, item 7): a rung in the middle of a run freezes it; the run resumes and finishes; the rung leaves the stack as it was; one pull takes the lever back', async () => {
    const { w, t } = await wsWorld('ws-lc-button');
    dockLedger(w, t);
    const was = TOKENS.map((id) => loc(w, id));
    lever(w, t, 0);
    t.run(steps(0.4));
    expect(ws(w).run).not.toBeNull();
    const stack = w.undoStack().map((x) => x.id);
    const durable = JSON.stringify(w.durable());
    w.dispatch({ type: 'press', id: 'button' });
    t.run(1);
    expect(w.bracketed).toBe(true);
    let rung = 0;
    while (w.bracketed && rung < 2000) {
      const ev = t.run(1);
      rung++;
      expect(ev.some((e) => e.type === 'workstation.beat'), 'no beat while the rung plays').toBe(false);
    }
    expect(rung).toBeGreaterThan(10);
    expect(JSON.stringify(w.durable())).toBe(durable);
    expect(w.undoStack().map((x) => x.id)).toEqual(stack);
    expect(ws(w).run).not.toBeNull();
    // the run resumes and finishes; no cup ever holds two
    for (let k = 0; k < 900 && ws(w).run !== null; k++) {
      t.run(1);
      const cups = TOKENS.map((_, i) => cupOf(w, i)).filter((c) => c !== null).map((c) => `${c!.month}-${c!.rank}`);
      expect(new Set(cups).size).toBe(cups.length);
    }
    expect(ws(w).run).toBeNull();
    expect(isRight(w)).toBe(true);
    // one pull: the board as it was before the lever
    w.dispatch({ type: 'undo' });
    t.run(2);
    TOKENS.forEach((id, i) => expect(loc(w, id)).toEqual(was[i]));
    w.dispose();
  }, 60_000);
});

void ({} as Tape);
void ({} as Id);
void bouncedPoint;
