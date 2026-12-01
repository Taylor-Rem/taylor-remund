// The gap behind the workstation (plan L4; the owner, 2026-12-01: "The clearance behind the workstation looks very tight,
// so please make sure Fetch can reliably navigate it during actual play"). The geometry of the gap on a bench's tape, a
// seeded hand that plays around it as a careless or mischievous visitor does, and a watcher that measures what Fetch
// does: his clearance from every fixed body (and the crate in his hands'), his stalls, his feeds, what is lost.
// Bench-neutral: on the default bench "the gap" is the stretch of his tape where fixed bodies stand as near on both sides
// (the belt and the phone), so the same seeded script runs on both and the feeds per minute compare.
import { feet, distTo, type Foot } from './workstation-belt-helpers.ts';
import { WORKSTATION, LEDGER_FIXTURE } from '../../src/workshop/sim/scenes/bench.ts';
import { lanePath, type LanePath } from '../../src/workshop/sim/path.ts';
import { FETCH_TUNING } from '../../src/workshop/sim/crew/fetch.ts';
import { HZ, steps } from '../../src/workshop/sim/clock.ts';
import { yawOf } from '../../src/workshop/sim/math.ts';
import type { Rng } from '../../src/workshop/sim/rng.ts';
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { World } from '../../src/workshop/sim/world.ts';
import type { Id, SimEvent, Vec3 } from '../../src/workshop/sim/types.ts';
import type { Tape } from './line-helpers.ts';

// ───────────── geometry ─────────────

/** A footprint as a rectangle's four corners on the bench (x, z). */
function corners(c: readonly [number, number], half: readonly [number, number], yaw: number): [number, number][] {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  // (the body's +x is (cos, -sin) on the bench, its +z (sin, cos): workstation-belt-helpers `distTo`)
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [c[0] + a! * half[0] * cs + b! * half[1] * sn, c[1] - a! * half[0] * sn + b! * half[1] * cs]);
}
/** Signed clearance between two footprints on the bench: the gap between them, or minus how deep they overlap. */
export function clearance(a: Foot, b: Foot): number {
  // overlapping: the least overlap along the separating axes (as workstation-belt-helpers measures depth)
  const axes = (f: Foot): [number, number][] => [[Math.cos(f.yaw), -Math.sin(f.yaw)], [Math.sin(f.yaw), Math.cos(f.yaw)]];
  const reach = (f: Foot, ax: [number, number]): number => axes(f).reduce((s, u, i) => s + f.half[i]! * Math.abs(u[0] * ax[0] + u[1] * ax[1]), 0);
  const d: [number, number] = [b.c[0] - a.c[0], b.c[1] - a.c[1]];
  const sep = Math.min(...[...axes(a), ...axes(b)].map((ax) => reach(a, ax) + reach(b, ax) - Math.abs(d[0] * ax[0] + d[1] * ax[1])));
  if (sep > 0) return -sep;
  // apart: two convex rectangles' nearest points include a corner of one of them
  return Math.min(...corners(a.c, a.half, a.yaw).map(([x, z]) => distTo(b, x, z)), ...corners(b.c, b.half, b.yaw).map(([x, z]) => distTo(a, x, z)));
}

/** The tape and the gap on it, for a scene. */
export interface GapGeo {
  readonly path: LanePath;
  readonly feet: readonly Foot[];
  /** Each fixed body's reach from its middle (its half diagonal), for a cheap test of whether it is near. */
  readonly radius: ReadonlyMap<string, number>;
  /** The gap: the stretch of his tape [s0, s1] with a fixed body (taller than a crate's lip) within `NEAR` of it on both sides. */
  readonly s0: number;
  readonly s1: number;
  /** A point of the tape, the way it runs there, and its right-hand side (the machine's on the workstation's bench, the belt's on the default). */
  at(s: number): { p: [number, number]; t: [number, number]; n: [number, number] };
  /** How far from the tape at `s` the first wall is on side `side` (+1 right, -1 left), up to `max`. */
  wall(s: number, side: 1 | -1, max?: number): number;
  /** ...and which way it lies (the ray of the fan that met it first). */
  wallRay(s: number, side: 1 | -1, max?: number): { d: number; dir: [number, number] };
  /** Is (x, z) in the gap: nearest the tape at s0..s1 and within `w` of it? */
  inGap(x: number, z: number, w?: number): boolean;
}
/** Both walls within this of his tape: the gap (his body is 0.45 wide of it each way; he keeps 0.69 to 0.70 off a body). */
export const NEAR = 1.0;
/** A wall is a fixed body at least this tall (the workstation's base plate, 0.07, is one: his wheel cannot climb it). */
const WALL_TOP = 0.05;

export function gapGeo(scene: SceneDesc): GapGeo {
  const path = lanePath(scene.runner.lane.points, FETCH_TUNING.cornerRadius * (scene.crewScale ?? 1));
  const F = feet(scene).filter((f) => f.id !== 'back-wall');
  const walls = F.filter((f) => f.top >= WALL_TOP);
  const at = (s: number): { p: [number, number]; t: [number, number]; n: [number, number] } => {
    const p = path.at(s);
    const a = path.at(Math.max(0, s - 0.01)), b = path.at(Math.min(path.length, s + 0.01));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    // right of the way it runs, y up: t x up = (-tz, tx)
    return { p, t, n: [-t[1], t[0]] };
  };
  // the first wall from the tape at `s` on one side: rays fanned 45 degrees either way of the side's normal (the gap
  // is a corner as much as a corridor: the machine's corner stands diagonally off his tape)
  const wallRay = (s: number, side: 1 | -1, max = 1.6): { d: number; dir: [number, number] } => {
    const { p, n } = at(s);
    let best = { d: Infinity, dir: [side * n[0], side * n[1]] as [number, number] };
    for (let a = -45; a <= 45; a += 15) {
      const c = Math.cos((a * Math.PI) / 180), sn = Math.sin((a * Math.PI) / 180);
      const dir: [number, number] = [side * (n[0] * c - n[1] * sn), side * (n[0] * sn + n[1] * c)];
      for (let d = 0; d <= Math.min(max, best.d); d += 0.01) {
        if (walls.some((f) => distTo(f, p[0] + dir[0] * d, p[1] + dir[1] * d) === 0)) {
          best = { d, dir };
          break;
        }
      }
    }
    return best;
  };
  const wall = (s: number, side: 1 | -1, max = 1.6): number => wallRay(s, side, max).d;
  // the longest unbroken stretch with both walls near (the workstation's: the corner and the lever; the default's: the
  // belt and the phone)
  let s0 = -1, s1 = -1, from = -1;
  for (let s = 0.3; s <= path.length - 0.3 + 1e-9; s += 0.05) {
    const both = wall(s, 1, NEAR) <= NEAR && wall(s, -1, NEAR) <= NEAR;
    if (both && from < 0) from = s;
    if ((!both || s + 0.05 > path.length - 0.3 + 1e-9) && from >= 0) {
      const to = both ? s : s - 0.05;
      if (to - from > s1 - s0) [s0, s1] = [from, to];
      from = -1;
    }
  }
  if (s0 < 0) throw new Error(`no gap on ${scene.id}'s tape`);
  const inGap = (x: number, z: number, w = 0.6): boolean => {
    const s = path.nearest(x, z);
    const [px, pz] = path.at(s);
    return s >= s0 && s <= s1 && Math.hypot(x - px, z - pz) <= w;
  };
  return { path, feet: F, radius: new Map(F.map((f) => [f.id, Math.hypot(f.half[0], f.half[1])])), s0, s1, at, wall, wallRay, inGap };
}

// ───────────── the hand ─────────────

/** What the hand did, and when (a disturbance: the next feed is timed from it). */
export interface Act { step: number; kind: string; what: string }

const CRATES = ['crate-1', 'crate-2', 'crate-3', 'crate-4', 'crate-spare-1', 'crate-spare-2'];
const PAD = (w: World): readonly [number, number] => w.scene.runner.rounds!.pad!;
const STACK = (w: World): readonly [number, number] => w.scene.runner.rounds!.stack;
const hz = (p: readonly number[], x: number, z: number): number => Math.hypot(p[0]! - x, p[2]! - z);
/** Crates a hand can take now: lying loose, or riding the belt. */
const ridingBelt = (w: World, id: Id): boolean => {
  const l = w.part(id)?.location;
  return w.mode(id) === 'machine' && l?.at === 'in' && l.mouth === w.scene.runner.rounds!.mouth;
};
const takeable = (w: World): Id[] => CRATES.filter((id) => (w.mode(id) === 'free' && w.part(id)?.location.at !== 'shipped') || ridingBelt(w, id));

/** A spot in the gap: along it (`u` 0 its start, 1 its end), across it (`side` 0 on the tape, +-1 against a wall, or an offset). */
export interface Spot { u: number; across: 'tape' | 'beside' | 'wall'; side: 1 | -1 }
/** Where on the bench (x, z) a part of half extent `h` goes for a spot: against a wall, its face 0.03 off it. */
export function spotAt(geo: GapGeo, sp: Spot, h: number): [number, number] {
  const s = geo.s0 + (geo.s1 - geo.s0) * sp.u;
  const { p, n } = geo.at(s);
  if (sp.across === 'tape') return p;
  if (sp.across === 'beside') return [p[0] + sp.side * n[0] * 0.5, p[1] + sp.side * n[1] * 0.5];
  const { d, dir } = geo.wallRay(s, sp.side);
  const off = Math.max(0, Math.min(d, 1.6) - h - 0.03);
  return [p[0] + dir[0] * off, p[1] + dir[1] * off];
}

/** The hand's draws from here up do nothing (a long quiet stretch). */
export const QUIET_FROM = 86;
/** Every draw an action makes, made up front (the same draws on both benches, whatever the world does). */
export interface Draws { kind: number; u: number; ends: number; across: number; side: 1 | -1; throwIt: boolean; hard: number; dir: number; waitFor: number; pick: number; withCrate: boolean; hold: number; after: number; quiet: number; around: boolean; aroundAt: number; margin: number }
export function draw(r: Rng): Draws {
  return { kind: r.int(100), u: r.next(), ends: r.int(3), across: r.int(3), side: r.chance(0.5) ? 1 : -1, throwIt: r.chance(0.5), hard: r.range(1, 2.6), dir: r.range(0, 2 * Math.PI), waitFor: r.range(4, 20), pick: r.next(), withCrate: r.chance(0.5), hold: r.int(40), after: r.range(1, 5), quiet: r.range(15, 45), around: r.chance(1 / 3), aroundAt: r.next(), margin: r.range(0.3, 1.0) };
}

/**
 * The hand: one action, by its draws. `run(n)` advances the world `n` steps through the watcher. Returns what it did
 * (null: nothing to do it with, so nothing done). The kinds, out of 100:
 *  0-21 a crate into the gap (off the pad, off the belt, from anywhere): set down or thrown; on the tape, beside it,
 *       against either wall, at either end or in the middle
 *  22-27 two crates stacked there
 *  28-43 Fetch picked up (now, or once he has a crate in his hands) and set down or thrown: on his tape in the gap,
 *       against either wall of it, or (a third of the time) anywhere round the workstation's left end, back and right
 *       end, 0.3 to 1.0 off it (`aroundMachine`: the same points of the bench on the default bench, open bench there)
 *  44-51 UNDO pulled as he passes through the gap
 *  52-57 (the workstation's bench) the ledger's crate docked; ejected as he passes behind the machine
 *  58-62 the Button
 *  63-64 "Reset the workshop"
 *  65-79 crates taken off the pad and off the belt and set on the open bench far right (he must go to the stack)
 *  80-85 a crate taken off the stack and set on the belt (he must restock it, through the gap)
 *  86-99 nothing, for 15 to 45 seconds (`QUIET_FROM`)
 */
export function act(w: World, run: (n: number) => void, geo: GapGeo, d: Draws, k: number): Act | null {
  const step = w.step;
  const u = [0, 0.5, 1][d.ends]! * 0.5 + d.u * 0.5; // (half the time toward an end or the middle, half anywhere)
  const spot: Spot = { u: d.ends === 1 ? d.u : u, across: (['tape', 'beside', 'wall'] as const)[d.across]!, side: d.side };
  if (w.holding()) w.dispatch({ type: 'release', velocity: [0, 0, 0] });
  const fetchIn = (): boolean => {
    const f = w.crew('fetch');
    return !!f && w.mode('fetch') === 'crew' && geo.inGap(f.x, f.z, 0.3);
  };
  const waitGap = (sec: number): boolean => {
    for (let i = 0; i < steps(sec); i++) {
      if (fetchIn()) return true;
      run(1);
    }
    return fetchIn();
  };
  if (d.kind < 28) {
    // a crate (two, stacked) into the gap
    const n = d.kind < 22 ? 1 : 2;
    const said: string[] = [];
    for (let i = 0; i < n; i++) {
      const all = takeable(w);
      if (all.length === 0) break;
      // off the pad first, then off the belt (riding: 'machine'? it rides free on the belt's surface), then anywhere
      const pad = PAD(w);
      const onPad = all.filter((id) => hz(w.motion(id)!.pose.p, pad[0], pad[1]) < 0.6);
      const onBeltNow = all.filter((id) => ridingBelt(w, id));
      const pool = d.pick < 0.4 && onPad.length ? onPad : d.pick < 0.7 && onBeltNow.length ? onBeltNow : all;
      const id = pool[Math.floor(d.pick * 997) % pool.length]!;
      const h = Math.max(...[0, 2].map((j) => w.halfExtents(id)![j]!));
      const [x, z] = spotAt(geo, spot, h);
      const top = i === 0 ? 0 : 0.85; // (the second on top of the first)
      if (d.throwIt && i === 0) throwTo(w, run, id, [x, 0, z], d.hard, d.dir);
      else setDown(w, run, id, [x, top, z]);
      said.push(`${id} ${d.throwIt && i === 0 ? `thrown x${d.hard.toFixed(1)}` : 'set'} to (${x.toFixed(2)}, ${z.toFixed(2)}) ${spot.across}${spot.across === 'tape' ? '' : spot.side > 0 ? ' right' : ' left'} u ${spot.u.toFixed(2)}`);
    }
    return said.length ? { step, kind: n === 1 ? 'crate-in-gap' : 'two-stacked', what: said.join('; ') } : null;
  }
  if (d.kind < 44) {
    // Fetch picked up: now, or once he carries a crate
    if (d.withCrate) for (let i = 0; i < steps(d.waitFor) && !(w.crew('fetch')?.carrying && w.mode('fetch') === 'crew'); i++) run(1);
    const m = w.mode('fetch');
    if (m !== 'crew' && m !== 'free') return null;
    if (w.crew('fetch')?.state === 'jetpack') return null;
    const carried = w.crew('fetch')?.carrying ?? null;
    const sp: Spot = { ...spot, across: spot.across === 'beside' ? 'tape' : spot.across };
    const [x, z] = d.around ? aroundMachine(d.aroundAt, d.margin) : spotAt(geo, sp, 0.6);
    if (d.throwIt) throwTo(w, run, 'fetch', [x, 0, z], d.hard, d.dir, d.hold);
    else setDown(w, run, 'fetch', [x, 0, z], d.hold);
    const said = d.around ? `round the machine, ${d.margin.toFixed(2)} off` : `${sp.across}${sp.across === 'tape' ? '' : sp.side > 0 ? ' right' : ' left'}`;
    return { step, kind: d.around ? 'fetch-round-machine' : 'fetch-in-gap', what: `fetch${carried ? ` (with ${carried})` : ''} ${d.throwIt ? `thrown x${d.hard.toFixed(1)}` : 'set'} to (${x.toFixed(2)}, ${z.toFixed(2)}) ${said}` };
  }
  if (d.kind < 52) {
    const there = waitGap(d.waitFor);
    w.dispatch({ type: 'undo' });
    run(1);
    return { step: w.step, kind: 'undo', what: `UNDO ${there ? 'as he passes' : '(he never came)'}` };
  }
  if (d.kind < 58) {
    if (!w.machine(WORKSTATION.unit)) return null;
    const ws = w.machine(WORKSTATION.unit) as { crate: Id | null };
    const crate = LEDGER_FIXTURE.crate;
    let did = '';
    if (ws.crate === null && w.mode(crate) === 'free') {
      w.dispatch({ type: 'grab', id: crate, grip: w.motion(crate)!.pose.p });
      run(1);
      w.dispatch({ type: 'place', at: WORKSTATION.chuck });
      run(2);
      did = 'docked; ';
      run(steps(2));
    }
    if ((w.machine(WORKSTATION.unit) as { crate: Id | null }).crate === null) return did ? { step, kind: 'dock', what: did } : null;
    const there = waitGap(d.waitFor);
    w.dispatch({ type: 'press', id: WORKSTATION.eject });
    run(1);
    return { step, kind: 'dock-eject', what: `${did}ejected ${there ? 'as he passes behind' : '(he never came)'}` };
  }
  if (d.kind < 63) {
    w.dispatch({ type: 'press', id: 'button' });
    run(1);
    return { step, kind: 'button', what: 'the Button' };
  }
  if (d.kind < 65) {
    w.dispatch({ type: 'reset' });
    run(1);
    return { step, kind: 'reset', what: 'Reset the workshop' };
  }
  if (d.kind < 80) {
    // the pad's and the belt's crates to the open bench far right (never the stack's)
    const pad = PAD(w);
    const moved: string[] = [];
    for (const id of takeable(w)) {
      const p = w.motion(id)!.pose.p;
      const there = hz(p, pad[0], pad[1]) < 0.6 || ridingBelt(w, id);
      if (!there) continue;
      setDown(w, run, id, [5.4 - 0.65 * ((k + moved.length) % 3), 0, 1.9 + 0.65 * (Math.floor((k + moved.length) / 3) % 2)]);
      moved.push(id);
    }
    return moved.length ? { step, kind: 'pad-belt-away', what: `${moved.join(' ')} off the pad and the belt` } : null;
  }
  if (d.kind < QUIET_FROM) {
    const [sx, sz] = STACK(w);
    const on = takeable(w).filter((id) => hz(w.motion(id)!.pose.p, sx, sz) < 0.6).sort((a, b) => w.motion(b)!.pose.p[1] - w.motion(a)!.pose.p[1]);
    if (!on.length) return null;
    const b = w.scene.mouths!.find((m) => m.id === w.scene.runner.rounds!.mouth)!;
    setDown(w, run, on[0]!, [b.drop[0] + 1.2, b.drop[1], b.drop[2]]);
    return { step, kind: 'stack-to-belt', what: `${on[0]} off the stack onto the belt` };
  }
  return null; // (the caller waits `quiet`)
}

/**
 * A point round the workstation's base (bench coordinates, the same on either bench), `m` off it: `u` 0 at its left
 * end's front, along the left end, the back and the right end to 1 at the right end's front (never its front: the belt).
 */
export function aroundMachine(u: number, m: number): [number, number] {
  const B = WORKSTATION.base;
  const x0 = B.c[0] - B.half[0] - m, x1 = B.c[0] + B.half[0] + m, z0 = B.c[2] - B.half[2] - m, zf = B.c[2] + B.half[2] - 0.2;
  const legs = [zf - z0, x1 - x0, zf - z0];
  let d = u * legs.reduce((a, b) => a + b, 0);
  if (d <= legs[0]!) return [x0, zf - d];
  d -= legs[0]!;
  if (d <= legs[1]!) return [x0 + d, z0];
  d -= legs[1]!;
  return [x1, z0 + d];
}

/** The hand takes `id`, lifts it, carries it over `to` and sets it down there (tap-then-tap), after holding it `hold` steps. */
export function setDown(w: World, run: (n: number) => void, id: Id, to: Vec3, hold = 0): void {
  const m = w.motion(id);
  if (!m) return;
  w.dispatch({ type: 'grab', id, grip: m.pose.p });
  run(1);
  if (w.holding()?.id !== id) return;
  for (let i = 0; i < hold; i++) {
    w.dispatch({ type: 'carry', target: [to[0], 2.4, to[2]] });
    run(1);
  }
  w.dispatch({ type: 'place', at: to });
  run(2);
}

/** The hand takes `id` and throws it at `to` from 1.4 away (direction `dir`), `hard` times the speed that lands it there. */
export function throwTo(w: World, run: (n: number) => void, id: Id, to: Vec3, hard: number, dir: number, hold = 0): void {
  const m = w.motion(id);
  if (!m) return;
  w.dispatch({ type: 'grab', id, grip: m.pose.p });
  run(1);
  if (w.holding()?.id !== id) return;
  const back = 1.4;
  const from: Vec3 = [to[0] + Math.sin(dir) * back, 1.9, to[2] + Math.cos(dir) * back];
  const p0 = w.motion(id)!.pose.p;
  const n = 24 + hold;
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    w.dispatch({ type: 'carry', target: [p0[0] + (from[0] - p0[0]) * f, Math.max(p0[1], from[1]) + 0.3 * Math.sin(Math.PI * f), p0[2] + (from[2] - p0[2]) * f] });
    run(1);
  }
  for (let i = 0; i < 12; i++) {
    w.dispatch({ type: 'carry', target: from });
    run(1);
  }
  const at = w.motion(id)!.pose.p;
  const g = Math.abs(w.scene.gravity);
  const h = w.halfExtents(id)![1];
  const vy = 1;
  const T = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0.05, at[1] - h))) / g;
  const dx = to[0] - at[0], dz = to[2] - at[2];
  w.dispatch({ type: 'release', velocity: [(dx / T) * hard, vy, (dz / T) * hard] });
  run(1);
}

// ───────────── the watcher ─────────────

export interface Stall { seed: string; t: number; dur: number; state: string; at: string; s: number; carrying: Id | null; why: string; near: string; recent: string }
export interface Seen {
  sessions: number;
  seconds: number;
  feeds: number;
  /** His body's least clearance from each fixed body (minus: overlapping), while on his own wheels. */
  body: Record<string, number>;
  bodyWorst: string;
  bodyAt: Record<string, string>;
  /** ...on his tape (not getting up or hurrying back after a throw or a set-down, not knocked). */
  bodyTape: Record<string, number>;
  bodyTapeAt: Record<string, string>;
  /** Times the crate in his hands went into a fixed body (each entry, by body and size). */
  crateEpisodes: Record<string, number>;
  /** The crate in his hands': the same. */
  crate: Record<string, number>;
  crateWorst: string;
  crateAt: Record<string, string>;
  /** Every step the crate in his hands overlapped a fixed body, by body and the crate's size. */
  crateOver: Record<string, number>;
  /** ...and how deep at worst. */
  crateOverDeep: Record<string, number>;
  gapBodyAt: string;
  gapCrateAt: string;
  /** His body's least clearance from each fixed body while in the gap (the stretch measured), and the crate's. */
  gapBody: number;
  gapCrate: number;
  passes: number;
  passesCarrying: number;
  gapSeconds: number;
  stalls: Stall[];
  acts: Record<string, number>;
  /** Seconds from each disturbance to his next feed (null: none before the session ended). */
  recover: (number | null)[];
  cards: Record<string, number>;
  nudged: number;
  knocked: number;
  gaveUp: number;
  sweeps: number;
  sweepsFromGap: number;
  /** Crates left lying still on his tape in the gap: how long until they were off it, and what took them off. */
  leftOnTape: { seed: string; id: Id; t: number; dur: number; by: string }[];
  /** Crates he pushed while on his wheels (his box over theirs): how many contacts, and the farthest one was moved. */
  shoves: number;
  shovedFar: number;
  /** How far each shoved crate went while touching him (only those moved over 0.05). */
  shoved: number[];
  /** A crate lying on the stack moved over 0.3 off it by something other than a hand, a take or a sweep: what was near. */
  stackKnocked: string[];
  /** ...of them, with Fetch carrying another crate within 1.6 of the stack (the known R1 sweep). */
  stackKnockedCarrying: number;
  /** Revert's sweeps of a crate from the machine's collar (an ejected crate left waiting: known, R7). */
  collarSweeps: number;
  /** Crates in a fixed body (overlapping it > 0.05, at rest, over a second); crates below the bench top; crates still on his tape in the gap at the end. */
  inBody: string[];
  under: string[];
  blockingAtEnd: string[];
  /** Crates lying on his tape anywhere at the end of the quiet tail. */
  onTapeAtEnd: string[];
  /** Fetch, at the end of the quiet tail: not on his tape, not on his wheels. */
  fetchOff: string[];
  offTape: string[];
  attractLaps: number;
  /** (Plan L8) Each time his unit and his body parted after a step: his unit not `held` while his body is not his own, or `held` while it is, or his own body not where his unit says. */
  apart: string[];
}
export const fresh = (): Seen => ({ sessions: 0, seconds: 0, feeds: 0, body: {}, bodyWorst: '', bodyAt: {}, bodyTape: {}, bodyTapeAt: {}, crateEpisodes: {}, crate: {}, crateWorst: '', crateAt: {}, crateOver: {}, crateOverDeep: {}, gapBodyAt: '', gapCrateAt: '', gapBody: Infinity, gapCrate: Infinity, passes: 0, passesCarrying: 0, gapSeconds: 0, stalls: [], acts: {}, recover: [], cards: {}, nudged: 0, knocked: 0, gaveUp: 0, sweeps: 0, sweepsFromGap: 0, leftOnTape: [], shoves: 0, shovedFar: 0, shoved: [], stackKnocked: [], stackKnockedCarrying: 0, collarSweeps: 0, inBody: [], under: [], blockingAtEnd: [], onTapeAtEnd: [], fetchOff: [], offTape: [], attractLaps: 0, apart: [] });

/** States in which he means to be moving: still in one this long is a stall. */
const MOVING = new Set(['roll', 'skid', 'return', 'knocked', 'jetpack']);
/** States off his tape on purpose: getting up after a throw or a set-down, hurrying back, knocked; and frozen by a rung wherever that found him. */
const AFTER_THROW = new Set(['shrug', 'return', 'knocked', 'frozen']);
export const STALL_S = 3;
/** Idle with a crate in his hands longer than this (his own watchdog sets it down at 7 s): a stall. */
export const IDLE_CARRY_S = 9;
/** Lying loose (thrown, set down, not in a hand) longer than this without getting up (his own rule: 2.5 s still): a stall. */
export const LYING_S = 6;

export interface Watch {
  step(ev: readonly SimEvent[]): void;
  disturbed(a: Act): void;
  end(): void;
  /** The last few seconds, for a fault's trace. */
  recent(): string;
}

export function watcher(w: World, geo: GapGeo, seen: Seen, seed: string, t0: number): Watch {
  const fetchHalf = w.scene.parts.find((p) => p.id === 'fetch')!.half!;
  const ring: string[] = [];
  let lastLetGo: Id | null = null;
  let tookAt = 0;
  let tookFrom = '';
  let wasCarrying: Id | null = null;
  const pending: number[] = [];
  let anchor: { x: number; z: number; step: number } | null = null;
  let stall: Stall | null = null;
  let idleCarry = 0;
  let lying = 0;
  let wasApart = false;
  let inGapNow = false;
  let entered: { end: 0 | 1; carrying: boolean } | null = null;
  const onTape = new Map<Id, number>();
  const inBodyFor = new Map<Id, number>();
  const contact = new Map<Id, Vec3>();
  const inside = new Set<string>();
  const pushed = new Map<Id, { from: Vec3; until: number }>();
  const onStack = new Map<Id, { p: Vec3; since: number }>();
  const tt = (): number => (w.step - t0) / HZ;
  const where = (x: number, z: number): string => `(${x.toFixed(2)}, ${z.toFixed(2)})`;
  const near = (x: number, z: number): string => {
    const me: Foot = { id: 'fetch', c: [x, z], half: [fetchHalf[0], fetchHalf[2]], yaw: w.crew('fetch')!.heading, bottom: 0, top: 1.5 };
    const fixed = geo.feet.filter((f) => f.top > 0.01).map((f) => [f.id, clearance(me, f)] as const).filter(([, c]) => c < 0.3).map(([id, c]) => `${id} ${c.toFixed(2)}`);
    const loose = [...w.parts()].filter((p) => p.id !== 'fetch' && (w.mode(p.id) === 'free' || w.mode(p.id) === 'crew') && w.motion(p.id)!.pose.p[1] > -1).map((p) => [p.id, hz(w.motion(p.id)!.pose.p, x, z)] as const).filter(([, d]) => d < 1.2).map(([id, d]) => `${id} ${d.toFixed(2)}`);
    const rv = w.crew('revert');
    const rd = rv ? Math.hypot(rv.x - x, rv.z - z) : Infinity;
    return [...fixed, ...loose, ...(rd < 2 ? [`revert ${rd.toFixed(2)} (${rv!.state})`] : [])].join(', ') || 'nothing';
  };
  const box = (id: Id, p: readonly number[], half: readonly number[], yaw: number): Foot => ({ id, c: [p[0]!, p[2]!], half: [half[0]!, half[2]!], yaw, bottom: p[1]! - half[1]!, top: p[1]! + half[1]! });
  const closeStall = (): void => {
    if (stall) seen.stalls.push(stall);
    stall = null;
  };
  const stalled = (why: string, since: number): void => {
    const f = w.crew('fetch')!;
    if (!stall) stall = { seed, t: Math.round(since * 10) / 10, dur: 0, state: f.state, at: where(f.x, f.z), s: Math.round(geo.path.nearest(f.x, f.z) * 100) / 100, carrying: f.carrying, why, near: near(f.x, f.z), recent: ring.slice(-6).join(' | ') };
    stall.dur = Math.round((tt() - stall.t) * 10) / 10;
  };
  return {
    recent: () => ring.slice(-8).join(' | '),
    disturbed(a) {
      pending.push(w.step);
      seen.acts[a.kind] = (seen.acts[a.kind] ?? 0) + 1;
      ring.push(`${tt().toFixed(1)} HAND ${a.what}`);
      if (ring.length > 40) ring.shift();
    },
    step(ev) {
      const f = w.crew('fetch');
      if (!f) return;
      const mode = w.mode('fetch');
      const pose = w.motion('fetch')!.pose;
      for (const e of ev) {
        if (e.type === 'taken-in' && e.mouth === w.scene.runner.rounds!.mouth && e.part === lastLetGo) {
          seen.feeds++;
          lastLetGo = null;
          for (const s of pending) seen.recover.push(Math.round(((w.step - s) / HZ) * 10) / 10);
          pending.length = 0;
        }
        if (e.type === 'card' && e.by === 'fetch') seen.cards[e.content] = (seen.cards[e.content] ?? 0) + 1;
        if (e.type === 'crew.nudged' && e.id === 'fetch') seen.nudged++;
        if (e.type === 'crew.knocked' && e.id === 'fetch') seen.knocked++;
        if (e.type === 'crew.gaveUp' && e.id === 'fetch') seen.gaveUp++;
        if (e.type === 'revert.sweep') {
          seen.sweeps++;
          if (e.from.p[1] > 1.2 && Math.hypot(e.from.p[0] - WORKSTATION.collar[0], e.from.p[2] - WORKSTATION.collar[2]) < 0.5) seen.collarSweeps++;
          if (geo.inGap(e.from.p[0], e.from.p[2], 1.2)) seen.sweepsFromGap++;
        }
        if (e.type === 'crew.state' && e.id === 'fetch') {
          ring.push(`${tt().toFixed(1)} ${e.from}->${e.state} ${where(f.x, f.z)}${f.carrying ? ` +${f.carrying}` : ''}`);
          if (ring.length > 40) ring.shift();
        }
      }
      // what he let go of where (a feed is a crate he let go of that the belt then takes in)
      if (wasCarrying && f.carrying === null && f.state === 'place') lastLetGo = wasCarrying;
      if (f.carrying && f.carrying !== wasCarrying) {
        tookAt = w.step;
        const l = w.part(f.carrying)?.location;
        tookFrom = l?.at === 'rest' ? where(l.pose.p[0], l.pose.p[2]) : (l?.at ?? '?');
      }
      wasCarrying = f.carrying;
      // (plan L8) his body and his unit: `held` exactly when the body is not his own; his own where he says (each parting once)
      const parted = (f.state === 'held') !== (mode !== 'crew') ? `unit ${f.state}, body ${mode}` : mode === 'crew' && Math.hypot(pose.p[0] - f.x, pose.p[2] - f.z) > 1e-3 ? `unit ${f.state}, body ${Math.hypot(pose.p[0] - f.x, pose.p[2] - f.z).toFixed(3)} from it` : null;
      if (parted && !wasApart) seen.apart.push(`${seed} t ${tt().toFixed(1)} ${parted} at ${where(f.x, f.z)}`);
      wasApart = parted !== null;
      const onWheels = mode === 'crew' && f.state !== 'jetpack';
      // 1. his body and the crate in his hands against every fixed body (with its real height)
      if (onWheels) {
        const me = box('fetch', pose.p, fetchHalf, f.heading);
        const gap = geo.inGap(f.x, f.z, 0.3);
        const close = (a: Foot, ft: Foot): boolean => Math.hypot(a.c[0] - ft.c[0], a.c[1] - ft.c[1]) < geo.radius.get(ft.id)! + Math.hypot(a.half[0], a.half[1]) + 1.5 && ft.bottom < a.top - 0.01 && ft.top > a.bottom + 0.01;
        for (const ft of geo.feet) {
          if (!close(me, ft)) continue;
          const c = Math.round(clearance(me, ft) * 1000) / 1000;
          const said = (): string => `${c.toFixed(3)} at ${where(f.x, f.z)} heading ${f.heading.toFixed(2)} ${f.state}${f.carrying ? ` +${f.carrying}` : ''} (${seed} t ${tt().toFixed(1)})`;
          if (!AFTER_THROW.has(f.state) && c < (seen.bodyTape[ft.id] ?? Infinity)) {
            seen.bodyTape[ft.id] = c;
            seen.bodyTapeAt[ft.id] = said();
          }
          if (c < (seen.body[ft.id] ?? Infinity)) {
            seen.body[ft.id] = c;
            seen.bodyAt[ft.id] = said();
            if (c <= Math.min(...Object.values(seen.body))) seen.bodyWorst = `${ft.id} ${said()}`;
          }
          if (gap && c < seen.gapBody) {
            seen.gapBody = c;
            seen.gapBodyAt = `${ft.id} ${said()}`;
          }
        }
        const nowInside = new Set<string>();
        // (the crate in his hands: not while it comes into them, `pickup`, from where it lay, perhaps against a body)
        if (f.carrying && w.mode(f.carrying) === 'crew' && f.state !== 'pickup') {
          const cp = w.motion(f.carrying)!.pose;
          const hx = w.halfExtents(f.carrying)!;
          const cb = box(f.carrying, cp.p, hx, yawOf(cp.q));
          const size = w.part(f.carrying)!.size;
          for (const ft of geo.feet) {
            if (!close(cb, ft)) continue;
            const c = Math.round(clearance(cb, ft) * 1000) / 1000;
            const key = `${ft.id} ${size}`;
            if (c < 0) seen.crateOver[key] = (seen.crateOver[key] ?? 0) + 1;
            if (c < 0 && !inside.has(key)) seen.crateEpisodes[key] = (seen.crateEpisodes[key] ?? 0) + 1;
            if (c < 0) nowInside.add(key);
            if (c < 0 && c < (seen.crateOverDeep[key] ?? 0)) seen.crateOverDeep[key] = c;
            const said = (): string => `${c.toFixed(3)}: ${f.carrying} (${size}) at ${where(cp.p[0], cp.p[2])} y ${cp.p[1].toFixed(2)} yaw ${yawOf(cp.q).toFixed(2)} up ${(1 - 2 * (cp.q[0] ** 2 + cp.q[2] ** 2)).toFixed(2)}, ${((w.step - tookAt) / HZ).toFixed(2)} s after he took it from ${tookFrom}; he at ${where(f.x, f.z)} heading ${f.heading.toFixed(2)} ${f.state} (${seed} t ${tt().toFixed(1)})`;
            if (c < (seen.crate[ft.id] ?? Infinity)) {
              seen.crate[ft.id] = c;
              seen.crateAt[ft.id] = said();
              if (c <= Math.min(...Object.values(seen.crate))) seen.crateWorst = `${ft.id} ${said()}`;
            }
            if (gap && c < seen.gapCrate) {
              seen.gapCrate = c;
              seen.gapCrateAt = `${ft.id} ${said()}`;
            }
          }
        }
        inside.clear();
        for (const k2 of nowInside) inside.add(k2);
        // his box over a loose crate's: a shove (how far it went while touching him)
        for (const id of CRATES) {
          if (w.mode(id) !== 'free') {
            contact.delete(id);
            continue;
          }
          const p = w.motion(id)!.pose;
          const c = clearance(me, box(id, p.p, w.halfExtents(id)!, yawOf(p.q)));
          const touching = c < 0.01 && p.p[1] - w.halfExtents(id)![1] < me.top;
          if (touching && !contact.has(id)) {
            contact.set(id, p.p);
            seen.shoves++;
          } else if (!touching && contact.has(id)) {
            // how far it went while he touched it, and on until it came to rest (or a second)
            pushed.set(id, { from: contact.get(id)!, until: w.step + steps(1) });
            contact.delete(id);
          }
        }
        // passes through the gap: in at one end, out at the other
        const s = geo.path.nearest(f.x, f.z);
        if (gap) {
          seen.gapSeconds += 1 / HZ;
          if (!inGapNow) entered = { end: s - geo.s0 < geo.s1 - s ? 0 : 1, carrying: f.carrying !== null };
          inGapNow = true;
        } else if (inGapNow) {
          inGapNow = false;
          const out = s < geo.s0 ? 0 : s > geo.s1 ? 1 : null;
          if (entered && out !== null && out !== entered.end) {
            seen.passes++;
            if (entered.carrying || f.carrying) seen.passesCarrying++;
          }
          entered = null;
        }
        // off his tape on his wheels and not on his way back to it
        const [px, pz] = geo.path.at(s);
        if (Math.hypot(f.x - px, f.z - pz) > 0.1 && f.state !== 'return' && f.state !== 'knocked' && f.state !== 'shrug' && f.state !== 'frozen') seen.offTape.push(`${seed} t ${tt().toFixed(1)} ${f.state} ${where(f.x, f.z)}`);
      } else {
        inGapNow = false;
        entered = null;
        contact.clear();
      }
      for (const [id, pu] of pushed) {
        const m = w.motion(id)!;
        if (m.mode !== 'free') pushed.delete(id); // (taken in by a machine, held, swept, off the edge: not his shove's)
        else if (!m.awake || w.step >= pu.until) {
          const d = Math.round(hz(pu.from, m.pose.p[0], m.pose.p[2]) * 100) / 100;
          if (d > 0.05) seen.shoved.push(d);
          seen.shovedFar = Math.max(seen.shovedFar, d);
          pushed.delete(id);
        }
      }
      // the stack: a crate lying on it a second, moved off it (over 0.3) by anything but a hand, Fetch's take or a sweep
      const [sx, sz] = w.scene.runner.rounds!.stack;
      for (const id of CRATES) {
        const m = w.motion(id)!;
        const onIt = m.mode === 'free' && !m.awake && hz(m.pose.p, sx, sz) <= w.scene.runner.rounds!.stackRadius;
        const was = onStack.get(id);
        if (onIt && !was) onStack.set(id, { p: m.pose.p, since: w.step });
        else if (was && (m.mode !== 'free' || ev.some((e) => e.type === 'part.grabbed' && e.id === id))) onStack.delete(id);
        else if (was && hz(was.p, m.pose.p[0], m.pose.p[2]) > 0.3) {
          if (w.step - was.since >= steps(1) && f.carrying !== id) {
            const other = CRATES.filter((o) => o !== id && w.motion(o)!.awake && hz(w.motion(o)!.pose.p, m.pose.p[0], m.pose.p[2]) < 1.2);
            const fd = Math.hypot(f.x - sx, f.z - sz);
            if (f.carrying && fd < 1.6) seen.stackKnockedCarrying++;
            seen.stackKnocked.push(`${seed} t ${tt().toFixed(1)} ${id} off the stack to ${where(m.pose.p[0], m.pose.p[2])}; fetch ${f.state} ${fd.toFixed(2)} from the stack${f.carrying ? ` carrying ${f.carrying}` : ''}; moving near: ${other.join(' ') || 'none'}`);
          }
          onStack.delete(id);
        }
      }
      // 2. stalls: meaning to move and not moving; idle with a crate; lying loose
      const held = w.holding()?.id === 'fetch';
      if (onWheels && MOVING.has(f.state)) {
        if (!anchor || Math.hypot(f.x - anchor.x, f.z - anchor.z) > 0.05) {
          anchor = { x: f.x, z: f.z, step: w.step };
          if (stall?.why === 'still') closeStall();
        } else if (w.step - anchor.step >= steps(STALL_S)) stalled('still', (anchor.step - t0) / HZ);
      } else {
        anchor = null;
        if (stall?.why === 'still') closeStall();
      }
      idleCarry = onWheels && f.state === 'idle' && f.carrying ? idleCarry + 1 : 0;
      if (idleCarry >= steps(IDLE_CARRY_S)) stalled('idle with a crate', tt() - IDLE_CARRY_S);
      else if (stall?.why === 'idle with a crate') closeStall();
      // (not while a rung plays: he waits for its end on purpose, crew/fetch.ts)
      lying = mode === 'free' && !held && !w.bracketed ? lying + 1 : 0;
      // (his body loose and his unit not waiting on it, `held`, but working without it: the desync after a throw and the
      // Button that plan L8 cured; workstation-gap.test.ts)
      const why = f.state === 'held' ? 'lying loose' : 'body loose, unit working';
      if (lying >= steps(LYING_S)) stalled(why, tt() - LYING_S);
      else if (stall?.why === 'lying loose' || stall?.why === 'body loose, unit working') closeStall();
      // 3. crates left lying on his tape in the gap; crates in a body; under the bench
      for (const id of CRATES) {
        const m = w.motion(id)!;
        // (lying still there to begin; then until it is off his tape in the gap, still or not)
        const there = m.mode === 'free' && (onTape.has(id) || !m.awake) && geo.inGap(m.pose.p[0], m.pose.p[2], Math.hypot(fetchHalf[0], fetchHalf[2]));
        if (there && !onTape.has(id)) onTape.set(id, w.step);
        else if (!there && onTape.has(id)) {
          const since = onTape.get(id)!;
          onTape.delete(id);
          if (w.step - since >= steps(1)) {
            const by = ev.some((e) => e.type === 'revert.sweep' && e.part === id) || m.mode === 'machine' ? 'revert' : w.holding()?.id === id || ev.some((e) => e.type === 'part.grabbed' && e.id === id) ? 'hand' : ev.some((e) => e.type === 'reset') ? 'reset' : f.carrying === id ? 'fetch took it' : Math.hypot(f.x - m.pose.p[0], f.z - m.pose.p[2]) < 1.3 ? 'fetch pushed it' : m.mode;
            seen.leftOnTape.push({ seed, id, t: Math.round(((since - t0) / HZ) * 10) / 10, dur: Math.round(((w.step - since) / HZ) * 10) / 10, by });
          }
        }
        if (m.mode === 'free') {
          // its middle inside a fixed body (inside its footprint, between its bottom and its top): lost in it
          const inside = geo.feet.find((ft) => ft.bottom < m.pose.p[1] && ft.top > m.pose.p[1] && distTo(ft, m.pose.p[0], m.pose.p[2]) === 0);
          inBodyFor.set(id, inside ? (inBodyFor.get(id) ?? 0) + 1 : 0);
          if (inside && inBodyFor.get(id) === steps(1)) seen.inBody.push(`${seed} t ${tt().toFixed(1)} ${id} inside ${inside.id} at ${where(m.pose.p[0], m.pose.p[2])} y ${m.pose.p[1].toFixed(2)}`);
          const b = w.scene.bench;
          if (!m.awake && m.pose.p[1] < b.top - 0.05 && m.pose.p[0] > b.minX && m.pose.p[0] < b.maxX && m.pose.p[2] > b.minZ && m.pose.p[2] < b.maxZ) seen.under.push(`${seed} t ${tt().toFixed(1)} ${id} at ${m.pose.p.map((v) => v.toFixed(2)).join(', ')}`);
        }
      }
    },
    end() {
      if (stall) seen.fetchOff.push(`${seed} stalled at the end: ${stall.why} ${stall.state} at ${stall.at} since t ${stall.t}`);
      closeStall();
      for (let i = 0; i < pending.length; i++) seen.recover.push(null);
      for (const [id, since] of onTape) seen.blockingAtEnd.push(`${seed} ${id} on his tape in the gap since t ${((since - t0) / HZ).toFixed(1)} at ${where(w.motion(id)!.pose.p[0], w.motion(id)!.pose.p[2])}`);
      // anywhere on his tape (still, in his footprint of it): he will shove it on every pass
      for (const id of CRATES) {
        const m = w.motion(id)!;
        if (m.mode !== 'free' || m.pose.p[1] > 1.5) continue;
        const sv = geo.path.nearest(m.pose.p[0], m.pose.p[2]);
        const [qx, qz] = geo.path.at(sv);
        if (Math.hypot(m.pose.p[0] - qx, m.pose.p[2] - qz) < Math.hypot(fetchHalf[0], fetchHalf[2])) seen.onTapeAtEnd.push(`${seed} ${id} at ${where(m.pose.p[0], m.pose.p[2])} (s ${sv.toFixed(2)}${w.touched(id) ? ', touched' : ''})`);
      }
      const f = w.crew('fetch')!;
      const s = geo.path.nearest(f.x, f.z);
      const [px, pz] = geo.path.at(s);
      // (on his way back, or mid-knock at the last step: a crate lying by his tape that he rolled into, plan L8's soak, gap-53
      // at 244.35 s, 0.8 s of slide and wobble; stuck in either is a stall, asserted apart)
      if (w.mode('fetch') !== 'crew' || (Math.hypot(f.x - px, f.z - pz) > 0.05 && f.state !== 'return' && f.state !== 'knocked')) seen.fetchOff.push(`${seed} ${w.mode('fetch')} ${f.state} at ${where(f.x, f.z)}, ${Math.hypot(f.x - px, f.z - pz).toFixed(2)} off his tape`);
    },
  };
}

/** The median and the worst of a list (nulls: none before the end, counted apart). */
export function spread(xs: readonly (number | null)[]): { n: number; median: number | null; p90: number | null; worst: number | null; none: number } {
  const v = xs.filter((x): x is number => x !== null).sort((a, b) => a - b);
  const q = (f: number): number | null => (v.length ? v[Math.min(v.length - 1, Math.floor(f * v.length))]! : null);
  return { n: xs.length, median: q(0.5), p90: q(0.9), worst: v.length ? v[v.length - 1]! : null, none: xs.length - v.length };
}

export type { Tape };
