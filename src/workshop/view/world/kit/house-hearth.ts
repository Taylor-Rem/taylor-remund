/**
 * The living rock and the hearth set into it (WD1): the bay's north side is the shelf's own rock, boulders jammed
 * into a face; the hearth is a breast of hand-coursed fieldstone, proud of the rock, with a deep sooted firebox, a
 * lintel stone, an oak mantel and one great hearthstone. The fire is its own: the grate, the logs and the embers as
 * a piece, and flames the house sways and stretches every frame.
 */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, type Material } from 'three';
import type { Piece } from '../../kit/types.ts';
import { mergeGeometries, noShadow, part, piece } from '../../kit/compose.ts';
import { deform, transform } from '../../kit/deform.ts';
import { rng, type Rng } from '../../kit/rng.ts';
import { capsule, ellipsoid } from '../../kit/solids.ts';
import { grain } from '../../kit/space.ts';
import { ATTR } from '../../kit/types.ts';
import { houseLinear, houseMix, type HouseColour } from '../palette/house.ts';
import { box, coat, colour, member, type V3 } from './house.ts';

/** A smooth seeded noise in three dimensions (value noise, trilinear, smoothstepped), -1..1. */
export function noise3(seed: number): (x: number, y: number, z: number) => number {
  const h = (i: number, j: number, k: number): number => {
    let n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 144665) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const s = (t: number): number => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const fx = s(x - i), fy = s(y - j), fz = s(z - k);
    const l = (a: number, b: number, t: number): number => a + (b - a) * t;
    const v = l(
      l(l(h(i, j, k), h(i + 1, j, k), fx), l(h(i, j + 1, k), h(i + 1, j + 1, k), fx), fy),
      l(l(h(i, j, k + 1), h(i + 1, j, k + 1), fx), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), fx), fy),
      fz,
    );
    return v * 2 - 1;
  };
}

/** A boulder: an ellipsoid pushed about by noise and flattened where it is cut (a face of fractured rock). */
function boulder(R: Rng, rx: number, ry: number, rz: number, segs = 14): BufferGeometry {
  const g = ellipsoid({ rx, ry, rz, segs });
  transform(g, new Matrix4().makeTranslation(0, -ry, 0));
  const n = noise3(R.int(1, 1e6));
  const m = noise3(R.int(1, 1e6));
  // the planes the rock was split along: flatten it against them (enough of them that it reads as broken rock,
  // faceted, not a smooth lump), always one across its front
  const cuts = Array.from({ length: R.int(4, 7) }, (_, i) => {
    const a = i === 0 ? Math.PI / 2 + R.spread(0.4) : R.range(0, Math.PI * 2), b = i === 0 ? R.spread(0.3) : R.range(-0.7, 0.7);
    return { n: [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)] as const, d: i === 0 ? R.range(0.45, 0.6) : R.range(0.55, 0.8) };
  });
  const k = Math.max(rx, ry, rz);
  deform(g, (x, y, z) => {
    const f = 1 + 0.1 * n(x / k * 1.6, y / k * 1.6, z / k * 1.6) + 0.04 * m(x / k * 5, y / k * 5, z / k * 5);
    let px = x * f, py = y * f, pz = z * f;
    for (const c of cuts) {
      const d = (px / rx) * c.n[0] + (py / ry) * c.n[1] + (pz / rz) * c.n[2];
      if (d > c.d) {
        const e = d - c.d;
        px -= c.n[0] * e * rx;
        py -= c.n[1] * e * ry;
        pz -= c.n[2] * e * rz;
      }
    }
    return [px, py, pz];
  });
  return grain(g, 'x');
}

/** Rock colour per vertex: a base tone, darker in the cracks, lichen on the tops. */
function rockColour(g: BufferGeometry, R: Rng, base: HouseColour, shade: number): BufferGeometry {
  const n = g.getAttribute('position').count;
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const surf = g.getAttribute(ATTR.surf);
  const col = g.getAttribute(ATTR.color);
  const a = houseLinear(base), dark = houseLinear('rock-dark'), lich = houseLinear('rock-lichen');
  const nz = noise3(R.int(1, 1e6));
  const k = shade * (1 + R.spread(0.08));
  for (let i = 0; i < n; i++) {
    const up = Math.max(0, nrm.getY(i));
    const cav = surf ? surf.getY(i) : 0;
    const v = nz(pos.getX(i) * 0.7, pos.getY(i) * 0.7, pos.getZ(i) * 0.7);
    const t = Math.min(1, cav * 1.4 + Math.max(0, -v) * 0.35);
    const l = Math.max(0, up - 0.55) * 1.6 * Math.max(0, v + 0.2);
    for (let c = 0; c < 3; c++) {
      const base2 = a[c]! + (dark[c]! - a[c]!) * t;
      col.setComponent(i, c, (base2 + (lich[c]! - base2) * Math.min(0.7, l)) * k * (1 + v * 0.12));
    }
  }
  col.needsUpdate = true;
  return g;
}

/**
 * A face of living rock: boulders jammed together along x from x0 to x1, their fronts on z = face (bulging up to
 * `bulge` into the room), from y0 to y1. Matte stone (the rubber class), its own rock tones.
 */
export function rockFacePiece(o: { x0: number; x1: number; face: number; y0: number; y1: number; bulge?: number; seed?: number; name?: string; gap?: readonly [number, number]; ceiling?: (x: number) => number }): Piece {
  const R = rng(o.seed ?? 601);
  const b = piece(o.name ?? 'house-rock', { ao: false });
  const g: BufferGeometry[] = [];
  const bulge = o.bulge ?? 1.2;
  const tones: HouseColour[] = ['rock-face', 'rock-face', 'stone-cool', 'rock-dark'];
  // rows of boulders, bigger low down, each set back into the face by most of its depth
  let y = o.y0 - 0.6;
  while (y < o.y1) {
    const rh = R.range(1.3, 2.4) * (y < o.y0 + 3 ? 1.25 : 1);
    let x = o.x0 + R.range(0, 1);
    while (x < o.x1 + 0.5) {
      const rx = R.range(1.4, 2.8), rz = R.range(1.4, 2.4);
      let ry = rh * R.range(0.55, 0.75);
      // no boulder crosses the face's ends (the hall's gable on the west)
      const cx = Math.max(o.x0 + rx * 0.9, x + rx * 0.8);
      // nor comes up through the roof over it (it would show outside, through the glass, as a lump on the roof)
      if (o.ceiling) {
        // (less what its tilt lifts an end by)
        const room = Math.min(o.ceiling(cx - rx), o.ceiling(cx + rx)) - 0.25 - rx * 0.18 - y;
        if (room < 0.5) {
          x += rx * R.range(1.2, 1.55);
          continue;
        }
        // (a boulder's top stands ry over its row, a fifth more where its surface swells)
        ry = Math.min(ry, room / 1.25);
      }
      const geom = boulder(R, rx, ry, rz);
      const into = rz * R.range(0.35, 0.8) - bulge * R.range(0, 1);
      // where something is set into the rock (the hearth), the rock stays behind its face
      if (o.gap && cx + rx * 0.7 > o.gap[0] && cx - rx * 0.7 < o.gap[1]) {
        x += rx * R.range(1.2, 1.55);
        continue;
      }
      const m = new Matrix4().makeTranslation(cx, y + ry, o.face - into).multiply(new Matrix4().makeRotationY(R.spread(0.35))).multiply(new Matrix4().makeRotationZ(R.spread(0.18)));
      transform(geom, m);
      g.push(rockColour(geom, R, R.pick(tones), R.range(0.75, 1.05)));
      x += rx * R.range(1.2, 1.55);
    }
    y += rh * R.range(0.8, 0.95);
  }
  // the rock behind them, dark, so a gap between two boulders shows more rock and not the night (in strips under the
  // ceiling)
  const strips = Math.max(1, Math.ceil((o.x1 - o.x0) / 2));
  for (let i = 0; i < strips; i++) {
    const xa = o.x0 + ((o.x1 - o.x0) * i) / strips, xb = o.x0 + ((o.x1 - o.x0) * (i + 1)) / strips;
    const yt = o.ceiling ? Math.min(o.ceiling(xa), o.ceiling(xb)) - 0.05 : o.y1;
    if (yt <= o.y0) continue;
    g.push(rockColour(box([xa, o.y0 - 0.1, o.face - 3.2], [xb, yt, o.face - 2.2], { c: 0.02 }), R, 'rock-dark', 0.5));
  }
  // and a lid of it at the ceiling's height from that rock forward to the face, so a look up past the ceiling's edge
  // over the boulders meets rock and not the sky
  if (o.ceiling) {
    for (let i = 0; i < strips; i++) {
      const xa = o.x0 + ((o.x1 - o.x0) * i) / strips, xb = o.x0 + ((o.x1 - o.x0) * (i + 1)) / strips;
      const yt = Math.min(o.ceiling(xa), o.ceiling(xb)) - 0.05;
      if (yt <= o.y0) continue;
      g.push(rockColour(box([xa, yt - 0.4, o.face - 3.3], [xb, yt + 0.05, o.face - 0.15], { c: 0.02 }), R, 'rock-dark', 0.45));
    }
  }
  b.add(part('rubber', mergeGeometries(g)));
  return b.build();
}

export interface HearthOptions {
  /** the firebox's middle on x, and the rock's face (z) the breast stands out from */
  x: number;
  face: number;
  /** the bay's floor */
  floor: number;
  /** the firebox's opening */
  w: number;
  h: number;
  /** the breast's width, how far it stands proud of the rock, its top (and the ceiling it stops under, if it slopes) */
  breast: number;
  proud: number;
  top: number;
  ceiling?: (x: number) => number;
  /** the raised hearthstone in front: how deep */
  slab: number;
  seed?: number;
}

/**
 * One fieldstone: a stone gathered, not quarried: rounded and knobbly, its face (+z) flatter than its back, never
 * square. `w`, `h`, `d` its size (x, y, z); origin its middle. `square` pushes it toward a block (2.5 a pebble, 6 a
 * dressed slab).
 */
function fieldstone(R: Rng, w: number, h: number, d: number, square = R.range(2.6, 3.6), segs = 10): BufferGeometry {
  // (the kit's ellipsoid rests on y = 0: brought down to its middle)
  const g = transform(ellipsoid({ rx: w / 2, ry: h / 2, rz: d / 2, segs }), new Matrix4().makeTranslation(0, -h / 2, 0));
  const n = noise3(R.int(1, 1e6));
  const k0 = Math.max(w, h);
  // (a big stone is set nearly level: its face's tilt is a share of its own width)
  const tilt = R.spread(0.06) / Math.max(1, w);
  deform(g, (x, y, z) => {
    const u = Math.abs(x / (w / 2)), v = Math.abs(y / (h / 2)), s = Math.abs(z / (d / 2));
    const nrm = Math.pow(u ** square + v ** square + s ** square, 1 / square);
    const k = nrm > 1e-6 ? 1 / nrm : 1;
    // its outline: irregular at the stone's own scale, and knobbly at a fixed one (so a big stone is no smoother)
    const f = 1 + 0.12 * n(((x * k) / k0) * 2.0, ((y * k) / k0) * 2.0, ((z * k) / k0) * 2.0) + 0.035 * n(x * k * 2.2 + 7, y * k * 2.2, z * k * 2.2);
    const px = x * k * f, py = y * k * f;
    let pz = z * k;
    // the face: flattened nearly flat, a little lumpy, set a touch askew
    // (blended in from the stone's girth, so its edge stays closed)
    if (pz > 0) pz = pz * 0.42 + Math.min(1, pz / (0.25 * d)) * (0.045 * n(px * 2.6, py * 2.6, 3.3) + 0.02 * n(px * 7, py * 7, 9.1) + tilt * px);
    return [px, py, pz];
  });
  return g;
}

/**
 * The hearth: a breast of hand-coursed fieldstone standing out of the rock, rows of uneven height and stones of
 * uneven length, deep joints of dark mortar between, its ends turned with stones of their own; a sooted firebox
 * under one long lintel stone; an oak mantel over that; one great hearthstone in front, raised a step. It stops under
 * the ceiling. Front faces +z.
 */
export function hearthPiece(o: HearthOptions): Piece {
  const R = rng(o.seed ?? 611);
  const b = piece('house-hearth', { ao: { distance: 0.8 } });
  const stones: BufferGeometry[] = [];
  const wood: BufferGeometry[] = [];
  const x0 = o.x - o.breast / 2, x1 = o.x + o.breast / 2;
  const zb = o.face - 1.2, zf = o.face + o.proud;
  const f = firebox(o);
  const { fx0, fx1, fy0, fy1, back, lintelH, lintelOver, mantelY } = f;
  const top = (x: number): number => Math.min(o.top, o.ceiling ? o.ceiling(x) : o.top);
  const tones: HouseColour[] = ['stone-warm', 'stone-cool', 'stone-pale', 'stone-warm', 'stone-dark', 'stone-cool'];
  /** A stone from (xa, ya) to (xb, yb) on the breast's face (or turned to face out of one of its ends). */
  const lay = (xa: number, ya: number, xb: number, yb: number, o2: { tone?: HouseColour; shade?: number; d?: number; front?: number; end?: -1 | 1; square?: number } = {}): void => {
    const d = o2.d ?? R.range(0.75, 1.0);
    // (a long stone needs more sides to stay round at its ends)
    const g = fieldstone(R, xb - xa, yb - ya, d, o2.square, Math.min(28, Math.round(10 + Math.max(xb - xa, yb - ya) * 3)));
    const proud = R.range(0.04, 0.16);
    const m = o2.end
      ? // an end stone: its length runs back along z (xa..xb measured from the face), its face out along ±x
        new Matrix4().makeTranslation(o2.end < 0 ? x0 - proud + d / 2 : x1 + proud - d / 2, (ya + yb) / 2, zf - (xa + xb) / 2).multiply(new Matrix4().makeRotationY((o2.end * Math.PI) / 2))
      : new Matrix4().makeTranslation((xa + xb) / 2, (ya + yb) / 2, (o2.front ?? zf) - d / 2 + proud);
    transform(g, m.multiply(new Matrix4().makeRotationZ(R.spread(0.05))));
    stones.push(coat(g, o2.tone ?? R.pick(tones), R, o2.shade ?? R.range(0.45, 0.95), 0.16));
  };
  // where nothing is coursed: the firebox, and the lintel's bed either side of it
  const holes = [
    { x0: fx0 - 0.06, x1: fx1 + 0.06, y0: o.floor + 0.3, y1: fy1 },
    { x0: fx0 - lintelOver - 0.06, x1: fx1 + lintelOver + 0.06, y0: fy1, y1: fy1 + lintelH + 0.04 },
  ];
  let y = o.floor;
  let row = 0;
  while (y < o.top - 0.3) {
    const rh = R.range(0.52, 0.86) * (row === 0 ? 1.2 : 1);
    let x = x0 - (row % 2 ? R.range(0.25, 0.55) : R.range(0, 0.15));
    while (x < x1 - 0.1) {
      const len = R.range(0.6, 1.45) * (R() < 0.15 ? 1.4 : 1);
      const ja = R.range(0.035, 0.065), jy = R.range(0.035, 0.06);
      const xa = Math.max(x0 + 0.02, x) + ja, xb = Math.min(x1 - 0.02, x + len) - ja;
      x += len;
      const ya = y + jy + R.spread(0.03), yb = y + rh - jy + R.spread(0.03);
      if (yb > Math.min(top(xa), top(xb)) - 0.06 || xb - xa < 0.3) continue;
      // under the mantel: hidden, so not laid
      if (ya > mantelY - 0.1 && yb < mantelY + 0.7) continue;
      let parts: Array<[number, number]> = [[xa, xb]];
      for (const h of holes) {
        if (yb <= h.y0 || ya >= h.y1) continue;
        parts = parts.flatMap(([p, q]): Array<[number, number]> => (q <= h.x0 || p >= h.x1 ? [[p, q]] : [[p, Math.min(q, h.x0 - ja)], [Math.max(p, h.x1 + ja), q]]));
      }
      for (const [p, q] of parts) if (q - p > 0.3) lay(p, ya, q, yb);
    }
    // the breast's ends: a stone turned out of each, its length running back to the rock
    for (const end of [-1, 1] as const) {
      const ex = end < 0 ? x0 : x1;
      if (y + rh < top(ex) - 0.06) lay(0.05, y + 0.05, o.proud + 0.25, y + rh - 0.05, { end, d: 0.7 });
    }
    y += rh;
    row++;
  }
  // the mortar behind the stones, recessed so the joints are deep; cut round the opening, in strips under the ceiling
  // (behind the stones' girth, so each shows its whole rounded edge)
  const mz0 = zb, mz1 = zf - 0.52;
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const xa = x0 + 0.02 + ((x1 - x0 - 0.04) * i) / strips, xb = x0 + 0.02 + ((x1 - x0 - 0.04) * (i + 1)) / strips;
    const yt = Math.min(top(xa), top(xb)) - 0.03;
    if (xb <= fx0 || xa >= fx1) stones.push(coat(box([xa, o.floor, mz0], [xb, yt, mz1], { c: 0.01 }), 'mortar', R, 0.85, 0.03));
    else {
      if (xa < fx0) stones.push(coat(box([xa, o.floor, mz0], [fx0, yt, mz1], { c: 0.01 }), 'mortar', R, 0.85, 0.03));
      if (xb > fx1) stones.push(coat(box([fx1, o.floor, mz0], [xb, yt, mz1], { c: 0.01 }), 'mortar', R, 0.85, 0.03));
      stones.push(coat(box([Math.max(xa, fx0), fy1, mz0], [Math.min(xb, fx1), yt, mz1], { c: 0.01 }), 'mortar', R, 0.85, 0.03));
    }
  }
  // the lintel: one long rough stone over the opening, deeper than the rest
  lay(fx0 - lintelOver, fy1 + 0.02, fx1 + lintelOver, fy1 + lintelH, { tone: 'stone-cool', shade: 0.66, d: 1.25, square: 7 });
  // the firebox: a back of sooted stones, its cheeks and its throat sooted, its floor
  let by = fy0;
  while (by < fy1 + 0.1) {
    const rh = R.range(0.45, 0.7);
    let bx = fx0 + R.range(-0.2, 0.1);
    while (bx < fx1) {
      const len = R.range(0.5, 1.1);
      lay(Math.max(fx0, bx) + 0.03, by + 0.03, Math.min(fx1, bx + len) - 0.03, Math.min(fy1 + 0.2, by + rh) - 0.03, { tone: 'soot', shade: R.range(1.6, 2.8), d: 0.6, front: back + 0.25 });
      bx += len;
    }
    by += rh;
  }
  stones.push(coat(box([fx0, fy0, back - 0.3], [fx1, fy1 + 0.2, back + 0.02], { c: 0.04 }), 'soot', R, 1, 0.1));
  for (const s of [-1, 1] as const) {
    const xs = s < 0 ? fx0 : fx1;
    stones.push(coat(box([xs + (s < 0 ? -0.35 : 0), fy0, back], [xs + (s < 0 ? 0 : 0.35), fy1 + 0.2, zf - 0.25], { c: 0.04 }), 'soot', R, 1.4, 0.12));
  }
  stones.push(coat(box([fx0, fy1 - 0.05, back], [fx1, fy1 + 0.3, zf - 0.35], { c: 0.03 }), 'soot', R, 0.9, 0.08));
  stones.push(coat(box([fx0, o.floor, back], [fx1, fy0, zf - 0.1], { c: 0.03 }), 'soot', R, 1.6, 0.1));
  // the hearthstone: one great slab, raised a step, a little wider than the breast, its top worn nearly flat
  {
    const w = x1 - x0 + 0.9, dep = o.slab + 0.3, th = f.slabTop - o.floor + 0.25;
    const g = fieldstone(R, w, dep, th, 9, 28);
    // its face up: the stone's +z to +y
    transform(g, new Matrix4().makeTranslation(o.x + R.spread(0.1), f.slabTop - th * 0.3, zf + o.slab / 2 - 0.1).multiply(new Matrix4().makeRotationX(-Math.PI / 2)));
    stones.push(coat(g, 'stone-cool', R, 0.62, 0.12));
  }
  // the mantel: an oak beam laid on the stones above the lintel
  wood.push(coat(grain(box([x0 - 0.5, mantelY, zf - 0.3], [x1 + 0.5, mantelY + 0.62, zf + 0.75], { c: 0.08, wear: 1 }), 'x'), 'oak-tread', R, 0.78, 0.04));
  b.add(part('rubber', mergeGeometries(stones)));
  b.add(part('wood', mergeGeometries(wood)));
  return b.build();
}

/** The firebox's opening and what stands round it (shared by the hearth and the fire). */
function firebox(o: HearthOptions): { slabTop: number; fx0: number; fx1: number; fy0: number; fy1: number; back: number; lintelH: number; lintelOver: number; mantelY: number } {
  const slabTop = o.floor + 0.55;
  const fy1 = slabTop + o.h, lintelH = 0.9;
  return { slabTop, fx0: o.x - o.w / 2, fx1: o.x + o.w / 2, fy0: slabTop, fy1, back: o.face - 1.4, lintelH, lintelOver: 0.75, mantelY: fy1 + lintelH + 0.5 };
}

/**
 * Where the fire is: the firebox's floor (middle, set back), where its light stands (out in front of the opening and
 * low, so it reaches the hearthstone, the floor and the stone above), and where the firebox's back glows.
 */
export function fireplace(o: HearthOptions): { floor: V3; light: V3; glow: V3 } {
  const f = firebox(o);
  return { floor: [o.x, f.slabTop, o.face - 0.35], light: [o.x, f.slabTop + 1.6, o.face + o.proud + 2.0], glow: [o.x, f.slabTop + 1.1, f.back + 0.32] };
}

/** How high the grate holds the logs over the firebox's floor. */
export const GRATE_Y = 0.42;

/**
 * The fire as it lies: an iron grate on two firedogs, three split logs on it and one across them, charred, their
 * undersides and cracks glowing, and a bed of embers under the grate. Origin: the firebox's floor, middle; front +z.
 * The embers and the glowing cracks are the bulb class (indicator level: a deep glow that blooms only at its heart).
 */
export function firePiece(seed = 621): Piece {
  const R = rng(seed);
  const b = piece('house-fire', { ao: false });
  const logs: BufferGeometry[] = [];
  const glow: BufferGeometry[] = [];
  const iron: BufferGeometry[] = [];
  // the grate: two firedogs (a post at the front with a knob, a bar back along the floor), bars across between them
  for (const s of [-1, 1] as const) {
    const x = s * 1.45;
    iron.push(member([x, 0, 0.95], [x, 1.0, 0.95], 0.12, 0.12, 0, 0.02));
    const knob = ellipsoid({ rx: 0.13, ry: 0.15, rz: 0.13, segs: 10 });
    transform(knob, new Matrix4().makeTranslation(x, 1.1, 0.95));
    iron.push(knob);
    iron.push(member([x, GRATE_Y - 0.05, 1.0], [x, GRATE_Y - 0.05, -0.95], 0.1, 0.12, 0, 0.02));
    for (const z of [0.85, -0.85]) iron.push(member([x - 0.18, 0, z], [x + 0.18, 0, z], 0.1, 0.08, 0, 0.02));
  }
  for (const z of [-0.6, -0.2, 0.2, 0.6]) iron.push(member([-1.6, GRATE_Y, z], [1.6, GRATE_Y, z], 0.07, 0.07, 0, 0.015));
  // the logs: two along the grate, one across them, a smaller one leaning in at the back; split, so not round
  const lay: Array<{ at: V3; yaw: number; tilt: number; r: number; len: number; flat: number }> = [
    { at: [-0.25, GRATE_Y + 0.27, 0.28], yaw: 8, tilt: 3, r: 0.27, len: 2.5, flat: 0.75 },
    { at: [0.2, GRATE_Y + 0.29, -0.42], yaw: -6, tilt: -4, r: 0.29, len: 2.4, flat: 0.8 },
    { at: [0.15, GRATE_Y + 0.78, -0.05], yaw: 72, tilt: 14, r: 0.23, len: 1.9, flat: 0.7 },
    { at: [-0.75, GRATE_Y + 0.62, -0.62], yaw: -24, tilt: 30, r: 0.18, len: 1.5, flat: 0.85 },
  ];
  for (const L of lay) {
    const place = new Matrix4().makeTranslation(L.at[0], L.at[1], L.at[2])
      .multiply(new Matrix4().makeRotationY((L.yaw * Math.PI) / 180))
      .multiply(new Matrix4().makeRotationZ((L.tilt * Math.PI) / 180))
      .multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    const g = capsule({ r: L.r, h: L.len, segs: 12 });
    transform(g, new Matrix4().makeTranslation(0, -L.len / 2, 0));
    const nz = noise3(R.int(1, 1e6));
    const turn = R.range(0, Math.PI * 2);
    const c = Math.cos(turn), s = Math.sin(turn), um = L.r * L.flat;
    const e0 = -L.len / 2 + L.r * 0.45, e1 = L.len / 2 - L.r * 0.45;
    deform(g, (x, y, z) => {
      // a split log: the bark side round and rough, one side cut flat (pushed back to `flat` of its radius); its ends
      // sawn square, not rounded
      const f = 1 + nz(x * 3, y * 1.2, z * 3) * 0.12;
      let px = x * f, pz = z * f;
      const u = px * c + pz * s;
      if (u > um) {
        px -= c * (u - um);
        pz -= s * (u - um);
      }
      return [px, Math.min(e1, Math.max(e0, y)), pz];
    });
    transform(g, place);
    logs.push(coat(grain(g, 'x'), 'soot', R, R.range(1.1, 1.8), 0.12));
    // its underside and its cracks glowing: a thinner log inside, showing below and through the char
    const e = capsule({ r: L.r * 0.82, h: L.len * 0.86, segs: 10 });
    // (down: the log's local -x is down once it is laid along x)
    transform(e, new Matrix4().makeTranslation(-L.r * 0.28, -L.len * 0.43, 0));
    transform(e, place);
    // (orange, never red: a saturated red that bright is carried to pink by the tone curve)
    const ec = houseMix('ember', 'flame', R.range(0.3, 0.6));
    colour(e, [ec[0] * 0.75, ec[1] * 0.8, ec[2] * 0.2], R, 0.2, 0);
    glow.push(finishOne(e));
  }
  // the ember bed under the grate: small lumps, glowing, hotter toward the middle
  for (let i = 0; i < 34; i++) {
    const g = ellipsoid({ rx: R.range(0.09, 0.22), ry: R.range(0.05, 0.11), rz: R.range(0.09, 0.2), segs: 8 });
    const x = R.spread(1.5), z = R.spread(0.75);
    transform(g, new Matrix4().makeTranslation(x, 0.04, z));
    const hot = Math.max(0, 1 - Math.hypot(x / 1.5, z / 0.75));
    const c = houseMix('ember', 'flame', 0.3 + hot * 0.45);
    const k = 0.4 + hot * 0.4;
    colour(g, [c[0] * k, c[1] * k * 1.1, c[2] * k * 0.2], R, 0.25, 0);
    glow.push(finishOne(g));
  }
  b.add(part('wood', mergeGeometries(logs)));
  b.add(part('metal', coat(mergeGeometries(iron), 'iron-bar', R, 0.9, 0.05)));
  b.add(...noShadow(part('bulb', mergeGeometries(glow))));
  return b.build();
}

/** Mark a bulb-class geometry's finish as an indicator (lower level, a tighter core). */
function finishOne(g: BufferGeometry): BufferGeometry {
  const s = g.getAttribute(ATTR.surf);
  if (s) {
    for (let i = 0; i < s.count; i++) s.setZ(i, 1);
    s.needsUpdate = true;
  }
  return g;
}

/**
 * One flame: three crossed cards (so it has body from any side), each a tongue narrowing to a curled tip, its light in
 * its vertex colours: white-hot low in its middle, amber out to its edges, deep orange toward the tip, nothing at its
 * rim. Drawn with a material that adds it to what is behind (materials/house.ts `flameMaterial`), so where flames
 * cross the fire is hotter. Origin at its foot; `h` tall, `w` wide. The house sways and stretches it each frame.
 */
export function flameMesh(material: Material, seed: number, h: number, w: number): Mesh {
  const R = rng(seed);
  const nu = 9, nv = 14, cards = 3;
  const lean = R.spread(0.22) * h, twist = R.range(0, Math.PI);
  const core = houseLinear('flame-core'), mid = houseLinear('flame'), tip = houseLinear('ember');
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let c = 0; c < cards; c++) {
    const a = twist + (c / cards) * Math.PI;
    const ca = Math.cos(a), sa = Math.sin(a);
    const base = pos.length / 3;
    for (let j = 0; j < nv; j++) {
      const t = j / (nv - 1);
      // wide low, narrowing to the tip; a little pinched at the very foot
      const half = (w / 2) * Math.pow(1 - t, 0.85) * Math.min(1, (t + 0.06) * 4.5);
      const cx = lean * t * t;
      // bright from just above the foot, fading up to nothing at the tip
      const along = Math.min(1, (t + 0.12) * 5) * Math.pow(1 - t, 1.25);
      for (let i = 0; i < nu; i++) {
        const u = (i / (nu - 1)) * 2 - 1;
        const across = Math.pow(Math.max(0, 1 - u * u), 1.5);
        const x = cx + u * half;
        pos.push(x * ca, t * h, x * sa);
        const k = along * across;
        const hot = Math.pow(k, 1.6);
        // amber to white-hot by heat, deepening to orange toward the tip
        const r0 = mid[0] + (core[0] - mid[0]) * hot, g0 = mid[1] + (core[1] - mid[1]) * hot, b0 = mid[2] + (core[2] - mid[2]) * hot;
        const d = Math.min(1, Math.max(0, (t - 0.45) / 0.5)) * (1 - hot);
        col.push((r0 + (tip[0] - r0) * d) * k, (g0 + (tip[1] - g0) * d) * k, (b0 + (tip[2] - b0) * d) * k);
      }
    }
    for (let j = 0; j < nv - 1; j++) {
      for (let i = 0; i < nu - 1; i++) {
        const p = base + j * nu + i;
        idx.push(p, p + 1, p + nu + 1, p, p + nu + 1, p + nu);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new Mesh(g, material);
  m.name = `house-flame-${seed}`;
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 3;
  return m;
}
