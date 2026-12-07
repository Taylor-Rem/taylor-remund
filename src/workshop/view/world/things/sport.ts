/**
 * His sport (named 2026-11-19: a pickleball and paddle, golf clubs, skis and boxing gloves). Used, put away
 * by someone who will take them out again: a paddle with its ball, a stand bag with a few heads showing, skis
 * leaned in a pair with their straps, gloves hung by their laces. No maker's mark on any of them.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform, deform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { ellipsoid } from '../../kit/solids.ts';
import { tp, finishAll, clothSheet, colourBy, rgbOf, mixRgb, tintThing, wear, ramp } from '../kit/things.ts';
import { begin, stand, box, cbox, rbox, extrudeM, turned, tube, curveTube, Tm, m, DEG, pillow } from './shared.ts';

/** The pickleball paddle lying on its face's back, its ball resting against the handle. */
export function pickleball(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('pickleball', seed, 0.1);
  // the paddle, built standing (face toward +z, handle down), then laid down on its back, the handle toward the
  // viewer's right
  const parts = [];
  const face: Array<[number, number]> = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    face.push([Math.cos(a) * 0.1, 0.27 + Math.sin(a) * 0.07]);
  }
  face.push([-0.1, 0.13], [-0.095, 0.115], [-0.05, 0.11], [-0.03, 0.105], [0.03, 0.105], [0.05, 0.11], [0.095, 0.115], [0.1, 0.13]);
  const blade = extrudeM(face.reverse(), 0.014, { radius: 0.012, bevel: 0.004 });
  parts.push(tp('lacquer', finishAll(blade, 0.4), 'paddle', { seed: seed + 1 }));
  // the edge guard round the blade
  const rim: Array<[number, number, number]> = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    rim.push([Math.cos(a) * 0.1, 0.27 + Math.sin(a) * 0.07, 0.007]);
  }
  rim.unshift([0.1, 0.13, 0.007]);
  rim.push([-0.1, 0.13, 0.007]);
  parts.push(tp('rubber', tube(rim, 0.0085, { bendR: 0.02, segs: 6, ends: 'round' }), 'ink', { seed: seed + 2, shade: 1.3 }));
  // the handle: a wrapped grip with a butt cap
  const grip = turned([[0, 0], [0.016, 0, { fillet: 0.006 }], [0.015, 0.012], [0.014, 0.12], [0.012, 0.135], [0, 0.135]], { segs: 10 });
  const wrap = deform(grip, (x, y, z) => {
    const r = 1 + 0.04 * Math.max(0, Math.sin(y * 70 + Math.atan2(z, x)));
    return y > 0.012 / 0.3 && y < 0.118 / 0.3 ? [x * r, y, z * r] : [x, y, z];
  });
  parts.push(tp('leather', transform(wrap, Tm(0, 0, 0.007)), 'leather-dark', { seed: seed + 3 }));
  // the butt cap, flared, its edge scuffed paler from being set down on it
  const cap = tintThing(turned([[0, 0], [0.0185, 0, { fillet: 0.003 }], [0.0175, 0.008, { fillet: 0.002 }], [0.015, 0.012], [0, 0.012]], { segs: 10 }), 'ink', { seed: seed + 4, shade: 1.3 });
  parts.push(tp('rubber', transform(wear(cap, 'ski-edge', (_x, y) => 0.25 * (1 - ramp(0, m(0.004), y))), Tm(0, -0.008, 0.007))));
  // lay it down: face up (+y), handle toward +x, a few degrees off square
  const lay = chain(new Matrix4().makeRotationY(Math.PI / 2 + R.spread(0.15)), new Matrix4().makeRotationX(-Math.PI / 2), Tm(0, -0.19, 0));
  for (const q of parts) b.add({ ...q, geometry: transform(q.geometry, lay) });
  // the ball: a perforated yellow ball; each hole a dark round disc set into the shell (round at any distance,
  // where vertex colour on the sphere's grid smudged into blots)
  const BR = 0.037;
  const ball = ellipsoid({ rx: m(BR), ry: m(BR), rz: m(BR), segs: 22 });
  const at = new Vector3(0.12, 0, 0.09);
  b.add(tp('lacquer', finishAll(transform(ball, Tm(at.x, 0, at.z)), 0.5), 'ball', { seed: seed + 5 }));
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < 26; i++) {
    const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const h = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    // the lowest holes face the floor and are never seen
    if (h.y < -0.75) continue;
    const disc = turned([[0, 0], [0.0052, 0, { sharp: true }], [0.0052, 0.0016, { sharp: true }], [0, 0.0016]], { segs: 8 });
    const rot = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(up, h));
    const c = h.clone().multiplyScalar(BR - 0.0013);
    b.add(tp('rubber', transform(disc, chain(Tm(at.x + c.x, BR + c.y, at.z + c.z), rot)), 'ink', { seed: seed + 30 + i }));
  }
  return stand(b);
}

/** The golf bag: a canvas stand bag on its two legs, a few heads and a hood showing, the strap slack. */
export function golfBag(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('golfBag', seed, 0.2);
  const lean = 12 * DEG;
  const H = 0.88;
  // the bag: a tube, wider at the top, built upright and then leaned back on its legs
  const bag = [];
  const body = turned([[0, 0], [0.1, 0, { fillet: 0.03 }], [0.105, 0.08], [0.11, H - 0.12], [0.125, H - 0.05, { fillet: 0.02 }], [0.12, H], [0.105, H], [0.1, H - 0.03], [0, H - 0.03]], { segs: 24 });
  bag.push(tp('cloth', body, 'canvas-green', { seed: seed + 1 }));
  // the base and the collar: leather bands
  bag.push(tp('leather', turned([[0, 0], [0.104, 0, { fillet: 0.02 }], [0.106, 0.09, { fillet: 0.01 }], [0, 0.09]], { segs: 24 }), 'leather', { seed: seed + 2 }));
  bag.push(tp('leather', transform(turned([[0.11, 0], [0.128, 0, { fillet: 0.006 }], [0.128, 0.05, { fillet: 0.01 }], [0.11, 0.05]], { segs: 24, caps: false }), Tm(0, H - 0.055, 0)), 'leather', { seed: seed + 3 }));
  // a pocket down the front, its zip a dark line
  bag.push(tp('cloth', transform(pillow({ w: 0.12, h: 0.36, d: 0.06, box: 0.25, seed: seed + 4 }), chain(Tm(0, 0.2, 0.085), new Matrix4().makeScale(1, 1, 0.8))), 'canvas', { seed: seed + 5 }));
  bag.push(tp('rubber', tube([[-0.055, 0.53, 0.112], [0.0, 0.545, 0.118], [0.055, 0.53, 0.112]], 0.003), 'ink', { seed: seed + 6 }));
  // the zip's pull hanging from the end of it
  bag.push(tp('metal', transform(rbox(0, 0, 0, 0.008, 0.022, 0.002, 0.001), chain(Tm(0.056, 0.508, 0.114), new Matrix4().makeRotationZ(0.15))), 'steel', { seed: seed + 7, shade: 0.8 }));
  // the dividers and the clubs: a few heads and shafts above the collar, one wood in its knitted cover
  const clubs: Array<[number, number, number, 'iron' | 'wood' | 'putter']> = [
    [-0.05, 0.04, 0.2, 'wood'], [0.04, 0.05, 0.16, 'iron'], [0.0, -0.03, 0.18, 'iron'], [-0.05, -0.04, 0.13, 'putter'], [0.06, -0.03, 0.14, 'iron'], [0.02, 0.02, 0.22, 'wood'],
  ];
  clubs.forEach(([x, z, h, kind], k) => {
    const top = H + h - 0.05 + R.spread(0.02);
    bag.push(tp('metal', tube([[x * 0.8, H - 0.2, z * 0.8], [x, top, z]], 0.0055), 'steel', { seed: seed + 10 + k }));
    if (kind === 'wood') {
      // the head under a knitted cover with a bobble
      const cov = pillow({ w: 0.11, h: 0.13, d: 0.1, box: 0.6, seed: seed + 20 + k, waist: 0 });
      bag.push(tp('cloth', transform(cov, Tm(x, top - 0.02, z)), k === 0 ? 'wool-rust' : 'wool-cream', { seed: seed + 21 + k }));
      bag.push(tp('cloth', transform(ellipsoid({ rx: m(0.025), ry: m(0.025), rz: m(0.025), segs: 10 }), Tm(x, top + 0.1, z)), 'wool-cream', { seed: seed + 22 + k }));
    } else if (kind === 'iron') {
      const head = extrudeM([[-0.01, 0], [0.065, -0.008], [0.07, 0.04], [-0.005, 0.03]], 0.018, { radius: 0.008, bevel: 0.004 });
      bag.push(tp('metal', transform(head, chain(Tm(x, top - 0.005, z - 0.009), new Matrix4().makeRotationY(R.range(0, 6.28)))), 'steel', { seed: seed + 30 + k, shade: 1.15 }));
    } else {
      bag.push(tp('metal', transform(rbox(0, 0, 0, 0.1, 0.022, 0.025, 0.008, { segs: 2 }), chain(Tm(x, top - 0.01, z), new Matrix4().makeRotationY(0.4))), 'steel', { seed: seed + 40 + k }));
    }
  });
  const lean0 = chain(Tm(0, 0, 0.03), new Matrix4().makeRotationX(-lean));
  for (const q of bag) b.add({ ...q, geometry: transform(q.geometry, lean0) });
  // the stand: two legs from the collar's back to the floor behind
  for (const s of [-1, 1]) {
    const top = new Vector3(m(s * 0.07), m(H - 0.14), m(-0.09)).applyMatrix4(lean0).multiplyScalar(0.3);
    b.add(tp('metal', tube([[top.x, top.y, top.z], [s * 0.14, 0.012, -0.32]], 0.005), 'ink', { seed: seed + 50 + s, shade: 1.3 }));
    b.add(tp('rubber', transform(turned([[0, 0], [0.011, 0, { fillet: 0.003 }], [0.009, 0.02], [0, 0.02]], { segs: 8 }), Tm(s * 0.14, 0, -0.32)), 'ink', { seed: seed + 52 + s }));
  }
  // the strap, slack, from the collar round the side to the base
  const s0 = new Vector3(m(-0.11), m(H - 0.2), m(-0.02)).applyMatrix4(lean0).multiplyScalar(0.3);
  const s1 = new Vector3(m(-0.105), m(0.25), m(-0.01)).applyMatrix4(lean0).multiplyScalar(0.3);
  b.add(tp('cloth', curveTube([[s0.x, s0.y, s0.z], [-0.17, 0.55, 0.08], [-0.17, 0.4, 0.09], [s1.x, s1.y, s1.z]], 0.012, { segs: 6, section: undefined }), 'leather-dark', { seed: seed + 60 }));
  // the D-rings the strap is clipped to
  for (const q of [s0, s1]) b.small(tp('metal', curveTube([[q.x, q.y + 0.014, q.z + 0.006], [q.x - 0.012, q.y + 0.008, q.z + 0.004], [q.x - 0.012, q.y - 0.008, q.z + 0.004], [q.x, q.y - 0.014, q.z + 0.006]], 0.0022, { segs: 5, n: 8 }), 'steel', { seed: seed + 61, shade: 0.85 }));
  return stand(b);
}

/** The skis: a pair leaned against the wall behind them, tips curling forward, held together at their middles. */
export function skis(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('skis', seed, 0.15);
  const L = 1.7, lean = 9 * DEG;
  for (const s of [-1, 1]) {
    // one ski: a long thin board, wider at tip and tail, narrow at the waist, the tip turned up (toward +z)
    const ski = clothSheet({
      nu: 4, nv: 60, t: m(0.018),
      at: (u, v) => {
        const y = v * L;
        const w = 0.064 + 0.03 * Math.pow(Math.abs(v - 0.5) * 2, 2.2) - (v > 0.94 ? (v - 0.94) * 0.8 : 0);
        const x = (u - 0.5) * w;
        // the shovel at the top curls toward the room; a small rise at the tail
        const tip = v > 0.86 ? Math.pow((v - 0.86) / 0.14, 2) * 0.09 : 0;
        const tail = v < 0.05 ? Math.pow((0.05 - v) / 0.05, 2) * 0.02 : 0;
        return [m(x), m(y - (tip > 0 ? tip * 0.25 : 0)), m(tip + tail)];
      },
    });
    // the topsheet colour, a paler edge band
    const top = rgbOf('ski'), edge = rgbOf('ski-edge');
    const scuff = mixRgb(top, edge, 0.3), sph = R.range(0, 6.3), sfreq = R.range(8, 12);
    colourBy(ski, (x, y) => (Math.abs(x) > m(0.028) ? edge : y < m(0.2) && Math.sin(y * sfreq + sph) > 0.55 ? scuff : top));
    const tilt = chain(Tm(s * 0.042, 0, 0), new Matrix4().makeRotationY(s * R.range(0.02, 0.06)));
    b.add(tp('lacquer', finishAll(transform(ski, tilt), 0.6)));
    // steel edges along the sole
    b.add(tp('metal', transform(tube([[-0.035, 0.03, -0.009], [-0.033, L * 0.85, -0.009]], 0.0018, { segs: 4 }), tilt), 'ski-edge', { seed: seed + 3 }));
    b.add(tp('metal', transform(tube([[0.035, 0.03, -0.009], [0.033, L * 0.85, -0.009]], 0.0018, { segs: 4 }), tilt), 'ski-edge', { seed: seed + 4 }));
    // the binding: heel and toe pieces, black with a brake
    b.add(tp('rubber', transform(rbox(0, 0.62, 0.035, 0.07, 0.11, 0.05, 0.015), tilt), 'ink', { seed: seed + 5, shade: 1.3 }));
    b.add(tp('rubber', transform(rbox(0, 0.98, 0.03, 0.07, 0.09, 0.045, 0.015), tilt), 'ink', { seed: seed + 6, shade: 1.3 }));
    b.add(tp('metal', transform(rbox(0, 0.72, 0.02, 0.05, 0.24, 0.012, 0.004), tilt), 'steel', { seed: seed + 7 }));
  }
  // the strap that holds them together at their middles
  b.add(tp('rubber', rbox(0, 0.82, 0.01, 0.17, 0.035, 0.07, 0.012), 'cable-red', { seed: seed + 8, shade: 0.9 }));
  // its buckle on the front
  b.small(tp('metal', box(0.03, 0.81, 0.047, 0.03, 0.05, 0.006, 0.002), 'steel', { seed: seed + 9, shade: 0.8 }));
  // leaned back: the tails out on the floor, the tips against the wall
  for (const q of b.parts) q.geometry = transform(q.geometry, new Matrix4().makeRotationX(-lean));
  return stand(b);
}

/** The boxing gloves: a pair hung by their laces from a wooden peg, one turned a little. */
export function boxingGloves(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('boxingGloves', seed, 0.15);
  // the peg on a small board (the house hangs it on a wall)
  b.add(tp('wood', rbox(0, 0.42, -0.015, 0.16, 0.08, 0.02, 0.006), 'oak', { seed: seed + 1 }));
  b.add(tp('wood', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.011, 0.07], [0.017, 0.075, { fillet: 0.005 }], [0.016, 0.09, { fillet: 0.006 }], [0, 0.09]], { segs: 10 }), chain(Tm(0, 0.46, -0.005), new Matrix4().makeRotationX(Math.PI / 2 + 0.2))), 'oak', { seed: seed + 2 }));
  for (const s of [-1, 1]) {
    const g: ReturnType<typeof tp>[] = [];
    // the fist: a big padded mitt, fingers curled forward over the front
    g.push(tp('leather', pillow({ w: 0.13, h: 0.17, d: 0.14, box: 0.75, waist: 0.02, seed: seed + 10 + s }), 'leather-red', { seed: seed + 11 + s }));
    g.push(tp('leather', transform(pillow({ w: 0.12, h: 0.07, d: 0.07, box: 0.8, waist: 0, seed: seed + 12 + s }), Tm(0, 0.12, 0.05)), 'leather-red', { seed: seed + 13 + s, shade: 1.05 }));
    // the thumb along the side, stitched to the fist
    g.push(tp('leather', transform(pillow({ w: 0.045, h: 0.09, d: 0.05, box: 0.8, waist: 0, seed: seed + 14 + s }), chain(Tm(s * -0.06, 0.06, 0.035), new Matrix4().makeRotationZ(s * 0.3))), 'leather-red', { seed: seed + 15 + s, shade: 0.95 }));
    // the cuff: a tube at the bottom (the hand goes in from below), a darker band, the laces
    g.push(tp('leather', transform(turned([[0, 0], [0.052, 0, { fillet: 0.01 }], [0.058, 0.11, { fillet: 0.01 }], [0, 0.11]], { segs: 14 }), Tm(0, -0.1, -0.005)), 'leather-red', { seed: seed + 16 + s, shade: 0.9 }));
    g.push(tp('leather', transform(turned([[0.05, 0], [0.056, 0, { fillet: 0.004 }], [0.058, 0.025, { fillet: 0.004 }], [0.05, 0.025]], { segs: 14, caps: false }), Tm(0, -0.105, -0.005)), 'leather-dark', { seed: seed + 17 + s }));
    // laces up the palm side, and the loop they hang by
    for (let k = 0; k < 4; k++) g.push(tp('cloth', tube([[-0.02, -0.08 + k * 0.022, -0.06], [0.02, -0.07 + k * 0.022, -0.062]], 0.0025), 'wool-cream', { seed: seed + 18 }));
    // place: hanging from the peg's end, one each side, turned a little
    const at = chain(Tm(s * 0.075, 0.18 + R.spread(0.01), 0.04), new Matrix4().makeRotationY(s * 0.35 + R.spread(0.15)), new Matrix4().makeRotationZ(s * -0.12));
    for (const q of g) b.add({ ...q, geometry: transform(q.geometry, at) });
    // the laces from the cuff up to the peg
    b.add(tp('cloth', curveTube([[s * 0.06, 0.12, -0.0], [s * 0.04, 0.3, 0.06], [s * 0.012, 0.44, 0.06], [0, 0.465, 0.06]], 0.003, { segs: 5 }), 'wool-cream', { seed: seed + 30 + s }));
  }
  // the laces knotted where they meet over the peg, the ends hanging
  b.small(tp('cloth', transform(ellipsoid({ rx: m(0.009), ry: m(0.007), rz: m(0.008), segs: 6 }), Tm(0, 0.466, 0.062)), 'wool-cream', { seed: seed + 33, shade: 0.92 }));
  for (const k of [-1, 1]) b.small(tp('cloth', curveTube([[0, 0.462, 0.064], [k * 0.008, 0.44, 0.07], [k * 0.012, 0.415, 0.068]], 0.0025, { segs: 4, n: 6, ends: 'flat' }), 'wool-cream', { seed: seed + 34 + k }));
  return stand(b);
}
