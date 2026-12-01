/**
 * Plan L5: the crate in Fetch's hands and what stands on the bench (`fetch.ts`, its carry). Pure geometry, on the
 * bench's plane: a box as the swing sees it (its footing: middle, yaw, half extents across, and the heights it spans),
 * and whether two of them meet.
 *
 * The rule it serves (FETCH_TUNING.liftClear): the crate in his hands never swings into a part standing on the bench.
 * Where a turn or a run would carry it into one, he lifts it over first, its bottom clear of that part's top.
 */
import type { Pose, Vec3 } from '../types.ts';
import { yawOf } from '../math.ts';

/** A box on the bench as the swing sees it: its middle (x, z), its yaw, its half extents across (its own x and z), and the heights it spans. */
export interface Footing {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly hx: number;
  readonly hz: number;
  readonly lo: number;
  readonly hi: number;
}

/**
 * The footing of a box of half extents `h` at `pose`. Upright (or nearly), its own rectangle turned by its yaw; tipped,
 * the square round it on the bench's axes (its world extents: never smaller than the box).
 */
export function footingOf(pose: Pose, h: Vec3): Footing {
  const [qx, qy, qz, qw] = pose.q;
  // the rotation's rows: how far the box reaches along the world's x, y and z
  const r00 = 1 - 2 * (qy * qy + qz * qz), r01 = 2 * (qx * qy - qz * qw), r02 = 2 * (qx * qz + qy * qw);
  const r10 = 2 * (qx * qy + qz * qw), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qx * qw);
  const r20 = 2 * (qx * qz - qy * qw), r21 = 2 * (qy * qz + qx * qw), r22 = 1 - 2 * (qx * qx + qy * qy);
  const ey = Math.abs(r10) * h[0] + Math.abs(r11) * h[1] + Math.abs(r12) * h[2];
  const [x, y, z] = pose.p;
  if (Math.abs(r11) > 0.98) return { x, z, yaw: yawOf(pose.q), hx: h[0], hz: h[2], lo: y - ey, hi: y + ey };
  const ex = Math.abs(r00) * h[0] + Math.abs(r01) * h[1] + Math.abs(r02) * h[2];
  const ez = Math.abs(r20) * h[0] + Math.abs(r21) * h[1] + Math.abs(r22) * h[2];
  return { x, z, yaw: 0, hx: ex, hz: ez, lo: y - ey, hi: y + ey };
}

/** How far apart two footings are on the bench (negative: they overlap by that much), by the separating axes of the two turned rectangles. */
export function gapAcross(a: Footing, b: Footing): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const axes: [number, number][] = [
    [Math.cos(a.yaw), -Math.sin(a.yaw)],
    [Math.sin(a.yaw), Math.cos(a.yaw)],
    [Math.cos(b.yaw), -Math.sin(b.yaw)],
    [Math.sin(b.yaw), Math.cos(b.yaw)],
  ];
  const proj = (ax: [number, number], f: Footing): number => f.hx * Math.abs(ax[0] * Math.cos(f.yaw) - ax[1] * Math.sin(f.yaw)) + f.hz * Math.abs(ax[0] * Math.sin(f.yaw) + ax[1] * Math.cos(f.yaw));
  let gap = -Infinity;
  for (const ax of axes) gap = Math.max(gap, Math.abs(dx * ax[0] + dz * ax[1]) - proj(ax, a) - proj(ax, b));
  return gap;
}

/** Do two footings meet: overlapping across the bench and in height? */
export const meet = (a: Footing, b: Footing): boolean => gapAcross(a, b) < 0 && a.lo < b.hi && b.lo < a.hi;
