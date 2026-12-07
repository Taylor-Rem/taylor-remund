/**
 * The house's architecture as kit pieces (WD1): the walls, the frame, the roof, the floors. Every surface the house
 * draws comes from here (or house-parts.ts, house-hearth.ts, house-standin.ts); nothing is built from raw primitives
 * where it is used. Pieces are built in house space (contract.ts) at the origin and placed as they are.
 *
 * Three scales of detail: the building's members and openings (posts, collars, reveals); each board, stone and
 * rafter its own, chamfered and seeded a little off true in tone; and the material's own grain and wear.
 */
import { BufferAttribute, Matrix4, type BufferGeometry } from 'three';
import type { Piece } from '../../kit/types.ts';
import { aim, large, mergeGeometries, part, piece } from '../../kit/compose.ts';
import { bevelBox, type FaceName } from '../../kit/cheap.ts';
import { transform } from '../../kit/deform.ts';
import { rng, type Rng } from '../../kit/rng.ts';
import { grain } from '../../kit/space.ts';
import { ATTR } from '../../kit/types.ts';
import { houseLinear, type HouseColour, type Rgb3 } from '../palette/house.ts';

export type V3 = readonly [number, number, number];
const m3 = (v: V3): [number, number, number] => [v[0], v[1], v[2]];

// ---------------------------------------------------------------- helpers

/** A chamfered box from min to max. */
export function box(min: V3, max: V3, o: { c?: number; omit?: readonly FaceName[]; wear?: number } = {}): BufferGeometry {
  return bevelBox({ min: m3(min), max: m3(max), c: o.c ?? 0.03, ...(o.omit ? { omit: o.omit } : {}), wear: o.wear ?? 0.7 });
}

const FACES: readonly FaceName[] = ['nx', 'px', 'ny', 'py', 'nz', 'pz'];

/**
 * The sheathing behind boarding: one face (`face`, the side toward the room) from min to max, dark, so that the gaps
 * between the boards read as grooves and never let the sky through.
 */
export function backing(min: V3, max: V3, face: FaceName, R: Rng): BufferGeometry {
  return coat(grain(box(min, max, { c: 0, omit: FACES.filter((f) => f !== face) }), 'y'), 'fir-frame', R, 0.32, 0.03);
}

/** A timber from a to c, w across (its local x) and d deep, its grain along its length. */
export function member(a: V3, c: V3, w: number, d: number, spin = 0, ch = 0.05): BufferGeometry {
  const dir: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const len = Math.hypot(...dir);
  return transform(grain(box([-w / 2, 0, -d / 2], [w / 2, len, d / 2], { c: ch, wear: 0.85 }), 'y'), aim(m3(a), m3(dir), spin));
}

/** Write a colour (linear RGB) into a geometry, its tone a little off by the seed. */
export function colour(g: BufferGeometry, c: Rgb3, R: Rng, jitter = 0.06, warm = 0.03): BufferGeometry {
  const k = 1 + R.spread(jitter);
  const w = R.spread(warm);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c[0] * k * (1 + w);
    arr[i * 3 + 1] = c[1] * k;
    arr[i * 3 + 2] = c[2] * k * (1 - w);
  }
  const attr = g.getAttribute(ATTR.color);
  if (attr && attr.count === n) {
    for (let i = 0; i < n * 3; i++) (attr.array as Float32Array)[i] = arr[i]!;
    attr.needsUpdate = true;
  } else g.setAttribute(ATTR.color, new BufferAttribute(arr, 3));
  return g;
}

/** A house colour on a geometry, shaded and seeded. */
export function coat(g: BufferGeometry, c: HouseColour, R: Rng, shade = 1, jitter = 0.06): BufferGeometry {
  const v = houseLinear(c);
  return colour(g, [v[0] * shade, v[1] * shade, v[2] * shade], R, jitter);
}

/** Merge many geometries into parts of one class, in batches (one draw call each). */
function batches(cls: 'wood' | 'rubber' | 'metal' | 'paper', geoms: BufferGeometry[], big = false, per = 220): ReturnType<typeof part>[] {
  const out: ReturnType<typeof part>[] = [];
  for (let i = 0; i < geoms.length; i += per) {
    const p = part(cls, mergeGeometries(geoms.slice(i, i + per)));
    out.push(...(big ? large(p) : [p]));
  }
  return out;
}

// ---------------------------------------------------------------- walls

export type WallSide = 'north' | 'south' | 'west' | 'east';

/** The matrix from a wall's own frame (a along it, y up, z into the room, its inside face at z = 0) to house space. */
export function wallMatrix(side: WallSide, line: number): Matrix4 {
  const m = new Matrix4();
  switch (side) {
    case 'north':
      return m.makeTranslation(0, 0, line);
    case 'south':
      return m.makeTranslation(0, 0, line).multiply(new Matrix4().makeRotationY(Math.PI));
    case 'west':
      return m.makeTranslation(line, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2));
    case 'east':
      return m.makeTranslation(line, 0, 0).multiply(new Matrix4().makeRotationY(-Math.PI / 2));
  }
}

/** A coordinate along a wall in house space (x for north and south, z for west and east) as the wall's own `a`. */
export function alongOf(side: WallSide, u: number): number {
  return side === 'north' || side === 'east' ? u : -u;
}

/** A hole in a wall, in house coordinates along it (u) and height. */
export interface WallHole {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  /** linings in its reveal (a window); false: another piece fills it */
  lined?: boolean;
}

export interface BoardWallOptions {
  side: WallSide;
  /** the inside face's line (z for north and south, x for west and east) */
  line: number;
  /** along the wall, in house coordinates */
  from: number;
  to: number;
  base: number;
  /** the wall's top at u (house coordinate along it) */
  top: (u: number) => number;
  holes?: readonly WallHole[];
  /** the boards' tones */
  tones?: readonly HouseColour[];
  shade?: [number, number];
  seed?: number;
  /** boards on end ('v', the default) or laid along ('h') */
  run?: 'v' | 'h';
  /** how deep the reveals are (the wall's thickness) */
  reveal?: number;
}

/** Cut [a, c] by intervals: what is left. */
function minus(a: number, c: number, cuts: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  let runs: Array<[number, number]> = [[a, c]];
  for (const [u, v] of cuts) {
    const next: Array<[number, number]> = [];
    for (const [p, q] of runs) {
      if (v <= p || u >= q) next.push([p, q]);
      else {
        if (u > p) next.push([p, u]);
        if (v < q) next.push([v, q]);
      }
    }
    runs = next;
  }
  return runs.filter(([p, q]) => q - p > 0.03);
}

/** The geometry of a boarded wall (in house space), cut for its holes, with linings in the windows' reveals. */
export function boardWallGeoms(o: BoardWallOptions): { boards: BufferGeometry[]; linings: BufferGeometry[] } {
  const R = rng(o.seed ?? 401);
  const m = wallMatrix(o.side, o.line);
  const a0 = Math.min(alongOf(o.side, o.from), alongOf(o.side, o.to)), a1 = Math.max(alongOf(o.side, o.from), alongOf(o.side, o.to));
  const holes = (o.holes ?? []).map((h) => {
    const p = alongOf(o.side, h.u0), q = alongOf(o.side, h.u1);
    return { a0: Math.min(p, q), a1: Math.max(p, q), y0: h.y0, y1: h.y1, lined: h.lined !== false };
  });
  const top = (a: number): number => o.top(alongOf(o.side, a));
  const tones = o.tones ?? ['fir-board', 'fir-board', 'fir-board-pale'];
  const [s0, s1] = o.shade ?? [0.78, 1.04];
  const t = 0.09;
  const boards: BufferGeometry[] = [];
  if ((o.run ?? 'v') === 'v') {
    let a = a0;
    while (a < a1 - 1e-3) {
      const bw = Math.min(a1 - a, 0.66 + R.spread(0.14));
      const xa = a + 0.012, xb = a + bw - 0.012;
      const proud = R.spread(0.012);
      // a board across a hole's side is cut there: split it at the side
      const sides = holes.flatMap((h) => [h.a0, h.a1]).filter((s) => s > xa && s < xb).sort((p, q) => p - q);
      const cols: Array<[number, number]> = [];
      let from = xa;
      for (const s of sides) {
        cols.push([from, s]);
        from = s;
      }
      cols.push([from, xb]);
      for (const [ca, cb] of cols) {
        if (cb - ca < 0.03) continue;
        const mid = (ca + cb) / 2;
        const tp = top(mid) + R.spread(0.03);
        const cuts = holes.filter((h) => mid > h.a0 && mid < h.a1).map((h) => [h.y0, h.y1] as const);
        // the sheathing behind runs across the gaps either side (to the next board's edge)
        const ba = ca === xa ? a : ca, bb = cb === xb ? a + bw : cb;
        for (const [ya, yb] of minus(o.base, tp, cuts)) {
          const g = grain(box([ca, ya, -t + proud], [cb, yb, proud], { c: 0.018, omit: ['nz'], wear: 0.6 }), 'y');
          boards.push(transform(coat(g, R.pick(tones), R, R.range(s0, s1), 0.05), m));
          boards.push(transform(backing([ba, ya, -t - 0.03], [bb, yb, -t - 0.02], 'pz', R), m));
        }
      }
      a += bw;
    }
  } else {
    const rh = 0.6;
    for (let y = o.base; y < Math.max(top(a0), top(a1), top((a0 + a1) / 2)) - 1e-3; y += rh) {
      const ya = y + 0.01, yb = y + rh - 0.01;
      let a = a0;
      while (a < a1 - 1e-3) {
        const len = Math.min(a1 - a, R.range(5, 11));
        const cuts = holes.filter((h) => ya < h.y1 && yb > h.y0).map((h) => [h.a0, h.a1] as const);
        for (const run of minus(a + 0.015, a + len - 0.015, cuts)) {
          let [xa, xb] = run;
          while (xb - xa > 0.15 && top(xa) < yb) xa += 0.15;
          while (xb - xa > 0.15 && top(xb) < yb) xb -= 0.15;
          if (xb - xa <= 0.15 || top((xa + xb) / 2) < yb) continue;
          const g = grain(box([xa, ya, -t], [xb, yb, R.spread(0.01)], { c: 0.018, omit: ['nz'], wear: 0.6 }), 'x');
          boards.push(transform(coat(g, R.pick(tones), R, R.range(s0, s1), 0.05), m));
          // the sheathing behind, across the gaps to the next row and the next board's end
          const ba = xa === run[0] && run[0] === a + 0.015 ? a : xa, bb = xb === run[1] && run[1] === a + len - 0.015 ? a + len : xb;
          boards.push(transform(backing([ba, y, -t - 0.03], [bb, y + rh, -t - 0.02], 'pz', R), m));
        }
        a += len;
      }
    }
  }
  const linings: BufferGeometry[] = [];
  const rv = o.reveal ?? 0.8;
  for (const h of holes.filter((q) => q.lined)) {
    const L = 0.09;
    const g: BufferGeometry[] = [
      grain(box([h.a0 - L, h.y0 - L, -rv], [h.a0, h.y1 + L, 0.03], { c: 0.02 }), 'y'),
      grain(box([h.a1, h.y0 - L, -rv], [h.a1 + L, h.y1 + L, 0.03], { c: 0.02 }), 'y'),
      grain(box([h.a0, h.y1, -rv], [h.a1, h.y1 + L, 0.03], { c: 0.02 }), 'x'),
    ];
    if (h.y0 > o.base + 0.1) g.push(grain(box([h.a0 - L, h.y0 - L, -rv], [h.a1 + L, h.y0, 0.03], { c: 0.02 }), 'x'));
    for (const q of g) linings.push(transform(coat(q, 'fir-board-pale', R, 0.82, 0.04), m));
  }
  return { boards, linings };
}

/** Walls as one piece (one draw call per few hundred boards). */
export function wallsPiece(name: string, walls: readonly BoardWallOptions[]): Piece {
  const b = piece(name, { ao: false });
  const boards: BufferGeometry[] = [];
  const linings: BufferGeometry[] = [];
  for (const w of walls) {
    const r = boardWallGeoms(w);
    boards.push(...r.boards);
    linings.push(...r.linings);
  }
  b.add(...batches('wood', boards, true));
  if (linings.length) b.add(...batches('wood', linings));
  return b.build();
}

// ---------------------------------------------------------------- the frame

export interface FrameOptions {
  seed?: number;
  /** posts: foot and head */
  posts: ReadonlyArray<{ at: [number, number]; y0: number; y1: number; w?: number }>;
  /** beams and braces: from a to c, w by d */
  members: ReadonlyArray<{ a: V3; c: V3; w: number; d: number; tone?: HouseColour }>;
}

/** Posts and beams: oiled fir, chamfered, each its own tone. */
export function framePiece(name: string, o: FrameOptions): Piece {
  const R = rng(o.seed ?? 411);
  const b = piece(name, { ao: false });
  const g: BufferGeometry[] = [];
  for (const p of o.posts) {
    const w = p.w ?? 0.9;
    g.push(coat(grain(box([p.at[0] - w / 2, p.y0, p.at[1] - w / 2], [p.at[0] + w / 2, p.y1, p.at[1] + w / 2], { c: 0.07, wear: 0.9 }), 'y'), 'fir-frame', R, R.range(0.85, 1.08), 0.05));
  }
  for (const m of o.members) g.push(coat(member(m.a, m.c, m.w, m.d, 0, 0.06), m.tone ?? 'fir-frame', R, R.range(0.85, 1.08), 0.05));
  b.add(...batches('wood', g));
  return b.build();
}

// ---------------------------------------------------------------- the roof

export interface GableRoofOptions {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** the boarding's underside at the eave, and the pitch (degrees) */
  eave: number;
  pitch: number;
  /** rafters every this far along x */
  every: number;
  /** a hole in the boarding (the skylight), in plan */
  hole?: { x0: number; x1: number; z0: number; z1: number };
  /**
   * where a dormer's roof takes over (in plan, on the +z slope): from its ridge's foot at `zBack` the opening widens to
   * `half` either side of `xc` at `zFront`, and on over the eave
   */
  notch?: { xc: number; half: number; zBack: number; zFront: number };
  seed?: number;
}

/** How far either side of the dormer's middle the roof is open at z on slope s (0: not at all). */
function notchHalf(o: GableRoofOptions, s: -1 | 1, z: number): number {
  const n = o.notch;
  if (!n || s < 0 || z <= n.zBack) return 0;
  return (n.half * (z - n.zBack)) / (n.zFront - n.zBack);
}

/** A gable roof seen from inside: the boarding on its rafters, a ridge beam, purlins. Ridge along x. */
export function gableRoofPiece(o: GableRoofOptions): Piece {
  const R = rng(o.seed ?? 421);
  const b = piece('house-roof', { ao: false });
  const zc = (o.z0 + o.z1) / 2, half = (o.z1 - o.z0) / 2;
  const tan = Math.tan((o.pitch * Math.PI) / 180);
  const yAt = (z: number): number => o.eave + (half - Math.abs(z - zc)) * tan;
  const ridge = yAt(zc);
  const boards: BufferGeometry[] = [];
  const frame: BufferGeometry[] = [];
  const ov = 1.2; // the eave runs on past the walls
  // boarding: courses along x on each slope, laid up the slope; each course a long board, cut at the skylight
  const course = 0.62;
  const slopeLen = Math.hypot(half + ov, (half + ov) * tan);
  const ang = Math.atan(tan);
  for (const s of [-1, 1] as const) {
    for (let d = 0; d < slopeLen - 1e-3; d += course) {
      // d measured down the slope from the ridge
      const za = zc + s * d * Math.cos(ang), zb = zc + s * Math.min(slopeLen, d + course - 0.012) * Math.cos(ang);
      const zm = (za + zb) / 2;
      const ya = ridge - d * Math.sin(ang), yb = ridge - Math.min(slopeLen, d + course - 0.012) * Math.sin(ang);
      let x = o.x0 - ov;
      while (x < o.x1 + ov - 1e-3) {
        const len = Math.min(o.x1 + ov - x, R.range(6, 12));
        const cuts: Array<[number, number]> = [];
        if (o.hole && zm > o.hole.z0 && zm < o.hole.z1) cuts.push([o.hole.x0, o.hole.x1]);
        // cut at the course's nearer edge, so the board laps under the dormer's boards rather than leave a gap
        const nh = notchHalf(o, s, Math.min(za, zb));
        if (nh > 0) cuts.push([o.notch!.xc - nh, o.notch!.xc + nh]);
        for (const [xa, xb] of minus(x + 0.01, x + len - 0.01, cuts)) {
          // a board between (xa..xb) at the slope from (za, ya) to (zb, yb), 0.08 thick above the line
          const a: V3 = [xa, (ya + yb) / 2, (za + zb) / 2];
          const g = grain(box([0, -0.04, -course / 2 + 0.006], [xb - xa, 0.05, course / 2 - 0.006], { c: 0.012, omit: ['py'] }), 'x');
          const m = new Matrix4().makeTranslation(a[0], a[1] + 0.04, a[2]).multiply(new Matrix4().makeRotationX(s * ang));
          boards.push(transform(coat(g, R.pick(['fir-board', 'fir-board-pale', 'fir-board'] as const), R, R.range(0.62, 0.86), 0.05), m));
          // the sheathing over it, across the gaps to the next course and the next board's end
          const ea = xa === x + 0.01 ? -0.01 : 0, eb = xb === x + len - 0.01 ? 0.01 : 0;
          boards.push(transform(backing([ea, 0.06, -course / 2], [xb - xa + eb, 0.07, course / 2], 'ny', R), m));
        }
        x += len;
      }
    }
  }
  // rafters under the boarding, purlins across them, the ridge beam
  const h = o.hole;
  // a rafter along z at x from za to zb (za nearer the ridge)
  const rafter = (x: number, za: number, zb: number): void => {
    frame.push(coat(member([x, yAt(za) - 0.45, za], [x, yAt(zb) - 0.45, zb], 0.42, 0.8, 0, 0.05), 'fir-frame', R, R.range(0.85, 1.05), 0.04));
  };
  const zSide = (z: number): number => Math.sign(z - zc) || 1;
  for (let x = o.x0; x <= o.x1 + 1e-3; x += o.every) {
    for (const s of [-1, 1] as const) {
      const ze = zc + s * (half + ov * 0.9);
      const nt = o.notch;
      // a rafter that would cross the dormer stops at its valley
      if (nt && s > 0 && Math.abs(x - nt.xc) < nt.half + 0.3) {
        const zv = nt.zBack + ((nt.zFront - nt.zBack) * Math.max(0, Math.abs(x - nt.xc) - 0.3)) / nt.half;
        if (h && x > h.x0 - 0.3 && x < h.x1 + 0.3 && zSide((h.z0 + h.z1) / 2) === s) {
          rafter(x, zc, h.z0);
          if (zv > h.z1) rafter(x, h.z1, zv);
        } else rafter(x, zc, zv);
        continue;
      }
      // a rafter that would cross the skylight is cut at its curb (the curb's trimmers carry it)
      if (h && x > h.x0 - 0.3 && x < h.x1 + 0.3 && zSide((h.z0 + h.z1) / 2) === s) {
        const [n0, n1] = s > 0 ? [h.z0, h.z1] : [h.z1, h.z0];
        rafter(x, zc, n0);
        rafter(x, n1, ze);
      } else rafter(x, zc, ze);
    }
  }
  if (h) {
    for (const x of [h.x0 - 0.25, h.x1 + 0.25]) {
      const s = zSide((h.z0 + h.z1) / 2);
      const nt = o.notch;
      const end = nt && s > 0 && Math.abs(x - nt.xc) < nt.half ? nt.zBack + ((nt.zFront - nt.zBack) * Math.abs(x - nt.xc)) / nt.half : zc + s * (half + ov * 0.9);
      rafter(x, zc, end);
    }
  }
  for (const s of [-1, 1] as const) {
    for (const f of [0.33, 0.66]) {
      const z = zc + s * half * f;
      const nh = notchHalf(o, s, z);
      const cuts: Array<[number, number]> = [];
      if (h && z > h.z0 - 0.4 && z < h.z1 + 0.4) cuts.push([h.x0 - 0.3, h.x1 + 0.3]);
      if (nh > 0) cuts.push([o.notch!.xc - nh - 0.3, o.notch!.xc + nh + 0.3]);
      const runs: Array<[number, number]> = cuts.length ? minus(o.x0 - ov, o.x1 + ov, cuts) : [[o.x0 - ov, o.x1 + ov]];
      for (const [xa, xb] of runs) frame.push(coat(member([xa, yAt(z) - 1.0, z], [xb, yAt(z) - 1.0, z], 0.55, 0.7, 0, 0.05), 'fir-frame', R, 0.9, 0.04));
    }
  }
  frame.push(coat(member([o.x0 - ov, ridge - 0.9, zc], [o.x1 + ov, ridge - 0.9, zc], 0.9, 1.3, 0, 0.06), 'fir-frame', R, 0.86, 0.03));
  b.add(...batches('wood', boards, true));
  b.add(...batches('wood', frame));
  return b.build();
}

/** A lean-to roof from x0 (high, against a wall) to x1 (low), over z0..z1: boarding on rafters. */
export function leanToPiece(o: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; every: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 431);
  const b = piece('house-lean-to', { ao: false });
  const boards: BufferGeometry[] = [];
  const frame: BufferGeometry[] = [];
  const ang = Math.atan2(o.y0 - o.y1, o.x1 - o.x0);
  const len = Math.hypot(o.x1 - o.x0 + 1.2, o.y0 - o.y1);
  const course = 0.62;
  for (let d = 0; d < len - 1e-3; d += course) {
    const xa = o.x0 + d * Math.cos(ang);
    const ya = o.y0 - d * Math.sin(ang);
    let z = o.z0 - 1.2;
    while (z < o.z1 + 1.2 - 1e-3) {
      const l = Math.min(o.z1 + 1.2 - z, R.range(6, 11));
      const g = grain(box([-course / 2 + 0.006, -0.04, 0], [course / 2 - 0.006, 0.05, l - 0.02], { c: 0.012, omit: ['py'] }), 'z');
      const m = new Matrix4().makeTranslation(xa + (course / 2) * Math.cos(ang), ya - (course / 2) * Math.sin(ang) + 0.04, z).multiply(new Matrix4().makeRotationZ(-ang));
      boards.push(transform(coat(g, R.pick(['fir-board', 'fir-board-pale'] as const), R, R.range(0.62, 0.84), 0.05), m));
      boards.push(transform(backing([-course / 2, 0.06, 0], [course / 2, 0.07, l], 'ny', R), m));
      z += l;
    }
  }
  for (let z = o.z0 + 0.3; z <= o.z1 - 0.3 + 1e-3; z += o.every) {
    frame.push(coat(member([o.x0, o.y0 - 0.42, z], [o.x1 + 1.0, o.y1 - 0.42 - (1.0 * (o.y0 - o.y1)) / (o.x1 - o.x0), z], 0.42, 0.78, 0, 0.05), 'fir-frame', R, R.range(0.86, 1.04), 0.04));
  }
  b.add(...batches('wood', boards, true));
  b.add(...batches('wood', frame));
  return b.build();
}

// ---------------------------------------------------------------- floors

export interface FloorOptions {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** its top */
  y: number;
  /** boards run along x (default) or z */
  run?: 'x' | 'z';
  tones?: readonly HouseColour[];
  shade?: [number, number];
  seed?: number;
  /** how thick it is (a loft's deck shows its edge) */
  thick?: number;
  /** a hole (the stair's well) */
  hole?: { x0: number; x1: number; z0: number; z1: number };
}

/** Floorboards: long boards in staggered lengths, each its own tone, a little proud or sunk. */
export function floorGeoms(o: FloorOptions): BufferGeometry[] {
  const R = rng(o.seed ?? 441);
  const run = o.run ?? 'x';
  const tones = o.tones ?? ['pine-floor', 'pine-floor', 'pine-floor-dark'];
  const [s0, s1] = o.shade ?? [0.8, 1.08];
  const bw = 0.62;
  const out: BufferGeometry[] = [];
  const [w0, w1, l0, l1] = run === 'x' ? [o.z0, o.z1, o.x0, o.x1] : [o.x0, o.x1, o.z0, o.z1];
  const T = o.thick ?? 0.12;
  for (let w = w0; w < w1 - 1e-3; w += bw) {
    const wa = w + 0.01, wb = Math.min(w1, w + bw) - 0.01;
    const proud = R.spread(0.012);
    const cur = (la: number, lb: number): BufferGeometry => {
      const min: V3 = run === 'x' ? [la, o.y - T + proud, wa] : [wa, o.y - T + proud, la];
      const max: V3 = run === 'x' ? [lb, o.y + proud, wb] : [wb, o.y + proud, lb];
      return coat(grain(box(min, max, { c: 0.016, omit: ['ny'], wear: 0.7 }), run), R.pick(tones), R, R.range(s0, s1), 0.05);
    };
    let l = l0 - R.range(0, 6);
    while (l < l1 - 1e-3) {
      const len = R.range(5, 12);
      const la = Math.max(l0, l) + 0.01, lb = Math.min(l1, l + len) - 0.01;
      l += len;
      if (lb - la < 0.2) continue;
      const h = o.hole;
      const mid = (wa + wb) / 2;
      if (h && (run === 'x' ? mid > h.z0 && mid < h.z1 : mid > h.x0 && mid < h.x1)) {
        const [ha, hb] = run === 'x' ? [h.x0, h.x1] : [h.z0, h.z1];
        for (const [pa, pb] of minus(la, lb, [[ha, hb]])) out.push(cur(pa, pb));
        continue;
      }
      out.push(cur(la, lb));
    }
  }
  return out;
}

/** Floors as one piece. */
/**
 * The floors, and the timbers that show their edges (a loft's edge board, from `min` to `max`, its grain along `run`).
 */
export function floorsPiece(name: string, floors: readonly FloorOptions[], edges: ReadonlyArray<{ min: V3; max: V3; run: 'x' | 'z'; seed: number }> = []): Piece {
  const b = piece(name, { ao: false });
  const g: BufferGeometry[] = [];
  for (const f of floors) g.push(...floorGeoms(f));
  b.add(...batches('wood', g, true));
  const extra = edges.map((e) => coat(grain(box(e.min, e.max), e.run), 'fir-frame', rng(e.seed), 0.95, 0.04));
  if (extra.length) b.add(...batches('wood', extra));
  return b.build();
}
