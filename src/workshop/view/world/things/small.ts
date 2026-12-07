/**
 * The small things: his books, his camera, his mug (named 2026-11-25 and 2026-11-30); the game controller, the
 * television and the laptop he offered for the Relaxation Area with "perhaps" (2026-11-30); the tripod that goes
 * with the camera. Nothing is known of them beyond the noun, so they are drawn generic: no make, no word on a
 * spine, nothing on a screen, a plain mug.
 */
import { Matrix4 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { tp, finishAll, colourBy, rgbOf, mixRgb } from '../kit/things.ts';
import { begin, stand, box, cbox, rbox, extrudeM, turned, tube, curveTube, Tm, m, DEG, pillow } from './shared.ts';

/**
 * The books: a long row of matching spines in two bindings (a run of one edition, the later volumes in the other),
 * no word on any; the last three leaning back against the row. Heights and a spine or two pulled forward vary with the seed.
 */
export function books(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('books', seed, 0.1);
  const bindings = [
    { cloth: 'wool-blue' as const, band: 'brass' as const },
    { cloth: 'leather' as const, band: 'brass' as const },
  ];
  let x = 0;
  const n = 20 + R.int(0, 3);
  const split = Math.round(n * R.range(0.45, 0.6));
  // the last three lean back together against the last upright: each on its bottom edge, the first one's top corner
  // on the upright's face, the next two face to face on it (all at one angle, so the faces meet)
  const lean = (13 + R.range(0, 3)) * DEG;
  let px = 0;
  for (let i = 0; i < n; i++) {
    const bind = bindings[i < split ? 0 : 1]!;
    const h = (i < split ? 0.198 : 0.205) + R.spread(0.003);
    const d = (i < split ? 0.13 : 0.135) + R.spread(0.002);
    const t = 0.028 + R.range(0, 0.016);
    const leanBook = i >= n - 3;
    const pull = R() < 0.12 ? R.range(0.005, 0.02) : 0;
    const parts = [];
    // the boards (covers): a little proud of the text block all round
    parts.push(tp('leather', cbox(-t / 2, 0, -d / 2, t / 2, h, d / 2, 0.002), bind.cloth, { seed: seed + i, jitter: 0.06, warm: 0.03 }));
    // the text block: paper, set in from the boards at top, front and bottom
    parts.push(tp('paper', cbox(-t / 2 + 0.002, 0.003, -d / 2 - 0.0005, t / 2 - 0.002, h - 0.003, d / 2 - 0.004, 0.001), 'paper', { seed: seed + 100 + i, shade: 0.92 }));
    // the spine: rounded, with two raised bands (no title, no number)
    const spine = transform(box(0, 0, 0, t + 0.001, h - 0.002, 0.008, 0.003), Tm(0, 0.001, d / 2 - 0.002));
    parts.push(tp('leather', spine, bind.cloth, { seed: seed + i, jitter: 0.06, warm: 0.03 }));
    if (b.detail === 'high')
      for (const yb of [0.035, h - 0.04]) parts.push(tp('brass', cbox(-t / 2 + 0.002, yb, d / 2 + 0.0018, t / 2 - 0.002, yb + 0.004, d / 2 + 0.0026, 0.0005), bind.band, { seed: seed + 200 + i, shade: 0.8 }));
    if (leanBook && i === n - 3) px = x + h * Math.sin(lean);
    const place = leanBook ? chain(Tm(px, 0, 0), new Matrix4().makeRotationZ(lean), Tm(t / 2, 0, 0)) : Tm(x + t / 2, 0, pull);
    for (const q of parts) b.add({ ...q, geometry: transform(q.geometry, place) });
    if (leanBook) px += t / Math.cos(lean);
    else x += t + 0.0015;
  }
  return stand(b);
}

/** The camera: an interchangeable-lens body of no make, a lens on it, its strap curled beside it. */
export function camera(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('camera', seed, 0.06);
  const W = 0.13, H = 0.09, D = 0.06;
  // the body: a rounded block, the grip swelling on the right, the finder's hump on top
  b.add(tp('lacquer', finishAll(rbox(0, 0, 0, W, H * 0.78, D * 0.75, 0.012), 0.2), 'piano-black', { seed: seed + 1, shade: 1.6 }));
  b.add(tp('leather', rbox(-0.002, 0.008, 0.0005, W - 0.012, H * 0.56, D * 0.75 + 0.002, 0.008), 'leather-dark', { seed: seed + 2, shade: 0.8 }));
  b.add(tp('leather', transform(pillow({ w: 0.035, h: 0.07, d: 0.065, box: 0.5, waist: 0, seed: seed + 3 }), Tm(W / 2 - 0.022, 0.0, 0.008)), 'leather-dark', { seed: seed + 4, shade: 0.7 }));
  b.add(tp('lacquer', finishAll(rbox(0, H * 0.7, -0.004, 0.05, 0.026, 0.045, 0.01), 0.2), 'piano-black', { seed: seed + 5, shade: 1.6 }));
  // the top plate: two dials and a shutter button, bare metal
  b.add(tp('metal', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.012, 0.009, { fillet: 0.002 }], [0, 0.009]], { segs: 14 }), Tm(-0.04, H * 0.78, 0)), 'steel', { seed: seed + 6 }));
  b.add(tp('metal', transform(turned([[0, 0], [0.011, 0, { sharp: true }], [0.011, 0.008, { fillet: 0.002 }], [0, 0.008]], { segs: 14 }), Tm(0.038, H * 0.78, -0.004)), 'steel', { seed: seed + 7 }));
  b.add(tp('metal', transform(turned([[0, 0], [0.005, 0, { sharp: true }], [0.005, 0.005, { fillet: 0.002 }], [0, 0.006]], { segs: 10 }), Tm(0.05, H * 0.78, 0.018)), 'steel', { seed: seed + 8, shade: 1.2 }));
  // the lens: a mount ring, a barrel with a ribbed focus ring, the front glass dark
  const lens = turned([
    [0, 0], [0.03, 0, { sharp: true }], [0.03, 0.006], [0.028, 0.008], [0.028, 0.02], [0.03, 0.022, { fillet: 0.002 }], [0.03, 0.045, { fillet: 0.002 }], [0.028, 0.048], [0.027, 0.07], [0.029, 0.072, { fillet: 0.002 }], [0.029, 0.078], [0.022, 0.078], [0, 0.074],
  ], { segs: 24 });
  b.add(tp('rubber', transform(lens, chain(Tm(-0.008, 0.036, D * 0.375), new Matrix4().makeRotationX(Math.PI / 2))), 'ink', { seed: seed + 9, shade: 1.2 }));
  b.add(tp('metal', transform(turned([[0.029, 0], [0.031, 0, { sharp: true }], [0.031, 0.004], [0.029, 0.004]], { segs: 24, caps: false }), chain(Tm(-0.008, 0.036, D * 0.375 + 0.001), new Matrix4().makeRotationX(Math.PI / 2))), 'steel', { seed: seed + 10 }));
  b.add(tp('glass', transform(turned([[0, 0], [0.022, 0, { sharp: true }], [0.021, 0.002], [0, 0.006]], { segs: 20, band: 0 }), chain(Tm(-0.008, 0.036, D * 0.375 + 0.074), new Matrix4().makeRotationX(Math.PI / 2))), 'ink', { seed: seed + 11 }));
  // strap lugs and the strap, lying in a loose curl
  const s0: [number, number, number] = [-W / 2, H * 0.6, 0], s1: [number, number, number] = [W / 2, H * 0.6, 0];
  const sw = R.spread(0.02);
  b.add(tp('leather', curveTube([s0, [-W / 2 - 0.04, 0.03, 0.02], [-0.06, 0.006, 0.1 + sw], [0.06, 0.006, 0.11], [W / 2 + 0.045, 0.02, 0.03], s1], 0.004, { segs: 4, n: 40 }), 'leather-dark', { seed: seed + 12 }));
  return stand(b);
}

/** The mug: plain glazed stoneware, a little uneven, the glaze stopping short of the foot. */
export function mug(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('mug', seed, 0.05);
  const r = 0.043 + R.spread(0.002), h = 0.095;
  const body = turned([[0, 0.006], [r - 0.006, 0.002], [r - 0.003, 0, { fillet: 0.003 }], [r, 0.012, { fillet: 0.004 }], [r + 0.002, h - 0.01], [r + 0.0015, h, { fillet: 0.002 }], [r - 0.004, h, { fillet: 0.002 }], [r - 0.004, 0.012, { fillet: 0.006 }], [0, 0.01]], { segs: 28 });
  // glaze above the foot, bare clay at the foot
  const foot = m(0.012);
  const s = body.getAttribute('surf');
  const pos = body.getAttribute('position');
  for (let i = 0; i < s.count; i++) s.setZ(i, pos.getY(i) > foot ? 1 : 0);
  // the glaze thins to the clay at the rim's edge
  const thin = mixRgb(rgbOf('terracotta'), rgbOf('glaze-cream'), 0.7);
  colourBy(body, (_x, y) => (y > foot ? (y > m(h - 0.0015) ? thin : rgbOf('glaze-cream')) : mixRgb(rgbOf('terracotta'), rgbOf('glaze-cream'), 0.55)));
  b.add(tp('clay', body));
  // a small chip out of the rim, bare clay showing (away from the handle, where it was knocked on a tap)
  const ca = 2.4 + R.spread(0.4);
  b.small(tp('clay', transform(rbox(0, 0, 0, 0.0065, 0.0022, 0.0045, 0.0008), chain(Tm(Math.cos(ca) * (r - 0.001), h - 0.0016, Math.sin(ca) * (r - 0.001)), new Matrix4().makeRotationY(-ca))), 'terracotta', { seed: seed + 3, toward: ['glaze-cream', 0.6] }));
  // the handle
  b.add(tp('clay', finishAll(curveTube([[r - 0.002, 0.075, 0], [r + 0.03, 0.074, 0], [r + 0.034, 0.045, 0], [r + 0.02, 0.025, 0], [r - 0.002, 0.024, 0]], 0.0065, { segs: 8, n: 20 }), 1), 'glaze-cream', { seed: seed + 1 }));
  // the drink: dark, a little below the rim
  b.add(tp('clay', finishAll(transform(turned([[0, 0], [r - 0.0035, 0, { sharp: true }], [r - 0.0035, 0.002], [0, 0.002]], { segs: 28, band: 0 }), Tm(0, h - 0.02, 0)), 1), 'leather-dark', { seed: seed + 2, shade: 0.5 }));
  return stand(b);
}

/** A game controller of no make: two grips, two sticks, a cross pad, four plain buttons (nothing lettered). */
export function gameController(seed = 1): Piece {
  const b = begin('gameController', seed, 0.04);
  const body = pillow({ w: 0.15, h: 0.04, d: 0.065, box: 0.55, waist: 0.02, seed });
  b.add(tp('lacquer', finishAll(body, 0.3), 'wool-blue', { seed: seed + 1, shade: 0.8 }));
  for (const s of [-1, 1]) {
    // the grips, swept toward the holder (+z, the front) and down; the shoulder buttons on the far edge (-z)
    const grip = pillow({ w: 0.045, h: 0.045, d: 0.08, box: 0.7, waist: 0, seed: seed + 2 + s });
    b.add(tp('lacquer', finishAll(transform(grip, chain(Tm(s * 0.055, -0.006, 0.025), new Matrix4().makeRotationY(s * 0.4), new Matrix4().makeRotationX(0.35))), 0.3), 'wool-blue', { seed: seed + 3, shade: 0.8 }));
    // shoulder buttons
    b.add(tp('rubber', rbox(s * 0.048, 0.026, -0.03, 0.035, 0.012, 0.012, 0.005), 'ink', { seed: seed + 4 + s }));
  }
  // the sticks: a post and a dished cap
  for (const [x, z] of [[-0.03, -0.012], [0.02, 0.012]] as const) {
    b.add(tp('rubber', transform(turned([[0, 0], [0.006, 0, { sharp: true }], [0.006, 0.01], [0.012, 0.012, { fillet: 0.003 }], [0.011, 0.016, { fillet: 0.002 }], [0, 0.0145]], { segs: 14 }), Tm(x, 0.034, z)), 'ink', { seed: seed + 6 }));
  }
  // the cross pad and four plain buttons
  b.add(tp('rubber', cbox(-0.06, 0.036, -0.003, -0.04, 0.041, 0.003, 0.001), 'ink', { seed: seed + 7 }));
  b.add(tp('rubber', cbox(-0.053, 0.036, -0.01, -0.047, 0.041, 0.01, 0.001), 'ink', { seed: seed + 7 }));
  for (const [x, z] of [[0.05, -0.002], [0.062, -0.014], [0.038, -0.014], [0.05, -0.026]] as const)
    b.add(tp('lacquer', finishAll(transform(turned([[0, 0], [0.0045, 0, { sharp: true }], [0.0045, 0.003, { fillet: 0.0015 }], [0, 0.004]], { segs: 10 }), Tm(x, 0.036, z + 0.012)), 0.9), 'ivory', { seed: seed + 8, shade: 0.85 }));
  return stand(b);
}

/** The television: a dark panel on two feet, its screen dark glass, a thin bezel, a cable down the back. */
export function television(seed = 1): Piece {
  const b = begin('television', seed, 0.15);
  const W = 1.23, H = 0.71, foot = 0.08;
  b.add(tp('lacquer', finishAll(rbox(0, foot, -0.015, W, H, 0.03, 0.006), 0.4), 'piano-black', { seed: seed + 1, shade: 1.5 }));
  // the back: a deeper box behind the lower half
  b.add(tp('lacquer', finishAll(rbox(0, foot + 0.08, -0.065, W * 0.7, H * 0.55, 0.07, 0.03), 0.2), 'piano-black', { seed: seed + 2, shade: 1.4 }));
  // the screen: dark glass, nothing on it
  b.add(tp('glass', cbox(-W / 2 + 0.012, foot + 0.014, 0.0, W / 2 - 0.012, foot + H - 0.012, 0.002, 0.001), 'screen-dark', { seed: seed + 3 }));
  // the bezel's chin under the glass: a matte strip a little proud of the gloss
  b.small(tp('rubber', cbox(-W / 2 + 0.02, foot + 0.003, 0.0, W / 2 - 0.02, foot + 0.011, 0.0025, 0.001), 'ink', { seed: seed + 10, shade: 1.25 }));
  // two feet, splayed
  for (const s of [-1, 1]) {
    // a foot near each end: a splayed upright into the panel's bottom edge, on a flat bar
    const x0 = s * (W / 2 - 0.14);
    const upright = extrudeM([[-0.015, 0], [0.015, 0], [0.012, foot + 0.04], [-0.012, foot + 0.04]], 0.02, { radius: 0.004, bevel: 0.003 });
    b.add(tp('metal', transform(upright, chain(Tm(x0, 0, -0.02), new Matrix4().makeRotationZ(s * -0.25))), 'ink', { seed: seed + 4 + s, shade: 1.5 }));
    b.add(tp('metal', rbox(x0 + s * 0.012, 0, -0.01, 0.07, 0.01, 0.22, 0.004), 'ink', { seed: seed + 6 + s, shade: 1.5 }));
  }
  // the power cable from the back down to the floor
  b.add(tp('rubber', curveTube([[0.25, foot + 0.12, -0.1], [0.27, 0.06, -0.12], [0.3, 0.008, -0.2], [0.45, 0.006, -0.28]], 0.004, { segs: 6 }), 'ink', { seed: seed + 9 }));
  // its plug's strain relief where it leaves the back
  b.small(tp('rubber', transform(turned([[0, 0], [0.008, 0, { fillet: 0.002 }], [0.006, 0.025], [0, 0.026]], { segs: 8 }), chain(Tm(0.25, foot + 0.122, -0.1), new Matrix4().makeRotationX(Math.PI * 0.55))), 'ink', { seed: seed + 11, shade: 1.2 }));
  return stand(b);
}

/** The laptop: open at a comfortable angle, its screen dark glass, its keys plain. */
export function laptop(seed = 1): Piece {
  const b = begin('laptop', seed, 0.05);
  const W = 0.32, D = 0.22, t = 0.012;
  b.add(tp('metal', rbox(0, 0, 0, W, t, D, 0.006, { rPlan: 0.012 }), 'steel', { seed: seed + 1, shade: 0.75 }));
  // the deck: keys in rows, a trackpad, all plain
  const kw = (W - 0.04) / 14;
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 14; c++) {
      if (r === 4 && c > 3 && c < 10) continue;
      b.small(tp('rubber', cbox(-W / 2 + 0.02 + c * kw + 0.001, t, -D / 2 + 0.03 + r * kw, -W / 2 + 0.02 + (c + 1) * kw - 0.001, t + 0.0015, -D / 2 + 0.03 + (r + 1) * kw - 0.002, 0.0006), 'ink', { seed: seed + 2, shade: 1.3 }));
    }
  b.add(tp('rubber', cbox(-W / 2 + 0.02 + 4 * kw, t, -D / 2 + 0.03 + 4 * kw, -W / 2 + 0.02 + 10 * kw, t + 0.0015, -D / 2 + 0.03 + 5 * kw - 0.002, 0.0006), 'ink', { seed: seed + 3, shade: 1.3 }));
  b.add(tp('metal', cbox(-0.055, t, D / 2 - 0.075, 0.055, t + 0.0006, D / 2 - 0.015, 0.0004), 'steel', { seed: seed + 4, shade: 0.65 }));
  // the lid, open about 110 degrees, hinged at the back edge; its screen dark glass
  const lid = [
    tp('metal', rbox(0, 0, -0.004, W, D, 0.008, 0.004, { rPlan: 0.012 }), 'steel', { seed: seed + 5, shade: 0.75 }),
    tp('glass', cbox(-W / 2 + 0.012, 0.012, 0.0, W / 2 - 0.012, D - 0.02, 0.0012, 0.0005), 'screen-dark', { seed: seed + 6 }),
    // the bezel: a black rubber frame round the glass, a hair proud of it; the camera's dark dot at its top
    tp('rubber', cbox(-W / 2 + 0.006, 0.006, -0.0002, W / 2 - 0.006, D - 0.007, 0.001, 0.0004), 'ink', { seed: seed + 7, shade: 1.1 }),
    tp('glass', transform(turned([[0, 0], [0.0018, 0, { sharp: true }], [0.0018, 0.0006], [0, 0.0006]], { segs: 8 }), chain(Tm(0, D - 0.0135, 0.0008), new Matrix4().makeRotationX(Math.PI / 2))), 'screen-dark', { seed: seed + 8 }),
  ];
  // the hinge's barrel along the back edge, between the base and the lid
  b.add(tp('metal', tube([[-W / 2 + 0.04, t * 0.65, -D / 2 + 0.006], [W / 2 - 0.04, t * 0.65, -D / 2 + 0.006]], 0.0055, { segs: 8, ends: 'round' }), 'steel', { seed: seed + 9, shade: 0.6 }));
  const open = chain(Tm(0, t, -D / 2 + 0.004), new Matrix4().makeRotationX(-20 * DEG));
  for (const q of lid) b.add({ ...q, geometry: transform(q.geometry, open) });
  return stand(b);
}

/** The tripod: three legs in two sections, a centre column, a plain head (the camera is its own thing). */
export function tripod(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('tripod', seed, 0.12);
  const top = 1.32, spread = 0.36;
  b.add(tp('metal', transform(turned([[0, 0], [0.04, 0, { fillet: 0.01 }], [0.035, 0.05, { fillet: 0.01 }], [0, 0.05]], { segs: 16 }), Tm(0, top - 0.04, 0)), 'ink', { seed: seed + 1, shade: 1.4 }));
  // the column and the head
  b.add(tp('metal', tube([[0, top - 0.2, 0], [0, top + 0.12, 0]], 0.012), 'steel', { seed: seed + 2, shade: 0.8 }));
  // the hook under the column, for a bag of weight on a windy day
  b.small(tp('metal', curveTube([[0, top - 0.2, 0], [0, top - 0.235, 0], [0.012, top - 0.25, 0], [0.022, top - 0.237, 0]], 0.0028, { segs: 5, n: 10, ends: 'round' }), 'steel', { seed: seed + 28, shade: 0.8 }));
  b.add(tp('metal', rbox(0, top + 0.12, 0, 0.07, 0.04, 0.07, 0.01), 'ink', { seed: seed + 3, shade: 1.4 }));
  b.add(tp('metal', rbox(0, top + 0.16, 0, 0.06, 0.012, 0.06, 0.004), 'steel', { seed: seed + 4 }));
  b.add(tp('rubber', tube([[0.035, top + 0.14, 0], [0.2, top + 0.11, 0.05]], 0.006, { ends: 'round' }), 'ink', { seed: seed + 5 }));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2 + R.spread(0.08);
    const fx = Math.cos(a) * spread, fz = Math.sin(a) * spread;
    const hx = Math.cos(a) * 0.035, hz = Math.sin(a) * 0.035;
    const mid = 0.55;
    const mx = hx + (fx - hx) * mid, my = top - 0.02 - (top - 0.02) * mid, mz = hz + (fz - hz) * mid;
    b.add(tp('metal', tube([[hx, top - 0.02, hz], [mx, my, mz]], 0.012), 'ink', { seed: seed + 10 + k, shade: 1.3 }));
    b.add(tp('metal', tube([[mx, my, mz], [fx, 0.02, fz]], 0.0085), 'steel', { seed: seed + 13 + k, shade: 0.85 }));
    b.add(tp('rubber', transform(rbox(0, 0, 0, 0.03, 0.025, 0.03, 0.008), Tm(mx, my - 0.02, mz)), 'ink', { seed: seed + 16 + k }));
    // the lock's lever, flipped shut against the leg (outside)
    b.small(tp('metal', transform(rbox(0, 0, 0, 0.016, 0.034, 0.006, 0.002), chain(Tm(mx + Math.cos(a) * 0.017, my - 0.022, mz + Math.sin(a) * 0.017), new Matrix4().makeRotationY(Math.PI / 2 - a))), 'steel', { seed: seed + 22 + k, shade: 0.7 }));
    // a foam wrap round the upper section, where a hand carries it
    const w0 = 0.18, w1 = 0.4;
    b.small(tp('rubber', tube([[hx + (mx - hx) * w0, top - 0.02 + (my - top + 0.02) * w0, hz + (mz - hz) * w0], [hx + (mx - hx) * w1, top - 0.02 + (my - top + 0.02) * w1, hz + (mz - hz) * w1]], 0.017, { segs: 8, ends: 'round' }), 'ink', { seed: seed + 25 + k, shade: 1.6 }));
    b.add(tp('rubber', transform(turned([[0, 0], [0.016, 0, { fillet: 0.004 }], [0.012, 0.03], [0, 0.03]], { segs: 10 }), Tm(fx, 0, fz)), 'ink', { seed: seed + 19 + k }));
  }
  return stand(b);
}
