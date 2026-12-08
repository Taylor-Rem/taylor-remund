// The heavens and their turning (Taylor, 2026-12-07: "don't be afraid of making the night sky magnificent. Especially
// at the deepest dark of night. It would be cool if you could see the milky way").
//
// The stars and the galaxy's band are fixed on a sphere of their own that turns about the pole once a day by the
// sky's hour (it is the sky's clock: run the hour fast and the night wheels; the twinkle, the shooting stars and the
// northern lights go by the wall's time instead). The canyon lies about 46 degrees north, as the sun's day does
// (state.ts), so the pole stands that high over the northern rock. The band is placed so that at two in the morning,
// the deepest of the night, its bright core rises out of the far range in the east, where the lounge's glass looks,
// and the band arches from it across the southern sky, through the loft's skylight as the loft's view sees it and as
// the bed under it does; at eleven its core is below the range and only the band's fainter reach is up; by four it
// has wheeled on.
//
// Map space here, as in the rest of the sky: x east, y north, z up.

import type { V3 } from '../contract.ts';
import type { Rng } from './land/noise.ts';

const RAD = Math.PI / 180;

/** The pole's height (degrees): the canyon's latitude, as the sun's (state.ts `LATITUDE`). */
export const LATITUDE = 46;
/** The pole, in map space. */
export const POLE: V3 = [0, Math.cos(LATITUDE * RAD), Math.sin(LATITUDE * RAD)];

/** A direction in map space from a bearing (degrees from north, clockwise) and an elevation (degrees). */
export const dirOf = (az: number, el: number): V3 => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)];

/** A map direction's bearing and elevation (degrees). */
export const azElOf = (v: V3): { az: number; el: number } => {
  const az = Math.atan2(v[0], v[1]) / RAD;
  return { az: az < 0 ? az + 360 : az, el: Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD };
};

/** How far the heavens have turned at an hour (radians, 0 at midnight; the sidereal day's four minutes left out). */
export const turnAt = (hour: number): number => ((((hour % 24) + 24) % 24) / 24) * Math.PI * 2;

/** A 3x3 matrix, row by row. */
export type M3 = [number, number, number, number, number, number, number, number, number];

/** A rotation by `a` radians about the unit `axis` (right-handed). */
function rotation(axis: V3, a: number): M3 {
  const [x, y, z] = axis;
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

export const apply = (M: M3, v: V3): V3 => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
export const transpose = (M: M3): M3 => [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The rotation that takes a map direction at an hour into the heavens' own frame. The sky turns westward: a star in
 *  the east climbs as the hour goes on. Its transpose puts a point of the heavens where it is in the sky then. */
export const toHeavens = (hour: number): M3 => rotation(POLE, turnAt(hour));

/** Where the galaxy's core is at two in the morning, and a point the band passes in the south then (in the loft's
 *  skylight from the loft's view). */
export const CORE_AT_TWO = { az: 96, el: 12 } as const;
export const BAND_AT_TWO = { az: 197, el: 33 } as const;

/** The galaxy in the heavens' frame: its core, the direction along the band a quarter turn from the core, and the
 *  pole of its band. */
export const GALAXY = ((): { core: V3; along: V3; north: V3 } => {
  const M = toHeavens(2);
  const core = norm(apply(M, dirOf(CORE_AT_TWO.az, CORE_AT_TWO.el)));
  const over = apply(M, dirOf(BAND_AT_TWO.az, BAND_AT_TWO.el));
  const north = norm(cross(core, over));
  return { core, along: cross(north, core), north };
})();

/** At an hour, the matrix taking a map direction into the galaxy's frame (x toward its core, y along its band, z its
 *  pole), row by row: the shader finds the stars' cells and the band's longitude and latitude with it. */
export function heavensMatrix(hour: number): M3 {
  const H = toHeavens(hour);
  const row = (v: V3): [number, number, number] => [
    v[0] * H[0] + v[1] * H[3] + v[2] * H[6],
    v[0] * H[1] + v[1] * H[4] + v[2] * H[7],
    v[0] * H[2] + v[1] * H[5] + v[2] * H[8],
  ];
  return [...row(GALAXY.core), ...row(GALAXY.along), ...row(GALAXY.north)] as M3;
}

/** Where a point of the band (galactic longitude and latitude, degrees) is in the sky at an hour. */
export function bandAt(hour: number, l: number, b: number): { az: number; el: number } {
  const G = GALAXY;
  const cl = Math.cos(l * RAD), sl = Math.sin(l * RAD), cb = Math.cos(b * RAD), sb = Math.sin(b * RAD);
  const h: V3 = [G.core[0] * cl * cb + G.along[0] * sl * cb + G.north[0] * sb, G.core[1] * cl * cb + G.along[1] * sl * cb + G.north[1] * sb, G.core[2] * cl * cb + G.along[2] * sl * cb + G.north[2] * sb];
  return azElOf(apply(transpose(toHeavens(hour)), h));
}

// ---------------------------------------------------------------- shooting stars

/** A shooting star now: where it starts (a map direction), which way it goes (a unit vector across the sky there), how
 *  far its head has gone and how long its trail is (radians), and its light (0..1; 0 when there is none). */
export interface MeteorView {
  from: V3;
  along: V3;
  head: number;
  trail: number;
  light: number;
}
export const NO_METEOR: MeteorView = { from: [0, 0, 1], along: [1, 0, 0], head: 0, trail: 0.01, light: 0 };

/** Seconds between one shooting star and the next (wall time): a minute or two. */
export const METEOR_GAP = { min: 50, spread: 70 } as const;

/** Now and then a shooting star, by the wall's time and seeded: slow and soft (most of a second or more, its light
 *  rising over a fifth of a second and fading), never a flash; none under reduced motion, and none unless the night's
 *  stars are out (`seen`, 0..1). */
export class Meteors {
  private t = 0;
  private next: number;
  private cur: { at: number; dur: number; from: V3; along: V3; len: number; peak: number } | null = null;
  private readonly r: Rng;
  constructor(r: Rng) {
    this.r = r;
    this.next = 20 + 40 * r();
  }
  step(dt: number, seen: number, reduced: boolean): MeteorView {
    dt = dt >= 0 && Number.isFinite(dt) ? Math.min(dt, 0.5) : 0;
    this.t += dt;
    if (reduced) {
      this.cur = null;
      return NO_METEOR;
    }
    if (!this.cur && this.t >= this.next) {
      const r = this.r;
      this.next = this.t + METEOR_GAP.min + METEOR_GAP.spread * r();
      const az = 360 * r(), el = 30 + 42 * r(), slant = (r() - 0.5) * 2.4, dur = 0.65 + 0.7 * r(), len = (9 + 16 * r()) * RAD, peak = 0.55 + 0.45 * r();
      if (seen > 0.25) {
        const from = dirOf(az, el);
        // across the sky there: level (east of it) and up (toward the zenith); it falls more often than not
        const level = norm(cross([0, 0, 1], from));
        const upward = cross(from, level);
        const a = -Math.PI / 2 + slant;
        const along = norm([level[0] * Math.cos(a) + upward[0] * Math.sin(a), level[1] * Math.cos(a) + upward[1] * Math.sin(a), level[2] * Math.cos(a) + upward[2] * Math.sin(a)]);
        this.cur = { at: this.t, dur, from, along, len, peak: peak * Math.min(1, seen) };
      }
    }
    const c = this.cur;
    if (!c) return NO_METEOR;
    const u = (this.t - c.at) / c.dur;
    if (u >= 1) {
      this.cur = null;
      return NO_METEOR;
    }
    const s = (a: number, b: number, x: number): number => {
      const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const head = c.len * u;
    return { from: c.from, along: c.along, head, trail: Math.max(Math.min(head, c.len * 0.4), 1e-3), light: c.peak * s(0, 0.3, u) * (1 - s(0.6, 1, u)) };
  }
}

/** (for tests) the angle between two map directions, degrees */
export const angleBetween = (a: V3, b: V3): number => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) / RAD;
