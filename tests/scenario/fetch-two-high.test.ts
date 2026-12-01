// Plan L5, fix round 1, N3: a real pass over a two-high stack. The bench as it ships, but its stack three high (a small
// crate, crate-3, on the large and the middle ones), so he keeps it at three: a hand empties the chute's pad until he
// has taken the small crate off the top; he feeds it; when its replacement lands on the pad he carries it round the
// corner of his tape and down his jog, past the two still standing (the large one and the middle one, top 1.40), and
// sets it on top of them. The crate in his hands never meets either; how high he lifted it and how early, printed.
// And (B1, the ceiling) a tower taller than his lift can clear beside his corner: he lifts for what the ceiling clears
// and no higher, never holds a turn longer than `liftWait`, and meets the rest as he did before plan L5.
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { benchWorld, tape } from './line-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { carriedMeets } from './stack-clear-helpers.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { CRATE_EDGE } from '../../src/workshop/sim/parts.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { Id, Vec3 } from '../../src/workshop/sim/types.ts';

const K = FULL_BENCH.crewScale ?? 1;
const HAND = FETCH_TUNING.handHeight * K;
const [SX, SZ] = FULL_BENCH.runner.rounds!.stack;
/** The stack three high: crate-3 (small) on crate-2 (middle) on crate-1 (large). */
const THREE: SceneDesc = {
  ...FULL_BENCH,
  id: `${FULL_BENCH.id}+three-high`,
  parts: FULL_BENCH.parts.map((p) => (p.id === 'crate-3' ? { ...p, pose: { p: [SX + 0.04, CRATE_EDGE.L + CRATE_EDGE.M + CRATE_EDGE.S / 2, SZ - 0.03], q: [0, 0, 0, 1] } } : p)),
};

interface Back { crate: Id; from: number; liftAt: number | null; liftWhere: string; top: number; placeAt: number | null; down: number | null; under: Id[]; held: number }

/** The three-high script; `liftMax` (P1 units) overrides his ceiling. */
async function twoHigh(liftMax?: number): Promise<{ tookTop: boolean; back: Back | null; touches: string[]; end: Vec3 | null; onStack: (id: Id) => boolean; dispose(): void }> {
    // (the tuning is a const table: a test's own ceiling goes in as one)
    const w = await benchWorld('l5-two-high', liftMax === undefined ? { scene: THREE } : { scene: THREE, runner: { liftMax } as unknown as Partial<typeof FETCH_TUNING> });
    const t = tape(w);
    t.run(10);
    startPlay(w);
    const pad = THREE.runner.rounds!.pad!;
    const onStack = (id: Id): boolean => Math.hypot(w.motion(id)!.pose.p[0] - SX, w.motion(id)!.pose.p[2] - SZ) <= THREE.runner.rounds!.stackRadius;
    let tookTop = false;
    const touches: string[] = [];
    let was: Id | null = null;
    // the carry back to the stack: the crate, when it came into his hands, when the lift began, how high, the set-down
    let back: Back | null = null;
    let heading = NaN;
    let still = 0;
    for (let i = 0; i < steps(120) && !back?.down; i++) {
      t.run(1);
      const f = w.crew('fetch')!;
      for (const id of carriedMeets(w)) touches.push(`${(w.step / HZ).toFixed(2)} ${f.carrying} in ${id}`);
      if (process.env.TH_TRACE && w.step > 1925 && w.step < 2015 && f.carrying) process.stderr.write(`T ${w.step} ${f.state} st=${f.stateTime.toFixed(2)} s=${f.x.toFixed(2)},${f.z.toFixed(2)} hd=${((f.heading * 180) / Math.PI).toFixed(0)} cy=${w.motion(f.carrying)!.pose.p.map((v) => v.toFixed(2))} meets=${carriedMeets(w).join(',')}\n`);
      if (f.carrying && f.carrying !== was) {
        const l = w.part(f.carrying)!.location;
        const fromStack = l.at === 'rest' && Math.hypot(l.pose.p[0] - SX, l.pose.p[2] - SZ) <= 0.6;
        if (fromStack && f.carrying === 'crate-3') tookTop = true;
        // a crate from the pad while two stand on the stack: the carry back
        if (!fromStack && tookTop && !back && onStack('crate-1') && onStack('crate-2')) back = { crate: f.carrying, from: w.step, liftAt: null, liftWhere: '', top: 0, placeAt: null, down: null, under: ['crate-1', 'crate-2'], held: 0 };
      }
      if (back && f.carrying === back.crate) {
        const y = w.motion(back.crate)!.pose.p[1];
        const carry = f.state === 'roll' || f.state === 'idle' || f.state === 'skid' || (f.state === 'place' && f.stateTime < FETCH_TUNING.place.turn);
        if (carry && y > HAND + 0.005) {
          back.top = Math.max(back.top, y - HAND);
          if (back.liftAt === null) [back.liftAt, back.liftWhere] = [w.step, `${f.state} at (${f.x.toFixed(2)}, ${f.z.toFixed(2)}) heading ${((f.heading * 180) / Math.PI).toFixed(0)}`];
        }
        if (f.state === 'place' && back.placeAt === null) back.placeAt = w.step;
        // the longest the place's turn stood still short of facing the stack (a turn held for the lift)
        const facing = Math.abs(Math.atan2(Math.sin(f.heading - Math.PI / 2), Math.cos(f.heading - Math.PI / 2))) < 0.01;
        if (f.state === 'place' && f.stateTime < FETCH_TUNING.place.turn && !facing && f.heading === heading) back.held = Math.max(back.held, ++still);
        else still = 0;
        heading = f.heading;
      }
      if (back && was === back.crate && f.carrying !== back.crate) back.down = w.step;
      was = f.carrying;
      // the hand: empties the pad until he has taken the small crate off the top of the stack
      if (!tookTop && !w.holding() && w.step > steps(5)) {
        for (const p of w.parts()) {
          const m = w.motion(p.id)!;
          if (p.kind !== 'crate' || m.mode !== 'free' || m.awake || Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
          w.dispatch({ type: 'grab', id: p.id, grip: m.pose.p });
          t.run(1);
          w.dispatch({ type: 'place', at: [5.2, 0, 2.0] });
          t.run(2);
          break;
        }
      }
    }
    const end: Vec3 | null = back ? [...w.motion(back.crate)!.pose.p] : null;
    return { tookTop, back, touches, end, onStack, dispose: () => w.dispose() };
}

const s = (n: number | null | undefined): string => (n === null || n === undefined ? '-' : (n / HZ).toFixed(2));
describe('plan L5, fix round 1: over a two-high stack', () => {
  test('N3: he carries a crate round the corner past the two-high stack and sets it on top: his crate never meets them', async () => {
    const { tookTop, back, touches, end, onStack, dispose } = await twoHigh();
    process.stderr.write(`\nN3, two high: took the top ${tookTop}; carried back ${back?.crate} from ${s(back?.from)} s; lift began ${s(back?.liftAt)} s (${back?.liftWhere}), at most ${back?.top.toFixed(3)} over the carry pose; the set-down began ${s(back?.placeAt)} s, let go ${s(back?.down)} s, at rest (${end?.map((v) => v.toFixed(2)).join(', ')}); touches ${JSON.stringify(touches.slice(0, 5))}\n`);
    expect(tookTop, 'he took the small crate off the top').toBe(true);
    expect(back, 'he carried one back to the two-high stack').not.toBeNull();
    expect(back!.down, 'and set it down').not.toBeNull();
    expect(touches).toEqual([]);
    // lifted over the middle crate's top (1.40): 1.40 + liftClear + a small crate's half − the hand, and within the ceiling
    expect(back!.top).toBeGreaterThan(1.4 + FETCH_TUNING.liftClear * K + CRATE_EDGE.S / 2 - HAND - 0.02);
    expect(back!.top).toBeLessThanOrEqual(FETCH_TUNING.liftMax * K + 1e-6);
    // on top of the two
    expect(Math.hypot(end![0] - SX, end![2] - SZ)).toBeLessThan(0.3);
    expect(end![1]).toBeGreaterThan(1.4);
    for (const id of back!.under) expect(onStack(id), `${id} still on the stack`).toBe(true);
    dispose();
  }, 300_000);

  test('the ceiling: with his ceiling below what the two-high stack needs (liftMax 0.3, 0.45 on the bench), he lifts only for what it clears, holds no turn for the rest, and meets it as before plan L5', async () => {
    const { back, touches, dispose } = await twoHigh(0.3);
    process.stderr.write(`\nthe ceiling: lift began ${s(back?.liftAt)} s, at most ${back?.top.toFixed(3)}; the turn held at most ${back?.held} steps; the set-down began ${s(back?.placeAt)} s, let go ${s(back?.down)} s; touches ${JSON.stringify(touches.slice(0, 3))}\n`);
    // up for the large crate (top 0.80: 0.155), never past the ceiling, never for the middle one (it would take 0.755)
    expect(back!.top).toBeLessThanOrEqual(0.3 * K + 1e-6);
    expect(back!.top).toBeGreaterThan(0.1);
    // no turn waits for a lift it cannot have
    expect(back!.held).toBeLessThanOrEqual(steps(FETCH_TUNING.liftWait));
    // the set-down as it comes with the ceiling where it is (let go at 34.13 s), and his crate meets the middle one, as before
    expect(back!.down).toBe(Math.round(34.13 * HZ));
    expect(touches.some((x) => x.endsWith('in crate-2'))).toBe(true);
    dispose();
  }, 300_000);
});
