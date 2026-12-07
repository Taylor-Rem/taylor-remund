/**
 * What every thing's builder shares: metres to house units, and standing a built thing on its origin (the middle of
 * its footprint on the floor, its front to +z), so every `size` in the table is its true box.
 */
import { Box3, CatmullRomCurve3, Matrix4, Vector3, type BufferGeometry } from 'three';
import { extrude, lathe, roundedBox, type ExtrudeOptions, type LatheOptions } from '../../kit/solids.ts';
import { profile, type Corner, type Profile } from '../../kit/profile.ts';
import { curvePath, polylinePath, sweep, type SweepOptions } from '../../kit/sweep.ts';
import { bevelBox } from '../../kit/cheap.ts';
import { cushion, type CushionOptions } from '../kit/things.ts';
import type { Piece } from '../../kit/types.ts';
import { piece, type PieceBuilder } from '../../kit/compose.ts';
import { transform } from '../../kit/deform.ts';
import { UNIT_M } from '../contract.ts';

/** Metres to house units. */
export const m = (metres: number): number => metres / UNIT_M;
/** Millimetres to house units. */
export const mm = (millimetres: number): number => millimetres / 1000 / UNIT_M;

export const DEG = Math.PI / 180;

/** Start a thing: a piece named after it, seeded, with a cavity bake that reaches as far as furniture needs. */
export function begin(name: string, seed: number, reach = 0.2): PieceBuilder {
  return piece(`thing-${name}`, { seed, ao: { distance: reach, seed } });
}

/**
 * Move every part so the footprint's middle is at the origin and the lowest point on y = 0, then build. Things do
 * not move (nothing of them is played), so their parts are all in the root node.
 */
export function stand(b: PieceBuilder): Piece {
  if (b.children.length) throw new Error(`${b.pieceName}: a thing is one rigid node`);
  const box = new Box3();
  const seen = new Set<unknown>();
  b.parts.forEach((q, i) => {
    if (seen.has(q.geometry)) b.parts[i] = { ...q, geometry: q.geometry.clone() };
    seen.add(b.parts[i]!.geometry);
  });
  for (const q of b.parts) {
    q.geometry.computeBoundingBox();
    if (q.geometry.boundingBox) box.union(q.geometry.boundingBox);
  }
  const M = new Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  for (const q of b.parts) transform(q.geometry, M);
  return b.build();
}

/** A box with every edge rounded, given in metres: centred on (cx, cz), its base at y0. `r` the edge radius. */
export function rbox(cx: number, y0: number, cz: number, w: number, h: number, d: number, r = 0.006, o: { rPlan?: number; segs?: number; detail?: 'high' | 'low' } = {}): BufferGeometry {
  const g = roundedBox({ w: m(w), h: m(h), d: m(d), r: m(Math.min(r, w / 2, h / 2, d / 2) * 0.999), ...(o.rPlan !== undefined ? { rPlan: m(o.rPlan) } : {}), segs: o.segs ?? 2, detail: o.detail });
  return transform(g, new Matrix4().makeTranslation(m(cx), m(y0), m(cz)));
}

/** A crisp chamfered box placed as `rbox` is (centred in x and z, from y0 up), in metres: joinery, at few triangles. */
export function box(cx: number, y0: number, cz: number, w: number, h: number, d: number, c = 0.003): BufferGeometry {
  return cbox(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, Math.min(c, w / 3, h / 3, d / 3));
}

/** A crisp chamfered box from corner to corner, in metres. */
export function cbox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c = 0.003): BufferGeometry {
  return bevelBox({ min: [m(Math.min(x0, x1)), m(Math.min(y0, y1)), m(Math.min(z0, z1))], max: [m(Math.max(x0, x1)), m(Math.max(y0, y1)), m(Math.max(z0, z1))], c: m(c) });
}

/** A lathe profile from points in metres, (radius, height[, corner in metres]); built in units. */
export function prof(pts: ReadonlyArray<readonly [number, number, Corner?]>): Profile {
  const cm = (c?: Corner): Corner | undefined => (c ? { ...c, ...(c.fillet !== undefined ? { fillet: m(c.fillet) } : {}), ...(c.chamfer !== undefined ? { chamfer: m(c.chamfer) } : {}) } : undefined);
  const p = profile(m(pts[0]![0]), m(pts[0]![1]));
  const c0 = cm(pts[0]![2]);
  if (c0) p.corner(c0);
  for (let i = 1; i < pts.length; i++) p.to(m(pts[i]![0]), m(pts[i]![1]), cm(pts[i]![2]));
  return p;
}

/** A turned part from a profile in metres (see `prof`), about +y, its base at the origin. */
export function turned(pts: ReadonlyArray<readonly [number, number, Corner?]>, o: LatheOptions = {}): BufferGeometry {
  return lathe(prof(pts), o);
}

/** An extruded outline in metres (x, y), `depth` metres toward +z (or up, for axis 'y'); radius and bevel in metres. */
export function extrudeM(outline: ReadonlyArray<readonly [number, number]>, depth: number, o: ExtrudeOptions = {}): BufferGeometry {
  const r = o.radius;
  return extrude(outline.map(([x, y]) => [m(x), m(y)] as [number, number]), m(depth), {
    ...o,
    ...(r !== undefined ? { radius: Array.isArray(r) ? r.map(m) : m(r as number) } : {}),
    ...(o.bevel !== undefined ? { bevel: m(o.bevel) } : {}),
    ...(o.bevelBase !== undefined ? { bevelBase: m(o.bevelBase) } : {}),
    ...(o.holes ? { holes: o.holes.map((h) => h.map(([x, y]) => [m(x), m(y)] as [number, number])) } : {}),
    ...(o.holeRadius !== undefined ? { holeRadius: m(o.holeRadius) } : {}),
  });
}

/** A tube along a polyline of points in metres, its corners rounded by `bendR` metres; radius in metres. */
export function tube(pts: ReadonlyArray<readonly [number, number, number]>, radius: number, o: SweepOptions & { bendR?: number; cs?: number } = {}): BufferGeometry {
  const path = polylinePath(pts.map(([x, y, z]) => pm(x, y, z)), m(o.bendR ?? 0.02), o.cs ?? 4);
  return sweep(path, { segs: 8, ...o, radius: m(radius), ...(o.endRadius !== undefined ? { endRadius: m(o.endRadius) } : {}) });
}

/** A smooth tube through points in metres (a Catmull-Rom curve): cords, ropes, straps, stems. */
export function curveTube(pts: ReadonlyArray<readonly [number, number, number]>, radius: number, o: SweepOptions & { n?: number } = {}): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(m(x), m(y), m(z))));
  return sweep(curvePath(curve, o.n ?? 24), { segs: 8, ...o, radius: m(radius) });
}

/** A stuffed shape (the things' kit `cushion`) given in metres. */
export function pillow(o: CushionOptions): BufferGeometry {
  return cushion({ ...o, w: m(o.w), h: m(o.h), d: m(o.d) });
}

/**
 * The points of a closed rounded rectangle in a horizontal plane at height y (metres), centred at (cx, cz), for a
 * piping, a welt, a band round a pot (`curveTube` through them; the first point is repeated at the end).
 */
export function loopPts(cx: number, y: number, cz: number, w: number, d: number, r: number, perCorner = 4): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const corners: Array<[number, number, number]> = [
    [cx + w / 2 - r, cz + d / 2 - r, 0],
    [cx - w / 2 + r, cz + d / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cz - d / 2 + r, Math.PI],
    [cx + w / 2 - r, cz - d / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [x, z, a0] of corners)
    for (let k = 0; k <= perCorner; k++) {
      const a = a0 + (k / perCorner) * (Math.PI / 2);
      pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
    }
  pts.push(pts[0]!);
  return pts;
}

/** A translation given in metres. */
export const Tm = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(m(x), m(y), m(z));
/** A point given in metres, in units. */
export const pm = (x: number, y: number, z: number): [number, number, number] => [m(x), m(y), m(z)];
