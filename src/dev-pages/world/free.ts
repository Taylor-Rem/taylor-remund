/**
 * /dev/world/'s free roam (Taylor, 2026-12-07: "could you give me a free roam camera? It wouldn't be included in the
 * final build, but I would like to take a look at certain things from certain angles"). The camera's own stepping as
 * plain code, with no page in it: keys and a time step in, a pose out. Development only: this page is never built.
 *
 * Units are the house's (0.3 m). Yaw and pitch in degrees: yaw 0 looks toward -z, + turns left; pitch + looks up.
 * W A S D move along the view (forward with the pitch, so one flies where one looks), Q and E (or C and Space) down
 * and up the world; Shift faster, Alt (Option) slower; the arrows turn; - and = widen and narrow the lens.
 */
import type { Pose, ViewId } from '../../workshop/view/world/contract.ts';
import { F, FB, LOFT } from '../../workshop/view/world/house/layout.ts';
import { POSES } from '../../workshop/view/world/house/views.ts';

type V3 = [number, number, number];

export interface FreePose {
  pos: V3;
  yaw: number;
  pitch: number;
  fov: number;
}
export interface FreeState extends FreePose {
  /** how fast it is moving now (eased toward what the keys ask) */
  vel: V3;
  /** the cruising speed, house units a second (the wheel sets it) */
  speed: number;
}
/** What the keys ask for this step: each axis -1..1, and the modifiers. */
export interface FreeInput {
  forward: number;
  right: number;
  up: number;
  fast: boolean;
  slow: boolean;
  /** turning, degrees a second (the arrows): yaw + left, pitch + up */
  turnYaw: number;
  turnPitch: number;
  /** the lens: + narrows, - widens (held keys) */
  lens: number;
}

export const FREE = {
  /** a generous box round the house and what is near it (the sky's dome goes with the camera, so it is inside) */
  box: { min: [-80, -30, -60] as V3, max: [110, 80, 100] as V3 },
  /** the pitch is held this far short of straight up and down */
  pitch: 85,
  fov: { min: 15, max: 100 },
  speed: { start: 10, min: 1, max: 120 },
  /** Shift and Alt (Option) */
  fast: 4,
  slow: 0.2,
  /** how quickly the motion follows the keys (1/s): about an eighth of a second to most of the way */
  ease: 8,
  /** the arrows turn this fast (degrees a second) */
  turn: 70,
  /** the lens keys: this factor a second */
  lens: 1.8,
  /** the near plane: the lens may come a hand's width from a thing */
  near: 0.1,
} as const;

/** No movement asked. */
export const STILL: FreeInput = { forward: 0, right: 0, up: 0, fast: false, slow: false, turnYaw: 0, turnPitch: 0, lens: 0 };

const RAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** The unit vector a yaw and a pitch look along. */
export function direction(yaw: number, pitch: number): V3 {
  const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
  return [-sy * cp, sp, -cy * cp];
}

/** The level unit vector to the right of a yaw. */
export function rightOf(yaw: number): V3 {
  return [Math.cos(yaw * RAD), 0, -Math.sin(yaw * RAD)];
}

/** A free state begun from any pose (the camera wherever it is). */
export function fromPose(p: Pose, speed: number = FREE.speed.start): FreeState {
  const d = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]];
  const n = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
  const yaw = Math.atan2(-d[0]! / n, -d[2]! / n) / RAD;
  const pitch = clamp(Math.asin(clamp(d[1]! / n, -1, 1)) / RAD, -FREE.pitch, FREE.pitch);
  return { pos: inBox([p.pos[0], p.pos[1], p.pos[2]]), yaw: wrap(yaw), pitch, fov: clamp(p.fov, FREE.fov.min, FREE.fov.max), vel: [0, 0, 0], speed: clamp(speed, FREE.speed.min, FREE.speed.max) };
}

/** The pose the camera takes (a target ten units ahead). */
export function toPose(s: FreePose): Pose {
  const d = direction(s.yaw, s.pitch);
  return { pos: [s.pos[0], s.pos[1], s.pos[2]], target: [s.pos[0] + d[0] * 10, s.pos[1] + d[1] * 10, s.pos[2] + d[2] * 10], fov: s.fov };
}

const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Held in the box. */
export function inBox(p: V3): V3 {
  return [0, 1, 2].map((i) => clamp(p[i]!, FREE.box.min[i]!, FREE.box.max[i]!)) as V3;
}

/** Turned by a drag or a look (degrees: yaw + left, pitch + up); the pitch held short of straight up and down. */
export function look(s: FreeState, yaw: number, pitch: number): FreeState {
  return { ...s, yaw: wrap(s.yaw + yaw), pitch: clamp(s.pitch + pitch, -FREE.pitch, FREE.pitch) };
}

/** The cruising speed scaled by a wheel's turn (a notch is about 100: away faster, toward slower), held in its range. */
export function wheelSpeed(s: FreeState, deltaY: number): FreeState {
  return { ...s, speed: clamp(s.speed * Math.exp(-deltaY * 0.004), FREE.speed.min, FREE.speed.max) };
}

/** The lens scaled (above 1 narrower, below wider), held in its range. */
export function lensBy(s: FreeState, factor: number): FreeState {
  return { ...s, fov: clamp(s.fov / factor, FREE.fov.min, FREE.fov.max) };
}

/** The velocity the keys ask for: along the view, right, and up the world; never faster than the speed asks. */
export function wanted(s: FreeState, i: FreeInput): V3 {
  const d = direction(s.yaw, s.pitch), r = rightOf(s.yaw);
  const v: V3 = [d[0] * i.forward + r[0] * i.right, d[1] * i.forward + i.up, d[2] * i.forward + r[2] * i.right];
  const n = Math.hypot(...v);
  if (n < 1e-9) return [0, 0, 0];
  const k = (s.speed * (i.fast ? FREE.fast : 1) * (i.slow ? FREE.slow : 1)) / Math.max(1, n);
  return [v[0] * k, v[1] * k, v[2] * k];
}

/**
 * One step of `dt` seconds. The velocity eases toward what the keys ask exponentially, and the position is that
 * motion's exact integral over the step, so a held key draws the same path at any frame rate. Turning and the lens
 * first (at their rates), then the motion along the new heading; the box holds it, and stops the motion into its side.
 */
export function step(s0: FreeState, i: FreeInput, dt: number): FreeState {
  if (!(dt > 0)) return s0;
  let s = i.turnYaw || i.turnPitch ? look(s0, i.turnYaw * dt, i.turnPitch * dt) : s0;
  if (i.lens) s = lensBy(s, Math.pow(FREE.lens, i.lens * dt));
  const w = wanted(s, i);
  const e = Math.exp(-FREE.ease * dt);
  const f = (1 - e) / FREE.ease;
  const pos: V3 = [0, 0, 0];
  const vel: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    pos[k] = s.pos[k]! + w[k]! * dt + (s.vel[k]! - w[k]!) * f;
    vel[k] = w[k]! + (s.vel[k]! - w[k]!) * e;
    if (pos[k]! < FREE.box.min[k]!) {
      pos[k] = FREE.box.min[k]!;
      vel[k] = Math.max(0, vel[k]!);
    } else if (pos[k]! > FREE.box.max[k]!) {
      pos[k] = FREE.box.max[k]!;
      vel[k] = Math.min(0, vel[k]!);
    }
  }
  return { ...s, pos, vel };
}

/** Is it at rest (nothing asked, the motion died away)? */
export const resting = (s: FreeState): boolean => Math.hypot(...s.vel) < 1e-3;

// ---------------------------------------------------------------- the keys (KeyboardEvent.code, so Option does not
// change the letters on a Mac)

const MOVE: Readonly<Record<string, [number, number, number]>> = {
  KeyW: [1, 0, 0],
  KeyS: [-1, 0, 0],
  KeyA: [0, -1, 0],
  KeyD: [0, 1, 0],
  KeyE: [0, 0, 1],
  Space: [0, 0, 1],
  KeyQ: [0, 0, -1],
  KeyC: [0, 0, -1],
};
const TURN: Readonly<Record<string, [number, number]>> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const LENS: Readonly<Record<string, number>> = { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1 };

/** Every key free roam takes (held keys; Shift and Alt are read off the event). */
export const FREE_CODES: ReadonlySet<string> = new Set([...Object.keys(MOVE), ...Object.keys(TURN), ...Object.keys(LENS), 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight']);

/** The input the held keys make. */
export function inputOf(held: ReadonlySet<string>, mods: { shift: boolean; alt: boolean }): FreeInput {
  const i = { ...STILL, fast: mods.shift, slow: mods.alt };
  for (const c of held) {
    const m = MOVE[c];
    if (m) {
      i.forward += m[0];
      i.right += m[1];
      i.up += m[2];
    }
    const t = TURN[c];
    if (t) {
      i.turnYaw += t[0] * FREE.turn;
      i.turnPitch += t[1] * FREE.turn;
    }
    const l = LENS[c];
    if (l) i.lens += l;
  }
  i.forward = clamp(i.forward, -1, 1);
  i.right = clamp(i.right, -1, 1);
  i.up = clamp(i.up, -1, 1);
  i.lens = clamp(i.lens, -1, 1);
  return i;
}

// ---------------------------------------------------------------- the address

/** `x,y,z,yaw,pitch,fov`: what `?free=` carries (two decimals of a unit, a tenth of a degree). */
export function encode(p: FreePose): string {
  const r = (v: number, k: number): string => String(Math.round(v * k) / k);
  return [r(p.pos[0], 100), r(p.pos[1], 100), r(p.pos[2], 100), r(p.yaw, 10), r(p.pitch, 10), r(p.fov, 10)].join(',');
}

/** The pose an address carries, held in the box and the limits; null when it does not say one. */
export function decode(text: string | null): FreePose | null {
  if (!text) return null;
  const v = text.split(',').map(Number);
  if (v.length !== 6 || v.some((x) => !Number.isFinite(x))) return null;
  return { pos: inBox([v[0]!, v[1]!, v[2]!]), yaw: wrap(v[3]!), pitch: clamp(v[4]!, -FREE.pitch, FREE.pitch), fov: clamp(v[5]!, FREE.fov.min, FREE.fov.max) };
}

// ---------------------------------------------------------------- where one is: the lights, the bench's sound

/** Each view's place: what its lights are for (the bench; the island in the hall; the corner; the bay; the bed). */
export const PLACES: Readonly<Record<ViewId, V3>> = {
  bench: [0, 3, 3],
  room: [10, F + 4, 15],
  vibe: [-20, LOFT + 4, 36],
  relax: [39, FB + 4, 21],
  loft: [-19.5, LOFT + 4, 22],
};

/** The nearest place; the one kept unless another is nearer by more than `margin` (so a boundary does not flicker). */
export function nearestPlace(p: readonly number[], keep: ViewId | null = null, margin = 2): ViewId {
  const d = (v: ViewId): number => Math.hypot(p[0]! - PLACES[v][0], p[1]! - PLACES[v][1], p[2]! - PLACES[v][2]);
  let best: ViewId = 'room';
  for (const v of Object.keys(PLACES) as ViewId[]) if (d(v) < d(best)) best = v;
  return keep && best !== keep && d(keep) - d(best) <= margin ? keep : best;
}

/**
 * How much of the bench is heard from a point, 0..1: full within `full` of the line from the bench to where its view
 * stands; down 24 dB at the room's rail (as in the room's view); nothing from the far rooms.
 */
export const BENCH_EAR = { full: 6, quiet: 27.5, floorDb: -60 } as const;
export function benchHeardAt(p: readonly number[]): number {
  const a = POSES.bench.target, b = POSES.bench.pos;
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0]! - a[0], p[1]! - a[1], p[2]! - a[2]];
  const t = clamp((ab[0]! * ap[0]! + ab[1]! * ap[1]! + ab[2]! * ap[2]!) / (ab[0]! ** 2 + ab[1]! ** 2 + ab[2]! ** 2), 0, 1);
  const d = Math.hypot(ap[0]! - ab[0]! * t, ap[1]! - ab[1]! * t, ap[2]! - ab[2]! * t);
  if (d <= BENCH_EAR.full) return 1;
  if (d >= BENCH_EAR.quiet) return 0;
  const db = (BENCH_EAR.floorDb * (d - BENCH_EAR.full)) / (BENCH_EAR.quiet - BENCH_EAR.full);
  return Math.pow(10, db / 20);
}
