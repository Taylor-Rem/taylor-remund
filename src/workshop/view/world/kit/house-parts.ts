/**
 * The house's joinery (WD1): window frames and their bars, the glass the sky paints (one quad per opening), the
 * round window's surround, the skylight's curb, the stair, the loft's rail, the bay's steps and the built-in
 * shelves. Pieces built in house space.
 */
import { Matrix4, type BufferGeometry } from 'three';
import type { Piece } from '../../kit/types.ts';
import { mergeGeometries, noShadow, part, piece } from '../../kit/compose.ts';
import { transform } from '../../kit/deform.ts';
import { finish, MeshData } from '../../kit/mesh.ts';
import { rng } from '../../kit/rng.ts';
import { extrude } from '../../kit/solids.ts';
import { grain } from '../../kit/space.ts';
import { backing, box, coat, member, wallMatrix, alongOf, type V3, type WallSide } from './house.ts';

// ---------------------------------------------------------------- windows

export interface FrameSpec {
  side: WallSide;
  line: number;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  cols: number;
  rows: number;
  /** a deep sill inside, to sit things on */
  sill?: boolean;
}

/** One window's frame in its wall's own frame (a along, y up, z into the room): head, jambs, sill, bars. */
function frameGeoms(f: FrameSpec, seed: number): BufferGeometry[] {
  const R = rng(seed);
  const m = wallMatrix(f.side, f.line);
  const p = alongOf(f.side, f.u0), q = alongOf(f.side, f.u1);
  const a0 = Math.min(p, q), a1 = Math.max(p, q);
  const set = -0.45; // the glass's line in the reveal
  const fw = 0.22, fd = 0.3, bar = 0.11;
  const g: BufferGeometry[] = [];
  const add = (geom: BufferGeometry, tone: 'fir-frame' | 'oak-tread' = 'fir-frame', shade = 1): void => void g.push(transform(coat(geom, tone, R, shade * R.range(0.9, 1.05), 0.04), m));
  // the frame round the opening
  add(grain(box([a0, f.y0, set - fd / 2], [a0 + fw, f.y1, set + fd / 2], { c: 0.025 }), 'y'));
  add(grain(box([a1 - fw, f.y0, set - fd / 2], [a1, f.y1, set + fd / 2], { c: 0.025 }), 'y'));
  add(grain(box([a0 + fw, f.y1 - fw, set - fd / 2], [a1 - fw, f.y1, set + fd / 2], { c: 0.025 }), 'x'));
  add(grain(box([a0 + fw, f.y0, set - fd / 2], [a1 - fw, f.y0 + fw, set + fd / 2], { c: 0.025 }), 'x'));
  // the bars
  for (let i = 1; i < f.cols; i++) {
    const a = a0 + ((a1 - a0) * i) / f.cols;
    add(grain(box([a - bar / 2, f.y0 + fw, set - 0.1], [a + bar / 2, f.y1 - fw, set + 0.12], { c: 0.018 }), 'y'));
  }
  for (let j = 1; j < f.rows; j++) {
    const y = f.y0 + ((f.y1 - f.y0) * j) / f.rows;
    add(grain(box([a0 + fw, y - bar / 2, set - 0.1], [a1 - fw, y + bar / 2, set + 0.12], { c: 0.018 }), 'x'));
  }
  // a deep sill, oak, standing out into the room
  if (f.sill) add(grain(box([a0 - 0.2, f.y0 - 0.16, set - 0.1], [a1 + 0.2, f.y0 + 0.02, 0.75], { c: 0.04 }), 'x'), 'oak-tread', 0.95);
  else add(grain(box([a0 - 0.12, f.y0 - 0.12, set], [a1 + 0.12, f.y0 + 0.02, 0.22], { c: 0.03 }), 'x'), 'oak-tread', 0.9);
  return g;
}

/** Every window's frame, as one piece. */
export function windowFramesPiece(frames: readonly FrameSpec[]): Piece {
  const b = piece('house-window-frames', { ao: false });
  const g: BufferGeometry[] = [];
  frames.forEach((f, i) => g.push(...frameGeoms(f, 451 + i * 7)));
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
}

/**
 * The glass of one opening: a thin quad facing into the room, centred on `centre`, `width` along `along` and
 * `height` along normal × along. Its material is the sky's (`outside.glass(pane)`); it casts no shadow.
 */
export function glassPiece(id: string, centre: V3, normal: V3, along: V3, width: number, height: number, shape: 'rect' | 'round' = 'rect'): Piece {
  const up: V3 = [normal[1] * along[2] - normal[2] * along[1], normal[2] * along[0] - normal[0] * along[2], normal[0] * along[1] - normal[1] * along[0]];
  const md = new MeshData().withUv();
  const inward: V3 = [-normal[0], -normal[1], -normal[2]];
  const P = (u: number, v: number): V3 => [centre[0] + along[0] * u + up[0] * v, centre[1] + along[1] * u + up[1] * v, centre[2] + along[2] * u + up[2] * v];
  const vert = (u: number, v: number): number => {
    const p = P(u, v);
    const i = md.v(p[0], p[1], p[2], inward[0], inward[1], inward[2]);
    md.uv![i * 2] = u / width + 0.5;
    md.uv![i * 2 + 1] = v / height + 0.5;
    return i;
  };
  if (shape === 'round') {
    const r = width / 2, n = 40;
    const c = vert(0, 0);
    const ring: number[] = [];
    for (let k = 0; k < n; k++) ring.push(vert(Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r));
    for (let k = 0; k < n; k++) md.tri(c, ring[k]!, ring[(k + 1) % n]!);
  } else {
    const a = vert(-width / 2, -height / 2), b2 = vert(width / 2, -height / 2), c = vert(width / 2, height / 2), d = vert(-width / 2, height / 2);
    md.quad(a, b2, c, d);
  }
  const b = piece(`house-glass:${id}`, { ao: false });
  b.add(noShadow(part('glass', finish(md))));
  return b.build();
}

/** The east gable's glazing frame: mullions up to the roof line on each side, transoms across. */
export function gableFramePiece(o: { x: number; z0: number; z1: number; y0: number; roofY: (z: number) => number; cols: number; transoms: readonly number[]; seed?: number }): Piece {
  const R = rng(o.seed ?? 461);
  const b = piece('house-gable-frame', { ao: false });
  const g: BufferGeometry[] = [];
  const x = o.x + 0.45;
  for (let i = 0; i <= o.cols; i++) {
    const z = o.z0 + ((o.z1 - o.z0) * i) / o.cols;
    const top = o.roofY(z) - 0.2;
    const w = i === 0 || i === o.cols ? 0.5 : 0.32;
    g.push(coat(member([x, o.y0, z], [x, top, z], w, 0.5, 0, 0.03), 'fir-frame', R, R.range(0.88, 1.02), 0.04));
  }
  for (const y of [o.y0, ...o.transoms]) {
    // a transom runs between the two roof lines at its height
    const span = (z: number): boolean => o.roofY(z) - 0.2 > y + 0.3;
    let za = o.z0, zb = o.z1;
    while (za < zb && !span(za)) za += 0.2;
    while (zb > za && !span(zb)) zb -= 0.2;
    if (zb - za > 0.5) g.push(coat(member([x, y, za], [x, y, zb], 0.3, 0.45, 0, 0.03), 'fir-frame', R, 0.95, 0.04));
  }
  // the bargeboards: along the two roof lines inside
  for (const s of [-1, 1] as const) {
    const za = s < 0 ? o.z0 : o.z1, zr = (o.z0 + o.z1) / 2;
    g.push(coat(member([x - 0.1, o.roofY(za) - 0.35, za], [x - 0.1, o.roofY(zr) - 0.35, zr], 0.5, 0.6, 0, 0.04), 'fir-frame', R, 0.85, 0.04));
  }
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
}

/** The glass of the gable, cut to the roof's line: one polygon from the transom up (a pentagon, its own piece). */
export function gableGlassPiece(o: { x: number; z0: number; z1: number; y0: number; roofY: (z: number) => number; id: string }): Piece {
  const md = new MeshData().withUv();
  const x = o.x + 0.45;
  const zm = (o.z0 + o.z1) / 2;
  const top = o.roofY(zm) - 0.2;
  const w = o.z1 - o.z0, h = top - o.y0;
  const pts: Array<[number, number]> = [
    [o.z0, o.y0],
    [o.z1, o.y0],
    [o.z1, o.roofY(o.z1) - 0.2],
    [zm, top],
    [o.z0, o.roofY(o.z0) - 0.2],
  ];
  const idx = pts.map(([z, y]) => {
    const i = md.v(x, y, z, -1, 0, 0);
    // u along the pane's `along` (-z), v up
    md.uv![i * 2] = (zm - z) / w + 0.5;
    md.uv![i * 2 + 1] = (y - o.y0) / h;
    return i;
  });
  md.tri(idx[0]!, idx[1]!, idx[2]!);
  md.tri(idx[0]!, idx[2]!, idx[3]!);
  md.tri(idx[0]!, idx[3]!, idx[4]!);
  const b = piece(`house-glass:${o.id}`, { ao: false });
  b.add(noShadow(part('glass', finish(md))));
  return b.build();
}

/** The round window's surround: a square of timber with a round opening, an iron ring and a cross of bars. */
/**
 * A round window's surround: a square timber plate with the round hole, an iron ring at the glass line and its bars.
 * `at` is the hole's middle on the wall's inside face; `inward` the way the room lies from that wall.
 */
export function roundSurroundPiece(o: { at: V3; inward: 'east' | 'north'; r: number; margin?: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 471);
  const b = piece('house-round-window', { ao: false });
  const s = o.r + (o.margin ?? 0.9);
  const circle: Array<[number, number]> = [];
  for (let k = 0; k < 48; k++) circle.push([Math.cos((k / 48) * Math.PI * 2) * o.r, Math.sin((k / 48) * Math.PI * 2) * o.r]);
  // built facing +z (into the room) on the plane z = 0, then stood in its wall
  const toWall = new Matrix4().makeTranslation(...o.at).multiply(new Matrix4().makeRotationY(o.inward === 'east' ? Math.PI / 2 : Math.PI));
  const plate = transform(extrude([[-s, -s], [s, -s], [s, s], [-s, s]], 0.5, { holes: [circle.slice().reverse()], radius: 0.06, bevel: 0.04 }), new Matrix4().makeTranslation(0, 0, 0.05));
  b.add(part('wood', transform(coat(plate, 'fir-frame', R, 0.95, 0.04), toWall)));
  const ring: BufferGeometry[] = [];
  const n = 32;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, c = ((k + 1) / n) * Math.PI * 2;
    ring.push(member([Math.cos(a) * (o.r - 0.05), Math.sin(a) * (o.r - 0.05), -0.4], [Math.cos(c) * (o.r - 0.05), Math.sin(c) * (o.r - 0.05), -0.4], 0.14, 0.18, 0, 0.02));
  }
  // the bars: a transom above the middle and two short bars over it (a fan of three lights), so the lower glass, where
  // the view is, stays one clear light
  const ty = o.r * 0.36, tx = Math.sqrt(o.r * o.r - ty * ty);
  ring.push(member([-tx, ty, -0.38], [tx, ty, -0.38], 0.1, 0.12, 0, 0.015));
  for (const s of [-1, 1]) {
    const bx = s * o.r * 0.34;
    ring.push(member([bx, ty, -0.38], [bx, Math.sqrt(o.r * o.r - bx * bx), -0.38], 0.1, 0.12, 0, 0.015));
  }
  b.add(part('metal', transform(coat(mergeGeometries(ring), 'iron-bar', R, 1, 0.03), toWall)));
  return b.build();
}

/** The skylight's curb and bars, in the roof's south slope: a timber frame round the hole, two bars across. */
export function skylightFramePiece(o: { x0: number; x1: number; z0: number; z1: number; roofY: (z: number) => number; seed?: number }): Piece {
  const R = rng(o.seed ?? 481);
  const b = piece('house-skylight', { ao: false });
  const g: BufferGeometry[] = [];
  const y = (z: number): number => o.roofY(z) - 0.1;
  // the curb: four timbers lining the hole, hanging a little below the boarding
  g.push(member([o.x0, y(o.z0) - 0.35, o.z0], [o.x1, y(o.z0) - 0.35, o.z0], 0.35, 0.9, 0, 0.03));
  g.push(member([o.x0, y(o.z1) - 0.35, o.z1], [o.x1, y(o.z1) - 0.35, o.z1], 0.35, 0.9, 0, 0.03));
  g.push(member([o.x0, y(o.z0) - 0.35, o.z0], [o.x0, y(o.z1) - 0.35, o.z1], 0.35, 0.9, 0, 0.03));
  g.push(member([o.x1, y(o.z0) - 0.35, o.z0], [o.x1, y(o.z1) - 0.35, o.z1], 0.35, 0.9, 0, 0.03));
  // one bar down the middle of the glass
  const xm = (o.x0 + o.x1) / 2;
  g.push(member([xm, y(o.z0) + 0.15, o.z0], [xm, y(o.z1) + 0.15, o.z1], 0.12, 0.16, 0, 0.015));
  b.add(part('wood', mergeGeometries(g.map((q) => coat(q, 'fir-frame', R, R.range(0.88, 1), 0.04)))));
  return b.build();
}

// ---------------------------------------------------------------- the stair and the rail

/**
 * A straight stair along x, climbing toward -x: open treads of oak on two heavy stringers, an iron-and-oak handrail
 * on its open side. `x0` is its foot (east), the top tread meets the landing at `xTop`.
 */
export function stairPiece(o: { xTop: number; z0: number; z1: number; y0: number; y1: number; risers: number; tread: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 491);
  const b = piece('house-stair', { ao: false });
  const rise = (o.y1 - o.y0) / o.risers;
  const wood: BufferGeometry[] = [];
  const iron: BufferGeometry[] = [];
  const xFoot = o.xTop + o.tread * (o.risers - 1);
  for (let i = 0; i < o.risers - 1; i++) {
    const x = xFoot - i * o.tread;
    const y = o.y0 + rise * (i + 1);
    wood.push(coat(grain(box([x - o.tread - 0.05, y - 0.22, o.z0 + 0.35], [x + 0.03, y, o.z1 - 0.35], { c: 0.03 }), 'z'), 'oak-tread', R, R.range(0.85, 1.05), 0.05));
  }
  // the stringers: from the foot to the landing, on both sides
  const foot: V3 = [xFoot + o.tread * 0.6, o.y0, 0];
  const top: V3 = [o.xTop, o.y1, 0];
  for (const z of [o.z0 + 0.25, o.z1 - 0.25]) wood.push(coat(member([foot[0], foot[1] + 0.3, z], [top[0], top[1] - 0.35, z], 0.35, 1.4, 0, 0.05), 'fir-frame', R, 0.9, 0.04));
  // the handrail on the open (north) side: balusters on every other tread, a rail of oak
  const zr = o.z0 + 0.25;
  const H = 3.0;
  for (let i = 0; i < o.risers - 1; i += 2) {
    const x = xFoot - i * o.tread - o.tread / 2;
    const y = o.y0 + rise * (i + 1);
    iron.push(member([x, y, zr], [x, y + H, zr], 0.08, 0.08, 0, 0.01));
  }
  wood.push(coat(member([foot[0], foot[1] + H + 0.3, zr], [top[0], top[1] + H - 0.3, zr], 0.32, 0.22, 0, 0.05), 'oak-tread', R, 0.95, 0.04));
  b.add(part('wood', mergeGeometries(wood)));
  b.add(part('metal', coat(mergeGeometries(iron), 'iron-bar', R, 1, 0.03)));
  return b.build();
}

/** A rail along a line in plan (x fixed, z from z0 to z1, or the reverse): oak cap on posts, iron balusters. */
export function railPiece(o: { x: number; z0: number; z1: number; y: number; h: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 501);
  const b = piece('house-rail', { ao: false });
  const wood: BufferGeometry[] = [];
  const iron: BufferGeometry[] = [];
  const len = o.z1 - o.z0;
  const nPost = Math.max(2, Math.round(len / 7) + 1);
  for (let i = 0; i < nPost; i++) {
    const z = o.z0 + (len * i) / (nPost - 1);
    wood.push(coat(grain(box([o.x - 0.22, o.y, z - 0.22], [o.x + 0.22, o.y + o.h, z + 0.22], { c: 0.04 }), 'y'), 'fir-frame', R, R.range(0.88, 1.02), 0.04));
  }
  wood.push(coat(grain(box([o.x - 0.26, o.y + o.h, o.z0 - 0.25], [o.x + 0.26, o.y + o.h + 0.2, o.z1 + 0.25], { c: 0.05 }), 'z'), 'oak-tread', R, 0.95, 0.04));
  wood.push(coat(grain(box([o.x - 0.12, o.y + 0.2, o.z0], [o.x + 0.12, o.y + 0.36, o.z1], { c: 0.02 }), 'z'), 'fir-frame', R, 0.9, 0.04));
  for (let z = o.z0 + 0.4; z < o.z1 - 0.2; z += 0.42) iron.push(member([o.x, o.y + 0.36, z], [o.x, o.y + o.h, z], 0.05, 0.05, 0, 0.008));
  b.add(part('wood', mergeGeometries(wood)));
  b.add(part('metal', coat(mergeGeometries(iron), 'iron-bar', R, 1, 0.03)));
  return b.build();
}

/** Steps down from one floor to another along +x: `n` treads of `rise`, each `tread` deep, z0..z1 wide. */
export function stepsPiece(o: { x: number; z0: number; z1: number; y: number; n: number; rise: number; tread: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 511);
  const b = piece('house-steps', { ao: false });
  const g: BufferGeometry[] = [];
  for (let i = 0; i < o.n; i++) {
    const y = o.y - o.rise * (i + 1);
    const x = o.x + o.tread * i;
    g.push(coat(grain(box([x, y - 0.6, o.z0], [x + o.tread + 0.04, y + 0.02 + o.rise * 0, o.z1], { c: 0.035, omit: ['ny'] }), 'z'), 'oak-tread', R, R.range(0.82, 0.98), 0.05));
  }
  // the top step's nosing, where the hall's floor ends
  g.push(coat(grain(box([o.x - 0.3, o.y - 0.22, o.z0], [o.x + 0.06, o.y + 0.03, o.z1], { c: 0.04 }), 'z'), 'oak-tread', R, 0.9, 0.04));
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
}

/** Built-in shelves against a wall facing +z: uprights, shelves, a back of boards. Origin: its foot's middle, back at z = 0. */
export function shelvesGeoms(o: { x0: number; x1: number; z: number; y0: number; y1: number; depth: number; shelves: number; seed?: number; face?: 1 | -1 }): BufferGeometry[] {
  const R = rng(o.seed ?? 521);
  const f = o.face ?? 1;
  const g: BufferGeometry[] = [];
  const d0 = o.z, d1 = o.z + f * o.depth;
  const zA = Math.min(d0, d1), zB = Math.max(d0, d1);
  const bays = Math.max(1, Math.round((o.x1 - o.x0) / 4));
  for (let i = 0; i <= bays; i++) {
    const x = o.x0 + ((o.x1 - o.x0) * i) / bays;
    g.push(coat(grain(box([x - 0.12, o.y0, zA], [x + 0.12, o.y1, zB], { c: 0.025 }), 'y'), 'fir-frame', R, R.range(0.9, 1.05), 0.04));
  }
  for (let j = 0; j <= o.shelves; j++) {
    const y = o.y0 + 0.3 + ((o.y1 - o.y0 - 0.5) * j) / o.shelves;
    g.push(coat(grain(box([o.x0, y - 0.1, zA + 0.05], [o.x1, y + 0.06, zB], { c: 0.02 }), 'x'), 'oak-tread', R, R.range(0.85, 1.0), 0.04));
  }
  return g;
}

export function shelvesPiece(name: string, list: ReadonlyArray<Parameters<typeof shelvesGeoms>[0]>): Piece {
  const b = piece(name, { ao: false });
  const g: BufferGeometry[] = [];
  for (const s of list) g.push(...shelvesGeoms(s));
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
}

/** A ledged door of boards in a west wall's opening (its face at `x`, from z0 to z1, floor to top), and its frame. */
export function doorPiece(o: { x: number; z0: number; z1: number; floor: number; top: number; seed: number }): Piece {
  const R = rng(o.seed);
  const b = piece('house-door', { ao: false });
  const g: BufferGeometry[] = [];
  const { x, z0, z1, floor: F, top } = o;
  for (let z = z0; z < z1 - 1e-3; z += 0.67) {
    g.push(coat(grain(box([x - 0.12, F, z + 0.01], [x + 0.06, top, Math.min(z1, z + 0.67) - 0.01], { c: 0.02 }), 'y'), 'fir-board', R, R.range(0.7, 0.9), 0.05));
  }
  // the ledges across
  for (const y of [F + 1.2, top - 1.2]) g.push(coat(grain(box([x + 0.06, y, z0 + 0.2], [x + 0.25, y + 0.6, z1 - 0.2], { c: 0.03 }), 'z'), 'fir-frame', R, 0.9, 0.04));
  // the frame round it
  g.push(coat(grain(box([x - 0.1, F, z0 - 0.3], [x + 0.4, top + 0.3, z0]), 'y'), 'fir-frame', R, 0.9, 0.04));
  g.push(coat(grain(box([x - 0.1, F, z1], [x + 0.4, top + 0.3, z1 + 0.3]), 'y'), 'fir-frame', R, 0.9, 0.04));
  g.push(coat(grain(box([x - 0.1, top, z0 - 0.3], [x + 0.4, top + 0.3, z1 + 0.3]), 'z'), 'fir-frame', R, 0.9, 0.04));
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
}

/**
 * A gable dormer's roof seen from inside: its two slopes boarded along its ridge, rafters across, the ridge beam, and
 * the valley rafters where it meets the main roof (which the main roof leaves open: gableRoofPiece's `notch`). Its
 * face is the wall below it; its ridge runs along z, from `zBack` (in the main roof) out over the face at `zFront`.
 */
export function dormerRoofPiece(o: { xc: number; half: number; eave: number; ridge: number; pitch: number; zBack: number; zFront: number; seed?: number }): Piece {
  const R = rng(o.seed ?? 491);
  const b = piece('house-dormer', { ao: false });
  const ang = (o.pitch * Math.PI) / 180;
  const tan = Math.tan(ang);
  const ov = 1.2;
  const uAt = (z: number): number => Math.min(o.half, Math.max(0, (o.half * (z - o.zBack)) / (o.zFront - o.zBack)));
  const zAt = (u: number): number => o.zBack + ((o.zFront - o.zBack) * Math.min(u, o.half)) / o.half;
  const boards: BufferGeometry[] = [];
  const frame: BufferGeometry[] = [];
  const course = 0.62;
  const slope = (o.half + 0.4) / Math.cos(ang);
  for (const s of [-1, 1] as const) {
    for (let d = 0; d < slope - 1e-3; d += course) {
      const u = Math.min(slope, d + course / 2) * Math.cos(ang);
      // the board runs from the valley (where the main roof takes over) out over the face
      const z0 = zAt(d * Math.cos(ang)), z1 = o.zFront + ov;
      if (z1 - z0 < 0.1) continue;
      const g = grain(box([-course / 2 + 0.006, -0.04, 0], [course / 2 - 0.006, 0.05, z1 - z0 - 0.02], { c: 0.012, omit: ['py'] }), 'z');
      const m = new Matrix4().makeTranslation(o.xc + s * u, o.ridge - u * tan + 0.04, z0).multiply(new Matrix4().makeRotationZ(-s * ang));
      boards.push(transform(coat(g, R.pick(['fir-board', 'fir-board-pale', 'fir-board'] as const), R, R.range(0.62, 0.86), 0.05), m));
      boards.push(transform(backing([-course / 2, 0.06, -0.02], [course / 2, 0.07, z1 - z0], 'ny', R), m));
    }
  }
  // rafters across, from the ridge to the valley (or past the eave over the face), every so often from the face back
  for (let z = o.zFront + ov * 0.8; z > o.zBack + 0.8; z -= 2.3) {
    const u = z >= o.zFront ? o.half + 0.3 : uAt(z);
    if (u < 0.6) continue;
    for (const s of [-1, 1] as const) frame.push(coat(member([o.xc, o.ridge - 0.45, z], [o.xc + s * (u - 0.2), o.ridge - (u - 0.2) * tan - 0.45, z], 0.38, 0.7, 0, 0.05), 'fir-frame', R, R.range(0.85, 1.05), 0.04));
  }
  // the ridge beam, and the valleys
  frame.push(coat(member([o.xc, o.ridge - 0.55, o.zBack - 0.3], [o.xc, o.ridge - 0.55, o.zFront + ov], 0.6, 0.9, 0, 0.05), 'fir-frame', R, 0.88, 0.03));
  for (const s of [-1, 1] as const) frame.push(coat(member([o.xc + s * o.half, o.eave - 0.35, o.zFront], [o.xc, o.ridge - 0.5, o.zBack], 0.5, 0.85, 0, 0.05), 'fir-frame', R, 0.9, 0.04));
  const wood = (gs: BufferGeometry[]): BufferGeometry => mergeGeometries(gs);
  b.add(part('wood', wood(boards)));
  b.add(part('wood', wood(frame)));
  return b.build();
}

// ---------------------------------------------------------------- the pendants' drops

/**
 * The drops the hall's pendants hang by: for each, a dark flex from a small rose on the roof's boarding down to the
 * pendant's own cup (`y0` the cup's top, `y1` the boarding's underside), with a hair of slack in it (seeded).
 */
export function dropCordPiece(drops: ReadonlyArray<{ x: number; z: number; y0: number; y1: number }>, seed = 871): Piece {
  const R = rng(seed);
  const b = piece('house-drops', { ao: false });
  const g: BufferGeometry[] = [];
  for (const d of drops) {
    // the flex in two runs, never quite plumb
    const sx = R.spread(0.05), sz = R.spread(0.05);
    const ym = d.y0 + (d.y1 - d.y0) * 0.5;
    g.push(member([d.x, d.y0, d.z], [d.x + sx, ym, d.z + sz], 0.055, 0.055, 0, 0.02));
    g.push(member([d.x + sx, ym, d.z + sz], [d.x, d.y1 - 0.16, d.z], 0.055, 0.055, 0, 0.02));
    // the rose on the boarding
    g.push(box([d.x - 0.26, d.y1 - 0.18, d.z - 0.26], [d.x + 0.26, d.y1 + 0.05, d.z + 0.26], { c: 0.08 }));
  }
  b.add(noShadow(part('metal', coat(mergeGeometries(g), 'iron-bar', R, 0.9, 0.04))));
  return b.build();
}
