/**
 * The plants (furniture): a tall one in a terracotta pot, a broad-leaved one low and wide, a trailing one on a
 * stand with its vines down to the floor. Leaves vary with the seed; the pots are clay, the soil dark.
 */
import { Matrix4, Vector3 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng, type Rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import type { PieceBuilder } from '../../kit/compose.ts';
import { tp, leafBlade, colourBy, rgbOf, mixRgb, tintThing, wear, ramp } from '../kit/things.ts';
import { ellipsoid } from '../../kit/solids.ts';
import { begin, stand, turned, tube, curveTube, Tm, m } from './shared.ts';

/** A clay pot with a rolled rim, its soil, on a saucer. Glazed or bare terracotta. */
function pot(b: PieceBuilder, r: number, h: number, seed: number, glazed: boolean): void {
  const R = rng(seed + 900);
  const ph = R.range(0, 6.3);
  // the wall's radius at a height, and rings up it where the glaze's dipped line falls (so the line lands on vertices
  // rather than spreading into a gradient down the whole wall)
  const wall = (y: number): number => r * 0.72 + (r - r * 0.72) * (y / (h - 0.04));
  const rings: Array<[number, number]> = glazed ? [0.024, 0.03, 0.036, 0.042, 0.05, 0.06].map((y) => [wall(y), y]) : [];
  const body = turned([[0, 0], [r * 0.72, 0, { fillet: 0.01 }], ...rings, [r, h - 0.04], [r + 0.012, h - 0.035, { fillet: 0.006 }], [r + 0.014, h, { fillet: 0.008 }], [r - 0.012, h, { fillet: 0.004 }], [r - 0.014, h - 0.03], [0, h - 0.03]], { segs: 24 });
  if (glazed) {
    // dipped: the glaze stops short of the foot in a line that wavers a little, darker just above it where it ran
    const edge = (x: number, z: number): number => m(0.033 + 0.004 * Math.sin(Math.atan2(z, x) * 3 + ph) + 0.002 * Math.sin(Math.atan2(z, x) * 7 + ph * 2));
    const s = body.getAttribute('surf');
    const pos = body.getAttribute('position');
    for (let i = 0; i < s.count; i++) s.setZ(i, pos.getY(i) > edge(pos.getX(i), pos.getZ(i)) ? 1 : 0);
    const deep = mixRgb(rgbOf('glaze-teal'), rgbOf('ink'), 0.25);
    colourBy(body, (x, y, z) => (y > edge(x, z) ? (y < edge(x, z) + m(0.012) ? deep : rgbOf('glaze-teal')) : rgbOf('terracotta')));
    b.add(tp('clay', body));
  } else {
    // bare terracotta, darker at the foot where the saucer's water sits
    tintThing(body, 'terracotta', { seed, jitter: 0.05 });
    wear(body, 'soil', (_x, y) => 0.25 * (1 - ramp(m(0.0), m(0.04), y)));
    b.add(tp('clay', body));
  }
  b.add(tp('clay', turned([[0, 0], [r * 0.85, 0, { fillet: 0.004 }], [r * 0.92, 0.022, { fillet: 0.004 }], [r * 0.86, 0.022], [0, 0.012]], { segs: 24 }), 'terracotta', { seed: seed + 1, shade: 0.9 }));
  b.add(tp('clay', transform(turned([[0, 0], [r - 0.015, 0, { sharp: true }], [r - 0.015, 0.01], [0, 0.016]], { segs: 24, band: 0 }), Tm(0, h - 0.05, 0)), 'soil', { seed: seed + 2 }));
  // on the soil: a few bits of bark mulch and a pebble
  for (let k = 0; k < 5; k++) {
    const a = R.range(0, 6.3), d = R.range(0.02, r - 0.03);
    const big = k === 0;
    b.small(tp(big ? 'clay' : 'wood', transform(ellipsoid({ rx: m(big ? 0.012 : 0.01), ry: m(big ? 0.007 : 0.003), rz: m(big ? 0.01 : 0.006), segs: 6 }), chain(Tm(Math.cos(a) * d, h - 0.037, Math.sin(a) * d), new Matrix4().makeRotationY(R.range(0, 3)))), big ? 'ash' : 'bark', { seed: seed + 3 + k, shade: big ? 0.8 : 1.3 }));
  }
}

/** One leaf on its stalk, from `at` toward `dir`, tinted between two greens by its age. */
function leaf(b: PieceBuilder, R: Rng, at: Vector3, yaw: number, pitch: number, len: number, width: number, shape: 'oval' | 'heart' | 'lance', droop: number, stalk = 0, res: readonly [number, number] = [8, 4]): void {
  const g = leafBlade({ len: m(len), width: m(width), shape, droop, fold: R.range(0.15, 0.45), twist: R.spread(0.4), nu: res[0], nv: res[1] });
  const young = R(), base = mixRgb(rgbOf('leaf-dark'), rgbOf('leaf'), young), tip = mixRgb(base, rgbOf('leaf-light'), 0.35);
  colourBy(g, (x) => mixRgb(base, tip, Math.min(1, Math.max(0, x / m(len)))));
  const M = chain(Tm(at.x, at.y, at.z), new Matrix4().makeRotationY(yaw), new Matrix4().makeRotationZ(pitch), Tm(stalk, 0, 0));
  b.add(tp('leaf', transform(g, M)));
}

/** A tall plant: a woody stem, a few branches, broad leaves up its height (a fiddle-leaf sort), in a big pot. */
export function plantTall(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('plantTall', seed, 0.15);
  const potR = 0.17, potH = 0.34;
  pot(b, potR, potH, seed, false);
  const H = 1.5;
  const trunk: Array<[number, number, number]> = [[0, potH - 0.05, 0], [R.spread(0.03), 0.7, R.spread(0.03)], [R.spread(0.06), 1.1, R.spread(0.06)], [R.spread(0.08), H - 0.15, R.spread(0.08)]];
  b.add(tp('wood', curveTube(trunk, 0.014, { segs: 6, n: 16, step: m(0.08), taper: (t) => 1 - t * 0.5 }), 'bark', { seed: seed + 1 }));
  // leaves along the upper stem and two branches, each fanned round
  const along = (t: number): Vector3 => {
    const k = Math.min(trunk.length - 2, Math.floor(t * (trunk.length - 1)));
    const f = t * (trunk.length - 1) - k;
    const a = trunk[k]!, c = trunk[k + 1]!;
    return new Vector3(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f);
  };
  const n = 22 + R.int(0, 6);
  for (let i = 0; i < n; i++) {
    const t = 0.35 + (i / n) * 0.65;
    const p = along(t);
    const yaw = i * 2.4 + R.spread(0.3);
    const len = 0.26 + R.range(0, 0.1) - (t > 0.9 ? 0.08 : 0);
    leaf(b, R, p, yaw, 0.6 - t * 0.5 + R.spread(0.2), len, len * 0.7, 'heart', 0.5 + R.range(0, 0.5), 0.02, [6, 3]);
  }
  return stand(b);
}

/** A broad-leaved plant: big split leaves on long stalks, arching out of a wide glazed pot. */
export function plantBroad(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('plantBroad', seed, 0.15);
  const potR = 0.2, potH = 0.28;
  pot(b, potR, potH, seed, true);
  const n = 9 + R.int(0, 3);
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + R.spread(0.4);
    const rise = R.range(0.25, 0.6);
    const out = R.range(0.2, 0.4);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const base = new Vector3(c * 0.03, potH - 0.04, -s * 0.03);
    const tip = new Vector3(c * out, potH + rise, -s * out);
    const mid = base.clone().lerp(tip, 0.5).add(new Vector3(0, 0.12, 0));
    b.add(tp('leaf', curveTube([[base.x, base.y, base.z], [mid.x, mid.y, mid.z], [tip.x, tip.y, tip.z]], 0.006, { segs: 5, n: 10, step: m(0.05), taper: (t) => 1 - t * 0.4 }), 'leaf', { seed: seed + i }));
    const len = R.range(0.32, 0.45);
    leaf(b, R, tip, yaw, 0.3 + R.spread(0.3), len, len * 0.85, 'heart', 0.9 + R.range(0, 0.4), 0, [6, 3]);
  }
  return stand(b);
}

/** A trailing plant: a pot on a turned stand, its vines spilling over and down to the floor. */
export function plantTrailing(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('plantTrailing', seed, 0.12);
  const standH = 0.55, potR = 0.12, potH = 0.18;
  // the stand: a small round top on three legs
  b.add(tp('wood', transform(turned([[0, 0], [0.15, 0, { fillet: 0.005 }], [0.15, 0.022, { fillet: 0.008 }], [0, 0.022]], { segs: 28 }), Tm(0, standH - 0.022, 0)), 'oak', { seed: seed + 1 }));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    b.add(tp('wood', tube([[Math.cos(a) * 0.1, standH - 0.02, Math.sin(a) * 0.1], [Math.cos(a) * 0.15, 0.01, Math.sin(a) * 0.15]], 0.012, { ends: 'round' }), 'oak', { seed: seed + 2 + k }));
  }
  const pb: PieceBuilder = b;
  const before = pb.parts.length;
  pot(b, potR, potH, seed + 5, true);
  for (const q of pb.parts.slice(before)) q.geometry = transform(q.geometry, Tm(0, standH, 0));
  // a mound of leaves on the pot, and vines hanging over its rim
  const top = standH + potH - 0.03;
  for (let i = 0; i < 14; i++) {
    const yaw = R.range(0, Math.PI * 2);
    const r = R.range(0, potR * 0.8);
    leaf(b, R, new Vector3(Math.cos(yaw) * r, top + R.range(0.0, 0.05), -Math.sin(yaw) * r), yaw, R.range(0.2, 0.9), 0.08, 0.065, 'heart', 0.5, 0, [5, 2]);
  }
  const vines = 6 + R.int(0, 2);
  for (let v = 0; v < vines; v++) {
    const yaw = (v / vines) * Math.PI * 2 + R.spread(0.3);
    const c = Math.cos(yaw), s = -Math.sin(yaw);
    const len = R.range(0.35, standH + 0.1);
    const pts: Array<[number, number, number]> = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const out = potR + 0.02 + t * 0.12 + Math.sin(t * 5 + v) * 0.02;
      const y = top + 0.01 - (t < 0.15 ? -t * 0.1 : (t - 0.15) * len);
      pts.push([c * out, Math.max(0.015, y), s * out]);
    }
    b.add(tp('leaf', curveTube(pts, 0.0028, { segs: 4, n: 12 }), 'leaf-dark', { seed: seed + 10 + v }));
    for (let k = 1; k < 8; k++) {
      const p = pts[k]!;
      leaf(b, R, new Vector3(p[0], p[1], p[2]), yaw + R.spread(1.2), R.range(-0.6, 0.4), 0.06 + R.range(0, 0.02), 0.05, 'heart', 0.4, 0, [5, 2]);
    }
  }
  return stand(b);
}
