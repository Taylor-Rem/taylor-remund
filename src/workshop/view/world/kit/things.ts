/**
 * The things' own kit (plan WD3): the few shapes the bench's kit does not make (cloth that drapes and sags, a
 * stuffed cushion, a leaf's blade), and the part maker that tints from the things' palette and names the things'
 * material classes. Everything else a thing is made of comes from the bench's kit (view/kit), called, never
 * edited. Geometry is made here or there and nowhere else (scripts/check-look.ts).
 */
import { BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { KitPart, MaterialClass } from '../../kit/types.ts';
import { ATTR } from '../../kit/types.ts';
import { MeshData, finish } from '../../kit/mesh.ts';
import { superellipsoid } from '../../kit/solids.ts';
import { deform } from '../../kit/deform.ts';
import { rng } from '../../kit/rng.ts';
import { linear, palette, type Token } from '../../palette.ts';
import { thingLinear, thingPalette, type ThingToken } from '../palette/things.ts';
import { asClass, type ThingClass } from '../materials/things.ts';

export type V3 = [number, number, number];
export type Colour = ThingToken | Token;

/** A colour token of either palette as linear RGB. */
export function rgbOf(c: Colour): [number, number, number] {
  if (c in thingPalette) return thingLinear(c as ThingToken);
  if (c in palette) return linear(c as Token);
  throw new Error(`things: unknown colour ${c}`);
}

export interface Shade {
  /** brightness × (1 ± jitter), seeded */
  jitter?: number;
  /** ± warmth, seeded */
  warm?: number;
  seed?: number;
  /** × this */
  shade?: number;
  /** mix toward another colour, 0..1 */
  toward?: [Colour, number];
}

/** One colour for the whole geometry. */
export function tintThing(g: BufferGeometry, c: Colour, o: Shade = {}): BufferGeometry {
  let [r, gg, b] = rgbOf(c);
  if (o.toward) {
    const [r2, g2, b2] = rgbOf(o.toward[0]);
    const t = o.toward[1];
    r += (r2 - r) * t;
    gg += (g2 - gg) * t;
    b += (b2 - b) * t;
  }
  const R = rng(o.seed ?? 0);
  const k = (o.shade ?? 1) * (1 + R.spread(o.jitter ?? 0));
  const w = R.spread(o.warm ?? 0);
  return colourBy(g, () => [r * k * (1 + w), gg * k, b * k * (1 - w)]);
}

/** A colour per vertex (stripes, a sunburst, a leaf paling toward its tip): `f` is given the vertex position. */
export function colourBy(g: BufferGeometry, f: (x: number, y: number, z: number, i: number) => readonly [number, number, number]): BufferGeometry {
  const pos = g.getAttribute('position');
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = f(pos.getX(i), pos.getY(i), pos.getZ(i), i);
    arr[i * 3] = c[0];
    arr[i * 3 + 1] = c[1];
    arr[i * 3 + 2] = c[2];
  }
  g.setAttribute(ATTR.color, new BufferAttribute(arr, 3));
  return g;
}

/**
 * Wear: mix the colour already on a geometry toward `c` by `f(x, y, z)` (0 none .. 1 all, clamped), in the
 * geometry's own space: the pale front of a handled arm, a scuffed toe, a rubbed corner. Returns it.
 */
export function wear(g: BufferGeometry, c: Colour, f: (x: number, y: number, z: number) => number): BufferGeometry {
  const col = g.getAttribute(ATTR.color);
  const pos = g.getAttribute('position');
  const [r, gg, b] = rgbOf(c);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, f(pos.getX(i), pos.getY(i), pos.getZ(i))));
    if (t === 0) continue;
    col.setXYZ(i, col.getX(i) + (r - col.getX(i)) * t, col.getY(i) + (gg - col.getY(i)) * t, col.getZ(i) + (b - col.getZ(i)) * t);
  }
  col.needsUpdate = true;
  return g;
}

/** 0 below `a`, 1 above `b`, smooth between. */
export function ramp(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Mix two linear colours. */
export function mixRgb(a: readonly number[], b: readonly number[], t: number): [number, number, number] {
  return [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
}

/** A part of a things class or a bench class, tinted from either palette. */
export function tp(cls: ThingClass | MaterialClass, g: BufferGeometry, c?: Colour, o?: Shade): KitPart {
  if (c) tintThing(g, c, o);
  return { material: asClass(cls), geometry: g };
}

/** Write the finish channel (surf.z) of a geometry: glaze on clay, opal on a shade. Returns it. */
export function finishAll(g: BufferGeometry, v: number): BufferGeometry {
  const s = g.getAttribute(ATTR.surf);
  for (let i = 0; i < s.count; i++) s.setZ(i, v);
  s.needsUpdate = true;
  return g;
}

// ---------------------------------------------------------------- cloth

export interface ClothOptions {
  /** rings across u and v */
  nu: number;
  nv: number;
  /** the cloth's middle surface at (u, v), each 0..1 */
  at: (u: number, v: number) => V3;
  /** thickness */
  t: number;
  /** close the u direction into a tube (a lamp shade, a bag) */
  wrapU?: boolean;
  /** leave the edges open (a thin shade: no rim strip) */
  noEdge?: boolean;
}

/**
 * A sheet of cloth with a thickness: a blanket's folds, a hammock's bed, a rug, a shade's drum. The surface is given
 * as a function of (u, v); the sheet is that surface offset half its thickness each way, with the cut edge closed.
 * Material space runs along the cloth (lpos x along u, y along v, in units), so the weave follows the folds.
 */
export function clothSheet(o: ClothOptions): BufferGeometry {
  const { nu, nv, t } = o;
  const cu = o.wrapU ? nu : nu + 1;
  const P: Vector3[][] = [];
  for (let j = 0; j <= nv; j++) {
    const row: Vector3[] = [];
    for (let i = 0; i < cu; i++) {
      const p = o.at(i / nu, j / nv);
      row.push(new Vector3(p[0], p[1], p[2]));
    }
    P.push(row);
  }
  const at = (i: number, j: number): Vector3 => P[Math.max(0, Math.min(nv, j))]![o.wrapU ? ((i % nu) + nu) % nu : Math.max(0, Math.min(nu, i))]!;
  // the surface's normal from its neighbours
  const N: Vector3[][] = [];
  for (let j = 0; j <= nv; j++) {
    const row: Vector3[] = [];
    for (let i = 0; i < cu; i++) {
      const du = at(i + 1, j).clone().sub(at(i - 1, j));
      const dv = at(i, j + 1).clone().sub(at(i, j - 1));
      const n = du.cross(dv);
      if (n.lengthSq() < 1e-18) n.set(0, 1, 0);
      row.push(n.normalize());
    }
    N.push(row);
  }
  // material space: arc length along u (at each v's row) and along v
  const L: Array<[number, number]>[] = [];
  for (let j = 0; j <= nv; j++) {
    const row: Array<[number, number]> = [];
    let s = 0;
    for (let i = 0; i < cu; i++) {
      if (i > 0) s += at(i, j).distanceTo(at(i - 1, j));
      row.push([s, 0]);
    }
    L.push(row);
  }
  for (let i = 0; i < cu; i++) {
    let s = 0;
    for (let j = 0; j <= nv; j++) {
      if (j > 0) s += at(i, j).distanceTo(at(i, j - 1));
      L[j]![i]![1] = s;
    }
  }
  const md = new MeshData().withLpos();
  const sides: number[][][] = [];
  for (const side of [1, -1]) {
    const ids: number[][] = [];
    for (let j = 0; j <= nv; j++) {
      const row: number[] = [];
      for (let i = 0; i < cu; i++) {
        const p = P[j]![i]!, n = N[j]![i]!;
        const q = p.clone().addScaledVector(n, (side * t) / 2);
        const k = md.v(q.x, q.y, q.z, n.x * side, n.y * side, n.z * side);
        md.setL(k, L[j]![i]![0], L[j]![i]![1], (side * t) / 2);
        row.push(k);
      }
      ids.push(row);
    }
    const iu = o.wrapU ? nu : nu;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < iu; i++) {
        const i1 = o.wrapU ? (i + 1) % nu : i + 1;
        md.quad(ids[j]![i]!, ids[j]![i1]!, ids[j + 1]![i1]!, ids[j + 1]![i]!);
      }
    sides.push(ids);
  }
  if (!o.noEdge) {
    // the cut edge: a strip between the two faces all round (along v only, for a tube)
    const edge = (a: Array<[number, number]>): void => {
      for (let k = 0; k + 1 < a.length; k++) {
        const [i0, j0] = a[k]!, [i1, j1] = a[k + 1]!;
        const p0 = P[j0]![i0]!, p1 = P[j1]![i1]!;
        const along = p1.clone().sub(p0);
        const n0 = N[j0]![i0]!;
        const out = along.clone().cross(n0).normalize();
        // outward: away from the sheet's middle
        const mid = P[Math.round(nv / 2)]![Math.round((cu - 1) / 2)]!;
        if (out.dot(p0.clone().sub(mid)) < 0) out.negate();
        const ids: number[] = [];
        for (const [ii, jj, s] of [[i0, j0, 1], [i1, j1, 1], [i1, j1, -1], [i0, j0, -1]] as const) {
          const p = P[jj]![ii]!.clone().addScaledVector(N[jj]![ii]!, (s * t) / 2);
          const id = md.v(p.x, p.y, p.z, out.x, out.y, out.z);
          md.setL(id, L[jj]![ii]![0], L[jj]![ii]![1], (s * t) / 2);
          ids.push(id);
        }
        md.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!);
      }
    };
    const run = (pts: Array<[number, number]>): void => edge(pts);
    if (!o.wrapU) {
      run(Array.from({ length: nu + 1 }, (_, i) => [i, 0] as [number, number]));
      run(Array.from({ length: nu + 1 }, (_, i) => [i, nv] as [number, number]));
      run(Array.from({ length: nv + 1 }, (_, j) => [0, j] as [number, number]));
      run(Array.from({ length: nv + 1 }, (_, j) => [nu, j] as [number, number]));
    } else {
      run(Array.from({ length: nu + 1 }, (_, i) => [i % nu, 0] as [number, number]));
      run(Array.from({ length: nu + 1 }, (_, i) => [i % nu, nv] as [number, number]));
    }
  }
  return finish(md, { band: 0 });
}

export interface WovenOptions {
  /** width (x) and depth (z) and thickness, centred on the origin, its underside at y = 0 */
  w: number;
  d: number;
  t: number;
  /** cells across x and z */
  nu: number;
  nv: number;
  /** each cell's colour (linear rgb), i across x, j across z: a flat weave's hard steps */
  cell: (i: number, j: number) => readonly [number, number, number];
  /** how far the top is lifted at (x, z), a ruck or a turned corner (0 when omitted) */
  lift?: (x: number, z: number) => number;
}

/**
 * A flat weave lying on the floor: a rug, a fringe. Its top is a grid of cells, each with its own colour and its own
 * corners, so the pattern's steps are hard (as in a kilim) at a few triangles a cell; its four cut edges are closed
 * and it has no underside (nobody sees it). Material space runs along it (lpos x along x, y along z).
 */
export function woven(o: WovenOptions): BufferGeometry {
  const { w, d, t, nu, nv } = o;
  const lift = o.lift ?? (() => 0);
  const md = new MeshData().withLpos();
  const cols: Array<readonly [number, number, number]> = [];
  const X = (i: number): number => -w / 2 + (i / nu) * w;
  const Z = (j: number): number => -d / 2 + (j / nv) * d;
  const top = (x: number, z: number): number => t + lift(x, z);
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly [number, number, number]): number => {
    const k = md.v(x, y, z, nx, ny, nz);
    md.setL(k, x + w / 2, z + d / 2, y);
    cols.push(c);
    return k;
  };
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const c = o.cell(i, j);
      const x0 = X(i), x1 = X(i + 1), z0 = Z(j), z1 = Z(j + 1);
      const ids = [
        put(x0, top(x0, z0), z0, 0, 1, 0, c),
        put(x0, top(x0, z1), z1, 0, 1, 0, c),
        put(x1, top(x1, z1), z1, 0, 1, 0, c),
        put(x1, top(x1, z0), z0, 0, 1, 0, c),
      ];
      md.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!);
    }
  // the cut edges, a strip of the edge cell's colour under each
  const side = (xa: number, za: number, xb: number, zb: number, nx: number, nz: number, c: readonly [number, number, number]): void => {
    const ids = [put(xa, 0, za, nx, 0, nz, c), put(xb, 0, zb, nx, 0, nz, c), put(xb, top(xb, zb), zb, nx, 0, nz, c), put(xa, top(xa, za), za, nx, 0, nz, c)];
    // wind outward: the quad's normal is (nx, 0, nz)
    const e1 = new Vector3(xb - xa, 0, zb - za), up = new Vector3(0, 1, 0);
    if (e1.cross(up).dot(new Vector3(nx, 0, nz)) > 0) md.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!);
    else md.quad(ids[0]!, ids[3]!, ids[2]!, ids[1]!);
  };
  for (let i = 0; i < nu; i++) {
    side(X(i), Z(0), X(i + 1), Z(0), 0, -1, o.cell(i, 0));
    side(X(i), Z(nv), X(i + 1), Z(nv), 0, 1, o.cell(i, nv - 1));
  }
  for (let j = 0; j < nv; j++) {
    side(X(0), Z(j), X(0), Z(j + 1), -1, 0, o.cell(0, j));
    side(X(nu), Z(j), X(nu), Z(j + 1), 1, 0, o.cell(nu - 1, j));
  }
  const g = finish(md, { band: 0 });
  const col = g.getAttribute(ATTR.color);
  cols.forEach((c, k) => col.setXYZ(k, c[0], c[1], c[2]));
  return g;
}

// ---------------------------------------------------------------- stuffed things

export interface CushionOptions {
  w: number;
  h: number;
  d: number;
  seed?: number;
  /** how squared the corners are: 0.2 boxy, 0.6 a pillow */
  box?: number;
  /** a dent where someone sat or leaned, as a fraction of h (0: none) */
  sat?: number;
  /** where across the top the dent is, -1..1 in x and z */
  satAt?: [number, number];
  /** the seam round the middle drawn in a little (a pillow's waist) */
  waist?: number;
  segs?: number;
  detail?: 'high' | 'low';
}

/**
 * A stuffed shape: a sofa's seat and back cushions, an armchair's, a loose cushion, a mattress. A soft box whose
 * faces swell, its seam drawn in round the middle, a seeded lumpiness, and the dent of having been used.
 * Base at y = 0, centred.
 */
export function cushion(o: CushionOptions): BufferGeometry {
  const R = rng(o.seed ?? 1);
  const e = o.box ?? 0.3;
  const g = superellipsoid({ rx: o.w / 2, ry: o.h / 2, rz: o.d / 2, e1: e * 0.9, e2: e * 0.5, segs: o.segs ?? 20, detail: o.detail });
  const waist = o.waist ?? 0.08;
  const sat = o.sat ?? 0;
  const [sx, sz] = o.satAt ?? [R.spread(0.3), R.spread(0.3)];
  const ph = [R.range(0, 6.28), R.range(0, 6.28), R.range(0, 6.28)];
  return deform(g, (x, y, z) => {
    const u = x / (o.w / 2), v = (y - o.h / 2) / (o.h / 2), w = z / (o.d / 2);
    // the seam pulls the rim in round the middle of the height
    const rim = Math.max(Math.abs(u), Math.abs(w));
    const pinch = 1 - waist * Math.exp(-v * v * 18) * Math.pow(rim, 6);
    // lumps
    const lump = 1 + 0.025 * Math.sin(u * 3.1 + ph[0]!) * Math.sin(w * 2.7 + ph[1]!) + 0.015 * Math.sin((u + w) * 5 + ph[2]!);
    let Y = o.h / 2 + v * (o.h / 2) * lump;
    // the dent: the top pushed down, falling off toward the sides
    if (sat > 0 && v > -0.2) {
      const q = Math.exp(-((u - sx) ** 2) * 2.2 - (w - sz) ** 2 * 2.2);
      Y -= sat * o.h * q * Math.max(0, (v + 0.2) / 1.2);
    }
    return [x * pinch, Y, z * pinch];
  });
}

// ---------------------------------------------------------------- leaves

export interface LeafOptions {
  len: number;
  width: number;
  /** folded up along the midrib, radians each side */
  fold?: number;
  /** the blade's droop along its length: total bend, radians (down is positive) */
  droop?: number;
  /** a sideways twist along its length, radians */
  twist?: number;
  /** the shape: 'oval' (pointed both ends), 'heart' (a wide base, a drip tip), 'lance' (long and narrow) */
  shape?: 'oval' | 'heart' | 'lance';
  nu?: number;
  nv?: number;
}

/**
 * A leaf's blade, from its base at the origin out along +X, its upper face toward +Y; material space x along the
 * blade, y across it (the midrib at y = 0), so the leaf class draws its veins. Thin; both faces drawn.
 */
export function leafBlade(o: LeafOptions): BufferGeometry {
  const nu = o.nu ?? 8, nv = o.nv ?? 4;
  const half = (s: number): number => {
    const sh = o.shape ?? 'oval';
    if (sh === 'heart') return Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75)), 0.8) * (1 - 0.15 * s);
    if (sh === 'lance') return Math.pow(Math.sin(Math.PI * s), 1.3);
    return Math.sin(Math.PI * Math.pow(s, 0.9));
  };
  const fold = o.fold ?? 0.25, droop = o.droop ?? 0.6, twist = o.twist ?? 0;
  const g = clothSheet({
    nu, nv, t: 0.004, noEdge: true,
    at: (u, v) => {
      const across = (v * 2 - 1) * half(u) * (o.width / 2);
      // the spine: an arc drooping by `droop` over the length
      const a = droop * u;
      const s = u * o.len;
      const R = droop > 1e-3 ? o.len / droop : 1e9;
      const x = droop > 1e-3 ? R * Math.sin(a) : s;
      const y0 = droop > 1e-3 ? -(R - R * Math.cos(a)) : 0;
      const lift = Math.abs(across) * Math.sin(fold);
      const tw = twist * u;
      return [x, y0 + lift * Math.cos(tw) - across * Math.sin(tw) * 0.3, across * Math.cos(tw)];
    },
  });
  // material space for the veins: x along the blade, y across (the midrib at 0)
  const l = g.getAttribute(ATTR.lpos);
  const pos = g.getAttribute('position');
  for (let i = 0; i < l.count; i++) l.setXYZ(i, l.getX(i), pos.getZ(i), 0);
  l.needsUpdate = true;
  return g;
}
