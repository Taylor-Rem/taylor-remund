// The geography's vocabulary (from the canyon study's map.ts): points in metres (x east, y north, z above sea level),
// the cover classes, and what a world gives. canyon.ts makes the one world; nothing here draws.

export interface P2 {
  x: number;
  y: number;
}
export interface P3 extends P2 {
  z: number;
}

export const SKY = 0;
export const WATER = 1;
export const MEADOW = 2;
export const FOREST = 3;
export const ROCK = 4;
export const SNOW = 5;
export const TOWN = 6;

/** The workshop's floor above sea level (m). */
export const WORKSHOP_Z = 2120;

export interface House {
  x: number;
  y: number;
  z: number;
  /** width along its ridge, depth, wall height (m) */
  w: number;
  d: number;
  h: number;
  /** ridge direction, radians from east */
  yaw: number;
  /** windows, 0..3 */
  lit: number;
  seed: number;
}

export interface Pylon extends P3 {
  h: number;
}

export interface World {
  p: { lift: number; reach: number };
  workshop: P3 & { len: number; wid: number };
  lakeLevel: number;
  summit: P3;
  spring: P3;
  /** the river from its head to the lake, every ~20 m: position, bed elevation, width */
  stream: Array<P3 & { w: number }>;
  /** the stream falling down our wall past the building to the river, every few metres */
  fall?: Array<P3 & { w: number }>;
  lake: P2[];
  island: P2 & { r: number; z: number };
  peaks: Array<P3 & { r: number; label: 'ours' | 'farWall' | 'beyondLake' }>;
  town: { centre: P3; houses: House[]; lamps: P3[]; road: P3[] };
  gondola: { top: P3; bottom: P3; pylons: Pylon[]; supports: P3[] };
  height(x: number, y: number): number;
  /** signed distance to the lake's shore (m, negative on the water) */
  shore(x: number, y: number): number;
  cover(x: number, y: number, z: number, slope: number): number;
  /** a point on the cable, t 0 (our station) .. 1 (the valley station) */
  cable(t: number): P3;
  trees(x0: number, y0: number, x1: number, y1: number, n: number, seed: number): P3[];
  bakeMs: number;
}

/** Bearing (degrees clockwise from north), elevation (degrees) and distance of a point from an eye, with the earth's curve. */
export function sight(eye: P3, q: P3): { az: number; el: number; d: number } {
  const dx = q.x - eye.x, dy = q.y - eye.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const drop = ((d * d) / (2 * 6371000)) * 0.87;
  let az = (Math.atan2(dx, dy) * 180) / Math.PI;
  if (az < 0) az += 360;
  return { az, el: (Math.atan2(q.z - drop - eye.z, d) * 180) / Math.PI, d };
}
