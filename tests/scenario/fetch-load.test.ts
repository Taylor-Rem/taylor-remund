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
    // the set-downs when they came at the base (measured with base 74270f8's fetch.ts: the first, at 28.18 s, given up when
    // the load slid off his crate on the turn onto the seat; the second 7 s later, let go 0.9 s after it began, as without
    // the load)
    expect(bare.places).toEqual([1691]);
    expect(bare.letGo).toBe(1745);
    expect(loaded.places).toEqual([1691, 2111]);
    expect(loaded.letGo).toBe(2165);
    // the crate on top is not flung: never higher than resting on his crate (0.93 + 0.225 + 0.225)
    expect(loaded.loadMaxY).toBeLessThan(HAND + 0.45 + 0.01);
    expect(loaded.loadMode).toBe('free');
  }, 120_000);

  test('a crate set on the one he carries while he rolls round the corner past the stack: his lift over the stack stays the stack\'s, never past the ceiling', async () => {
    // the review's one move: he takes crate-2 from the stack, feeds it, and carries it back from the pad round the corner
    const w = await benchWorld('rv-stack', { scene: FULL_BENCH });
    const t = tape(w);
    t.run(10);
    startPlay(w);
    const pad = FULL_BENCH.runner.rounds!.pad!;
    let moved = false;
    let set = -1;
    let maxY = 0;
    let loadMaxY = 0;
    let lifted = 0;
    let setY = 0;
    let down = -1;
    for (let i = 0; i < steps(45); i++) {
      t.run(1);
      const f = w.crew('fetch')!;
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
      // standing at the pad with crate-2 in his hands, about to carry it back to the stack: crate-3 set on it (set on it
      // while he rolls, it is a hit: he is knocked and drops both, as at the base)
      if (set < 0 && f.carrying === 'crate-2' && f.state === 'roll' && Math.abs(f.speed) > 0 && Math.abs(f.speed) < 0.5 && w.step > steps(25)) {
        setOn(w, t, 'crate-3', 'crate-2');
        set = w.step;
        t.run(1);
        setY = w.motion('crate-3')!.pose.p[1];
      }
      if (set > 0 && down < 0 && f.carrying !== 'crate-2' && w.mode('crate-2') === 'free') down = w.step;
      if (set > 0 && f.carrying === 'crate-2' && (f.state === 'roll' || f.state === 'idle' || f.state === 'skid')) {
        maxY = Math.max(maxY, w.motion('crate-2')!.pose.p[1]);
        if (w.motion('crate-2')!.pose.p[1] > HAND + 0.05) lifted++;
      }
      // (the load while it rides: free, in his crate's column; it slides off as he sets off round the pad's corner, at the base too)
      const c3 = w.motion('crate-3')!.pose.p;
      const c2 = w.motion('crate-2')!.pose.p;
      if (set > 0 && f.carrying === 'crate-2' && w.mode('crate-3') === 'free' && Math.hypot(c3[0] - c2[0], c3[2] - c2[2]) < 0.5) loadMaxY = Math.max(loadMaxY, c3[1]);
    }
    process.stderr.write(`\nload, rolling: set at ${(set / HZ).toFixed(2)} s (y ${setY.toFixed(3)}), crate-2 set down at step ${down}, crate-2 highest ${maxY.toFixed(3)} (lifted ${lifted} steps), crate-3 highest ${loadMaxY.toFixed(3)}, crate-3 at the end (${w.motion('crate-3')!.pose.p.map((v) => v.toFixed(2)).join(', ')}) ${w.mode('crate-3')}\n`);
    expect(set, 'the load was set on his crate').toBeGreaterThan(0);
    // he still lifts over the stack's large crate (top 0.80) by its 0.23, no more for his load, never past the ceiling
    expect(lifted, 'he did lift it over the stack').toBeGreaterThan(0);
    expect(maxY).toBeLessThan(HAND + 0.24);
    expect(maxY).toBeLessThan(HAND + CEILING + 0.01);
    // the load is never flung up by his lift: never higher than where it was set on his crate
    expect(loadMaxY).toBeLessThan(setY + 0.02);
    // the set-down on the stack when it came at the base (step 2047, measured with base 74270f8's fetch.ts)
    expect(down).toBe(2047);
    w.dispose();
  }, 120_000);
});
