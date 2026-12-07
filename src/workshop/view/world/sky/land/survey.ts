// What the one eye sees of the map, all the way round (after the canyon study's survey.ts, which surveyed one window's
// sector). The panorama is a grid of bearings (columns, 0..360 clockwise from north) and elevations (rows, from E1 at
// the top down to E0): for every pixel, how far the land is, its cover, its slope and its height; for each band of
// distance, the skyline of the land in that band; and where any point of the map falls. Every opening of the house
// looks into this one panorama, so every opening sees the same world.

import { sight, WATER, type P3, type World } from './geo.ts';

export interface Pano {
  /** pixels per degree */
  ppd: number;
  /** elevation (degrees) at the bottom edge and at the top edge */
  e0: number;
  e1: number;
  w: number;
  h: number;
}

/** Elevations the land can occupy from inside the house: the drop below the bay's glass to the cliff behind us. */
export const E0 = -62;
export const E1 = 74;

export function panoOf(ppd: number): Pano {
  return { ppd, e0: E0, e1: E1, w: Math.round(360 * ppd), h: Math.round((E1 - E0) * ppd) };
}

/** The bands of distance (m) the painter lays its layers by, far to near. */
export const BANDS = [0, 140, 420, 950, 1900, 3600, 7500, 15000, 32000, 90000] as const;

export interface Band {
  d0: number;
  d1: number;
  /** per column: the top of this band's land, in rows from the top (NaN where it has none) */
  top: Float32Array;
}

export interface Seen {
  x: number;
  y: number;
  d: number;
  /** the land does not hide it */
  vis: boolean;
}

export interface Survey {
  world: World;
  eye: P3;
  pano: Pano;
  /** distance to the land at each pixel (m), Infinity for sky; rows from the top */
  depth: Float32Array;
  cover: Uint8Array;
  gx: Float32Array;
  gy: Float32Array;
  z: Float32Array;
  bands: Band[];
  /** per column: the elevation (degrees) of the land's skyline */
  skyline: Float32Array;
  /** per column: the skyline as a fractional row from the top */
  skyRow: Float32Array;
  angle(px: number, py: number): { az: number; el: number };
  see(q: P3, slack?: number): Seen;
  ground(px: number, py: number): P3 | null;
  ms: number;
}

const RAD = Math.PI / 180;
const now = (): number => (typeof performance !== 'undefined' ? performance.now() : 0);

export function survey(world: World, eye: P3, pano: Pano): Survey {
  const t0 = now();
  const { w, h, ppd, e1 } = pano;
  const N = w * h;
  const depth = new Float32Array(N).fill(Infinity);
  const cover = new Uint8Array(N);
  const gx = new Float32Array(N);
  const gy = new Float32Array(N);
  const zz = new Float32Array(N);
  const skyline = new Float32Array(w).fill(pano.e0);
  const skyRow = new Float32Array(w).fill(h);
  const bands: Band[] = [];
  for (let k = 0; k < BANDS.length - 1; k++) bands.push({ d0: BANDS[k]!, d1: BANDS[k + 1]!, top: new Float32Array(w).fill(NaN) });
  const L = world.lakeLevel;
  const R2 = 2 * 6371000;

  for (let i = 0; i < w; i++) {
    const az = ((i + 0.5) / ppd) * RAD;
    const sx = Math.sin(az), cy = Math.cos(az);
    let yMin = h;
    let top = Infinity;
    let d = 3;
    let k = 0;
    // the march's previous sample, and the slope last measured: a run of rows that one step uncovers lies between the
    // two samples, so each row takes its own distance, height and slope along that step (a steep wall close by spans
    // many rows in one step; given one distance, its beds and joints would step from column to column like stairs)
    let pd = d, pz = NaN, prow = NaN, pgx = 0, pgy = 0;
    while (d < 90000) {
      const x = eye.x + sx * d, y = eye.y + cy * d;
      let z = world.height(x, y);
      const wet = z < L + 0.5 && world.shore(x, y) < 0;
      if (wet) z = L;
      const el = Math.atan2(z - ((d * d) / R2) * 0.87 - eye.z, d) / RAD;
      const row = (e1 - el) * ppd;
      if (row < top) top = row;
      while (k < bands.length - 1 && d >= bands[k]!.d1) k++;
      const band = bands[k]!;
      const tp = band.top[i]!;
      if (!(row >= tp)) band.top[i] = Math.max(-2, Math.min(h + 2, row));
      if (row < yMin) {
        const r0 = Math.max(0, Math.ceil(row));
        if (r0 < yMin) {
          const e = 2 + d * 0.004;
          const sgx = (world.height(x + e, y) - world.height(x - e, y)) / (2 * e);
          const sgy = (world.height(x, y + e) - world.height(x, y - e)) / (2 * e);
          const c = wet ? WATER : world.cover(x, y, z, Math.sqrt(sgx * sgx + sgy * sgy));
          const span = Number.isFinite(prow) && prow > row && d < 3000 ? prow - row : 0;
          for (let r = r0; r < yMin; r++) {
            const p = r * w + i;
            // where along the step this row's sight meets the land (0 the previous sample, 1 this one)
            const t = span > 0 ? Math.max(0, Math.min(1, (prow - r) / span)) : 1;
            depth[p] = pd + (d - pd) * t;
            cover[p] = c;
            gx[p] = wet ? 0 : pgx + (sgx - pgx) * t;
            gy[p] = wet ? 0 : pgy + (sgy - pgy) * t;
            zz[p] = span > 0 ? pz + (z - pz) * t : z;
          }
          yMin = r0;
          pgx = sgx;
          pgy = sgy;
        }
        if (yMin <= 0) break;
      }
      pd = d;
      pz = z;
      prow = row;
      d += Math.max(0.5, d * 0.0032);
    }
    skyRow[i] = Math.max(0, top);
    skyline[i] = e1 - Math.max(0, top) / ppd;
  }

  const wrapAz = (a: number): number => ((a % 360) + 360) % 360;
  const angle = (px: number, py: number): { az: number; el: number } => ({ az: wrapAz(px / ppd), el: e1 - py / ppd });
  function see(q: P3, slack = 1): Seen {
    const s = sight(eye, q);
    const x = s.az * ppd, y = (e1 - s.el) * ppd;
    const ix = ((Math.round(x - 0.5) % w) + w) % w, iy = Math.round(y);
    let vis = false;
    if (iy >= 0 && iy < h) {
      // the land at that pixel (or just below it, where a thing stands on it) is no nearer than the thing
      const dl = Math.max(depth[iy * w + ix]!, iy + 1 < h ? depth[(iy + 1) * w + ix]! : 0);
      vis = dl >= s.d * (1 - 0.04 * slack) - 12 * slack;
    }
    return { x, y, d: s.d, vis };
  }
  function ground(px: number, py: number): P3 | null {
    const ix = ((Math.floor(px) % w) + w) % w, iy = Math.max(0, Math.min(h - 1, Math.floor(py)));
    const d = depth[iy * w + ix]!;
    if (!Number.isFinite(d)) return null;
    const az = ((ix + 0.5) / ppd) * RAD;
    return { x: eye.x + Math.sin(az) * d, y: eye.y + Math.cos(az) * d, z: zz[iy * w + ix]! };
  }
  return { world, eye, pano, depth, cover, gx, gy, z: zz, bands, skyline, skyRow, angle, see, ground, ms: now() - t0 };
}
