// Plan L4, stage 2 (2026-12-01): the workstation against the belt, Fetch's tape behind it, as the real layout of
// `withWorkstation`. Its acceptance line, but for the twenty rounds and the soaks (workstation-belt-rounds.test.ts,
// workstation-soak.test.ts): the layout (M1 to M4, M8 on paper), eject handing the crate back on the collar and what the
// chuck does not take (M6), the funnel's rejects (M7), durable places after a reset and after an undo of a carry (M8),
// and the plan's Lifecycle: the dock's one writer, its new guard (a crate docks only by a visitor's placing of it), and
// the failure modes (an illegal transition, a repeat call, a stale result, an interrupted run).
import { describe, expect, test } from 'vitest';
import { BENCH, FULL_BENCH, tape } from './line-helpers.ts';
import { wsWorld, ws, fx, loc, placeOf, until, placeAt, dockLedger, toBench, press, lever, W, CRATE, TOKENS, IDS, WS_SCENE } from './workstation-helpers.ts';
import { betweenMachineAndVisitor, inABody, nearestBody, onBelt, MACHINE } from './workstation-belt-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { AT, bench, withWorkstation, workPlaces, PHONE, STACK, UNDO_BACK, LEDGER_FIXTURE_SPEC } from '../../src/workshop/sim/scenes/bench.ts';
import { canRunLap, fetchReach, fetchStand, FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { lanePath } from '../../src/workshop/sim/path.ts';
import { ledgerFixture } from '../../src/workshop/sim/machines/ledger-fixture.ts';
import { WORKSTATION_IDS } from '../../src/workshop/sim/machines/workstation.ts';
import { steps } from '../../src/workshop/sim/clock.ts';
import { yawOf } from '../../src/workshop/sim/math.ts';
import type { FixtureFactory } from '../../src/workshop/sim/machines/shared/fixture.ts';
import type { MachineUnit, SimContext } from '../../src/workshop/sim/context.ts';
import type { SceneDesc, UnitFactory } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, Location, SimEvent } from '../../src/workshop/sim/types.ts';

const S = WORKSTATION_IDS.slip;
const slips = (ev: readonly SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { type: 'card' }> => e.type === 'card' && e.by === W.unit).map((e) => e.content);
const top = (w: World) => w.undoStack().at(-1);
const CREW = withWorkstation(FULL_BENCH);
const FETCH_R = (() => {
  const h = CREW.parts.find((p) => p.id === 'fetch')!.half!;
  return Math.hypot(h[0], h[2]);
})();
/** The large crate's half height: an ejected ledger crate's middle stands this far over the collar. */
const L_HALF = 0.4;
/** Standing on the collar's top, waiting (plan L4, M6). */
const onCollar = (w: World, id: Id = CRATE, within = 0.05): boolean => {
  const p = w.motion(id)!.pose.p;
  return w.mode(id) === 'free' && Math.hypot(p[0] - W.collar[0], p[2] - W.collar[2]) < within && Math.abs(p[1] - (W.collar[1] + L_HALF)) < 0.03;
};
/** A durable place that is nowhere a machine or the belt puts things: a part at rest there is clear of every fixed body and off the belt. */
function clearPlace(scene: SceneDesc, w: World, id: Id): string | null {
  const l: Location = loc(w, id);
  if (l.at !== 'rest') return null;
  const half = w.halfExtents(id)!;
  const body = inABody(scene, l.pose.p, half, yawOf(l.pose.q));
  if (body) return `${id} rests inside ${body} at ${l.pose.p.map((x) => x.toFixed(2)).join(', ')}`;
  if (onBelt(l.pose.p[0], l.pose.p[2], Math.min(half[0], half[2])) && l.pose.p[1] < 1.2) return `${id} rests on the belt at ${l.pose.p.map((x) => x.toFixed(2)).join(', ')}`;
  return null;
}

/** The scene with the workstation's unit captured (its `accept` called directly by the guard's test). */
function captured(): { scene: SceneDesc; unit: () => MachineUnit } {
  let u: MachineUnit | null = null;
  const make: FixtureFactory = ledgerFixture(LEDGER_FIXTURE_SPEC);
  const s = withWorkstation(BENCH, [make]);
  const units: UnitFactory[] = (s.units ?? []).map((mk) => (ctx: SimContext) => {
    const x = mk(ctx);
    if (x.id === W.unit) u = x as MachineUnit;
    return x;
  });
  return { scene: { ...s, units }, unit: () => u! };
}

/** Dock the ledger, eject it: it stands on the collar. */
function dockAndEject(w: World, t: ReturnType<typeof tape>): void {
  dockLedger(w, t);
  press(w, t, W.eject, 1);
  expect(ws(w).crate).toBeNull();
  expect(until(t, w, () => onCollar(w), 120), 'the ejected crate stands on the collar').toBe(true);
}

describe('plan L4: the layout (with the switch on)', () => {
  test('the scene: the machine against the belt, the lever 0.28 back, the phone and the stack at their places, no opening stand; the default bench\'s places are AT\'s', () => {
    const s = WS_SCENE;
    const st = (id: string) => s.statics.find((x) => x.id === id)!;
    expect(st('undo').pose.p).toEqual([AT.undo.c[0], AT.undo.c[1], AT.undo.c[2] - UNDO_BACK]);
    expect(st('phone').pose.p).toEqual([PHONE.at[0], AT.phone.c[1], PHONE.at[1]]);
    expect(CREW.runner.rounds!.stack).toEqual(STACK.at);
    expect(s.openingStand).toBeUndefined();
    // the machine's base: its front 0.02 behind the belt's far rail, its right end clear of the striker
    expect(MACHINE.front).toBeCloseTo(3.36, 5);
    expect(MACHINE.back).toBeCloseTo(1.92, 5);
    // (the belt's off-back row reads the default lane's left end: the workstation's tape starts where it does)
    expect(workPlaces().lane.points[0]).toEqual(AT.lane.points[0]);
    // the default bench is untouched: its lever, phone, stack, tape
    const b = (id: string) => bench.statics.find((x) => x.id === id)!;
    expect(b('undo').pose.p).toEqual(AT.undo.c);
    expect(b('phone').pose.p).toEqual(AT.phone.c);
    expect(bench.runner.lane.points).toEqual(AT.lane.points);
  });

  test('M1: the machine\'s bodies stand clear of every other fixed body (the belt, the striker, the lever)', () => {
    const ws = CREW.statics.filter((x) => x.id.startsWith('ws-'));
    const rest = { ...CREW, statics: CREW.statics.filter((x) => !x.id.startsWith('ws-')) };
    for (const b of ws) {
      if (b.shape.type !== 'box') continue;
      expect(inABody(rest, b.pose.p, b.shape.half, yawOf(b.pose.q)), b.id).toBeNull();
    }
    // the gap behind it (lever's front to the machine's back) is Fetch's width at least
    const leverFront = workPlaces().undo.c[2] + workPlaces().undo.half[2];
    expect(MACHINE.back - leverFront).toBeGreaterThanOrEqual(2 * 0.69);
  });

  test('M2: along every run of his tape Fetch\'s footprint is clear of every fixed body (but its last 0.3, by the platen\'s plinth, as on the default bench), and never between the machine and the visitor; every place he handles is in his reach', () => {
    for (const scene of [FULL_BENCH, CREW]) {
      const path = lanePath(scene.runner.lane.points, FETCH_TUNING.cornerRadius * (scene.crewScale ?? 1));
      let worst = { s: 0, id: '', d: Infinity };
      for (let s = 0; s <= path.length - 0.3; s += 0.02) {
        const [x, z] = path.at(s);
        const n = nearestBody(scene, x, z);
        if (n.d < worst.d) worst = { s, id: n.id, d: n.d };
        if (scene === CREW) expect(betweenMachineAndVisitor(x, z, FETCH_R, FETCH_R), `(${x.toFixed(2)}, ${z.toFixed(2)})`).toBe(false);
      }
      expect(worst.d, `${scene.id}: ${worst.id} at s ${worst.s.toFixed(2)}`).toBeGreaterThanOrEqual(0.69 - 0.005);
      expect(canRunLap(scene)).toEqual({ ok: true });
    }
    // every stand within his reach (1.10) of what he handles there
    const R = fetchReach(CREW);
    const lap = CREW.runner.attract!;
    const feed = CREW.mouths!.find((m) => m.id === 'belt')!.drop;
    for (const [what, x, z] of [['stack', STACK.at[0], STACK.at[1]], ['phone', lap.phone[0], lap.phone[2]], ['feed', feed[0], feed[2]], ['pad', AT.pad[0], AT.pad[1]]] as const) {
      expect(fetchStand(CREW, what, x, z).d, what).toBeLessThanOrEqual(R);
    }
    // the dock throws him back onto his tape: every place there clear of every body by his footprint
    for (const [x, z] of workPlaces().home) expect(nearestBody(CREW, x, z).d, `home (${x}, ${z})`).toBeGreaterThanOrEqual(0.69 - 0.005);
  });

  test('M3, M8 on paper: every crate starts where it is clear of every body and off the belt, out of Fetch\'s way; crate-4\'s start too; what the funnel does not take is set down clear, off the belt, out of his lane', () => {
    const lane = lanePath(CREW.runner.lane.points, FETCH_TUNING.cornerRadius * (CREW.crewScale ?? 1));
    const offLane = (x: number, z: number, h: number): number => {
      let d = Infinity;
      for (let s = 0; s <= lane.length; s += 0.02) {
        const [px, pz] = lane.at(s);
        d = Math.min(d, Math.max(0, Math.max(Math.abs(x - px), Math.abs(z - pz)) - h));
      }
      return d;
    };
    for (const p of CREW.parts) {
      if (p.kind !== 'crate' || p.shipped || p.pose.p[1] < 0) continue;
      const half = [0.225, 0.225, 0.225];
      expect(inABody(CREW, p.pose.p, half, yawOf(p.pose.q)), p.id).toBeNull();
      expect(onBelt(p.pose.p[0], p.pose.p[2], 0.225), p.id).toBe(false);
    }
    // the stack's two and t-components' crate are out of his footprint; crate-4 starts in his hands, its durable place clear
    for (const [id, x, z] of [['crate-3', workPlaces().firstCrate[0], workPlaces().firstCrate[2]], ['crate-4', workPlaces().looseCrate[0], workPlaces().looseCrate[2]], ['funnel out', W.funnel.out[0], W.funnel.out[2]]] as const) {
      expect(offLane(x, z, 0.225), id).toBeGreaterThanOrEqual(FETCH_R - 0.005);
      expect(inABody(CREW, [x, 0.226, z], [0.225, 0.225, 0.225]), id).toBeNull();
      expect(onBelt(x, z, 0.225), id).toBe(false);
    }
    // Patch crosses the belt only left of the machine
    expect(workPlaces().crossTo).toBeLessThan(MACHINE.minX - 0.3);
  });
});

describe('plan L4, M6: eject hands the crate back on the collar', () => {
  test('eject leaves the crate at rest on the collar, not docked, and it does not dock again by itself however long it stands; taken and set back, it docks', async () => {
    const { w, t } = await wsWorld('ws-l4-eject');
    dockLedger(w, t);
    press(w, t, W.eject, 1);
    const tx = top(w)!;
    expect(tx.subject).toBe(W.eject);
    const ev = t.run(steps(30));
    expect(onCollar(w)).toBe(true);
    expect(ws(w).crate).toBeNull();
    expect(ev.some((e) => e.type === 'workstation.docked')).toBe(false);
    // its place is the press's, standing on the collar
    const l = loc(w, CRATE);
    expect(l.at).toBe('rest');
    expect(w.writer(CRATE, 'location')).toBe(tx.id);
    // taken, and set back on the collar: it docks, under that placing
    placeAt(w, t, CRATE, W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === CRATE, 120)).toBe(true);
    expect(top(w)!.subject).toBe(CRATE);
    expect(w.writer(CRATE, 'location')).toBe(top(w)!.id);
    w.dispose();
  }, 60_000);

  test('one pull of UNDO after an eject: docked again, its fixture out, its tokens where they were; undo of a docking puts the crate where it was before (the collar), and it waits there', async () => {
    const { w, t } = await wsWorld('ws-l4-undo');
    dockLedger(w, t);
    const was = TOKENS.map((id) => loc(w, id));
    dockAndEject(w, t);
    w.dispatch({ type: 'undo' });
    t.run(4);
    expect(ws(w).crate).toBe(CRATE);
    expect(w.mode(CRATE)).toBe('machine');
    expect(fx(w)).not.toBeNull();
    TOKENS.forEach((id, i) => expect(loc(w, id)).toEqual(was[i]));
    // eject again; set it back by hand (a docking); undo that docking: back on the collar, as the eject left it
    press(w, t, W.eject, 1);
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    const ejected = loc(w, CRATE);
    placeAt(w, t, CRATE, W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === CRATE, 120)).toBe(true);
    t.run(steps(4));
    w.dispatch({ type: 'undo' });
    t.run(30);
    expect(ws(w).crate).toBeNull();
    expect(loc(w, CRATE)).toEqual(ejected);
    const ev = t.run(steps(10));
    expect(ev.some((e) => e.type === 'workstation.docked')).toBe(false);
    expect(onCollar(w)).toBe(true);
    w.dispose();
  }, 90_000);

  // (fix round 1, R5: by tap-then-tap the world puts the second crate at the collar's drop point, inside the first; the
  // machine lifts it out to the reject place in the next step, and stands the waiting one back where its place says)
  test('R5: a second crate set by tap-then-tap on a waiting crate is refused by name and set down at the reject place; the waiting one does not move; nothing on the belt or his tape', async () => {
    const { w, t } = await wsWorld('ws-l4-second');
    dockAndEject(w, t);
    t.run(steps(2));
    const waited = loc(w, CRATE);
    for (const id of ['crate-3', 'crate-4']) {
      const n = t.events.length;
      placeAt(w, t, id, W.chuck, 1);
      t.run(steps(3));
      const ev = t.events.slice(n).map((x) => x.e);
      expect(slips(ev), id).toContain(S.oneAtATime);
      expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.aside', part: id, where: 'chuck', wanted: S.oneAtATime }));
      expect(ws(w).crate).toBeNull();
      const p = w.motion(id)!.pose.p;
      expect(Math.hypot(p[0] - W.funnel.out[0], p[2] - W.funnel.out[2]), `${id} at the reject place`).toBeLessThan(0.3);
      expect(clearPlace(WS_SCENE, w, id)).toBeNull();
      expect(w.writer(id, 'location')).toBe(top(w)!.id);
      // the waiting one: where it was, not moved, its place not written
      expect(onCollar(w)).toBe(true);
      expect(loc(w, CRATE)).toEqual(waited);
      // and one pull takes the placing back: the crate where it was before
      w.dispatch({ type: 'undo' });
      t.run(30);
    }
    expect(onCollar(w)).toBe(true);
    expect(ws(w).crate).toBeNull();
    w.dispose();
  }, 90_000);

  test('R5: a second crate set by tap-then-tap while one is docked goes to the reject place too; a crate the chuck does not take, set on an EMPTY chuck, stays where it was put', async () => {
    const { w, t } = await wsWorld('ws-l4-second-docked');
    dockLedger(w, t);
    const n = t.events.length;
    placeAt(w, t, 'crate-3', W.chuck, 1);
    t.run(steps(3));
    const ev = t.events.slice(n).map((x) => x.e);
    expect(slips(ev)).toContain(S.oneAtATime);
    const p = w.motion('crate-3')!.pose.p;
    expect(Math.hypot(p[0] - W.funnel.out[0], p[2] - W.funnel.out[2])).toBeLessThan(0.3);
    expect(ws(w).crate).toBe(CRATE);
    expect(w.mode(CRATE)).toBe('machine');
    // eject, take the ledger's crate off, and set crate-4 (no fixture) on the empty chuck: it stays there, with its slip
    press(w, t, W.eject, 1);
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    placeAt(w, t, CRATE, [-4.2, 0, 1.4], steps(2));
    const m = t.events.length;
    placeAt(w, t, 'crate-4', W.chuck, steps(2));
    const ev2 = t.events.slice(m).map((x) => x.e);
    expect(slips(ev2)).toContain(S.noFixture);
    expect(ev2.some((e) => e.type === 'workstation.aside')).toBe(false);
    const q = w.motion('crate-4')!.pose.p;
    expect(Math.hypot(q[0] - W.collar[0], q[2] - W.collar[2])).toBeLessThan(0.05);
    w.dispose();
  }, 90_000);

  test('R3, the hand-over (kept on purpose): a crate let go over the collar with another action begun before it rests is not docked; it waits there, silently; the hand takes it, and setting it down again docks it', async () => {
    const { w, t } = await wsWorld('ws-l4-handover');
    w.dispatch({ type: 'grab', id: CRATE, grip: w.motion(CRATE)!.pose.p });
    t.run(1);
    const over: [number, number, number] = [W.collar[0], W.collar[1] + 0.4 + 0.25, W.collar[2]];
    for (let i = 0; i < 90; i++) {
      w.dispatch({ type: 'carry', target: over });
      t.run(1);
    }
    w.dispatch({ type: 'release', velocity: [0, 0, 0] });
    t.run(1);
    // the next action, before the crate rests: the handwheel
    const n = t.events.length;
    w.dispatch({ type: 'press', id: W.handwheel });
    t.run(steps(3));
    const ev = t.events.slice(n).map((x) => x.e);
    expect(ws(w).crate).toBeNull();
    expect(onCollar(w, CRATE, 0.15)).toBe(true);
    expect(top(w)!.subject).toBe(W.handwheel);
    expect(w.writer(CRATE, 'location')).toBe(top(w)!.id);
    expect(slips(ev)).toEqual([]);
    expect(t.run(steps(5)).some((e) => e.type === 'workstation.docked')).toBe(false);
    // the hand takes it, and sets it down there again: it docks, under that placing
    placeAt(w, t, CRATE, W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === CRATE, 120)).toBe(true);
    expect(top(w)!.subject).toBe(CRATE);
    w.dispose();
  }, 60_000);

  test('reset with a crate waiting: everything as the visit began (the ledger\'s crate on the stack), nothing docked', async () => {
    const { w, t } = await wsWorld('ws-l4-reset');
    const start = loc(w, CRATE);
    dockAndEject(w, t);
    w.dispatch({ type: 'reset' });
    t.run(steps(2));
    expect(ws(w).crate).toBeNull();
    expect(loc(w, CRATE)).toEqual(start);
    expect(t.run(steps(5)).some((e) => e.type === 'workstation.docked')).toBe(false);
    w.dispose();
  }, 60_000);

  test('eject during a run, and during a token\'s homing moment: the crate on the collar, every token in it', async () => {
    const { w, t } = await wsWorld('ws-l4-eject-run');
    dockLedger(w, t);
    lever(w, t, 0);
    t.run(steps(0.5));
    expect(ws(w).run).not.toBeNull();
    press(w, t, W.eject, 1);
    expect(ws(w).run).toBeNull();
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    for (const id of TOKENS) expect(w.mode(id)).toBe('gone');
    // docked again by hand (its first deal does not run again: a dock that is not the first deals nothing new)
    placeAt(w, t, CRATE, W.chuck, 1);
    expect(until(t, w, () => ws(w).crate === CRATE, 120)).toBe(true);
    t.run(steps(3));
    // a token on the bench, at rest, inside its moment before it comes home: eject now
    toBench(w, t, 2);
    expect(until(t, w, () => loc(w, TOKENS[2]!).at === 'rest', 120)).toBe(true);
    expect(fx(w)!.payments[2]!.place).toBe('loose');
    press(w, t, W.eject, 1);
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    expect(placeOf(loc(w, TOKENS[2]!))).toEqual({ at: 'stock' });
    for (const id of TOKENS) expect(w.mode(id)).toBe('gone');
    w.dispose();
  }, 90_000);
});

describe('plan L4, M7: what the funnel does not take', () => {
  test('is set down at its place: seen, clear of every body, off the belt, out of Fetch\'s lane, and a hand picks it up (fix round R4: a LARGE crate, which overlaps no crate\'s start there)', async () => {
    // on paper: the large crate's footprint at the reject place against every crate's start
    const L = 0.4;
    for (const p of WS_SCENE.parts) {
      if (p.kind !== 'crate' || p.pose.p[1] < 0 || p.id === CRATE) continue;
      const h = 0.225 * 1.15; // (a small crate's half, turned a little)
      expect(Math.abs(p.pose.p[0] - W.funnel.out[0]) >= L + h || Math.abs(p.pose.p[2] - W.funnel.out[2]) >= L + h, `${p.id} at ${p.pose.p}`).toBe(true);
    }
    expect(inABody(WS_SCENE, [W.funnel.out[0], L + 0.01, W.funnel.out[2]], [L, L, L]), 'a body at the reject place').toBeNull();
    const { w, t } = await wsWorld('ws-l4-funnel');
    const start3 = w.motion('crate-3')!.pose.p;
    const n = t.events.length;
    placeAt(w, t, CRATE, W.funnelMouth, 60);
    const ev = t.events.slice(n).map((x) => x.e);
    expect(slips(ev)).toContain(S.notWanted);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'workstation.aside', part: CRATE, where: 'funnel' }));
    const p = w.motion(CRATE)!.pose.p;
    expect(Math.hypot(p[0] - W.funnel.out[0], p[2] - W.funnel.out[2])).toBeLessThan(0.3);
    expect(clearPlace(WS_SCENE, w, CRATE)).toBeNull();
    // t-components' crate, at its start beside it, is not moved
    const q3 = w.motion('crate-3')!.pose.p;
    expect(Math.hypot(q3[0] - start3[0], q3[2] - start3[2])).toBeLessThan(0.01);
    w.dispatch({ type: 'grab', id: CRATE, grip: p });
    t.run(2);
    expect(w.holding()?.id).toBe(CRATE);
    w.dispose();
  }, 60_000);
});

describe('plan L4, the Lifecycle: the dock\'s one writer and its new guard', () => {
  test('the guard (fails without it): a crate at rest in the chuck docks only by a visitor\'s placing of it, never by the eject\'s rest, the system, or another action\'s transaction', async () => {
    const c = captured();
    const { w, t } = await wsWorld('ws-l4-guard', c.scene);
    dockAndEject(w, t);
    const press0 = top(w)!;
    expect(press0.kind).toBe('press');
    // offered again under the press (the eject's own rest), as the system, under another part's placing: none docks
    expect(c.unit().accept(w.part(CRATE)!, press0.id, W.chuck)).toEqual({ ok: true });
    expect(c.unit().accept(w.part(CRATE)!, 'system', W.chuck)).toEqual({ ok: true });
    expect(c.unit().accept(w.part(CRATE)!, 'crew', W.chuck)).toEqual({ ok: true });
    placeAt(w, t, 'crate-4', [-4.2, 0, 1.4], 30);
    const other = top(w)!;
    expect(other.subject).toBe('crate-4');
    expect(c.unit().accept(w.part(CRATE)!, other.id, W.chuck)).toEqual({ ok: true });
    t.run(steps(2));
    expect(ws(w).crate).toBeNull();
    expect(onCollar(w)).toBe(true);
    w.dispose();
  }, 60_000);

  test('eject twice: the second is refused by name; eject, undo, eject again: back on the collar each time', async () => {
    const { w, t } = await wsWorld('ws-l4-twice');
    dockAndEject(w, t);
    const n = w.undoStack().length;
    w.dispatch({ type: 'press', id: W.eject });
    expect(slips(t.run(1))).toEqual([S.empty]);
    expect(w.undoStack()).toHaveLength(n);
    expect(onCollar(w)).toBe(true);
    w.dispatch({ type: 'undo' });
    t.run(4);
    expect(ws(w).crate).toBe(CRATE);
    press(w, t, W.eject, 1);
    expect(ws(w).crate).toBeNull();
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    expect(t.run(steps(5)).some((e) => e.type === 'workstation.docked')).toBe(false);
    w.dispose();
  }, 60_000);

  test('a grab of the waiting crate in the step of an undo of the eject (either order): no stale state; let go off the collar it is not docked, set on it it docks', async () => {
    for (const order of ['grab-first', 'undo-first'] as const) {
      const { w, t } = await wsWorld(`ws-l4-race-${order}`);
      dockAndEject(w, t);
      const grab = () => w.dispatch({ type: 'grab', id: CRATE, grip: w.motion(CRATE)!.pose.p });
      if (order === 'grab-first') {
        grab();
        w.dispatch({ type: 'undo' });
      } else {
        w.dispatch({ type: 'undo' });
        grab();
      }
      t.run(2);
      // its place is the chuck again (the undo's); either the machine has it, seated, its fixture out (the hand found
      // nothing to take), or the hand has it and the machine waits for the hand (the dock as its place says; § "Dock")
      expect(ws(w).crate).toBe(CRATE);
      const held = w.holding()?.id === CRATE;
      expect(held, order).toBe(order === 'grab-first');
      if (!held) {
        expect(w.mode(CRATE)).toBe('machine');
        expect(fx(w)).not.toBeNull();
      }
      if (held) {
        // the fixture is not out while its crate is in a hand
        expect(fx(w)).toBeNull();
        // let go on the open bench: its place is where it lands; the dock is empty
        w.dispatch({ type: 'place', at: [-4.2, 0, 1.4] });
        t.run(steps(2));
        expect(ws(w).crate).toBeNull();
        expect(loc(w, CRATE).at).toBe('rest');
        expect(fx(w)).toBeNull();
        // and set on the collar, it docks
        placeAt(w, t, CRATE, W.chuck, 1);
        expect(until(t, w, () => ws(w).crate === CRATE, 120), order).toBe(true);
      }
      w.dispose();
    }
  }, 120_000);

  test('a Button rung while a crate waits: it waits on, not docked; the stack as it was', async () => {
    const { w, t } = await wsWorld('ws-l4-rung');
    dockAndEject(w, t);
    const stack = w.undoStack().map((x) => x.id);
    w.dispatch({ type: 'press', id: 'button' });
    t.run(1);
    expect(w.bracketed).toBe(true);
    for (let k = 0; k < 3000 && w.bracketed; k++) t.run(1);
    expect(w.bracketed).toBe(false);
    t.run(steps(3));
    expect(ws(w).crate).toBeNull();
    expect(onCollar(w)).toBe(true);
    expect(w.undoStack().map((x) => x.id).slice(0, stack.length)).toEqual(stack);
    w.dispose();
  }, 90_000);

  test('a reload is not in question: nothing of the machine is saved (§ E10), a crate waiting included', async () => {
    const { w, t } = await wsWorld('ws-l4-saved');
    dockAndEject(w, t);
    expect(JSON.stringify(w.saved())).not.toMatch(/ledger|workstation|carriage|flagged|bounced|ws-/);
    w.dispose();
  }, 60_000);
});

describe('fix round 1, R7: a crate left waiting on the collar, the crew running', () => {
  test('90 s in play mode: where it ends, who moved it; never lost, never on the belt unless the crew put it there', async () => {
    const { w, t } = await wsWorld('ws-l4-r7', CREW);
    dockAndEject(w, t);
    const from = loc(w, CRATE);
    const movers: string[] = [];
    let lost = 0;
    let onBeltBy: string | null = null;
    let lastCause = '';
    for (let i = 0; i < steps(90); i++) {
      for (const e of t.run(1)) {
        if (e.type === 'effect' && e.effect.target === CRATE && e.effect.field === 'location') {
          lastCause = String(e.effect.cause);
          movers.push(`${(w.step / 60).toFixed(1)} s: location by ${e.effect.cause} -> ${(e.effect.after as Location).at}`);
        }
        if (e.type === 'revert.sweep' && e.part === CRATE) movers.push(`${(w.step / 60).toFixed(1)} s: Revert sweeps it`);
        if (e.type === 'crew.state' && e.id === 'fetch' && w.crew('fetch')?.carrying === CRATE) movers.push(`${(w.step / 60).toFixed(1)} s: Fetch ${e.state} with it`);
      }
      const m = w.motion(CRATE);
      if (!m || (w.mode(CRATE) === 'gone' && loc(w, CRATE).at !== 'shipped')) lost++;
      if (m && w.mode(CRATE) === 'free' && onBelt(m.pose.p[0], m.pose.p[2]) && m.pose.p[1] < 1.2 && onBeltBy === null) onBeltBy = lastCause;
    }
    const end = loc(w, CRATE);
    const p = w.motion(CRATE)?.pose.p;
    process.stderr.write(`\nR7 a crate waiting 90 s with the crew: from ${JSON.stringify(from.at === 'rest' ? from.pose.p : from)}; end ${end.at} ${p?.map((v) => v.toFixed(2)).join(', ')} mode ${w.mode(CRATE)}, docked ${ws(w).crate}; movers ${JSON.stringify(movers.slice(0, 12))}; on the belt by ${onBeltBy}\n`);
    expect(lost, 'steps it was out of the world without being shipped').toBe(0);
    // (measured: with Fetch fed from the pad he is never dry, so Revert's heal never starts; nobody comes for it in 90 s)
    expect(onCollar(w), 'still waiting on the collar').toBe(true);
    expect(movers.some((x) => x.includes('Revert') || x.includes('Fetch'))).toBe(false);
    expect(onBeltBy === null || onBeltBy === 'crew' || onBeltBy === 'system', `on the belt by ${onBeltBy}`).toBe(true);
    expect(ws(w).crate).toBeNull();
    w.dispose();
  }, 300_000);

  // (review of round 2, item 2) The DRY case: the hand moves whatever lands on the chute's pad away, so Fetch has nothing he
  // may carry and the bench runs dry. Then the crate waiting on the collar does not stay: after standing still a long while
  // (measured: about 77 s) it goes from free on the collar straight to the chute, written by the system as shipped, with no
  // `revert.sweep` event, lands on the pad, and Fetch carries it round from then on. The writer: Revert's dry-bench heal for
  // a stray it has no stand to sweep from ("up on a machine's top"), crew/revert.ts `outOfReach` (the `ctx.putAway(id,
  // { at: 'shipped' })` and `ctx.toChute(id, 'system')` at :1168-1169, after Fetch dry `heal.after` and the stray still
  // `heal.stir` more; a pile, as a crate up on a machine is, only after `heal.pile`). Crew code and the owner's decision:
  // pinned here, not changed.
  test('90 s in play mode with the bench run dry: it leaves the collar only after standing still 60 s at least, by the chute; never lost, never left on the belt', async () => {
    const { w, t } = await wsWorld('ws-l4-r7', CREW);
    const pad = CREW.runner.rounds!.pad!;
    let k = 0;
    const hand = (): void => {
      if (w.holding()) return;
      for (const p of w.parts()) {
        const m = w.motion(p.id)!;
        if (p.kind !== 'crate' || p.id === CRATE || m.mode !== 'free' || m.awake) continue;
        if (Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
        w.dispatch({ type: 'grab', id: p.id, grip: m.pose.p });
        t.run(1);
        w.dispatch({ type: 'place', at: [5.2 - 0.6 * (k % 3), 0, 2.0 + 0.6 * (Math.floor(k / 3) % 2)] });
        k++;
        t.run(2);
        return;
      }
    };
    // docked, then ejected at about 10 s
    dockLedger(w, t);
    while (w.step < steps(10)) {
      t.run(1);
      hand();
    }
    press(w, t, W.eject, 1);
    expect(until(t, w, () => onCollar(w), 120)).toBe(true);
    let stillSince = w.step;
    let leftAfter: number | null = null;
    let leftBy = '';
    let sweeps = 0;
    let lost = 0;
    let restOnBelt = 0;
    for (let i = 0; w.step < steps(100) && i < steps(120); i++) {
      for (const e of t.run(1)) {
        if (e.type === 'revert.sweep' && e.part === CRATE) sweeps++;
        if (e.type === 'effect' && e.effect.target === CRATE && e.effect.field === 'location' && leftAfter === null && (e.effect.after as Location).at !== 'rest') {
          leftAfter = (w.step - stillSince) / 60;
          leftBy = `${e.effect.cause} -> ${(e.effect.after as Location).at}`;
        }
      }
      if (leftAfter === null && !onCollar(w)) stillSince = w.step; // (moved on the collar: the stillness starts again)
      hand();
      const m = w.motion(CRATE);
      if (!m || (w.mode(CRATE) === 'gone' && loc(w, CRATE).at !== 'shipped')) lost++;
      if (m && w.mode(CRATE) === 'free' && !m.awake && onBelt(m.pose.p[0], m.pose.p[2]) && m.pose.p[1] < 1.2) restOnBelt++;
    }
    const end = loc(w, CRATE);
    const p = w.motion(CRATE)?.pose.p;
    process.stderr.write(`R7 dry: left the collar after ${(leftAfter as number | null)?.toFixed(1)} s still (${leftBy}), sweeps ${sweeps}; at 100 s ${end.at} mode ${w.mode(CRATE)} ${p?.map((v) => v.toFixed(2)).join(', ')}\n`);
    expect(leftAfter, 'it leaves the collar (the dry bench\'s heal)').not.toBeNull();
    expect(leftAfter!, 'only after standing still a minute at least').toBeGreaterThanOrEqual(60);
    expect(leftBy).toBe('system -> shipped');
    expect(sweeps, 'not by a sweep: by the chute where it lies').toBe(0);
    expect(lost, 'steps it was out of the world without being shipped').toBe(0);
    expect(restOnBelt, 'steps it lay still on the belt').toBe(0);
    expect(ws(w).crate).toBeNull();
    // where it is at the end: back in the world, off the machine (on the pad, in Fetch's hands, or riding his round)
    expect(onCollar(w)).toBe(false);
    // (measured, seed ws-l4-r7: at 100 s at rest on the stack, (0.30, 0.40, 0.18), set there on his round)
    expect(end.at).toBe('rest');
    expect(p && Math.hypot(p[0] - CREW.runner.rounds!.stack[0], p[2] - CREW.runner.rounds!.stack[1]), 'on the stack').toBeLessThan(CREW.runner.rounds!.stackRadius);
    w.dispose();
  }, 300_000);
});

describe('plan L4, M8: durable places come home clear (the crew on their rounds)', () => {
  test('after an undo of each of five carries taken from Fetch\'s hands, and after a reset: every crate\'s durable place is clear of every fixed body and off the belt', async () => {
    const { w, t } = await wsWorld('ws-l4-m8', CREW);
    startPlay(w);
    const crates = [...w.parts()].filter((p) => p.kind === 'crate').map((p) => p.id);
    const check = (when: string): void => {
      for (const id of crates) expect(clearPlace(CREW, w, id), when).toBeNull();
    };
    check('at the start');
    let undone = 0;
    for (let k = 0; k < steps(240) && undone < 5; k++) {
      t.run(1);
      const c = w.crew('fetch')?.carrying ?? null;
      if (!c || w.mode(c) !== 'crew') continue;
      // the visitor takes it out of his hands, lets go of it on the open bench, and pulls the lever
      w.dispatch({ type: 'grab', id: c, grip: w.motion(c)!.pose.p });
      t.run(1);
      if (w.holding()?.id !== c) continue;
      w.dispatch({ type: 'place', at: [-4.2, 0, 1.45] });
      t.run(steps(2));
      w.dispatch({ type: 'undo' });
      w.dispatch({ type: 'undo' });
      t.run(steps(3));
      undone++;
      check(`after the undo of carry ${undone} (${c})`);
    }
    expect(undone).toBe(5);
    w.dispatch({ type: 'reset' });
    t.run(steps(3));
    check('after a reset');
    // crate-4's start is its durable place while he carries it: where a reset puts it if he does not
    expect(clearPlace(CREW, w, 'crate-4')).toBeNull();
    w.dispose();
  }, 300_000);
});

void IDS;
