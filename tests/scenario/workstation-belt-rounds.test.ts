// Plan L4, stage 2, acceptance (1): with the switch on, Fetch completes twenty rounds (the pad, the feed, the stack, the
// phone, the tray: attract mode's laps, then play mode's rounds) and at no step does his body enter the space between
// the machine's front and the visitor (the strip to the belt, the belt and beyond, across the machine's width), or come
// nearer a fixed body than his rule allows (his body box clear of every fixed body; where he works the platen's tray
// side-on, his corner over its plinth's box no deeper than on the default bench, measured the same way in the same test:
// the box is the round cast foot's square). L4_ROUNDS sets how many rounds (default 20).
import { describe, expect, test } from 'vitest';
import { FULL_BENCH } from './line-helpers.ts';
import { wsWorld, ws } from './workstation-helpers.ts';
import { startPlay } from './fetch-helpers.ts';
import { betweenMachineAndVisitor, onBelt, overlaps } from './workstation-belt-helpers.ts';
import { carriedMeets, stackWatch } from './stack-clear-helpers.ts';
import { withWorkstation } from '../../src/workshop/sim/scenes/bench.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { lanePath } from '../../src/workshop/sim/path.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, SimEvent } from '../../src/workshop/sim/types.ts';

const ROUNDS = Number(process.env.L4_ROUNDS ?? 20);
const CREW = withWorkstation(FULL_BENCH);

interface Seen { laps: number; taps: number; trays: number; feeds: number; fromStack: number; fromPad: number; between: string[]; deepest: Record<string, number>; outOfLane: number; strayOnBelt: Id[]; carried: Set<Id>; stackMoved: Record<string, number> }

/** Each step: Fetch's body in front of the machine? overlapping a fixed body, how deep? What he took, and from where. */
function watcher(scene: SceneDesc, w: World): { seen: Seen; watch(ev: readonly SimEvent[]): void } {
  const half = scene.parts.find((p) => p.id === 'fetch')!.half!;
  const rounds = scene.runner.rounds!;
  const seen: Seen = { laps: 0, taps: 0, trays: 0, feeds: 0, fromStack: 0, fromPad: 0, between: [], deepest: {}, outOfLane: 0, strayOnBelt: [], carried: new Set(), stackMoved: {} };
  let was: Id | null = null;
  const hasMachine = scene.statics.some((s) => s.id.startsWith('ws-'));
  return {
    seen,
    watch(ev) {
      const f = w.crew('fetch');
      if (!f) return;
      const c = Math.abs(Math.cos(f.heading)), s = Math.abs(Math.sin(f.heading));
      // his box's extents along the bench's axes, turned with him (heading 0 faces +z: his width along x)
      const hx = half[0] * c + half[2] * s, hz = half[0] * s + half[2] * c;
      if (hasMachine && betweenMachineAndVisitor(f.x, f.z, hx, hz)) seen.between.push(`${w.step} (${f.x.toFixed(2)}, ${f.z.toFixed(2)}) ${f.state}`);
      // (held by a hand, flying, riding a machine: not his rule's business)
      if (w.mode('fetch') === 'crew') for (const o of overlaps(scene, [f.x, half[1], f.z], half, f.heading)) seen.deepest[o.id] = Math.max(seen.deepest[o.id] ?? 0, o.depth);
      // what he took, from where it lay (its durable place is still where it rested)
      if (f.carrying !== null) seen.carried.add(f.carrying);
      if (f.carrying !== was && f.carrying !== null) {
        const l = w.part(f.carrying)?.location;
        if (l?.at === 'rest') {
          const [x, , z] = l.pose.p;
          if (Math.hypot(x - rounds.stack[0], z - rounds.stack[1]) <= rounds.stackRadius + 0.05) seen.fromStack++;
          else if (rounds.pad && Math.hypot(x - rounds.pad[0], z - rounds.pad[1]) <= (rounds.padRadius ?? 0.45) + 0.05) seen.fromPad++;
        }
      }
      was = f.carrying;
      for (const e of ev) {
        if (e.type === 'crew.state' && e.id === 'fetch' && e.state === 'tap') seen.taps++;
        if (e.type === 'taken-in' && e.mouth === 'belt') seen.feeds++;
        if (e.type === 'taken-in' && e.mouth === 'platen') seen.trays++;
        if (e.type === 'card' && e.by === 'fetch') seen.outOfLane++;
      }
    },
  };
}

async function rounds(scene: SceneDesc, seed: string): Promise<Seen> {
  const { w, t } = await wsWorld(seed, scene);
  const { seen, watch } = watcher(scene, w);
  // the stack's crates where they start: one he never carried is never pushed off its place by his body
  const [sx, sz] = scene.runner.rounds!.stack;
  const onStack = [...w.parts()].filter((p) => p.kind === 'crate' && w.mode(p.id) === 'free' && Math.hypot(w.motion(p.id)!.pose.p[0] - sx, w.motion(p.id)!.pose.p[2] - sz) < 0.6).map((p) => [p.id, w.motion(p.id)!.pose.p] as const);
  // attract mode: two laps (the stack, the tray, the phone, his fumble, the belt)
  for (let i = 0; i < 160 * HZ && w.attract().laps.length < 2; i++) watch(t.run(1));
  seen.laps = w.attract().laps.length;
  // play: his rounds, from the stack and the chute's pad to the belt
  startPlay(w);
  const feeds0 = seen.feeds;
  for (let i = 0; i < steps(25 * ROUNDS) && seen.feeds - feeds0 < ROUNDS; i++) watch(t.run(1));
  seen.feeds -= feeds0;
  // nothing on the belt but what he set there: every crate on it is the belt's (came in at the feed by his placing)
  for (const p of w.parts()) {
    const m = w.motion(p.id)!;
    if (p.kind === 'crate' && m.mode === 'free' && onBelt(m.pose.p[0], m.pose.p[2]) && m.pose.p[1] < 1.2 && p.location.at !== 'in') seen.strayOnBelt.push(p.id);
  }
  for (const [id, p0] of onStack) {
    if (seen.carried.has(id) || w.mode(id) !== 'free') continue;
    const p = w.motion(id)!.pose.p;
    seen.stackMoved[id] = Math.round(Math.hypot(p[0] - p0[0], p[2] - p0[2]) * 1000) / 1000;
  }
  if (scene === CREW) expect(ws(w).crate).toBeNull();
  w.dispose();
  return seen;
}

describe('plan L4: Fetch\'s rounds behind the machine', () => {
  test(`${ROUNDS} rounds (attract mode's laps, then play): never in front of the machine, never into a fixed body`, async () => {
    const before = await rounds(FULL_BENCH, 'ws-l4-rounds');
    const now = await rounds(CREW, 'ws-l4-rounds');
    const show = (x: Seen) => JSON.stringify({ ...x, between: x.between.slice(0, 5), carried: [...x.carried] });
    process.stderr.write(`\nplan L4 rounds, the default bench: ${show(before)}\n`);
    process.stderr.write(`plan L4 rounds, the workstation's: ${show(now)}\n`);
    // the stack's crates he never carried stay where they are (his body and the crate in his hands pass clear of them)
    for (const [id, d] of Object.entries(now.stackMoved)) expect(d, `${id} pushed off the stack`).toBeLessThan(0.02);
    expect(now.laps, 'attract mode\'s laps').toBe(2);
    expect(now.taps).toBeGreaterThanOrEqual(2);
    expect(now.trays).toBeGreaterThanOrEqual(2);
    expect(now.feeds, 'rounds in play').toBeGreaterThanOrEqual(ROUNDS);
    expect(now.fromStack + now.fromPad, 'every round from the stack or the pad').toBeGreaterThanOrEqual(ROUNDS);
    expect(now.fromPad, 'from the pad').toBeGreaterThan(0);
    expect(now.outOfLane, 'OUT OF MY LANE').toBe(0);
    expect(now.between).toEqual([]);
    // no fixed body but the platen's plinth, by the tray, and that no deeper than on the default bench
    const { 'platen-plinth': plinth = 0, ...others } = now.deepest;
    expect(others).toEqual({});
    expect(plinth).toBeLessThanOrEqual(Math.max(before.deepest['platen-plinth'] ?? 0, 0.005) + 1e-6);
    expect(now.strayOnBelt).toEqual([]);
  }, 900_000);
});

/**
 * Fix round 1, R1 (review 4 item 1): play mode where Fetch MUST take from the stack: the hand takes every crate that lands
 * on the chute's pad and sets it on the open bench far right, never touching the stack. Wanted: he takes from the stack,
 * the stack's untaken crates do not move, no crate comes to rest on his tape. Until plan L5 both benches failed it (the
 * crate in his hands swung into the stack's bottom crate: turning about after the take on the workstation's bench, round
 * the corner past the stack carrying one back on the default bench); plan L5's rule (crew/fetch.ts `liftClear`: he lifts
 * it over first) cured it.
 */
async function takeFromStack(scene: SceneDesc, seed: string): Promise<{ fromStack: number; setDowns: number; moved: Record<string, number>; onTape: string[]; carried: Id[]; touches: string[]; knocked: string[] }> {
  const { w, t } = await wsWorld(seed, scene);
  startPlay(w);
  const rounds = scene.runner.rounds!;
  const [sx, sz] = rounds.stack;
  const pad = rounds.pad!;
  const stack = [...w.parts()].filter((p) => p.kind === 'crate' && w.mode(p.id) === 'free' && Math.hypot(w.motion(p.id)!.pose.p[0] - sx, w.motion(p.id)!.pose.p[2] - sz) < 0.6).map((p) => [p.id, w.motion(p.id)!.pose.p] as const);
  const carried = new Set<Id>();
  let fromStack = 0;
  let was: Id | null = null;
  let k = 0;
  const half = scene.parts.find((p) => p.id === 'fetch')!.half!;
  const onTape = new Set<string>();
  const lying = new Map<string, number>();
  const moved: Record<string, number> = {};
  const path = lanePath(scene.runner.lane.points, FETCH_TUNING.cornerRadius * (scene.crewScale ?? 1));
  // (plan L5) the crate in his hands in a crate standing on the bench, step by step; crates knocked off the stack; set-downs on it
  const touches: string[] = [];
  const watch = stackWatch(w, scene);
  let setDowns = 0;
  for (let i = 0; i < steps(120); i++) {
    const held = w.crew('fetch')?.carrying ?? null;
    t.run(1);
    const f = w.crew('fetch');
    for (const id of carriedMeets(w)) touches.push(`${w.step} ${f?.carrying} in ${id}`);
    watch.step();
    if (held && !f?.carrying && f?.state === 'place' && w.mode(held) === 'free' && Math.hypot(w.motion(held)!.pose.p[0] - sx, w.motion(held)!.pose.p[2] - sz) <= rounds.stackRadius) setDowns++;
    if (f?.carrying && f.carrying !== was) {
      carried.add(f.carrying);
      const l = w.part(f.carrying)?.location;
      if (l?.at === 'rest' && Math.hypot(l.pose.p[0] - sx, l.pose.p[2] - sz) <= rounds.stackRadius + 0.05) fromStack++;
    }
    was = f?.carrying ?? null;
    // a stack crate he is not carrying (yet, or any more) never moves more than 0.02 from where it started (the take of the
    // one above it must not drag it): the most it ever moved while not in his hands
    for (const [id, p0] of stack) {
      if (f?.carrying === id || carried.has(id) || w.mode(id) !== 'free') continue;
      const p = w.motion(id)!.pose.p;
      moved[id] = Math.max(moved[id] ?? 0, Math.round(Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) * 1000) / 1000);
    }
    // the hand: whatever rests on the pad goes to the open bench far right (never the stack's)
    if (!w.holding()) {
      for (const p of w.parts()) {
        const m = w.motion(p.id)!;
        if (p.kind !== 'crate' || m.mode !== 'free' || m.awake || stack.some(([id]) => id === p.id)) continue;
        if (Math.hypot(m.pose.p[0] - pad[0], m.pose.p[2] - pad[1]) > 0.6) continue;
        w.dispatch({ type: 'grab', id: p.id, grip: m.pose.p });
        t.run(1);
        w.dispatch({ type: 'place', at: [5.2 - 0.6 * (k % 3), 0, 2.0 + 0.6 * Math.floor(k / 3) % 2] });
        k++;
        t.run(2);
        break;
      }
    }
    // a crate lying still on his tape (its middle inside his footprint of it, at rest there a second)
    for (const p of w.parts()) {
      const m = w.motion(p.id)!;
      const still = p.kind === 'crate' && m.mode === 'free' && !m.awake && p.location.at === 'rest';
      const [px, pz] = path.at(path.nearest(m.pose.p[0], m.pose.p[2]));
      const there = still && Math.hypot(m.pose.p[0] - px, m.pose.p[2] - pz) < Math.hypot(half[0], half[2]);
      lying.set(p.id, there ? (lying.get(p.id) ?? 0) + 1 : 0);
      if ((lying.get(p.id) ?? 0) > steps(1)) onTape.add(`${p.id} (${m.pose.p.map((v) => v.toFixed(2)).join(', ')})`);
    }
  }
  w.dispose();
  return { fromStack, setDowns, moved, onTape: [...onTape], carried: [...carried], touches: touches.slice(0, 10), knocked: watch.knocked };
}

describe('fix round 1, R1: Fetch made to take from the stack in play', () => {
  // Plan L5 (was KNOWN on both benches): taking from the stack, turning with what he took, carrying a crate back past it
  // and setting it on it, the crate in his hands never meets a crate standing there. The stack's crates he never took do
  // not move more than a jostle: 0.02 (setting a crate down on the one below lands it 0.005 over the seat, which may
  // settle it a hair; measured 0.000 on both benches); none is knocked off the stack; nothing comes to rest on his tape.
  // `fromStack` > 0 keeps the script honest: it must still make him take from the stack.
  for (const [name, scene] of [['the default bench', FULL_BENCH], ['the workstation\'s bench', CREW]] as const)
    test(`${name}: made to take from the stack, the crate in his hands never touches what stands on it`, async () => {
      const r = await takeFromStack(scene, 'rv-stack');
      process.stderr.write(`\nR1 ${name}: ${JSON.stringify(r)}\n`);
      expect(r.fromStack, 'the script still makes him take from the stack').toBeGreaterThan(0);
      expect(r.touches, 'the crate in his hands in a crate standing on the bench').toEqual([]);
      for (const [id, d] of Object.entries(r.moved)) expect(d, `${id} (never taken) moved on the stack`).toBeLessThan(0.02);
      expect(r.knocked, 'knocked off the stack').toEqual([]);
      expect(r.onTape, 'at rest on his tape').toEqual([]);
    }, 300_000);
});
