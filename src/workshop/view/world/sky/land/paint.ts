// The land painted once, as what it is, so any hour can light it (after the canyon study's gouache.ts and
// underpaint.ts, which painted finished colour for one mood). Every pixel of the panorama gets the parameters a
// painter decides before the light: what it is made of (its albedo), how much sky it faces, which way it faces, how
// far it is, how high, whether it is water. Strokes are laid over that exactly where the study laid them (seeded, so
// the same strokes every time), but each stroke carries the parameters of the place it was loaded from instead of a
// colour; the hour and the weather colour them in a shader (materials/sky.ts). So the same strokes change colour
// through the day and it stays one painting.
//
// Layers, four bytes a pixel each, rows from the bottom (texture order):
//   L0  albedo r, g, b (sRGB), water 0..1
//   L1  sky-facing tone 0..1, depth (16 bits, log), height 0..1 (1500..4700 m)
//   L2  normal x, normal y (east, north; 0.5 is level), coverage, tree
// A mark is MARK_FLOATS floats: x, y (pano pixels from the top-left), angle, length | width, bend, dryness, seed |
// albedo r, g, b, tone | nx, ny, depth code, height code | water, kind (0 stroke, 1 disc, 2 half-gable), bristles, tree.

import { FOREST, MEADOW, ROCK, SNOW, TOWN, WATER } from './geo.ts';
import { fbm, noise2, range, rng, type Rng } from './noise.ts';
import type { Survey } from './survey.ts';
import { LAND } from '../../palette/sky.ts';

export const MARK_FLOATS = 20;
export const Z0 = 1500;
export const Z1 = 4700;
const DMIN = 2;
const DMAX = 120000;
const LOGD = Math.log(DMAX / DMIN);

/** Depth (m) to a 0..1 code (log). */
export const depthCode = (d: number): number => Math.max(0, Math.min(1, Math.log(Math.max(DMIN, d) / DMIN) / LOGD));
/** The code back to metres. */
export const depthOf = (q: number): number => DMIN * Math.exp(q * LOGD);
export const DEPTH_LOG = LOGD;
export const DEPTH_MIN = DMIN;

type RGB = [number, number, number];
const rgbOf = (hex: string): RGB => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const A = Object.fromEntries(Object.entries(LAND).map(([k, v]) => [k, rgbOf(v)])) as Record<keyof typeof LAND, RGB>;

const SUB = [[0.5, 0.5]] as const;
/** Rock nearer than this (m) is painted as our own wall, in beds, ribs and cracks; farther, as the canyon's faces. */
const NEAR_WALL = 280;

/** A hash of three integers to 0..1 (seeded, the same every time). */
function h3(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Our own wall close by (the mountain the house stands against, and the canyon's side the fall comes down, a few
 *  tens to a few hundred metres from the house's glass): rock broken into facets of irregular outline, each a plane
 *  turned its own way so the hour's light models it, smaller facets inside the large; thick beds warm and cool by turns
 *  with faint partings between thinner ones; cracks along some of the facets' edges; vertical stains; and here and
 *  there a ledge whose top faces the sky (snow lies on it; pines stand on it) over a shadowed overhang. No facet, bed or
 *  crack is a cell of a grid: the facets are an irregular tiling skewed off the level, and each one's turn eases back
 *  toward the wall's own face near its edges, so neighbours meet in a rounded arris and not a step. The Relaxation Area
 *  sees this wall large enough that any square cell's edge reads as a square or a stair (Taylor, 2026-12-07). */
interface Wall { col: RGB; a: number; gx: number; gy: number; led: number }
const TAU = Math.PI * 2;
function bedColour(b: number): RGB {
  const warm = h3(b, 5, 11) < 0.55;
  let col = warm ? mix(A.nearRock, A.paleBed, 0.1 * h3(b, 15, 11)) : mix(A.rockDeep, A.rock, 0.4 + 0.3 * h3(b, 15, 11));
  if (h3(b, 7, 11) < 0.14) col = mix(col, A.paleBed, 0.4);
  return col;
}
/** A cell of an irregular tiling: its id and how far a point is inside it from its nearest edge (m). */
interface Cell {
  iu: number;
  iv: number;
  edge: number;
}
/** An irregular tiling of the face (u along it, v up it, metres): the nearest cell, written into `out` (a bake asks
 *  this for every pixel of the wall close by, so nothing is made per call and no square root is taken in the loop). */
function facet(u: number, v: number, sx: number, sy: number, seed: number, out: Cell): Cell {
  const cu = u / sx, cv = v / sy;
  const fu = Math.floor(cu), fv = Math.floor(cv);
  let d1 = 1e18, d2 = 1e18, iu = 0, iv = 0;
  for (let du = -1; du <= 1; du++) {
    for (let dv = -1; dv <= 1; dv++) {
      const gu = fu + du, gv = fv + dv;
      const eu = (cu - (gu + 0.1 + 0.8 * h3(gu, gv, seed))) * sx, ev = (cv - (gv + 0.1 + 0.8 * h3(gu, gv, seed + 1))) * sy;
      const dist = eu * eu + ev * ev;
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        iu = gu;
        iv = gv;
      } else if (dist < d2) d2 = dist;
    }
  }
  out.iu = iu;
  out.iv = iv;
  out.edge = (Math.sqrt(d2) - Math.sqrt(d1)) * 0.5;
  return out;
}
const CELLS: Cell[] = [0, 1, 2, 3].map(() => ({ iu: 0, iv: 0, edge: 0 }));
const NO_CELL: Readonly<Cell> = { iu: 0, iv: 0, edge: 0 };
function nearWall(q: { x: number; y: number }, z: number, gx: number, gy: number, sgx: number, sgy: number, pix: number, view: { x: number; y: number }): Wall {
  // along the wall: the strike, across the slope smoothed over a wide reach (the slope of one spot turns too quickly)
  const G = Math.hypot(sgx, sgy) || 1;
  const u = q.x * (-sgy / G) + q.y * (sgx / G);
  // how much of the wall along its strike one pixel covers: where the wall is seen edge-on a pixel spans metres of
  // it, and anything finer than that along the wall (stains, small facets, joints) is left out rather than drawn as
  // a hatching of thin upright lines
  const face = Math.abs(view.x * (sgx / G) + view.y * (sgy / G));
  const pixU = pix / Math.max(0.06, face);
  const fineU = (scale: number): number => 1 - smooth(0.3, 0.9, pixU / scale);
  // the beds undulate along the wall and are thick and thin by turns (a warp of the height that never folds back)
  const z0 = z + 0.9 * Math.sin(u / 9.1) + 0.5 * Math.sin(u / 3.7 + 1.3) + 1.4 * Math.sin(u / 31 + 0.4) + 4 * fbm(u / 45, z / 70, 31, 2);
  // (the warp's slope never falls below about 0.4: where it nears nothing a bed's few metres of height would be
  // drawn out over many, and anything laid on the warped height with them into tall upright streaks)
  const zz = z0 + 0.7 * Math.sin((z0 * TAU) / 13.3) + 0.2 * Math.sin((z0 * TAU) / 5.1 + 2);
  const BED = 5.5;
  const bz = zz / BED, b = Math.floor(bz), fz = bz - b;
  // each thick bed its colour, blended into its neighbours across the parting so no bed ends in a step of colour
  let col = bedColour(b);
  const up = 0.5 * smooth(0.8, 1, fz), dn = 0.5 * (1 - smooth(0, 0.2, fz));
  if (up > 0) col = mix(col, bedColour(b + 1), up);
  if (dn > 0) col = mix(col, bedColour(b - 1), dn);
  // broad patches paler and deeper, wandering across the beds
  const patch = fbm(u / 16, z0 / 9, 45, 2);
  col = mix(col, patch > 0 ? A.paleBed : A.rockDeep, Math.min(0.25, Math.abs(patch) * 0.8));
  // the facets: large ones skewed off the level, and small ones inside them; each turned left or right and leaning
  // out or back, the turn easing to nothing at its edges
  // the blocks, stains and spots lie on the height itself, not the beds' warp
  const sk = z0 + u * 0.18;
  const F = facet(u, sk, 7.5, 5, 61, CELLS[0]!);
  // (the small tiling only where a pixel is small enough along the wall to show it)
  const small = fineU(2.6) * (1 - smooth(0.25, 0.45, pix));
  const f2 = small > 0 ? facet(u + 0.37, z0 - u * 0.12, 2.6, 1.9, 63, CELLS[1]!) : NO_CELL;
  // (a block's turn eases to nothing over at least a few pixels of the panorama: a turn that changed within one would
  // be a step in the normals, and the sun's edge drawn along it would follow the panorama's grid in stairs)
  const soft = 2.5 * pix;
  const ease = smooth(0, Math.max(0.55, soft), F.edge), ease2 = smooth(0, Math.max(0.25, soft), f2.edge) * small;
  const phi = ((h3(F.iu, F.iv, 3) - 0.5) * 0.9 * ease + (h3(f2.iu, f2.iv, 3) - 0.5) * 0.35 * ease2) + 0.4 * fbm(u / 30, z0 / 60, 41, 2);
  const tilt = 1 + ((h3(F.iu, F.iv, 4) - 0.5) * 0.5 * ease + (h3(f2.iu, f2.iv, 4) - 0.5) * 0.2 * ease2);
  let ngx = (gx * Math.cos(phi) - gy * Math.sin(phi)) * tilt, ngy = (gx * Math.sin(phi) + gy * Math.cos(phi)) * tilt;
  let a = (h3(F.iu, F.iv, 10) - 0.5) * 0.1 * ease + (h3(f2.iu, f2.iv, 10) - 0.5) * 0.05 * ease2 + 0.04 * fbm(u / 0.9, z0 / 1.4, 47, 2);
  col = mix(col, h3(F.iu, F.iv, 8) < 0.5 ? A.rockDeep : A.paleBed, 0.1 * h3(F.iu, F.iv, 9) * ease);
  // close by (the wall a few metres outside the bench's window) a third, finer tiling: blocks of a metre or so, each
  // its own plane and shade, the cracks between some of them; and the thin beds' partings become small ledges, their
  // tops lit and their undersides dark
  const near = 1 - smooth(0.05, 0.16, pix);
  let fineCrack = 0, minorTop = 0, minorUnder = 0;
  if (near > 0) {
    const f3 = facet(u + 1.7, z0 + u * 0.08, 1.15, 0.85, 65, CELLS[2]!);
    const ease3 = smooth(0, Math.max(0.1, soft), f3.edge) * near;
    const turn = (h3(f3.iu, f3.iv, 3) - 0.5) * 0.9 * ease3;
    const ox = ngx, oy = ngy;
    ngx = ox * Math.cos(turn) - oy * Math.sin(turn);
    ngy = ox * Math.sin(turn) + oy * Math.cos(turn);
    // (each block its own value, strongly enough to be read as blocks through the bench view's focus blur, where
    // nothing finer than a hand survives; and the joints between them open, a few fingers wide and dark)
    a += (h3(f3.iu, f3.iv, 10) - 0.5) * 0.2 * ease3;
    col = mix(col, h3(f3.iu, f3.iv, 8) < 0.45 ? A.rockDeep : A.paleBed, (0.12 + 0.22 * h3(f3.iu, f3.iv, 9)) * ease3);
    fineCrack = h3(f3.iu, f3.iv, 12) < 0.55 ? near * (1 - smooth(0.02, 0.07, f3.edge)) : 0;
    const mb = Math.floor(zz / 1.8), mf = zz / 1.8 - mb;
    if (h3(mb, 31, 11) < 0.4) minorTop = near * smooth(0.86, 0.93, mf) * smooth(-0.05, 0.15, fbm(u / 5, mb * 2.3, 52, 2));
    if (h3(mb - 1, 31, 11) < 0.4) minorUnder = near * (1 - smooth(0.0, 0.09, mf)) * smooth(-0.05, 0.15, fbm(u / 5, (mb - 1) * 2.3, 52, 2));
  }
  // closest of all (the few metres of wall the bench's window shows, seen from across the room through a long lens):
  // the rock's own surface, spalls a hand or two across each turned its own way, hairline cracks between some, a
  // grain, lichen in pale spots and moss dark green in the hollows
  const close = 1 - smooth(0.012, 0.035, pix);
  if (close > 0) {
    const f4 = facet(u + 0.23, z0 - u * 0.2, 0.34, 0.24, 67, CELLS[3]!);
    const e4 = smooth(0, Math.max(0.03, soft), f4.edge) * close;
    const turn = (h3(f4.iu, f4.iv, 3) - 0.5) * 0.5 * e4;
    const ox = ngx, oy = ngy;
    ngx = ox * Math.cos(turn) - oy * Math.sin(turn);
    ngy = ox * Math.sin(turn) + oy * Math.cos(turn);
    a += (h3(f4.iu, f4.iv, 10) - 0.5) * 0.1 * e4 + fbm(u / 0.05, z0 / 0.06, 53, 2) * 0.08 * close;
    if (h3(f4.iu, f4.iv, 12) < 0.35) fineCrack = Math.max(fineCrack, close * (1 - smooth(0.004, 0.014, f4.edge)));
    // lichen in small pale spots, and moss only in the joints and hollows (blotches of either across a block's face
    // read, blurred, as camouflage)
    const lichen = smooth(0.22, 0.3, fbm(u / 0.12, z0 / 0.12, 54, 3)) * close;
    if (lichen > 0) col = mix(col, A.paleBed, 0.35 * lichen);
    const moss = smooth(0.0, 0.2, fbm(u / 0.5 + 9, z0 / 0.4, 55, 2)) * close * (1 - smooth(0.0, 0.08, Math.min(f4.edge, CELLS[2]!.edge)));
    if (moss > 0) col = mix(col, A.forestDeep, 0.55 * moss);
  }
  // vertical stains: water from the beds above, soft-sided, darker near their tops
  const st = smooth(0.14, 0.32, fbm(u / 2.2, z0 / 30, 46, 2)) * fineU(2.2);
  if (st > 0) {
    col = mix(col, A.rockDeep, 0.28 * st * (0.4 + 0.6 * fz));
    a -= 0.05 * st;
  }
  // ledges, here and there along a thick bed's top: the top faces the sky, the bed above overhangs it in shadow
  let led = 0;
  const along = (bi: number): number => smooth(0.0, 0.2, fbm(u / 26, bi * 3.7, 48, 2));
  const ledgeHere = h3(b, 6, 11) < 0.35 ? along(b) : 0, ledgeBelow = h3(b - 1, 6, 11) < 0.35 ? along(b - 1) : 0;
  const top = Math.max(ledgeHere * smooth(0.84, 0.92, fz), minorTop);
  const under = Math.max(ledgeBelow * (1 - smooth(0.02, 0.12, fz)), minorUnder * 0.8);
  if (top > 0) {
    ngx *= 1 - 0.88 * top;
    ngy *= 1 - 0.88 * top;
    col = mix(col, A.paleBed, 0.2 * top);
    a += 0.18 * top;
    if (top > 0.5) led = 1;
  }
  if (under > 0) {
    a -= 0.26 * under;
    if (under > 0.5) led = -1;
  }
  // cracks: along some of the large facets' edges, and the faint partings of the thinner beds; thin and dark, and
  // narrower than a pixel only darkening it in part
  const line = (gap: number, wdth: number, on: number): number => {
    if (on <= 0) return 0;
    const half = Math.max(wdth, pix) * 0.5;
    return on * Math.min(1, wdth / pix) * (1 - smooth(half * 0.6, half * 1.4, gap));
  };
  const crack = line(F.edge, 0.14, (h3(F.iu, F.iv, 12) < 0.6 ? 1 : 0.35) * fineU(4));
  const fz2 = (zz / 1.8) % 1;
  const parting = line(Math.min(fz2, 1 - fz2) * 1.8, 0.05, 0.5 * smooth(-0.05, 0.15, fbm(u / 8, Math.floor(zz / 1.8) * 1.9, 49, 2)));
  const k = Math.max(crack, parting, line(Math.min(fz, 1 - fz) * BED, 0.1, 0.8), fineCrack * 0.8);
  if (k > 0) {
    col = mix(col, A.rockDeep, 0.7 * k);
    a -= 0.3 * k;
  }
  return { col, a, gx: ngx, gy: ngy, led };
}

export interface Field {
  L0: Uint8Array;
  L1: Uint8Array;
  L2: Uint8Array;
  /** per pixel (rows from the top): the params a stroke loads from it */
  alb: Float32Array;
  amb: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  /** for rock: 1 a ledge's top, -1 the shadow under one */
  ledge: Int8Array;
}

/** The laying-in: every land pixel's parameters, before any stroke. */
export function layIn(s: Survey): Field {
  const { w, h, ppd, e1 } = s.pano;
  const N = w * h;
  const alb = new Float32Array(N * 3);
  const amb = new Float32Array(N);
  const nxA = new Float32Array(N);
  const nyA = new Float32Array(N);
  const ledge = new Int8Array(N);
  const RAD = Math.PI / 180;

  // the slope smoothed over a wide reach, for the near wall's strike (a box of 13 pixels each way, near land only)
  const NEAR = 400;
  const sgxA = new Float32Array(N), sgyA = new Float32Array(N);
  {
    const R = 6;
    const tx = new Float32Array(N), ty = new Float32Array(N), tn = new Float32Array(N);
    for (let py = 0; py < h; py++) {
      let ax = 0, ay = 0, an = 0;
      const row = py * w;
      const at = (i: number): number => row + (((i % w) + w) % w);
      for (let i = -R; i <= R; i++) {
        const p = at(i);
        if (s.depth[p]! < NEAR) { ax += s.gx[p]!; ay += s.gy[p]!; an++; }
      }
      for (let px = 0; px < w; px++) {
        tx[row + px] = ax;
        ty[row + px] = ay;
        tn[row + px] = an;
        const pin = at(px + R + 1), pout = at(px - R);
        if (s.depth[pin]! < NEAR) { ax += s.gx[pin]!; ay += s.gy[pin]!; an++; }
        if (s.depth[pout]! < NEAR) { ax -= s.gx[pout]!; ay -= s.gy[pout]!; an--; }
      }
    }
    for (let px = 0; px < w; px++) {
      let ax = 0, ay = 0, an = 0;
      for (let j = 0; j <= R && j < h; j++) {
        const p = j * w + px;
        ax += tx[p]!; ay += ty[p]!; an += tn[p]!;
      }
      for (let py = 0; py < h; py++) {
        const p = py * w + px;
        sgxA[p] = an > 0 ? ax / an : s.gx[p]!;
        sgyA[p] = an > 0 ? ay / an : s.gy[p]!;
        if (py + R + 1 < h) { const q = (py + R + 1) * w + px; ax += tx[q]!; ay += ty[q]!; an += tn[q]!; }
        if (py - R >= 0) { const q = (py - R) * w + px; ax -= tx[q]!; ay -= ty[q]!; an -= tn[q]!; }
      }
    }
  }

  for (let p = 0; p < N; p++) {
    const d = s.depth[p]!;
    if (!Number.isFinite(d)) continue;
    let cv = s.cover[p]!;
    // the creek close by is the fall's to paint, as strokes; the map's squares of it would show as steps
    if (cv === WATER && d < 400) {
      s.cover[p] = ROCK;
      cv = ROCK;
    }
    const px = p % w, py = (p / w) | 0;
    const q = s.ground(px + 0.5, py + 0.5)!;
    let gx = s.gx[p]!, gy = s.gy[p]!;
    const z = d < 3000 ? s.eye.z + d * Math.tan((e1 - (py + 0.5) / ppd) * RAD) : s.z[p]!;
    let col: RGB;
    let a = 0;
    let led = 0;
    if (cv === WATER) {
      col = A.water;
      a = 0.6;
    } else {
      if (cv === ROCK && d < NEAR_WALL) {
        // (one look at the pixel's middle: every edge in the wall is soft already, and its cracks narrower than a
        // pixel only darken it in part)
        const pix = (d * Math.PI) / 180 / ppd;
        let r0 = 0, r1 = 0, r2 = 0, sa = 0, sx = 0, sy = 0, sl = 0;
        for (const [ox, oy] of SUB) {
          const az = ((px + ox) / ppd) * RAD;
          const qs = { x: s.eye.x + Math.sin(az) * d, y: s.eye.y + Math.cos(az) * d };
          const zs = s.eye.z + d * Math.tan((e1 - (py + oy) / ppd) * RAD);
          const wl = nearWall(qs, zs, gx, gy, sgxA[p]!, sgyA[p]!, pix, { x: Math.sin(az), y: Math.cos(az) });
          const k = 1 / SUB.length;
          r0 += wl.col[0] * k;
          r1 += wl.col[1] * k;
          r2 += wl.col[2] * k;
          sa += wl.a * k;
          sx += wl.gx * k;
          sy += wl.gy * k;
          sl += wl.led * k;
        }
        col = [r0, r1, r2];
        a += sa;
        gx = sx;
        gy = sy;
        led = sl > 0.4 ? 1 : sl < -0.4 ? -1 : 0;
      } else if (cv === ROCK && d < 7500) {
        // buttresses and gullies: upright ribs standing out of the face, each with a face to either side; they turn the
        // normal, so the hour's sun models them (the study turned them toward one mood's sun)
        const ribW = 6 + 16 * smooth(8, 45, d) + 260 * smooth(250, 4000, d);
        const lean = z / (ribW * 5);
        const fx = q.x / ribW + lean, fy = q.y / ribW;
        const n0 = fbm(fx, fy, 71, 2);
        const e = 0.15;
        const ddx = (fbm(fx + e, fy, 71, 2) - fbm(fx - e, fy, 71, 2)) / (2 * e);
        const ddy = (fbm(fx, fy + e, 71, 2) - fbm(fx, fy - e, 71, 2)) / (2 * e);
        // posterised: a buttress is two planes, not a ripple
        const k = 1.6 * clamp(Math.hypot(ddx, ddy) * 3, 0, 1);
        const m = Math.hypot(ddx, ddy) || 1;
        gx += (ddx / m) * k * 0.9;
        gy += (ddy / m) * k * 0.9;
        a += n0 * 0.3;
        // beds of uneven thickness, a ledge's lit top and the shadow under it
        const S = (3.5 + 8.5 * smooth(8, 45, d) + 42 * smooth(250, 4000, d)) * (0.65 + 0.9 * fbm(fx / 2.5, fy / 2.5 + z / 400, 73, 2) + 0.45);
        const lvl = z + n0 * S * 0.4 + (q.x * 0.98 + q.y * 0.2) * 0.12 * smooth(300, 900, d);
        const ph = (((lvl / S) % 1) + 1) % 1;
        if (d < 260) a += (0.09 + 0.08 * (1 - smooth(10, 45, d))) * Math.sin(ph * Math.PI * 2);
        else if (ph < 0.05) {
          a += 0.18;
          led = 1;
        } else if (ph < 0.12) {
          a -= 0.22;
          led = -1;
        }
        col = A.rock;
        const pale = ((lvl % 230) + 230) % 230;
        if (pale < 22 && fbm(fx * 0.6, fy * 0.6, 79, 2) > -0.05) col = mix(col, A.paleBed, 0.6);
        else col = mix(col, A.rockDeep, clamp(0.5 + n0));
      } else if (cv === ROCK) col = mix(A.rock, A.rockDeep, 0.3);
      else if (cv === FOREST) {
        col = mix(A.forest, A.forestDeep, clamp(0.5 + fbm(q.x / 300, q.y / 300, 81, 2) * 1.4));
        a -= 0.08;
      } else if (cv === MEADOW || cv === TOWN) col = mix(A.meadow, A.meadowDry, clamp(0.5 + fbm(q.x / 400, q.y / 400, 83, 2) * 1.6));
      else if (cv === SNOW) {
        col = A.snow;
        a += 0.08;
      } else col = A.meadow;
      // our own cliff, near: its umber and violet in place of the rock's grey
      const nearK = cv === ROCK && d >= NEAR_WALL ? 1 - smooth(NEAR_WALL - 20, 900, d) : 0;
      if (nearK > 0) col = mix(col, A.nearRock, nearK);
    }
    const nz = 1 / Math.sqrt(gx * gx + gy * gy + 1);
    a += 0.16 + 0.5 * nz;
    // the laying-in's own brushwork: dabs longer than they are tall, so no stretch of ground is a smooth gradient
    if (cv !== WATER) a += fbm(px / 4.5, py / 1.4, 97, 2) * 0.22 + fbm(px / 1.6, py / 0.8, 98, 1) * 0.08;
    // and the dabs themselves: every pixel belongs to one (cells staggered like brickwork, their edges warped, all of
    // a size on the screen), and each dab carries its own change of pigment, tone and facing, so forest has a lit side
    // and a shaded side at any hour, meadow is grass and not paint, far rock has planes and snow has facets
    let side = 0;
    if (cv !== WATER && !(cv === ROCK && d < NEAR_WALL)) {
      const k = ppd / 10;
      const forest = cv === FOREST, rocky = cv === ROCK || cv === SNOW;
      const cw = (forest ? 2.2 : rocky ? 2.8 : 6) * k, ch = (forest ? 4.2 : rocky ? 4.5 : 1.7) * k;
      const wx = px + fbm(px / 6, py / 6, 101, 1) * 1.6 * k, wy = py + fbm(px / 6 + 5.3, py / 6, 102, 1) * 1.6 * k;
      const row = Math.floor(wy / ch);
      const cell = Math.floor(wx / cw + (row & 1) * 0.5);
      const hd = h3(cell, row, cv), he = h3(cell, row, cv + 17);
      if (forest) {
        side = hd < 0.5 ? 1 : -1;
        col = side > 0 ? mix(col, A.forestLight, 0.2 + 0.25 * he) : mix(col, A.forestDeep, 0.25 + 0.3 * he);
        a += side > 0 ? 0.05 : -0.07;
      } else if (cv === MEADOW || cv === TOWN) {
        col = hd < 0.3 ? mix(col, A.meadowDry, 0.35 + 0.3 * he) : hd < 0.55 ? mix(col, A.forestLight, 0.25 + 0.25 * he) : mix(col, A.meadow, 0.3 * he);
        a += (he - 0.5) * 0.12;
      } else {
        // rock and snow: no cells at all. Their facets are a smooth field turned off the map's grid, so however large a
        // window shows them no edge of a cell, and no square, can appear (a cell's two sides lit and shaded by a low sun
        // read as a checkerboard)
        const ux = px * 0.86 - py * 0.51, uy = px * 0.51 + py * 0.86;
        side = Math.max(-1, Math.min(1, fbm(ux / (3.4 * k), uy / (5.2 * k), 103, 2) * 3.2)) * 0.6;
        const tone = fbm(ux / (2.6 * k) + 7.1, uy / (4.1 * k), 104, 2);
        if (cv === ROCK) col = mix(col, tone < 0 ? A.rockDeep : A.paleBed, Math.min(0.16, Math.abs(tone) * 0.5));
        a += tone * 0.1;
      }
    }
    alb[p * 3] = col[0];
    alb[p * 3 + 1] = col[1];
    alb[p * 3 + 2] = col[2];
    amb[p] = clamp(a);
    nxA[p] = -gx * nz;
    nyA[p] = -gy * nz;
    if (side !== 0) {
      const az = (px + 0.5) / ppd * RAD;
      nxA[p] = clamp(nxA[p]! + Math.cos(az) * side * 0.45, -1, 1);
      nyA[p] = clamp(nyA[p]! - Math.sin(az) * side * 0.45, -1, 1);
    }
    ledge[p] = led;
  }

  // into the layers, rows flipped (texture order)
  const L0 = new Uint8Array(N * 4), L1 = new Uint8Array(N * 4), L2 = new Uint8Array(N * 4);
  // the sky is as far as anything: a lookup that strays onto it is not taken for something near
  for (let t = 0; t < N * 4; t += 4) {
    L1[t + 1] = 255;
    L1[t + 2] = 255;
  }
  const put = (p: number, o: number, cov: number): void => {
    const py = (p / w) | 0, px = p % w;
    const t = ((h - 1 - py) * w + px) * 4;
    const d = s.depth[p]!;
    const dq = Math.round(depthCode(Number.isFinite(d) ? d : DMAX) * 65535);
    L0[t] = alb[o * 3]! * 255;
    L0[t + 1] = alb[o * 3 + 1]! * 255;
    L0[t + 2] = alb[o * 3 + 2]! * 255;
    L0[t + 3] = s.cover[o] === WATER ? 255 : 0;
    L1[t] = amb[o]! * 255;
    L1[t + 1] = dq >> 8;
    L1[t + 2] = dq & 255;
    L1[t + 3] = clamp((s.z[o]! - Z0) / (Z1 - Z0)) * 255;
    L2[t] = (nxA[o]! * 0.5 + 0.5) * 255;
    L2[t + 1] = (nyA[o]! * 0.5 + 0.5) * 255;
    L2[t + 2] = cov * 255;
    L2[t + 3] = 0;
  };
  for (let p = 0; p < N; p++) if (Number.isFinite(s.depth[p]!)) put(p, p, 1);
  // the skyline: the pixel the land's edge crosses gets the fraction it covers; two more above carry the land's
  // parameters at no coverage, so a filtered lookup across the edge mixes coverage only
  for (let i = 0; i < w; i++) {
    const top = s.skyRow[i]!;
    const r0 = Math.ceil(top);
    if (r0 >= h || r0 <= 0) continue;
    const src = r0 * w + i;
    if (!Number.isFinite(s.depth[src]!)) continue;
    for (let k = 1; k <= 3 && r0 - k >= 0; k++) {
      const p = (r0 - k) * w + i;
      if (Number.isFinite(s.depth[p]!)) break;
      const cov = k === 1 ? clamp(r0 - top) : 0;
      // the depth written is the land's, so the sky beside a far skyline is not taken for a near thing
      put(p, src, cov);
      const t = ((h - 1 - (r0 - k)) * w + i) * 4;
      const dq = Math.round(depthCode(s.depth[src]!) * 65535);
      L1[t + 1] = dq >> 8;
      L1[t + 2] = dq & 255;
    }
  }
  return { L0, L1, L2, alb, amb, nx: nxA, ny: nyA, ledge };
}

// ── the marks ─────────────────────────────────────────────────────────────────────────────────────────────────────

export interface MarkParams {
  alb: RGB;
  amb: number;
  nx: number;
  ny: number;
  d: number;
  z: number;
  water?: number;
  tree?: number;
}

export interface MarkOpts {
  bend?: number;
  dry?: number;
  bristles?: number;
  kind?: number;
  seed?: number;
}

export interface MarkSink {
  add(x: number, y: number, ang: number, len: number, wd: number, m: MarkParams, o?: MarkOpts): void;
}

/** Marks sorted into the bands of distance as they come, handed out far to near (the painter's order). */
export class BandMarks implements MarkSink {
  private readonly bands: Marks[];
  private readonly edges: readonly number[];
  constructor(w: number, edges: readonly number[]) {
    this.edges = edges;
    this.bands = edges.slice(0, -1).map(() => new Marks(w, 8192));
  }
  add(x: number, y: number, ang: number, len: number, wd: number, m: MarkParams, o: MarkOpts = {}): void {
    let k = 0;
    while (k < this.bands.length - 1 && m.d >= this.edges[k + 1]!) k++;
    this.bands[k]!.add(x, y, ang, len, wd, m, o);
  }
  get n(): number {
    return this.bands.reduce((a, b) => a + b.n, 0);
  }
  data(): Float32Array {
    const parts = this.bands.map((b) => b.data()).reverse();
    const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }
}

export class Marks implements MarkSink {
  private buf: Float32Array;
  private readonly w: number;
  n = 0;
  constructor(w: number, cap = 65536) {
    this.w = w;
    this.buf = new Float32Array(cap * MARK_FLOATS);
  }
  /** kind 0 a bristled stroke, 1 a disc, 2 a half-gable (apex at the start's top) */
  add(x: number, y: number, ang: number, len: number, wd: number, m: MarkParams, o: MarkOpts = {}): void {
    const reach = Math.abs(len) / 2 + wd;
    this.put(x, y, ang, len, wd, m, o);
    if (x - reach < 0) this.put(x + this.w, y, ang, len, wd, m, o);
    if (x + reach > this.w) this.put(x - this.w, y, ang, len, wd, m, o);
  }
  private put(x: number, y: number, ang: number, len: number, wd: number, m: MarkParams, o: MarkOpts): void {
    if ((this.n + 1) * MARK_FLOATS > this.buf.length) {
      const nb = new Float32Array(this.buf.length * 2);
      nb.set(this.buf);
      this.buf = nb;
    }
    const b = this.buf, k = this.n * MARK_FLOATS;
    b[k] = x;
    b[k + 1] = y;
    b[k + 2] = ang;
    b[k + 3] = len;
    b[k + 4] = wd;
    b[k + 5] = o.bend ?? 0;
    b[k + 6] = o.dry ?? 0.3;
    b[k + 7] = o.seed ?? ((this.n * 0.618034) % 1);
    b[k + 8] = m.alb[0];
    b[k + 9] = m.alb[1];
    b[k + 10] = m.alb[2];
    b[k + 11] = clamp(m.amb);
    b[k + 12] = clamp(m.nx * 0.5 + 0.5);
    b[k + 13] = clamp(m.ny * 0.5 + 0.5);
    b[k + 14] = depthCode(m.d);
    b[k + 15] = clamp((m.z - Z0) / (Z1 - Z0));
    b[k + 16] = m.water ?? 0;
    b[k + 17] = o.kind ?? 0;
    b[k + 18] = o.bristles ?? 4;
    b[k + 19] = m.tree ?? 0;
    this.n++;
  }
  data(): Float32Array {
    return this.buf.slice(0, this.n * MARK_FLOATS);
  }
}

/** The params of the field at a pixel, with the tone lifted or lowered. */
export function loadAt(s: Survey, f: Field, px: number, py: number, lift = 1): MarkParams | null {
  const { w, h } = s.pano;
  const ix = ((Math.floor(px) % w) + w) % w, iy = Math.max(0, Math.min(h - 1, Math.floor(py)));
  const p = iy * w + ix;
  const d = s.depth[p]!;
  if (!Number.isFinite(d)) return null;
  return {
    alb: [f.alb[p * 3]!, f.alb[p * 3 + 1]!, f.alb[p * 3 + 2]!],
    amb: f.amb[p]! * lift,
    nx: f.nx[p]!,
    ny: f.ny[p]!,
    d,
    z: s.z[p]!,
    water: s.cover[p] === WATER ? 1 : 0,
  };
}

const bandOfD = (s: Survey, d: number): number => {
  let k = 0;
  while (k < s.bands.length - 1 && d >= s.bands[k + 1]!.d0) k++;
  return k;
};

/** The strokes over the laid-in land, band by band from far to near (the study's gouache, its colours as params). */
export function landStrokes(s: Survey, f: Field, M: MarkSink, r: Rng): void {
  const { w, h, ppd } = s.pano;
  const k = Math.max(0.5, ppd / 18);
  for (let i = s.bands.length - 1; i >= 0; i--) {
    const b = s.bands[i]!;
    let rmin = Infinity;
    for (let x = 0; x < w; x++) if (!Number.isNaN(b.top[x]!)) rmin = Math.min(rmin, b.top[x]!);
    if (rmin >= h) continue;
    rmin = Math.max(0, rmin);
    const far = Math.sqrt(b.d0 * Math.max(b.d1, 200) * 0.5 + 1) > 9000;
    const area = w * (h - rmin);
    const sz = far ? 0.8 : i <= 1 ? 2.4 : i <= 2 ? 1.8 : 1.2;
    const n = Math.round(((area / 10000) * (far ? 34 : 30)) / sz);
    for (let j = 0; j < n; j++) {
      const x = r() * w, y = rmin + r() * (h - rmin);
      const p = Math.floor(y) * w + Math.floor(x);
      const d = s.depth[p]!;
      if (!(d >= b.d0 && d < b.d1)) continue;
      const cv = s.cover[p]!;
      const xi = Math.floor(x);
      const t0 = b.top[Math.max(0, xi - 3)]!, t1 = b.top[Math.min(w - 1, xi + 3)]!;
      const slope = Number.isNaN(t0) || Number.isNaN(t1) ? 0 : Math.atan((t1 - t0) / 6) * 0.8;
      let ang = clamp(slope, -0.35, 0.35);
      let L = range(r, 7, 18) * k * sz;
      let wd = range(r, 2.2, 4) * k * sz;
      const tn = f.amb[p]!;
      let lift: number;
      if (cv === WATER) {
        ang = range(r, -0.03, 0.03);
        L = range(r, 14, 34) * k * sz;
        lift = range(r, 0.9, 1.1);
      } else {
        if (tn < 0.4 && r() < 0.55) continue;
        lift = tn > 0.6 ? range(r, 0.92, 1.12) : range(r, 0.94, 1.05);
        if (cv === ROCK) {
          const led = f.ledge[p]!;
          if (led !== 0 || tn > 0.55) {
            if (led !== 0 && r() < 0.55) continue;
            ang = clamp(slope, -0.25, 0.25) + 0.06 + range(r, -0.05, 0.05);
            L *= led !== 0 ? 2.2 : 1.5;
            wd *= led !== 0 ? 0.55 : 0.8;
          } else {
            if (d < 420 || r() < 0.85) continue;
            ang = Math.PI / 2 + range(r, -0.2, 0.2);
            L *= 1.4;
            wd *= 1.3;
            lift = range(r, 0.97, 1.03);
          }
        } else if (cv === SNOW) ang = slope + range(r, -0.4, 0.4);
      }
      const m = loadAt(s, f, x, y, lift);
      if (!m) continue;
      M.add(x, y, ang + range(r, -0.08, 0.08), L, wd, m, { bristles: 5, dry: 0.45, bend: range(r, -0.3, 0.3) });
    }
  }
}

/** A pine of chevrons (the forest's shorthand): its right side faces right of the eye's line, its left side left, so
 * the hour's sun lights whichever side it is on. */
export function pine(s: Survey, M: MarkSink, r: Rng, x: number, y: number, hp: number, d: number, z: number, alb: RGB, wdk = 0.38): void {
  const { ppd } = s.pano;
  const az = (x / ppd) * (Math.PI / 180);
  // the horizontal directions to the right and to the left of the line of sight, tilted up
  const side = (sg: number, tilt: number): { nx: number; ny: number } => ({ nx: Math.cos(az) * sg * tilt, ny: -Math.sin(az) * sg * tilt });
  const nT = Math.max(3, Math.round(hp / 4));
  const w = hp * wdk;
  const trunk: MarkParams = { alb: A.trunk, amb: 0.3, nx: 0, ny: 0, d, z, tree: 1 };
  if (hp < 5) {
    M.add(x, y - hp * 0.5, Math.PI / 2, hp, Math.max(1.2, w * 0.8), { alb, amb: r() < 0.5 ? 0.3 : 0.5, ...side(r() < 0.5 ? 1 : -1, 0.5), d, z, tree: 1 }, { bristles: 2, dry: 0.3 });
    return;
  }
  M.add(x, y - hp / 2, Math.PI / 2, hp, Math.max(1, hp * 0.04), trunk, { bristles: 1 });
  for (let j = 0; j < nT; j++) {
    const f = (j + 0.6) / nT;
    const yy = y - hp + f * hp * 0.92;
    const half = (w / 2) * Math.pow(f, 0.85) * range(r, 0.85, 1.1);
    for (const sg of [-1, 1]) {
      const lit = sg > 0 ? (r() < 0.5 ? 0.72 : 0.52) : r() < 0.7 ? 0.26 : 0.46;
      const albJ = sg > 0 && r() < 0.4 ? mix(alb, A.forestLight, 0.5) : alb;
      M.add(x + (sg * half) / 2, yy + half * 0.18, sg > 0 ? 0.42 : Math.PI - 0.42, half * 1.15, Math.max(1.2, hp * 0.05), { alb: albJ, amb: lit, ...side(sg, 0.65), d, z, tree: 1 }, { bristles: 4, dry: 0.5 });
    }
  }
}

/** Trees on the visible forest: seeds dropped on forest pixels, a tree stood on each big enough to draw. */
export function trees(s: Survey, M: MarkSink, r: Rng, near: (x: number, y: number) => boolean): number {
  const { w, h, ppd } = s.pano;
  const px = (m: number, d: number): number => (Math.atan2(m, d) * 180) / Math.PI * ppd;
  const out: Array<{ x: number; y: number; h: number; d: number; z: number }> = [];
  const tries = Math.min(420000, Math.round(w * h * 0.12));
  for (let i = 0; i < tries && out.length < 14000; i++) {
    const x = r() * w, y = r() * h;
    const p = Math.floor(y) * w + Math.floor(x);
    if (s.cover[p] !== FOREST) continue;
    const d = s.depth[p]!;
    const th = range(r, 16, 30);
    const hp = px(th, d);
    if (hp < 2.2) continue;
    if (r() > Math.min(1, (hp * hp) / 110)) continue;
    if (near(x, y)) continue;
    out.push({ x, y: y + 0.5, h: hp, d, z: s.z[p]! });
  }
  out.sort((a, b) => b.d - a.d);
  for (const t of out) {
    const alb = mix(A.forest, A.forestDeep, r() * 0.6);
    pine(s, M, r, t.x, t.y, t.h, t.d, t.z, alb);
  }
  return out.length;
}

/** Pines standing on the near cliff's ledges. */
export function ledgePines(s: Survey, f: Field, M: MarkSink, r: Rng): void {
  const { w, h, ppd } = s.pano;
  // close by (a few tens of metres: the wall outside the bench's window) a small pine or a shrub stands on a ledge
  // here and there, so even a small window onto the wall has a thing a metre or two across in it
  for (let y = 0; y < h; y += 2) {
    for (let x = (y * 7) % 9; x < w; x += 9) {
      const p = y * w + x;
      const d = s.depth[p]!;
      if (!(d < 45) || s.cover[p] !== ROCK || f.ledge[p] !== 1 || r() > 0.05) continue;
      const tall = range(r, 0.7, 1.8);
      const ph = (Math.atan2(tall, d) * 180) / Math.PI * ppd;
      pine(s, M, r, x + 0.5, y + 1, ph, d, s.z[p]!, mix(A.forest, A.forestDeep, 0.3 + 0.3 * r()));
    }
  }
  let placed = 0, nearPlaced = 0;
  for (let j = 0; j < 90000 && placed < 90; j++) {
    const x = r() * w, y = r() * h;
    const p = Math.floor(y) * w + Math.floor(x);
    const d = s.depth[p]!;
    if (!(d < 950) || s.cover[p] !== ROCK || f.ledge[p] !== 1) continue;
    if (d < 150 && nearPlaced >= 7) continue;
    const tall = d < 150 ? range(r, 1.1, 2.6) : r() < 0.5 ? 10 : 15;
    const ph = (Math.atan2(tall, d) * 180) / Math.PI * ppd;
    if (ph < 6 || ph > 140) continue;
    pine(s, M, r, x, y + 1, ph, d, s.z[p]!, mix(A.forest, A.forestDeep, 0.4));
    placed++;
    if (d < 150) nearPlaced++;
  }
}

/** The river: strokes down its course, as water (it holds the sky). */
export function river(s: Survey, M: MarkSink, r: Rng): void {
  const st = s.world.stream;
  const { ppd } = s.pano;
  const DEG = 180 / Math.PI;
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i]!, b = st[i + 1]!;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + 0.6 };
    const sm = s.see(mid, 1.4);
    if (!sm.vis) continue;
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    const wd0 = Math.max(a.w, (3 * sm.d) / (ppd * DEG));
    const pa = s.see({ x: a.x, y: a.y, z: a.z + 0.6 }), pb = s.see({ x: b.x, y: b.y, z: b.z + 0.6 });
    const q1 = s.see({ x: mid.x + nx * wd0 * 0.5, y: mid.y + ny * wd0 * 0.5, z: mid.z }), q2 = s.see({ x: mid.x - nx * wd0 * 0.5, y: mid.y - ny * wd0 * 0.5, z: mid.z });
    let ddx = pb.x - pa.x;
    if (ddx > s.pano.w / 2) ddx -= s.pano.w;
    if (ddx < -s.pano.w / 2) ddx += s.pano.w;
    const len = Math.hypot(ddx, pb.y - pa.y);
    const wd = Math.max(1.2, Math.hypot(q1.x - q2.x, q1.y - q2.y));
    M.add(sm.x, sm.y, Math.atan2(pb.y - pa.y, ddx), len * 1.5 + wd, wd * 1.2, { alb: mix(A.foam, A.water, range(r, 0, 0.35)), amb: 0.8, nx: 0, ny: 0, d: sm.d, z: mid.z, water: 1 }, { bristles: 3, dry: 0.2, bend: 0.1 });
  }
}

/** The town: dabs for walls and gables (the study thinned it to about three houses in five, so its roofs can be
 * counted), and the windows that light at dusk, returned for the live layer. */
export function town(s: Survey, M: MarkSink, r: Rng): Float32Array {
  const { ppd } = s.pano;
  const px = (m: number, d: number): number => (Math.atan2(m, d) * 180) / Math.PI * ppd;
  // (the study's departure for the round window: the town drawn larger than its distance makes it)
  const K = 2.6;
  const lights: number[] = [];
  const RAD = Math.PI / 180;
  const W = s.world;
  for (const o of W.town.houses) {
    if ((o.seed >>> 4) % 5 >= 3) continue;
    const v = s.see({ x: o.x, y: o.y, z: o.z + 1 }, 1.5);
    if (!v.vis) continue;
    const hw = Math.max(1.5, px((o.w + o.d) * 0.6 * K, v.d) / 2), hh = Math.max(1.5, px(o.h * K, v.d));
    const roof = Math.max(1.5, px(o.d * 0.45 * K, v.d));
    const az = (v.x / ppd) * RAD;
    const facing = { nx: Math.sin(az + Math.PI) * 0.7, ny: Math.cos(az + Math.PI) * 0.7 };
    M.add(v.x, v.y - hh / 2, 0, hw * 2, hh, { alb: rgbOf(LAND.wall), amb: 0.62, ...facing, d: v.d, z: o.z + o.h / 2 }, { bristles: 3, dry: 0.1 });
    const top = v.y - hh - roof * 1.6;
    // a gable: two slopes, each turned its own way, so one holds the light and the other is dark
    for (const sg of [-1, 1]) {
      const n = { nx: Math.cos(az) * sg * 0.6 + facing.nx * 0.3, ny: -Math.sin(az) * sg * 0.6 + facing.ny * 0.3 };
      M.add(v.x + (sg * (hw + 0.8)) / 2, (top + v.y - hh + 0.5) / 2, 0, sg * (hw + 0.8), v.y - hh + 0.5 - top, { alb: rgbOf(sg < 0 ? LAND.roof : LAND.roofDark), amb: sg < 0 ? 0.6 : 0.3, ...n, d: v.d, z: o.z + o.h }, { kind: 2 });
    }
    if (o.lit > 0) for (let j = 0; j < o.lit; j++) {
      const th = 0.08 + (((o.seed >>> 3) % 1000) / 1000) * 0.62 + j * 0.06;
      lights.push(o.x + range(r, -0.4, 0.4) * o.w, o.y + range(r, -0.3, 0.3) * o.d, o.z + o.h * range(r, 0.35, 0.6), th, 1);
    }
  }
  for (const q of W.town.lamps) lights.push(q.x, q.y, q.z, 0.72 + r() * 0.1, 1.4);
  // the valley station: a long low shed where the cable lands, its window lit
  {
    const B = W.gondola.bottom;
    const v = s.see({ ...B, z: W.height(B.x, B.y) + 1 }, 2);
    if (v.vis) {
      const vw = px(22 * K, v.d), vh = px(8 * K, v.d);
      M.add(v.x, v.y - vh * 0.45, 0, vw, vh * 0.9, { alb: rgbOf(LAND.wall), amb: 0.55, nx: 0, ny: 0.3, d: v.d, z: B.z }, { bristles: 3, dry: 0.1 });
      M.add(v.x, v.y - vh * 0.95, 0, vw * 1.12, Math.max(1.5, vh * 0.35), { alb: rgbOf(LAND.roofDark), amb: 0.4, nx: 0, ny: 0.3, d: v.d, z: B.z + 6 }, { bristles: 2, dry: 0.1 });
      lights.push(B.x, B.y, B.z + 3, 0.05, 1.6);
    }
  }
  return new Float32Array(lights);
}

export { rgbOf, mix, clamp, smooth, bandOfD, noise2 };
export type { RGB };
export { rng };
