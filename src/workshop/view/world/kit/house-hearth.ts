/**
 * The living rock and the hearth set into it (WD1): the bay's north side is the shelf's own rock, boulders jammed
 * into a face; the hearth is a stone breast laid in courses, proud of the rock, with a deep sooted firebox, a lintel,
 * an oak mantel and a raised slab. The fire is its own piece so the house can make it breathe: logs, embers, and
 * flames of the one glowing class, each flame a piece of its own the house scales a little every frame.
 */
import { Matrix4, type BufferGeometry } from 'three';
import type { Piece } from '../../kit/types.ts';
import { mergeGeometries, noShadow, part, piece } from '../../kit/compose.ts';
import { deform, transform } from '../../kit/deform.ts';
import { rng, type Rng } from '../../kit/rng.ts';
import { capsule, ellipsoid } from '../../kit/solids.ts';
import { grain } from '../../kit/space.ts';
import { ATTR } from '../../kit/types.ts';
import { houseLinear, houseMix, type HouseColour } from '../palette/house.ts';
import { box, coat, colour, type V3 } from './house.ts';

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
  // a few planes the rock was split along: flatten it against them
  const cuts = Array.from({ length: R.int(2, 4) }, () => {
    const a = R.range(0, Math.PI * 2), b = R.range(-0.6, 0.6);
    return { n: [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)] as const, d: R.range(0.62, 0.85) };
  });
  const k = Math.max(rx, ry, rz);
  deform(g, (x, y, z) => {
    const f = 1 + 0.16 * n(x / k * 1.6, y / k * 1.6, z / k * 1.6) + 0.05 * m(x / k * 5, y / k * 5, z / k * 5);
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
export function rockFacePiece(o: { x0: number; x1: number; face: number; y0: number; y1: number; bulge?: number; seed?: number; name?: string; gap?: readonly [number, number] }): Piece {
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
      const rx = R.range(1.4, 2.8), ry = rh * R.range(0.55, 0.75), rz = R.range(1.4, 2.4);
      const geom = boulder(R, rx, ry, rz);
      const into = rz * R.range(0.35, 0.8) - bulge * R.range(0, 1);
      // no boulder crosses the face's ends (the hall's gable on the west)
      const cx = Math.max(o.x0 + rx * 0.9, x + rx * 0.8);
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
  /** the breast's width, how far it stands proud of the rock, its top */
  breast: number;
  proud: number;
  top: number;
  /** the raised slab in front: how deep */
  slab: number;
  seed?: number;
}

/** The hearth: stone courses round a sooted firebox, a lintel, an oak mantel, a raised slab. Front faces +z. */
export function hearthPiece(o: HearthOptions): Piece {
  const R = rng(o.seed ?? 611);
  const b = piece('house-hearth', { ao: { distance: 0.8 } });
  const stones: BufferGeometry[] = [];
  const wood: BufferGeometry[] = [];
  const x0 = o.x - o.breast / 2, x1 = o.x + o.breast / 2;
  const zb = o.face - 1.2, zf = o.face + o.proud;
  const slabTop = o.floor + 0.55;
  const fx0 = o.x - o.w / 2, fx1 = o.x + o.w / 2, fy0 = slabTop, fy1 = slabTop + o.h;
  const lintel = 0.75;
  const tones: HouseColour[] = ['stone-warm', 'stone-cool', 'stone-pale', 'stone-warm', 'stone-dark'];
  // the courses: stones of seeded lengths, each its own tone and a little proud or sunk, mortar showing between
  let y = o.floor;
  let row = 0;
  while (y < o.top - 0.05) {
    const ch = Math.min(o.top - y, R.range(0.55, 0.85));
    let x = x0 - (row % 2 ? R.range(0.3, 0.7) : 0);
    while (x < x1 - 0.05) {
      const len = Math.min(x1 - x, R.range(0.9, 1.9));
      const xa = Math.max(x0, x) + 0.04, xb = Math.min(x1, x + len) - 0.04;
      x += len;
      if (xb - xa < 0.25) continue;
      const ya = y + 0.04, yb = y + ch - 0.04;
      // not in the firebox nor where the lintel goes
      const inOpening = xb > fx0 - 0.02 && xa < fx1 + 0.02 && ya < fy1 + lintel && yb > o.floor + 0.6;
      if (inOpening) {
        // split the stone round the opening
        const parts: Array<[number, number]> = [];
        if (xa < fx0 - 0.1) parts.push([xa, fx0 - 0.04]);
        if (xb > fx1 + 0.1) parts.push([fx1 + 0.04, xb]);
        for (const [pa, pb] of parts) if (pb - pa > 0.2) stones.push(stone(pa, ya, pb, yb));
        continue;
      }
      stones.push(stone(xa, ya, xb, yb));
    }
    y += ch;
    row++;
  }
  function stone(xa: number, ya: number, xb: number, yb: number): BufferGeometry {
    const proud = R.range(-0.04, 0.08);
    const g = grain(box([xa, ya, zb], [xb, yb, zf + proud], { c: R.range(0.06, 0.12), wear: 0.95 }), 'x');
    // knock the face about a little: a dressed stone is never flat
    const nz = noise3(R.int(1, 1e6));
    deform(g, (px, py, pz) => [px, py, pz > zf - 0.2 ? pz + nz(px * 2.2, py * 2.2, 0.5) * 0.05 : pz]);
    return coat(g, R.pick(tones), R, R.range(0.72, 1.02), 0.08);
  }
  // the mortar behind the stones (seen in the joints)
  stones.push(coat(box([x0 - 0.02, o.floor, zb], [x1 + 0.02, o.top, zf - 0.08], { c: 0.02 }), 'mortar', R, 0.9, 0.04));
  // the lintel: one long stone over the opening
  stones.push(coat(grain(box([fx0 - 0.6, fy1, zb + 0.3], [fx1 + 0.6, fy1 + lintel, zf + 0.12], { c: 0.1, wear: 1 }), 'x'), 'stone-pale', R, 0.92, 0.05));
  // the firebox: sooted back, sides and a cheek either side, and its floor
  const back = o.face - 1.4;
  stones.push(coat(box([fx0, fy0, back - 0.3], [fx1, fy1 + 0.2, back], { c: 0.04 }), 'soot', R, 1, 0.1));
  for (const s of [-1, 1] as const) {
    const xs = s < 0 ? fx0 : fx1;
    stones.push(coat(box([xs + (s < 0 ? -0.3 : 0), fy0, back], [xs + (s < 0 ? 0 : 0.3), fy1 + 0.2, zf - 0.05], { c: 0.04 }), 'soot', R, 1.25, 0.1));
  }
  stones.push(coat(box([fx0, fy1 - 0.05, back], [fx1, fy1 + 0.25, zf - 0.1], { c: 0.03 }), 'soot', R, 0.9, 0.08));
  stones.push(coat(box([fx0, o.floor, back], [fx1, fy0, zf], { c: 0.03 }), 'soot', R, 1.5, 0.1));
  // the slab: a raised stone in front, the full width of the breast
  stones.push(coat(grain(box([x0 - 0.4, o.floor, zf - 0.2], [x1 + 0.4, slabTop, zf + o.slab], { c: 0.08, wear: 1 }), 'x'), 'stone-cool', R, 0.85, 0.05));
  // the mantel: an oak beam on the stones above the lintel
  const my = fy1 + lintel + 0.6;
  wood.push(coat(grain(box([x0 - 0.5, my, zf - 0.3], [x1 + 0.5, my + 0.62, zf + 0.75], { c: 0.08, wear: 1 }), 'x'), 'oak-tread', R, 0.78, 0.04));
  b.add(part('rubber', mergeGeometries(stones)));
  b.add(part('wood', mergeGeometries(wood)));
  return b.build();
}

/** Where the fire's light sits and the firebox's floor, for the house to place the fire and its light. */
export function fireplace(o: HearthOptions): { floor: V3; light: V3 } {
  const slabTop = o.floor + 0.55;
  return { floor: [o.x, slabTop, o.face - 0.5], light: [o.x, slabTop + 1.3, o.face + 0.6] };
}

/** The logs and the bed of embers. Origin: the firebox's floor, middle. Embers glow (the bulb class, low). */
export function logsPiece(seed = 621): Piece {
  const R = rng(seed);
  const b = piece('house-fire-logs', { ao: false });
  const logs: BufferGeometry[] = [];
  const glow: BufferGeometry[] = [];
  const lay: Array<{ at: V3; yaw: number; tilt: number; r: number; len: number }> = [
    { at: [-0.9, 0.25, 0.1], yaw: 14, tilt: 6, r: 0.26, len: 2.4 },
    { at: [0.8, 0.25, -0.1], yaw: -18, tilt: -5, r: 0.28, len: 2.3 },
    { at: [0, 0.7, 0.05], yaw: 80, tilt: 24, r: 0.22, len: 2.0 },
    { at: [0.1, 0.22, 0.55], yaw: 96, tilt: 0, r: 0.2, len: 1.6 },
  ];
  for (const L of lay) {
    const g = capsule({ r: L.r, h: L.len, segs: 10 });
    transform(g, new Matrix4().makeTranslation(0, -L.len / 2, 0));
    const nz = noise3(R.int(1, 1e6));
    deform(g, (x, y, z) => {
      const f = 1 + nz(x * 3, y * 1.2, z * 3) * 0.12;
      return [x * f, y, z * f];
    });
    const m = new Matrix4().makeTranslation(L.at[0], L.at[1], L.at[2])
      .multiply(new Matrix4().makeRotationY((L.yaw * Math.PI) / 180))
      .multiply(new Matrix4().makeRotationX((L.tilt * Math.PI) / 180))
      .multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    transform(g, m);
    // charred: dark, with the ends and the underside glowing (the embers are separate)
    logs.push(coat(grain(g, 'x'), 'soot', R, R.range(1.6, 2.6), 0.1));
  }
  // the ember bed: small lumps, glowing
  for (let i = 0; i < 26; i++) {
    const g = ellipsoid({ rx: R.range(0.09, 0.2), ry: R.range(0.05, 0.1), rz: R.range(0.09, 0.2), segs: 8 });
    transform(g, new Matrix4().makeTranslation(R.spread(1.5), 0, R.spread(0.7)));
    const c = houseMix('ember', 'flame', R.range(0, 0.5));
    colour(g, [c[0] * 0.55, c[1] * 0.5, c[2] * 0.5], R, 0.25, 0);
    glow.push(finishOne(g));
  }
  b.add(part('wood', mergeGeometries(logs)));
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
 * One flame: a tongue narrowing to a tip, curling a little. Origin at its foot; `h` tall. It glows (the bulb class),
 * hot at the core. The house scales and sways it each frame.
 */
export function flamePiece(seed: number, h: number, w: number): Piece {
  const R = rng(seed);
  const b = piece(`house-flame-${seed}`, { ao: false });
  const g = ellipsoid({ rx: w / 2, ry: h / 2, rz: w / 2.6, segs: 14 });
  const lean = R.spread(0.25) * h;
  deform(g, (x, y, z) => {
    const t = Math.min(1, Math.max(0, y / h));
    const k = Math.pow(1 - t, 0.9) * (0.6 + 0.8 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5));
    return [x * k + lean * t * t, y, z * k];
  });
  const core = houseLinear('flame-core'), edge = houseLinear('flame');
  const col = g.getAttribute(ATTR.color);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, pos.getY(i) / h));
    const k = 1 - Math.pow(t, 0.7);
    for (let c = 0; c < 3; c++) col.setComponent(i, c, (edge[c]! + (core[c]! - edge[c]!) * k * 0.8) * (0.55 + 0.45 * (1 - t)));
  }
  col.needsUpdate = true;
  b.add(...noShadow(part('bulb', g)));
  return b.build();
}
