// THE GEOGRAPHY (Taylor approved it on 2026-12-01: "I'm happy with the geography"). Brought from the canyon study
// (G2/G3, branch worktree-agent-acacc734900615e22, kit/sketch/world/canyon.ts) with only scheme A, the trough, kept: a
// long glacial canyon running east-north-east, the workshop on a shelf low on its north wall, the river winding along
// the floor to the lake at its mouth, the far ranges beyond, the town on a terrace of the far wall straight across and
// lower, one cable spanning the canyon to it, a stream falling past the building. Metres: x east, y north, z above sea
// level; the workshop's floor at the origin, 2120 m. Nothing here knows of hours, weather or media.

import { fbm, noise2, rng, range } from './noise.ts';
import { FOREST, MEADOW, ROCK, SNOW, TOWN, WATER, WORKSHOP_Z, type House, type P2, type P3, type Pylon, type World } from './geo.ts';

export type SchemeId = 'a';

interface Cone {
  x: number;
  y: number;
  z: number;
  r: number;
  /** which peak it is, for the map (ids, not words) */
  label?: 'ours' | 'farWall';
}

interface Side {
  /** height of the wall above the floor (m) */
  H: number;
  /** horizontal reach of the wall from the floor's edge to its rim (m) */
  w: number;
}

interface Spec {
  id: SchemeId;
  /** the centreline of the canyon floor, upstream to downstream, on past the lake */
  centre: P2[];
  /** which side of the flow the workshop is on: +1 left, -1 right */
  ours: 1 | -1;
  /** the river's level where it enters the lake (nominal; the map is shifted so the workshop's floor is 2120 m) */
  L: number;
  /** distance along the centreline (m) where the river enters the lake, and where the lake ends */
  uLake: number;
  uEnd: number;
  /** the floor's fall per metre upstream of the lake */
  fall: number;
  /** the floor's half-width at a distance along */
  hw(u: number): number;
  /** each wall at a distance along */
  wall(u: number, side: 'ours' | 'theirs'): Side;
  /** how far the walls' line wanders in and out (spurs), m */
  spur: number;
  /** the lake's half-width across the canyon, and its outline's sway */
  lakeHalf: number;
  /** the workshop's floor above the river (m) */
  lift: number;
  /** the town: its bearing from the workshop (degrees), and how far below the workshop (m) */
  town: { bearing: number; drop: number };
  /** the river's meander: amplitude (m) and wavelength (m) */
  meander: { a: number; l: number };
  /** mountains above the rims, and the far ranges (nominal heights) */
  peaks: Cone[];
  far: Cone[];
  /** the far chain closing the view beyond the lake: a ridge with cols and one clear highest peak */
  chain: P3[];
  /** the treeline and the snowline (absolute, after the shift) */
  treeline: number;
  snowline: number;
}

const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const sstep = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const smax = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return a * (1 - h) + b * h + k * h * (1 - h);
};
const smin = (a: number, b: number, k: number): number => -smax(-a, -b, k);

function spline(ctrl: P2[], step: number, closed = false): P2[] {
  const out: P2[] = [];
  const n = ctrl.length;
  const at = (i: number): P2 => (closed ? ctrl[((i % n) + n) % n]! : ctrl[Math.max(0, Math.min(n - 1, i))]!);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k = Math.max(2, Math.ceil(len2(p2.x - p1.x, p2.y - p1.y) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  if (!closed) out.push(ctrl[n - 1]!);
  return out;
}

function ridged(x: number, y: number, seed: number): number {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < 4; o++) {
    const v = 1 - Math.abs(fbm(x * f, y * f, seed + o * 13, 2) * 2);
    s += a * v * v;
    n += a;
    a *= 0.5;
    f *= 2.07;
  }
  return s / n;
}

const dirOf = (bearing: number): P2 => ({ x: Math.sin((bearing * Math.PI) / 180), y: Math.cos((bearing * Math.PI) / 180) });
const add = (a: P2, b: P2, k = 1): P2 => ({ x: a.x + b.x * k, y: a.y + b.y * k });

// ── the three schemes ───────────────────────────────────────────────────────────────────────────────────────────

/** A: the lead's interpretation. A straight glacial trough running east-north-east to the lake at its mouth; the
 * workshop on a shelf low on the north-east wall; the town on a terrace of the far wall, up-canyon. */
function schemeA(): Spec {
  const D = dirOf(78), N = dirOf(348); // down-canyon; across toward our wall (left of the flow)
  const c0 = add({ x: 0, y: 0 }, N, -1060);
  const sway = (k: number, s: number): P2 => add(add(c0, D, k), N, s);
  return {
    id: 'a',
    centre: [sway(-11000, 300), sway(-7000, -150), sway(-3500, 120), sway(0, 0), sway(3500, -120), sway(7000, 80), sway(10500, 0), sway(16000, 0)],
    ours: 1,
    L: 1925,
    uLake: 2500,
    uEnd: 7600,
    fall: 0.0085,
    hw: (u) => 860 + Math.max(0, u - 1000) * 0.36,
    wall: (u, side) => {
      const fade = 1 - 0.6 * sstep(2000, 8000, u);
      return side === 'ours' ? { H: 1050 * fade, w: 820 } : { H: 1180 * fade, w: 950 };
    },
    spur: 260,
    lakeHalf: 1450,
    lift: 190,
    town: { bearing: 186, drop: 80 },
    meander: { a: 340, l: 1700 },
    peaks: [
      { ...add(add(c0, N, 2500), D, -400), z: 3420, r: 2200, label: 'ours' },
      { ...add(add(c0, N, 2600), D, 3600), z: 3260, r: 2300 },
      { ...add(add(c0, N, 2400), D, -4600), z: 3300, r: 2400 },
      { ...add(add(c0, N, -2700), D, -1900), z: 3480, r: 2400, label: 'farWall' },
      { ...add(add(c0, N, -2800), D, 2600), z: 3300, r: 2500 },
      { ...add(add(c0, N, -2600), D, 6400), z: 2900, r: 2200 },
      { ...add(add(c0, N, 2500), D, 7200), z: 2850, r: 2100 },
    ],
    far: farAround(add(c0, D, 7500)),
    chain: chainAcross(add(c0, D, 17000), N, [3250, 3700, 3300, 4050, 3500, 3350, 3850, 3250]),
    treeline: 2620,
    snowline: 3120,
  };
}

/** The far ranges round a point beyond the lake (and all round, so no window sees an empty horizon). */
function farAround(c: P2): Cone[] {
  const out: Cone[] = [];
  const r = rng(907);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 360 + range(r, -6, 6);
    const d = range(r, 15000, 30000);
    const o = add(c, dirOf(a), d);
    out.push({ x: o.x, y: o.y, z: range(r, 2950, 3700), r: range(r, 5500, 8500) });
  }
  return out;
}

/** A chain across the view beyond the lake: points spread along `across`, heights given. */
function chainAcross(c: P2, across: P2, zs: number[]): P3[] {
  return zs.map((z, i) => {
    const k = (i / (zs.length - 1) - 0.5) * 15000;
    const wob = (i % 2 ? 1 : -1) * 900;
    return { x: c.x + across.x * k + across.y * wob, y: c.y + across.y * k - across.x * wob, z };
  });
}

export const SCHEMES: Record<SchemeId, () => Spec> = { a: schemeA };

// ── the world ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface CanyonInfo {
  id: SchemeId;
  /** the centreline as drawn */
  centre: P2[];
  /** metres: the workshop above the river; the canyon wall to wall at the workshop's level; the walls' rim above the shelf */
  lift: number;
  across: number;
  rimAbove: number;
  /** the lake: its nearest shore from the workshop, and its far end */
  lakeNear: number;
  lakeFar: number;
  /** the town: how far, how much lower; the gondola's span */
  townDist: number;
  townDrop: number;
  span: number;
}

export type CanyonWorld = World & { canyon: CanyonInfo };

const SAG = 0.035;

/** The canyon's map. `coarse` samples its height on grids about twice as wide (a quarter of the work): the same
 *  canyon, a little softer, for the first picture while the full one is made. */
export function makeCanyon(id: SchemeId, coarse = false): CanyonWorld {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const S = SCHEMES[id]();

  // the centreline, sampled every 60 m, with its running length
  const cl = spline(S.centre, 60);
  const cu: number[] = [0];
  for (let i = 1; i < cl.length; i++) cu.push(cu[i - 1]! + len2(cl[i]!.x - cl[i - 1]!.x, cl[i]!.y - cl[i - 1]!.y));
  const U = cu[cu.length - 1]!;

  // a coarse polyline (every 8th sample) finds the stretch; the fine one is searched only there
  const CK = 8;
  const segD2 = (x: number, y: number, a: P2, b: P2): { d2: number; t: number } => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2));
    const ex = x - a.x - t * dx, ey = y - a.y - t * dy;
    return { d2: ex * ex + ey * ey, t };
  };
  const nC = Math.ceil((cl.length - 1) / CK);
  const cd = new Float64Array(nC);
  interface Near {
    /** distance to the centreline */
    d: number;
    /** distance along it: a weighted mean over every stretch about as near, so it never jumps (inside a bend all
     * the arc is nearly equally near, and a nearest point would leap from one arm to the other) */
    u: number;
    /** which side of the flow: +1 left */
    s: number;
    /** signed distance from the nearest stretch's line (left positive): it passes smoothly through 0 beyond the
     * centreline's ends, where `s` would flip along a straight line */
    sv: number;
  }
  const TAU = 140;
  const dTmp = new Float64Array(cl.length), uTmp = new Float64Array(cl.length);
  function near(x: number, y: number): Near {
    let cbest = Infinity;
    for (let k = 0; k < nC; k++) {
      const d = Math.sqrt(segD2(x, y, cl[k * CK]!, cl[Math.min(cl.length - 1, (k + 1) * CK)]!).d2);
      cd[k] = d;
      if (d < cbest) cbest = d;
    }
    let n = 0, best = Infinity, bs = 1, bsv = 0;
    for (let k = 0; k < nC; k++) {
      if (cd[k]! > cbest + 10 * TAU) continue;
      const i1 = Math.min(cl.length - 1, (k + 1) * CK);
      for (let i = k * CK; i < i1; i++) {
        const a = cl[i]!, b = cl[i + 1]!;
        const r = segD2(x, y, a, b);
        const d = Math.sqrt(r.d2);
        dTmp[n] = d;
        uTmp[n] = cu[i]! + r.t * (cu[i + 1]! - cu[i]!);
        n++;
        if (d < best) {
          best = d;
          const cr = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
          bs = cr >= 0 ? 1 : -1;
          bsv = cr / (len2(b.x - a.x, b.y - a.y) || 1);
        }
      }
    }
    let sw = 0, su = 0;
    for (let j = 0; j < n; j++) {
      const w = Math.exp(-(dTmp[j]! - best) / TAU);
      sw += w;
      su += w * uTmp[j]!;
    }
    return { d: best, u: su / (sw || 1), s: bs, sv: bsv };
  }
  const at = (u: number): { p: P2; t: P2 } => {
    let i = 0;
    while (i < cl.length - 2 && cu[i + 1]! < u) i++;
    const a = cl[i]!, b = cl[i + 1]!;
    const f = Math.max(0, Math.min(1, (u - cu[i]!) / (cu[i + 1]! - cu[i]! || 1)));
    const L = len2(b.x - a.x, b.y - a.y) || 1;
    return { p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, t: { x: (b.x - a.x) / L, y: (b.y - a.y) / L } };
  };

  // where the workshop is along the canyon; the scheme's distances along are from there
  const w0 = near(0, 0);
  const uW = w0.u;
  S.uLake += uW;
  S.uEnd += uW;
  const hwU = (u: number): number => S.hw(u - uW);
  const wallU = (u: number, side: 'ours' | 'theirs'): Side => S.wall(u - uW, side);
  /** the floor's level (nominal) */
  const floorZ = (u: number): number => (u < S.uLake ? S.L + (S.uLake - u) * S.fall : u < S.uEnd ? S.L : S.L + (u - S.uEnd) * 0.06);
  /** the river's offset from the centre (left positive) */
  const riverV = (u: number): number => S.meander.a * Math.sin((u / S.meander.l) * Math.PI * 2 + 0.7) * Math.min(1, hwU(u) / 500) * (0.6 + 0.4 * Math.sin(u / 2900 + 1.3));

  // the lake: the widened canyon floor between uLake and uEnd, its outline swaying
  const lakeCtrl: P2[] = [];
  const NL = 18;
  for (let i = 0; i <= NL; i++) {
    const u = S.uLake + ((S.uEnd - S.uLake) * i) / NL;
    const { p, t } = at(u);
    const f = i / NL;
    const half = S.lakeHalf * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + f * 0.92)), 0.6) * (0.9 + 0.2 * noise2(i * 0.7, 1, 61));
    lakeCtrl.push(add(p, { x: -t.y, y: t.x }, half + riverV(u) * (1 - f)));
  }
  for (let i = NL; i >= 0; i--) {
    const u = S.uLake + ((S.uEnd - S.uLake) * i) / NL;
    const { p, t } = at(u);
    const f = i / NL;
    const half = S.lakeHalf * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + f * 0.92)), 0.6) * (0.9 + 0.2 * noise2(i * 0.7, 2, 62));
    lakeCtrl.push(add(p, { x: -t.y, y: t.x }, -half + riverV(u) * (1 - f)));
  }
  const lake = spline(lakeCtrl.filter((_, i) => i % 2 === 0), 60, true);
  let lakeBox = bbox(lake, 1500);
  const islandAt = at(S.uLake + (S.uEnd - S.uLake) * 0.62);
  const island = { ...add(islandAt.p, { x: -islandAt.t.y, y: islandAt.t.x }, -S.lakeHalf * 0.35), r: 150, z: 0 };

  function shoreRaw(x: number, y: number): number {
    if (x < lakeBox[0] || x > lakeBox[2] || y < lakeBox[1] || y > lakeBox[3]) return 1e4;
    let d = Infinity;
    let inside = false;
    for (let i = 0, j = lake.length - 1; i < lake.length; j = i++) {
      const a = lake[i]!, b = lake[j]!;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2));
      d = Math.min(d, len2(x - a.x - t * dx, y - a.y - t * dy));
    }
    const di = len2(x - island.x, y - island.y) - island.r;
    if (inside && di < 0) return -di;
    if (inside) return -Math.min(d, Math.max(0, di));
    return d;
  }

  function coneH(x: number, y: number, c: Cone, base: number, sharp: number): number {
    const t = len2(x - c.x, y - c.y) / c.r;
    if (t >= 1) return -1e9;
    const k = 1 - t;
    // steep near the top, its foot long and low, so a peak above a rim never lifts the canyon's lower walls
    const s = Math.pow(k, 2.6) * (1.35 - 0.35 * k);
    const crag = ridged(x / 2400, y / 2400, 31 + Math.round(c.x)) * sharp + (1 - sharp);
    return base + (c.z - base) * s * crag;
  }

  /** a wall's height above the floor at e metres out from the floor's edge: a glacial U (concave at its foot, cliffs
   * in its middle, a shoulder at its rim), with cliff bands and ledges, and on up gently beyond the rim */
  function wallZ(e: number, sd: Side): number {
    if (e <= 0) return Math.max(-6, e * 0.01);
    const t = e / sd.w;
    // (beyond the rim the land rises a little more and levels: the mountains above it are the peaks', not the wall's)
    let rel = t < 1 ? sd.H * t * t * (3 - 2 * t) : sd.H + 260 * (1 - Math.exp(-(e - sd.w) / 700));
    // ledges: the wall climbs in steps, steep (rock) then level (pines)
    const P = 150;
    const k = 0.78 * sstep(10, 80, rel) * (1 - sstep(sd.H * 0.9, sd.H * 1.05, rel));
    rel = rel - (P / (2 * Math.PI)) * k * Math.sin((2 * Math.PI * rel) / P);
    return rel;
  }

  /** nominal height, before the workshop's shelf, the town's terrace, the river and the lake */
  function trough(x: number, y: number, nr: Near): { h: number; zf: number; e: number } {
    const { d, u } = nr;
    const zf = floorZ(u);
    const one = (side: 'ours' | 'theirs'): { h: number; e: number } => {
      const sd = wallU(u, side);
      // spurs: the wall's line wanders in and out with position, so the walls overlap as they recede
      const sp = (fbm(x / 1700, y / 1700, side === 'ours' ? 3 : 4, 3) * 2) * S.spur + (ridged(x / 2600, y / 2600, 8) - 0.5) * S.spur * 0.8;
      const e = d - hwU(u) - sp * (0.25 + 0.75 * sstep(400, 1500, len2(x, y)));
      // geology: buttresses and gullies running up the wall (they vary along the canyon, not up it), and talus fans
      // spread at the wall's foot below the gullies
      const rib = Math.sin(u / 85 + fbm(x / 400, y / 400, 61) * 5);
      const ribs = (Math.abs(rib) * 2 - 1) * 22 * sstep(20, 260, e) * (1 - sstep(sd.w * 0.9, sd.w * 1.3, e));
      const fan = Math.max(0, -rib) * 26 * sstep(-80, 0, e) * (1 - sstep(0, 150, e));
      return { h: zf + wallZ(e, sd) + ribs + fan, e };
    };
    // the two walls blend across the centreline's line (only beyond its ends does that matter: on the floor both are low)
    const k = sstep(-150, 150, nr.sv * S.ours);
    const o = k > 0 ? one('ours') : null, t = k < 1 ? one('theirs') : null;
    if (!o) return { h: t!.h, zf, e: t!.e };
    if (!t) return { h: o.h, zf, e: o.e };
    return { h: t.h + (o.h - t.h) * k, zf, e: t.e + (o.e - t.e) * k };
  }
  /** how far out from the floor's edge the last natural() point was (negative on the floor); the bake keeps it */
  let lastE = 0;
  function natural(x: number, y: number, nr = near(x, y)): number {
    const t1 = trough(x, y, nr);
    lastE = t1.e;
    let { h, zf } = t1;
    const { e } = t1;
    // the floor: a gentle rise to the walls' feet, fans and terraces
    h += fbm(x / 500, y / 500, 11) * 6 * (1 - sstep(0, 80, e));
    // the mountains above the rims, and the far ranges and the chain beyond the lake
    for (const c of S.peaks) h = smax(h, coneH(x, y, c, zf, 0.75), 140);
    for (const c of S.far) h = smax(h, coneH(x, y, c, 1500, 0.45), 160);
    {
      let best = -Infinity;
      for (let i = 0; i < S.chain.length - 1; i++) {
        const a = S.chain[i]!, b = S.chain[i + 1]!;
        const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2));
        const dd = len2(x - a.x - t * dx, y - a.y - t * dy);
        best = Math.max(best, a.z + (b.z - a.z) * t - 0.62 * dd);
      }
      if (best > 1500) h = smax(h, best + (ridged(x / 900, y / 900, 77) - 0.55) * 300, 100);
    }
    // texture: broad folds, then gullies on the steep and high ground; the floor stays calm
    const rough = sstep(20, 400, h - zf);
    h += (fbm(x / 1100, y / 1100, 5) * 140 + fbm(x / 240, y / 240, 6) * 30) * rough;
    if (h > 2500) h -= ridged(x / 700, y / 700, 9) * 50 * sstep(2500, 3200, h);
    return h;
  }

  // the canyon is moved sideways until the shelf stands the scheme's height above the river (the walls' noise makes
  // that a search, not a formula)
  {
    const p0 = at(uW).p;
    const L0 = len2(p0.x, p0.y) || 1;
    const n = { x: -p0.x / L0, y: -p0.y / L0 }; // from the canyon's centre toward the workshop
    const base = cl.map((q) => ({ ...q }));
    const shift = (dd: number): number => {
      for (let i = 0; i < cl.length; i++) {
        cl[i]!.x = base[i]!.x + n.x * dd;
        cl[i]!.y = base[i]!.y + n.y * dd;
      }
      const nr = near(0, 0);
      return natural(0, 0, nr) - floorZ(nr.u);
    };
    let lo = -700, hi = 700; // moving the canyon toward us lowers the shelf
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) / 2;
      if (shift(mid) > S.lift) lo = mid;
      else hi = mid;
    }
    const dd = (lo + hi) / 2;
    shift(dd);
    // the lake and its island move with the canyon
    for (const q of lake) {
      q.x += n.x * dd;
      q.y += n.y * dd;
    }
    island.x += n.x * dd;
    island.y += n.y * dd;
    lakeBox = bbox(lake, 1500);
  }
  // the shift: the workshop's floor is 2120 m on every scheme
  const hW = natural(0, 0);
  const off = WORKSHOP_Z - hW;
  const L = S.L + off;

  // the town's terrace: on the far wall, abeam (or up-canyon) of the workshop
  // (where along the canyon the town is: the far wall's foot at the scheme's bearing; how far up it: searched so the
  // town stands the scheme's drop below the workshop)
  const farFoot = (u: number, out: number): P2 => {
    const q = at(u);
    return add(q.p, { x: -q.t.y * S.ours, y: q.t.x * S.ours }, -out);
  };
  const brg = (q: P2): number => ((Math.atan2(q.x, q.y) * 180) / Math.PI + 360) % 360;
  let tuBest = uW, tdBest = Infinity;
  for (let u = Math.max(100, uW - 5000); u < Math.min(U - 100, uW + 5000); u += 25) {
    const q = farFoot(u, hwU(u) + 150);
    let dd = Math.abs(brg(q) - S.town.bearing);
    if (dd > 180) dd = 360 - dd;
    if (dd < tdBest) {
      tdBest = dd;
      tuBest = u;
    }
  }
  const tu = at(tuBest);
  const tAt = (out: number): P2 => farFoot(tuBest, out);
  let tlo = hwU(tuBest) - 150, thi = hwU(tuBest) + 900;
  for (let it = 0; it < 16; it++) {
    const mid = (tlo + thi) / 2;
    const q = tAt(mid);
    if (WORKSHOP_Z - (natural(q.x, q.y) + off) > S.town.drop) tlo = mid;
    else thi = mid;
  }
  const townXY = tAt((tlo + thi) / 2);
  const zT = natural(townXY.x, townXY.y) + off;
  const townC: P3 = { ...townXY, z: zT };
  const awayT = { x: -townXY.x / len2(townXY.x, townXY.y), y: -townXY.y / len2(townXY.x, townXY.y) }; // from the town toward us

  // the gondola: from a station on the shelf's lip south-west of the building, over the river to the town's edge (so
  // from the round window the cable is seen from a little to one side, sweeping across the circle, not end-on)
  const gTop: P3 = { x: -22, y: -30, z: WORKSHOP_Z + 4 };
  const gBottom: P3 = { x: townXY.x + awayT.x * 150, y: townXY.y + awayT.y * 150, z: zT + 8 };

  // the river, from its head to the lake, as samples every 20 m
  const stream: Array<P3 & { w: number }> = [];
  for (let u = 400; u <= S.uLake + 40; u += 20) {
    const { p, t } = at(u);
    const v = riverV(u);
    const f = u / S.uLake;
    stream.push({ x: p.x - t.y * v, y: p.y + t.x * v, z: floorZ(u) + off - 2.5, w: 14 + 34 * Math.pow(Math.max(0, f), 1.5) });
  }
  const streamBox = bbox(stream, 300);

  /** the height before baking (slow; the grids hold it) */
  // the side valley behind the town: towns sit where a side valley opens onto the canyon, and through its notch the
  // far wall is broken, so behind the houses there is sky and the far ranges, not a screen of rock
  const sideDir = { x: -awayT.x, y: -awayT.y };
  function sideValley(x: number, y: number, h: number): number {
    const px = x - townC.x, py = y - townC.y;
    const along = px * sideDir.x + py * sideDir.y;
    if (along < -250 || along > 9000) return h;
    const lat = Math.abs(px * sideDir.y - py * sideDir.x);
    const floor = zT + 12 + Math.max(0, along) * 0.065 + fbm(x / 400, y / 400, 51) * 20;
    const wall = floor + Math.max(0, lat - 170 - along * 0.05) * 0.8;
    const k = sstep(-250, 0, along) * (1 - sstep(6000, 9000, along));
    return h * (1 - k) + smin(h, wall, 40) * k;
  }
  function raw(x: number, y: number, fine: boolean, sd: number): number {
    const nr = near(x, y);
    let h = sideValley(x, y, natural(x, y, nr) + off);
    if (!fine) {
      if (sd < 0) return L - 10;
      return smin(h, L + 1 + sd * 0.45 + Math.max(0, sd - 600) * 1.5, 10);
    }
    const zf = floorZ(nr.u) + off;
    // the workshop's shelf: a level pad cut into the wall, the rock rising sheer behind it (north), the ground
    // falling away in front of it (south)
    {
      // the pad: the building's footprint (x -10..10, y -5..5) and the gondola's station west of it, little more
      const ox = Math.max(-26 - x, x - 12, 0), oy = Math.max(-9 - y, y - 9, 0);
      const pad = 1 - sstep(0, 5, len2(ox, oy));
      const reach = 1 - sstep(160, 380, len2(x, y));
      // the cliff behind (north): sheer from the pad's back edge, rough
      const behind = Math.max(0, y - 9);
      const cliff = WORKSHOP_Z + 3 + behind * 2.8 + fbm(x / 14, y / 14, 41) * 7 * sstep(0, 8, behind);
      // it is the shelf's own back wall: it runs out east and west into the natural slope, its top ragged
      const run = (1 - sstep(20 + fbm(y / 40, 1, 45) * 30, 90, x)) * (1 - sstep(40, 120, -x));
      if (y > 9) h = h * (1 - reach * run) + Math.max(h, cliff) * reach * run;
      else {
        // in front and to the east the ground falls away: the shelf is the end of a rib, the bay over the drop
        const fx = Math.max(0, x - 12), fy = Math.max(0, -9 - y);
        const fd = len2(fx, fy);
        if (fd > 0) {
          const drop = WORKSHOP_Z - 2 - fd * 1.25 + fbm(x / 20, y / 20, 43) * 4;
          // only toward the view (south and south-east of the bay): the wall east of the shelf keeps its natural slope
          const k = reach * sstep(0, 3, fd) * (1 - sstep(-30, 30, y - 9 - fx * 0.36 + fbm(x / 60, y / 60, 46) * 30));
          h = h * (1 - k) + Math.min(h, drop) * k;
        }
      }
      h = h * (1 - pad) + (WORKSHOP_Z - 1.5 + fbm(x / 9, y / 9, 44) * 0.6) * pad;
      // crags on our own wall near the shelf, so its edge against the gap is broken and leaning, never a smooth line
      {
        const dd = len2(x, y);
        const cr = (ridged(x / 55, y / 55, 71) - 0.45) * 46 + (ridged(x / 18, y / 18, 72) - 0.5) * 10;
        h += cr * sstep(40, 140, dd) * (1 - sstep(500, 1100, dd)) * sstep(-60, 40, y - x * 0.1);
      }
      // the gondola's station stands on a knuckle of rock at the shelf's lip, a few metres down
      const kn = 1 - sstep(7, 16, len2(x + 22, y + 30));
      h = h * (1 - kn) + (WORKSHOP_Z - 5) * kn;
    }
    // the town's terrace
    {
      const dT = len2(x - townC.x, y - townC.y);
      h = h + (zT + fbm(x / 300, y / 300, 7) * 10 - h) * (1 - sstep(190, 330, dT));
    }
    // the river's channel in the floor
    if (x > streamBox[0] && x < streamBox[2] && y > streamBox[1] && y < streamBox[3]) {
      const v = nr.d * nr.s;
      const dv = Math.abs(v - riverV(nr.u));
      const w = 14 + 34 * Math.pow(Math.max(0, nr.u / S.uLake), 1.5);
      const ch = zf - 3 + Math.max(0, dv - w * 0.5) * 0.15 + 0.003 * dv * dv;
      if (nr.u < S.uLake + 60 && dv < 220) h = smin(h, ch, 6);
    }
    // the lake
    if (sd < 0) {
      const isl = len2(x - island.x, y - island.y) / island.r;
      h = isl < 1 ? L + 26 * (1 - isl * isl) + 2 : L - Math.min(40, -sd * 0.2);
    } else h = smin(h, L + 1 + sd * 0.45 + Math.max(0, sd - 600) * 1.5, 10);
    return h;
  }
  island.z = L + 26;

  // ── bake: a fine grid round the workshop, a near grid over the canyon and the lake, a coarse one for the ranges ──
  interface Grid { x0: number; y0: number; x1: number; y1: number; s: number; w: number; h: number; H: Float32Array; S: Float32Array; E: Float32Array }
  const mk = (x0: number, y0: number, x1: number, y1: number, s: number, fine: boolean, shore: boolean): Grid => {
    const w = Math.ceil((x1 - x0) / s) + 1, hh = Math.ceil((y1 - y0) / s) + 1;
    const H = new Float32Array(w * hh), SS = new Float32Array(shore ? w * hh : 0), E = new Float32Array(shore ? w * hh : 0);
    for (let j = 0; j < hh; j++)
      for (let i = 0; i < w; i++) {
        const x = x0 + i * s, y = y0 + j * s;
        const sd = shore ? shoreRaw(x, y) : 1e4;
        if (shore) SS[j * w + i] = sd;
        H[j * w + i] = raw(x, y, fine, sd);
        if (shore) E[j * w + i] = lastE;
      }
    return { x0, y0, x1, y1, s, w, h: hh, H, S: SS, E };
  };
  const ext = extentOf(S, cl, lake);
  const G = coarse ? 4 : 1;
  // (the coarse picture keeps a fine grid close by, smaller: the wall behind the house and the fall are its subject,
  // and a coarse grid there would lift the ground into the view)
  const FN = coarse ? mk(-320, -320, 320, 320, 8, true, false) : mk(-700, -700, 700, 700, 6, true, false);
  const NG = mk(ext[0], ext[1], ext[2], ext[3], 28 * G, true, true);
  const FG = mk(-60000, -60000, 60000, 60000, 300 * G, false, false);

  const bil = (G: Grid, A: Float32Array, x: number, y: number): number => {
    const gx = (x - G.x0) / G.s, gy = (y - G.y0) / G.s;
    const i = Math.max(0, Math.min(G.w - 2, Math.floor(gx)));
    const j = Math.max(0, Math.min(G.h - 2, Math.floor(gy)));
    const fx = Math.min(1, Math.max(0, gx - i)), fy = Math.min(1, Math.max(0, gy - j));
    const a = A[j * G.w + i]!, b = A[j * G.w + i + 1]!, c = A[(j + 1) * G.w + i]!, d = A[(j + 1) * G.w + i + 1]!;
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const inG = (G: Grid, x: number, y: number, m: number): boolean => x > G.x0 + m && x < G.x1 - m && y > G.y0 + m && y < G.y1 - m;

  function height(x: number, y: number): number {
    if (inG(FN, x, y, 12)) {
      // blend the fine grid into the near one over its last 150 m
      const e = Math.min(x - FN.x0, FN.x1 - x, y - FN.y0, FN.y1 - y);
      const hf = bil(FN, FN.H, x, y);
      if (e > 160) return hf;
      const hn = bil(NG, NG.H, x, y);
      const k = sstep(12, 160, e);
      return hn + (hf - hn) * k;
    }
    if (inG(NG, x, y, 40)) return bil(NG, NG.H, x, y);
    if (inG(FG, x, y, 0)) return bil(FG, FG.H, x, y);
    return 1500;
  }
  function shore(x: number, y: number): number {
    if (!inG(NG, x, y, 40)) return 1e4;
    return bil(NG, NG.S, x, y);
  }

  // (ragged at the scale of a grove as well as of a slope, so no band runs straight along a contour)
  const treeline = (x: number, y: number): number => S.treeline + fbm(x / 700, y / 700, 21) * 140 + fbm(x / 160, y / 160, 31) * 70;
  function cover(x: number, y: number, z: number, slope: number): number {
    if (shore(x, y) < 0 && z < L + 3) return WATER;
    if (len2(x - townC.x, y - townC.y) < 170) return TOWN;
    // the snow's lower edge: tongues down the gullies and bays between them, at every scale
    const snowLine = S.snowline + fbm(x / 500, y / 500, 23) * 160 + fbm(x / 2400, y / 2400, 37) * 260 + fbm(x / 140, y / 140, 39) * 70 - slope * 60;
    if (z > snowLine && slope < 1.4) return SNOW;
    if (z > treeline(x, y) + 160 + fbm(x / 220, y / 220, 35) * 90 || slope > 1.0) return ROCK;
    if (z > treeline(x, y)) return slope > 0.65 ? ROCK : MEADOW;
    // the shelf itself, the river's open banks and the meadows of the floor
    if (len2(x / 1.5, y) < 26) return MEADOW;
    // the canyon's floor: river meadows and gravel, with groves of pines standing in them
    if (inG(NG, x, y, 40) && bil(NG, NG.E, x, y) < -30 + fbm(x / 150, y / 150, 33) * 45 && noise2(x / 240, y / 240, 27) < 0.6) return MEADOW;
    if (x > streamBox[0] && x < streamBox[2] && y > streamBox[1] && y < streamBox[3]) {
      const nr = near(x, y);
      const dv = Math.abs(nr.d * nr.s - riverV(nr.u));
      const w = 14 + 34 * Math.pow(Math.max(0, nr.u / S.uLake), 1.5);
      if (nr.u < S.uLake && dv < w * 0.5 + 30 + noise2(x / 140, y / 140, 3) * 70) return MEADOW;
    }
    if (shore(x, y) < 40) return MEADOW;
    if (noise2(x / 380, y / 380, 25) > 0.82) return MEADOW;
    return FOREST;
  }

  // ── the town: streets along the terrace, about forty houses, lamps along them ──
  const tr = rng(4711);
  const houses: House[] = [];
  const lamps: P3[] = [];
  const road: P3[] = [];
  const ang = Math.atan2(tu.t.y, tu.t.x); // the street runs along the canyon
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let s = -200; s <= 200; s += 15) {
    const o = Math.sin(s / 90) * 14;
    const x = townC.x + ca * s - sa * o, y = townC.y + sa * s + ca * o;
    road.push({ x, y, z: height(x, y) });
  }
  for (const row of [-1, 1, 2, -2]) {
    for (let s = -160; s <= 160; s += range(tr, 24, 38)) {
      if (Math.abs(row) === 2 && (Math.abs(s) > 100 || tr() < 0.35)) continue;
      const o = Math.sin(s / 90) * 14 + row * range(tr, 20, 26);
      const x = townC.x + ca * s - sa * o, y = townC.y + sa * s + ca * o;
      const big = tr() < 0.08;
      houses.push({
        x, y, z: height(x, y),
        w: big ? range(tr, 22, 30) : range(tr, 10, 16),
        d: big ? range(tr, 13, 16) : range(tr, 7, 10),
        h: big ? range(tr, 8, 10) : range(tr, 5.5, 8),
        yaw: ang + (tr() < 0.3 ? Math.PI / 2 : 0) + range(tr, -0.08, 0.08),
        lit: tr() < 0.12 ? 0 : 1 + Math.floor(tr() * 3),
        seed: Math.floor(tr() * 1e9),
      });
    }
  }
  for (let i = 2; i < road.length - 2; i += 3) lamps.push({ ...road[i]!, z: road[i]!.z + 5 });
  lamps.push({ ...gBottom, z: gBottom.z + 2 });

  // ── the gondola: no pylon in the span; the cable's sag across the gap is the drawing ──
  const pylons: Pylon[] = [];
  const supports: P3[] = [{ ...gTop, z: gTop.z + 9 }, { ...gBottom, z: gBottom.z + 9 }];
  const spanH = len2(gBottom.x - gTop.x, gBottom.y - gTop.y);
  function cable(t: number): P3 {
    const a = supports[0]!, b = supports[1]!;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t - spanH * SAG * 4 * t * (1 - t) };
  }

  function trees(x0: number, y0: number, x1: number, y1: number, n: number, seed: number): P3[] {
    const r = rng(seed);
    const out: P3[] = [];
    for (let i = 0; i < n; i++) {
      const x = range(r, x0, x1), y = range(r, y0, y1);
      const z = height(x, y);
      const sx = (height(x + 10, y) - height(x - 10, y)) / 20, sy = (height(x, y + 10) - height(x, y - 10)) / 20;
      if (cover(x, y, z, len2(sx, sy)) === FOREST) out.push({ x, y, z });
    }
    return out;
  }

  // ── the stream that falls past the building: from a gully high on our wall, down the cliff a stone's throw east
  // of the bay (in the long view's left edge), over the lip and down the slope to the river ──
  const fall: Array<P3 & { w: number }> = [];
  {
    let rb = stream[0]!, rd = Infinity;
    for (const q of stream) {
      const d = len2(q.x - 160, q.y + 420);
      if (d < rd) {
        rd = d;
        rb = q;
      }
    }
    const ctrl: P2[] = [{ x: 190, y: 380 }, { x: 150, y: 220 }, { x: 115, y: 90 }, { x: 90, y: 40 }, { x: 62, y: 6 }, { x: 56, y: -30 }, { x: 80, y: -120 }, { x: 120, y: -240 }, { x: (120 + rb.x) / 2, y: (-240 + rb.y) / 2 }, { x: rb.x, y: rb.y }];
    const pts = spline(ctrl, 6);
    pts.forEach((q, i) => fall.push({ x: q.x, y: q.y, z: height(q.x, q.y) + 0.5, w: 0.9 + 1.6 * (i / pts.length) }));
  }

  const ours = S.peaks.find((p) => p.label === 'ours')!;
  const summit = { x: ours.x, y: ours.y, z: height(ours.x, ours.y) };
  const chainTop = S.chain.reduce((a, b) => (b.z > a.z ? b : a));
  const peaks = [
    ...S.peaks.filter((p) => p.label).map((p) => ({ x: p.x, y: p.y, z: height(p.x, p.y), r: 0, label: p.label! })),
    { x: chainTop.x, y: chainTop.y, z: height(chainTop.x, chainTop.y), r: 0, label: 'beyondLake' as const },
  ];

  // ── the numbers ──
  const zRiver = floorZ(uW) + off - 2.5;
  let across = 0;
  {
    // wall to wall at the workshop's level, along the line through the workshop square to the canyon
    const { p } = at(uW);
    const nx = (p.x - 0) / (len2(p.x, p.y) || 1), ny = (p.y - 0) / (len2(p.x, p.y) || 1);
    let far = 0;
    for (let k = 40; k < 6000; k += 10) {
      if (height(nx * k, ny * k) > WORKSHOP_Z) {
        if (k > 150) {
          far = k;
          break;
        }
      }
    }
    across = far || 6000;
  }
  let rim = 0;
  {
    // the wall's rim above the shelf: the highest ground on the line from the canyon's centre through the workshop and on
    const { p } = at(uW);
    const L0 = len2(p.x, p.y) || 1;
    for (let k = 0; k < 2500; k += 20) rim = Math.max(rim, height((-p.x / L0) * k, (-p.y / L0) * k));
  }
  let lakeNear = Infinity, lakeFar = 0;
  for (const q of lake) {
    const d = len2(q.x, q.y);
    lakeNear = Math.min(lakeNear, d);
    lakeFar = Math.max(lakeFar, d);
  }
  const info: CanyonInfo = {
    id: S.id,
    centre: cl,
    lift: Math.round(WORKSHOP_Z - zRiver),
    across: Math.round(across),
    rimAbove: Math.round(rim - WORKSHOP_Z),
    lakeNear: Math.round(lakeNear),
    lakeFar: Math.round(lakeFar),
    townDist: Math.round(len2(townC.x, townC.y)),
    townDrop: Math.round(WORKSHOP_Z - zT),
    span: Math.round(spanH),
  };

  return {
    p: { lift: Math.round(WORKSHOP_Z - L), reach: 1 },
    workshop: { x: 0, y: 0, z: WORKSHOP_Z, len: 62 * 0.3, wid: 34 * 0.3 },
    lakeLevel: L,
    summit,
    spring: { x: stream[0]!.x, y: stream[0]!.y, z: stream[0]!.z },
    stream,
    fall,
    lake,
    island,
    peaks,
    town: { centre: townC, houses, lamps, road },
    gondola: { top: gTop, bottom: gBottom, pylons, supports },
    height,
    shore,
    cover,
    cable,
    trees,
    bakeMs: (typeof performance !== 'undefined' ? performance.now() : 0) - t0,
    canyon: info,
  };
}

function extentOf(S: Spec, cl: P2[], lake: P2[]): [number, number, number, number] {
  void S;
  let a = -3000, b = -3000, c = 3000, d = 3000;
  for (const q of [...cl.filter((_, i) => i % 4 === 0), ...lake]) {
    if (Math.hypot(q.x, q.y) > 14000) continue;
    a = Math.min(a, q.x - 2500);
    b = Math.min(b, q.y - 2500);
    c = Math.max(c, q.x + 2500);
    d = Math.max(d, q.y + 2500);
  }
  return [Math.max(-9000, a), Math.max(-9000, b), Math.min(12500, c), Math.min(9000, d)];
}

function bbox(pts: P2[], pad: number): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const q of pts) {
    a = Math.min(a, q.x);
    b = Math.min(b, q.y);
    c = Math.max(c, q.x);
    d = Math.max(d, q.y);
  }
  return [a - pad, b - pad, c + pad, d + pad];
}
