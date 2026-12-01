// Plan L4 (2026-12-01): the workstation against the belt, Fetch behind it. Geometry for its tests: the scene's fixed
// bodies as footprints on the bench, how far a point is from them, the belt's footprint, Fetch's.
import type { SceneDesc } from '../../src/workshop/sim/scene.ts';
import type { Vec3 } from '../../src/workshop/sim/types.ts';
import { LINE, WORKSTATION } from '../../src/workshop/sim/scenes/bench.ts';
import { yawOf } from '../../src/workshop/sim/math.ts';

/** A fixed body's footprint on the bench (x, z): its middle, half extents and turn about +Y, and its top. */
export interface Foot {
  readonly id: string;
  readonly c: readonly [number, number];
  readonly half: readonly [number, number];
  readonly yaw: number;
  readonly bottom: number;
  readonly top: number;
}

/** Every fixed body of the scene but the bench top itself, as a footprint. */
export function feet(scene: SceneDesc): Foot[] {
  return scene.statics.flatMap((s) => {
    if (s.id === 'bench' || s.shape.type !== 'box') return [];
    const h = s.shape.half;
    return [{ id: s.id, c: [s.pose.p[0], s.pose.p[2]] as const, half: [h[0], h[2]] as const, yaw: yawOf(s.pose.q), bottom: s.pose.p[1] - h[1], top: s.pose.p[1] + h[1] }];
  });
}

/** How far (x, z) is from a footprint (0 inside). */
export function distTo(f: Foot, x: number, z: number): number {
  const dx = x - f.c[0], dz = z - f.c[1];
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  // into the body's own frame (a turn of `yaw` about +Y takes its +x to (cos, -sin) on the bench)
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const ox = Math.max(0, Math.abs(lx) - f.half[0]), oz = Math.max(0, Math.abs(lz) - f.half[1]);
  return Math.hypot(ox, oz);
}

/** The nearest fixed body to (x, z), and how far it is. */
export function nearestBody(scene: SceneDesc, x: number, z: number, skip: (id: string) => boolean = () => false): { id: string; d: number } {
  let best = { id: '', d: Infinity };
  for (const f of feet(scene)) {
    if (skip(f.id)) continue;
    const d = distTo(f, x, z);
    if (d < best.d) best = { id: f.id, d };
  }
  return best;
}

/** Do two footprints overlap (separating axes)? */
function overlap(a: Foot, b: Foot): boolean {
  const axes = (f: Foot): [number, number][] => [[Math.cos(f.yaw), -Math.sin(f.yaw)], [Math.sin(f.yaw), Math.cos(f.yaw)]];
  const reach = (f: Foot, ax: [number, number]): number => axes(f).reduce((s, u, i) => s + f.half[i]! * Math.abs(u[0] * ax[0] + u[1] * ax[1]), 0);
  const d: [number, number] = [b.c[0] - a.c[0], b.c[1] - a.c[1]];
  return [...axes(a), ...axes(b)].every((ax) => Math.abs(d[0] * ax[0] + d[1] * ax[1]) < reach(a, ax) + reach(b, ax) - 1e-6);
}

/** How deep two footprints overlap: the least overlap along the separating axes (0 when apart). */
function depth(a: Foot, b: Foot): number {
  const axes = (f: Foot): [number, number][] => [[Math.cos(f.yaw), -Math.sin(f.yaw)], [Math.sin(f.yaw), Math.cos(f.yaw)]];
  const reach = (f: Foot, ax: [number, number]): number => axes(f).reduce((s, u, i) => s + f.half[i]! * Math.abs(u[0] * ax[0] + u[1] * ax[1]), 0);
  const d: [number, number] = [b.c[0] - a.c[0], b.c[1] - a.c[1]];
  return Math.max(0, Math.min(...[...axes(a), ...axes(b)].map((ax) => reach(a, ax) + reach(b, ax) - Math.abs(d[0] * ax[0] + d[1] * ax[1]))));
}
/** Each fixed body a box (middle, half extents, turn about +Y) overlaps, and how deep (on the bench's plane). */
export function overlaps(scene: SceneDesc, p: readonly number[], half: readonly number[], yaw = 0): { id: string; depth: number }[] {
  const me: Foot = { id: '', c: [p[0]!, p[2]!], half: [half[0]!, half[2]!], yaw, bottom: p[1]! - half[1]!, top: p[1]! + half[1]! };
  return feet(scene).flatMap((f) => (f.bottom < me.top - 0.01 && f.top > me.bottom + 0.01 && overlap(me, f) ? [{ id: f.id, depth: depth(me, f) }] : []));
}

/** The fixed body a part's box (its middle, half extents, turn about +Y) overlaps, or null (standing on one is not overlapping it). */
export function inABody(scene: SceneDesc, p: readonly number[], half: readonly number[], yaw = 0): string | null {
  const me: Foot = { id: '', c: [p[0]!, p[2]!], half: [half[0]!, half[2]!], yaw, bottom: p[1]! - half[1]!, top: p[1]! + half[1]! };
  return feet(scene).find((f) => f.bottom < me.top - 0.01 && f.top > me.bottom + 0.01 && overlap(me, f))?.id ?? null;
}

/** The belt's carrying surface on the bench (x, z). */
export const BELT = { minX: LINE.belt.from, maxX: LINE.belt.to, minZ: LINE.belt.z - LINE.belt.halfWidth, maxZ: LINE.belt.z + LINE.belt.halfWidth } as const;
/** Is a part of half `h` at (x, z) over the belt? */
export const onBelt = (x: number, z: number, h = 0): boolean => x + h > BELT.minX && x - h < BELT.maxX && z + h > BELT.minZ && z - h < BELT.maxZ;

/** The machine's footprint (its base plate: the whole of it), and the strip between its front and the belt's front edge. */
export const MACHINE = {
  minX: WORKSTATION.base.c[0] - WORKSTATION.base.half[0],
  maxX: WORKSTATION.base.c[0] + WORKSTATION.base.half[0],
  back: Math.min(WORKSTATION.base.c[2] - WORKSTATION.base.half[2], WORKSTATION.headstock.c[2] - WORKSTATION.headstock.half[2]),
  front: WORKSTATION.base.c[2] + WORKSTATION.base.half[2],
} as const;

/** Does a body of half extents (hx, hz) at (x, z) reach into the space between the machine's front and the visitor, across its width (the strip to the belt, the belt and beyond)? */
export function betweenMachineAndVisitor(x: number, z: number, hx: number, hz: number): boolean {
  return x + hx > MACHINE.minX && x - hx < MACHINE.maxX && z + hz > MACHINE.front;
}

export const v3 = (p: readonly number[]): Vec3 => [p[0]!, p[1]!, p[2]!];
