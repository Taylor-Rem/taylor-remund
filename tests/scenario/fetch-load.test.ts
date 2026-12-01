// Plan L5, fix round 1 (review 5, item 1): what rests ON the crate in Fetch's hands is his load, never something to lift
// over. Before the fix, a crate a visitor set on the one he carried overlapped it across with its bottom a hair under its
// top, so his lift chased it for ever: the carried crate rose 6 units a second (y 34 after six seconds), the set-down
// stretched from 0.9 s to 6 s, and the crate on top was flung off into the chute. And his lift has a ceiling
// (FETCH_TUNING.liftMax): never higher than that over the carry pose, whatever stands in the way.
import { describe, expect, test } from 'vitest';
import { AT, benchWorld, FULL_BENCH, putOn, tape } from './line-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { BELT_FIELDS } from '../../src/workshop/sim/machines/belt.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id } from '../../src/workshop/sim/types.ts';
import type { Tape } from './line-helpers.ts';

const K = FULL_BENCH.crewScale ?? 1;
const HAND = FETCH_TUNING.handHeight * K;
const CEILING = FETCH_TUNING.liftMax * K;

/** Set `id` down resting on the top of `on` (a visitor's grab and place). */
function setOn(w: World, t: Tape, id: Id, on: Id): void {
  const m = w.motion(id)!;
  const p = w.motion(on)!.pose.p;
  w.dispatch({ type: 'grab', id, grip: m.pose.p });
  t.run(1);
  w.dispatch({ type: 'place', at: [p[0], p[1] + w.halfExtents(on)![1], p[2]] });
}

interface Watched { maxY: number; letGo: number | null; placeFrom: number | null; places: number[]; loadMaxY: number; loadEnd: string; loadMode: string | undefined }

/** Run `n` steps watching the crate in his hands (`carried`) and the one set on it (`load`). */
function watch(w: World, t: Tape, n: number, carried: Id, load: Id | null): Watched {
  const r: Watched = { maxY: 0, letGo: null, placeFrom: null, places: [], loadMaxY: 0, loadEnd: '', loadMode: undefined };
  let was = '';
  for (let i = 0; i < n; i++) {
    t.run(1);
    const f = w.crew('fetch')!;
    if (f.carrying === carried) r.maxY = Math.max(r.maxY, w.motion(carried)!.pose.p[1]);
    if (f.carrying === carried && f.state === 'place' && r.placeFrom === null) r.placeFrom = w.step;
    if (f.state === 'place' && was !== 'place') r.places.push(w.step);
    was = f.state;
    if (r.letGo === null && f.carrying !== carried && w.mode(carried) === 'free') r.letGo = w.step;
    if (load && w.motion(load)) r.loadMaxY = Math.max(r.loadMaxY, w.motion(load)!.pose.p[1]);
  }
  if (load) {
    r.loadEnd = w.motion(load)!.pose.p.map((v) => v.toFixed(2)).join(', ');
    r.loadMode = w.mode(load);
  }
  return r;
}

describe('plan L5, fix round 1: his load, and the lift\'s ceiling', () => {
  /** The review's reproduction: the belt off and the stack's seat taken, so he stands holding the pad's crate (crate-4). */
  async function standing(load: boolean): Promise<Watched & { crate: Id }> {
    const w = await benchWorld('r4-hold-neither', { scene: FULL_BENCH });
    const t = tape(w);
    t.run(steps(1));
    startPlay(w);
    for (let i = 0; i < steps(30) && w.crew('fetch')!.carrying; i++) t.run(1);
    for (let i = 0; i < steps(40) && !w.crew('fetch')!.carrying; i++) t.run(1);
    const crate = w.crew('fetch')!.carrying!;
    w.commit([{ target: 'belt', field: BELT_FIELDS.running, after: false }], 'system');
    putOn(w, t, 'crate-1', [-6, 0, -2]);
    putOn(w, t, 'crate-2', [AT.stack[0] + 0.58, 0, AT.stack[1]]);
    while (w.step < Math.round(22.43 * HZ)) t.run(1);
    if (load) setOn(w, t, 'crate-3', crate);
    const r = watch(w, t, steps(20), crate, load ? 'crate-3' : null);
    w.dispose();
    return { ...r, crate };
  }

  test('the review\'s reproduction: a crate set on the one he stands holding (seed r4-hold-neither, 22.43 s) rides as his load; he never lifts it; the set-down comes when it did', async () => {
    const bare = await standing(false);
    const loaded = await standing(true);
    process.stderr.write(`\nload, standing: bare ${JSON.stringify(bare)}\nloaded ${JSON.stringify(loaded)}\n`);
    expect(loaded.crate).toBe('crate-4');
    // never lifted at all (nothing in the way), and in any case never past the ceiling
    expect(loaded.maxY).toBeLessThan(HAND + 0.01);
    expect(loaded.maxY).toBeLessThan(HAND + CEILING + 0.01);
    // the set-downs against the bare run (fix round 2, review item 3: relative, not pinned): the first begins when the
    // bare one does; the load slides off on its turn onto the seat and lands by it, so he gives it up and, `holdIdleMax`
    // later, sets down again; that set-down takes as long as the bare one (measured at base 74270f8 too: 1691; 2111, let
    // go at 2165; bare 1691, let go at 1745)
    expect(bare.places.length).toBe(1);
    expect(loaded.places.length).toBe(2);
    expect(loaded.places[0]).toBe(bare.places[0]);
    expect(loaded.letGo! - loaded.places.at(-1)!).toBe(bare.letGo! - bare.places[0]!);
    // the crate on top is not flung: never higher than resting on his crate (0.93 + 0.225 + 0.225)
    expect(loaded.loadMaxY).toBeLessThan(HAND + 0.45 + 0.01);
    expect(loaded.loadMode).toBe('free');
  }, 120_000);

  /**
   * The review's script: the review's one move at 11 s; he takes crate-2 from the stack, feeds it, and carries it back from
   * the pad. As he rolls along the front run with it (from x `fromX`), a hand carries crate-3 alongside `hover` over
   * crate-2, at least `hold` steps, and lets it go there, moving with it, on the first step `when` says (given crate-2's
   * lift over the carry pose now and last step).
   */
  async function ride(fromX: number, hover: number, hold: number, when: (lift: number, was: number) => boolean) {
    const w = await benchWorld('rv-stack', { scene: FULL_BENCH });
    const t = tape(w);
    t.run(10);
    startPlay(w);
    const pad = FULL_BENCH.runner.rounds!.pad!;
    const h2 = w.halfExtents('crate-2')![1];
    const h3 = w.halfExtents('crate-3')![1];
    let moved = false;
    let held = -1;
    let set = -1;
    let liftAtSet = NaN;
    let liftWas = 0;
    const r = { gap: -Infinity, lift: 0, rodeLifted: 0, rodeRising: 0, loadMaxY: 0, loadOver: -Infinity, rideEnd: -1 };
    for (let i = 0; i < steps(45); i++) {
      const f = w.crew('fetch')!;
      const c2 = w.motion('crate-2')!.pose;
      const liftNow = c2.p[1] - HAND;
      if (moved && set < 0 && w.step > steps(25) && f.carrying === 'crate-2' && f.state === 'roll' && f.x >= fromX && Math.abs(f.z - 2.78) < 0.01) {
        // (the hand's spring trails a held part about 0.03 s: led by that much)
        const over: [number, number, number] = [c2.p[0] + f.speed * 0.03, c2.p[1] + h2 + h3 + hover, c2.p[2]];
        if (held < 0) {
          w.dispatch({ type: 'grab', id: 'crate-3', grip: w.motion('crate-3')!.pose.p });
          held = w.step;
        } else w.dispatch({ type: 'carry', target: over });
        if (w.step - held >= hold && Math.hypot(w.motion('crate-3')!.pose.p[0] - c2.p[0], w.motion('crate-3')!.pose.p[2] - c2.p[2]) < 0.06 && when(liftNow, liftWas)) {
          w.dispatch({ type: 'release', velocity: [f.speed, 0, 0] });
          set = w.step;
          liftAtSet = liftNow;
        }
      }
      liftWas = liftNow;
      t.run(1);
      if (!moved && w.step >= steps(11) && !w.holding()) {
        for (const p of w.parts()) {
          const m = w.motion(p.id)!;
          if (p.kind !== 'crate' || m.mode !== 'free' || m.awake || Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
          w.dispatch({ type: 'grab', id: p.id, grip: m.pose.p });
          t.run(1);
          w.dispatch({ type: 'place', at: [5.2, 0, 2.0] });
          t.run(2);
          moved = true;
          break;
        }
      }
      if (set < 0 || w.mode('crate-3') !== 'free') continue;
      const a = w.motion('crate-2')!.pose.p;
      const b = w.motion('crate-3')!.pose.p;
      r.loadMaxY = Math.max(r.loadMaxY, b[1]);
      if (w.crew('fetch')!.carrying === 'crate-2') r.loadOver = Math.max(r.loadOver, b[1] - h3 - (a[1] + h2));
      if (r.rideEnd >= 0) continue;
      // riding: over crate-2's footprint (its middle within 0.3 of crate-2's) and in his hands
      if (w.crew('fetch')!.carrying === 'crate-2' && Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.3) {
        if (w.step > set + 10) r.gap = Math.max(r.gap, b[1] - h3 - (a[1] + h2)); // (once it has settled from the hand's let-go)
        r.lift = Math.max(r.lift, a[1] - HAND);
        if (a[1] > HAND + 0.05) r.rodeLifted++;
        if (a[1] - HAND > r.lift - 1e-9 && a[1] - HAND > 0.01 && a[1] - HAND < 0.22) r.rodeRising++;
      } else r.rideEnd = w.step;
    }
    const end = [...w.motion('crate-3')!.pose.p];
    const mode = w.mode('crate-3');
    w.dispose();
    return { ...r, set, liftAtSet, end, mode };
  }
  const show = (r: Awaited<ReturnType<typeof ride>>): string =>
    `let go at ${(r.set / HZ).toFixed(2)} s with crate-2 lifted ${r.liftAtSet.toFixed(3)}; rode until ${(r.rideEnd / HZ).toFixed(2)} s, ${r.rodeLifted} steps of it with crate-2 lifted (${r.rodeRising} of them rising; most ${r.lift.toFixed(3)}); its bottom at most ${r.gap.toFixed(3)} off crate-2's top (${r.loadOver.toFixed(3)} at most while he held crate-2); highest ${r.loadMaxY.toFixed(3)}; at the end (${r.end.map((v) => v.toFixed(2)).join(', ')}) ${r.mode}`;

  test('a crate riding on the one he carries round the corner past the stack, let go before his lift begins: it rides through the rise and the stop, a hop of 0.09 at most', async () => {
    // (fix round 2, B2 and M1; the last fixes, T1: the review's run, from x -3.0, a 20-step hold, let go while crate-2 is
    // still at hand height) at the corner he lifts crate-2 0.23 over the stack's large crate, eased because crate-3 rides on
    // it. Measured: crate-3 hops 0.09 off crate-2 at most, and slides off at the corner as it does at the base. Before fix
    // round 2 the lift stopped in a step and threw it (y 1.51 to 2.91).
    const r = await ride(-3.0, 0.005, 20, (lift) => lift < 0.001);
    process.stderr.write(`\nload, riding: ${show(r)}\n`);
    expect(r.set, 'let go onto his crate').toBeGreaterThan(0);
    // let go at hand height, and the rise happened under it
    expect(r.liftAtSet).toBeLessThan(0.001);
    expect(r.lift).toBeGreaterThan(0.2);
    expect(r.rodeRising, 'steps it rode on crate-2 while crate-2 rose').toBeGreaterThan(3);
    expect(r.rodeLifted).toBeGreaterThan(steps(0.1));
    // and never stood off his crate more than the hop it makes (0.09)
    expect(r.gap).toBeLessThan(0.1);
    expect(r.loadMaxY).toBeLessThan(HAND + 0.24 + 0.3 + 0.225 + 0.1);
  }, 120_000);

  test('KNOWN (left by plan L5): a crate let go onto his crate while an unloaded lift is rising is thrown', async () => {
    // (the last fixes, T3; review 5, third read) the lift is already at the hand's speed (6 units a second) when crate-3
    // lands on crate-2; it turns eased but would need 2.3 units to slow at 0.8 g, so "never past where it is going" stops
    // it in a step, and that stop throws crate-3. The review's numbers: it peaks 0.765 over his crate and lands across the
    // bench (4.17, 0.22, 4.79); at the base it rides and slides off at (3.12, 0.22, 2.63). This pins the throw as it is
    // today: it fails when it is cured (see FETCH_TUNING.liftBrake).
    const r = await ride(-2.5, 0.03, 20, (lift, was) => lift > 0.02 && lift > was);
    process.stderr.write(`\nload, KNOWN, during the lift: ${show(r)}\n`);
    expect(r.set, 'let go onto his crate').toBeGreaterThan(0);
    expect(r.liftAtSet, 'let go while the lift rose').toBeGreaterThan(0.02);
    expect(r.loadOver, 'the throw: crate-3 more than 0.3 off his crate').toBeGreaterThan(0.3);
  }, 120_000);
});
