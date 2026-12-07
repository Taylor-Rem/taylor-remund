/**
 * Where one sits and lies: the sofa, the daybed ("a little bed"), the rocking chair and the hammock he offered
 * for the Relaxation Area with "perhaps" (2026-11-30), and the armchair (furniture). Used and liked: cushions that
 * hold the shape of whoever sat there last, leather rubbed pale on the arms, timber with its edges softened.
 */
import { Matrix4, Vector3 } from 'three';
import type { Piece, KitPart } from '../../kit/types.ts';
import { rng, type Rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { sections } from '../../kit/sweep.ts';
import { tp, clothSheet, colourBy, rgbOf, mixRgb, tintThing, wear, ramp, type Colour } from '../kit/things.ts';
import type { ThingClass } from '../materials/things.ts';
import type { MaterialClass } from '../../kit/types.ts';
import { begin, stand, cbox, rbox, turned, tube, curveTube, loopPts, Tm, m, DEG, pillow } from './shared.ts';
import type { PieceBuilder } from '../../kit/compose.ts';

/** A turned, tapered leg with a collar, from the floor up to `h` metres. */
function leg(h: number, r: number): ReturnType<typeof turned> {
  return turned([[0, 0], [r * 0.7, 0, { fillet: r * 0.25 }], [r * 0.85, h * 0.12], [r, h * 0.8], [r * 1.15, h * 0.84, { fillet: r * 0.2 }], [r * 1.1, h, { sharp: true }], [0, h]], { segs: 12 });
}

/** Piping round a cushion's seam: a cord along a rounded rectangle w × d at height y. */
function piping(cx: number, y: number, cz: number, w: number, d: number, rr: number, r = 0.005): ReturnType<typeof tube> {
  const pts: Array<[number, number, number]> = [];
  const hw = w / 2 - rr, hd = d / 2 - rr;
  for (let k = 0; k <= 32; k++) {
    const q = Math.floor(k / 8) % 4;
    const a = (k / 32) * Math.PI * 2;
    const ccx = q === 0 || q === 3 ? hw : -hw;
    const ccz = q === 0 || q === 1 ? hd : -hd;
    pts.push([cx + ccx + Math.cos(a) * rr, y, cz + ccz + Math.sin(a) * rr]);
  }
  return curveTube(pts, r, { segs: 4, n: 36, ends: 'flat' });
}

/** A seat cushion with its piping round the top and bottom seams, at (cx, y0, cz). */
function seatCushion(b: PieceBuilder, cls: ThingClass | MaterialClass, colour: Colour, cx: number, y0: number, cz: number, w: number, h: number, d: number, seed: number, sat: number, rot?: Matrix4, pipe = true): void {
  const R = rng(seed);
  const g = transform(pillow({ w, h, d, box: 0.22, sat, satAt: [R.spread(0.3), 0.2 + R.spread(0.2)], waist: 0.05, seed }), Tm(cx, y0, cz));
  const parts: KitPart[] = [tp(cls, g, colour, { seed, jitter: 0.03 })];
  if (b.detail === 'high' && pipe) {
    for (const yy of [y0 + h * 0.92]) parts.push(tp(cls, piping(cx, yy, cz, w * 0.985, d * 0.985, Math.min(w, d) * 0.12, 0.0045), colour, { seed: seed + 1, shade: 0.92 }));
  }
  for (const q of parts) b.add(rot ? { ...q, geometry: transform(q.geometry, rot) } : q);
}

/** A sofa: oatmeal wool on a walnut plinth, three seat cushions and three tufted back cushions, rolled arms. */
export function sofa(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('sofa', seed, 0.25);
  const W = 2.1, D = 0.92, legH = 0.12, baseTop = 0.42, armW = 0.17, armH = 0.63, backH = 0.84;
  const wool = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.02, shade });
  // the plinth: a walnut rail round the base, on six tapered legs
  b.add(tp('wood', rbox(0, legH, 0.0, W - 0.04, 0.05, D - 0.04, 0.01), 'walnut', { seed: seed + 1 }));
  for (const [x, z] of [[-W / 2 + 0.08, D / 2 - 0.08], [W / 2 - 0.08, D / 2 - 0.08], [-W / 2 + 0.08, -D / 2 + 0.08], [W / 2 - 0.08, -D / 2 + 0.08], [0, D / 2 - 0.08], [0, -D / 2 + 0.08]] as const)
    b.add(tp('wood', transform(leg(legH, 0.022), chain(Tm(x, 0, z))), 'walnut', { seed: seed + 2 }));
  // the upholstered base under the seat
  b.add(tp('cloth', rbox(0, legH + 0.04, 0, W - armW * 2 + 0.02, baseTop - legH - 0.06, D - 0.02, 0.04), 'wool', wool(3, 0.93)));
  // the arms: padded, the tops rolled outward
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - armW / 2);
    b.add(tp('cloth', rbox(x, legH + 0.04, 0, armW, armH - legH - 0.12, D, 0.05), 'wool', wool(4 + s)));
    b.add(tp('cloth', transform(pillow({ w: D - 0.01, h: armW + 0.03, d: 0.17, box: 0.55, waist: 0.03, seed: seed + 6 + s }), chain(Tm(x + s * 0.01, armH - 0.1, 0), new Matrix4().makeRotationY(Math.PI / 2), new Matrix4().makeRotationX(0))), 'wool', wool(8 + s)));
  }
  // the back: an upholstered panel between the arms
  b.add(tp('cloth', rbox(0, legH + 0.04, -D / 2 + 0.1, W - armW * 2 + 0.06, backH - legH - 0.04, 0.2, 0.06), 'wool', wool(10, 0.95)));
  // three seat cushions, three back cushions
  const cw = (W - armW * 2) / 3;
  for (let i = 0; i < 3; i++) {
    const x = -cw + i * cw;
    const sat = i === 0 ? 0.32 : i === 2 ? 0.12 : 0.2;
    seatCushion(b, 'cloth', 'wool', x, baseTop - 0.02, 0.07, cw - 0.006, 0.16, D - 0.19, seed + 20 + i, sat);
    const back = chain(Tm(x, baseTop + 0.13, -D / 2 + 0.23), new Matrix4().makeRotationX(-14 * DEG + R.spread(0.04)), new Matrix4().makeRotationX(Math.PI / 2), Tm(0, -0.08, 0));
    const bc = pillow({ w: cw - 0.01, h: 0.17, d: 0.46, box: 0.3, sat: 0.12, satAt: [R.spread(0.3), 0], waist: 0.05, seed: seed + 30 + i });
    b.add(tp('cloth', transform(bc, back), 'wool', wool(31 + i)));
    // tufting: two buttons pulled into each back cushion
    b.small(() =>
      [-0.12, 0.12].map((dx) =>
        tp('cloth', transform(turned([[0, 0], [0.012, 0, { fillet: 0.004 }], [0.011, 0.008, { fillet: 0.004 }], [0, 0.009]], { segs: 8 }), chain(back, Tm(dx, 0.155, 0.05))), 'wool', { seed: seed + 40 + i, shade: 0.8 }),
      ),
    );
  }
  return stand(b);
}

/** The armchair: a leather club chair, rolled arms with brass nails along their fronts, bun feet. */
export function armchair(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('armchair', seed, 0.25);
  const W = 0.86, D = 0.9, legH = 0.08, seatTop = 0.44, armH = 0.62, backH = 0.92, armW = 0.18;
  const lea = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.03, shade, warm: 0.03 });
  for (const [x, z] of [[-W / 2 + 0.07, D / 2 - 0.07], [W / 2 - 0.07, D / 2 - 0.07], [-W / 2 + 0.07, -D / 2 + 0.07], [W / 2 - 0.07, -D / 2 + 0.07]] as const)
    b.add(tp('wood', transform(turned([[0, 0], [0.028, 0, { fillet: 0.01 }], [0.036, 0.04, { fillet: 0.015 }], [0.03, legH, { sharp: true }], [0, legH]], { segs: 12 }), Tm(x, 0, z)), 'walnut', { seed: seed + 1 }));
  b.add(tp('leather', rbox(0, legH, 0.0, W - 0.02, seatTop - legH - 0.12, D - 0.02, 0.05), 'leather', lea(2, 0.92)));
  // the back: curved a little round the sitter, built as a cushion stood up
  const back = pillow({ w: W - 0.04, h: 0.22, d: backH - legH, box: 0.62, segs: 24, waist: 0.04, seed: seed + 3 });
  b.add(tp('leather', transform(back, chain(Tm(0, legH, -D / 2 + 0.11), new Matrix4().makeRotationX(-Math.PI / 2 + 0.08), Tm(0, -0.11, (backH - legH) / 2))), 'leather', lea(3)));
  // arms: a padded side and a rolled top that overhangs outward; brass nails down the front
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - armW / 2);
    b.add(tp('leather', rbox(x, legH, 0.02, armW - 0.03, armH - legH - 0.08, D - 0.06, 0.04), 'leather', lea(4 + s, 0.95)));
    const roll = pillow({ w: D - 0.04, h: armW + 0.02, d: 0.16, box: 0.6, waist: 0.04, seed: seed + 6 + s });
    // the arms are where hands go: worn pale (the roll's top carries the wear the class lightens)
    b.add(tp('leather', transform(roll, chain(Tm(x + s * 0.012, armH - 0.12, 0.02), new Matrix4().makeRotationY(Math.PI / 2))), 'leather', lea(8 + s, 1.04)));
    if (b.detail === 'high') {
      const nails: KitPart[] = [];
      const fz = D / 2 - 0.01;
      for (let k = 0; k < 11; k++) {
        const a = (k / 10) * Math.PI;
        const y = k < 11 ? armH - 0.12 + 0.08 - Math.cos(a) * 0 : 0;
        const p: [number, number, number] = k < 6 ? [x + s * (armW / 2 - 0.02) * Math.cos(a), armH - 0.04 + Math.sin(a) * 0.04, fz + 0.012] : [x + s * (armW / 2 - 0.02), armH - 0.06 - (k - 5) * 0.08, fz - 0.005];
        void y;
        nails.push(tp('brass', transform(turned([[0, 0], [0.0055, 0, { sharp: true }], [0.005, 0.002, { fillet: 0.003 }], [0, 0.0045]], { segs: 8, band: 0 }), chain(Tm(...p), new Matrix4().makeRotationX(Math.PI / 2))), 'brass', { seed: seed + 50 + k, shade: 0.85 }));
      }
      b.small(nails);
    }
  }
  // the seat cushion: the hollow of years of sitting
  seatCushion(b, 'leather', 'leather', 0, seatTop - 0.12, 0.06, W - armW * 2 + 0.02, 0.15, D - 0.18, seed + 20, 0.3);
  void R;
  return stand(b);
}

/** The daybed: an oak frame with spindled ends and back, a linen mattress, bolsters at the ends, two cushions. */
export function daybed(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('daybed', seed, 0.25);
  const W = 1.98, D = 0.92, post = 0.055, endH = 0.78, backH = 0.84, deck = 0.36, matH = 0.17;
  const oak = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.05, shade, warm: 0.02 });
  // four corner posts with turned finials, two back posts between
  for (const [x, z, h] of [[-W / 2 + post / 2, D / 2 - post / 2, endH], [W / 2 - post / 2, D / 2 - post / 2, endH], [-W / 2 + post / 2, -D / 2 + post / 2, backH], [W / 2 - post / 2, -D / 2 + post / 2, backH]] as const) {
    b.add(tp('wood', rbox(x, 0, z, post, h, post, 0.008), 'oak', oak(1)));
    b.add(tp('wood', transform(turned([[0, 0], [0.024, 0, { sharp: true }], [0.02, 0.012], [0.03, 0.035, { fillet: 0.012 }], [0.016, 0.06, { fillet: 0.006 }], [0, 0.065]], { segs: 12 }), Tm(x, h, z)), 'oak', oak(2)));
    if (b.detail === 'high') b.small(tp('wood', transform(turned([[0, 0], [0.006, 0, { sharp: true }], [0.006, 0.006, { fillet: 0.002 }], [0, 0.007]], { segs: 6, band: 0 }), chain(Tm(x, deck - 0.05, z + (z > 0 ? post / 2 : -post / 2)), new Matrix4().makeRotationX(z > 0 ? Math.PI / 2 : -Math.PI / 2))), 'oak', oak(3, 0.8)));
  }
  // the deck rails all round
  b.add(tp('wood', rbox(0, deck - 0.12, D / 2 - 0.02, W - post * 2, 0.1, 0.03, 0.008), 'oak', oak(4)));
  b.add(tp('wood', rbox(0, deck - 0.12, -D / 2 + 0.02, W - post * 2, 0.1, 0.03, 0.008), 'oak', oak(5)));
  for (const s of [-1, 1]) b.add(tp('wood', rbox(s * (W / 2 - 0.02), deck - 0.12, 0, 0.03, 0.1, D - post * 2, 0.008), 'oak', oak(6 + s)));
  // the ends: a top rail and spindles
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - post / 2);
    b.add(tp('wood', rbox(x, endH - 0.06, 0, 0.045, 0.06, D - post, 0.012), 'oak', oak(8 + s)));
    for (let k = 0; k < 7; k++) {
      const z = -D / 2 + post + (k + 0.5) * ((D - post * 2) / 7);
      b.add(tp('wood', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.01, 0.06], [0.014, (endH - deck) * 0.5], [0.01, endH - deck - 0.06 - 0.06], [0.012, endH - deck - 0.06, { sharp: true }], [0, endH - deck - 0.06]], { segs: 6, caps: false }), Tm(x, deck, z)), 'oak', oak(10 + k, 0.97)));
    }
  }
  // the back: a top rail and spindles between the back posts
  b.add(tp('wood', rbox(0, backH - 0.07, -D / 2 + post / 2, W - post, 0.07, 0.045, 0.012), 'oak', oak(20)));
  for (let k = 0; k < 15; k++) {
    const x = -W / 2 + post + (k + 0.5) * ((W - post * 2) / 15);
    b.add(tp('wood', transform(turned([[0, 0], [0.011, 0, { sharp: true }], [0.009, 0.06], [0.013, (backH - deck) * 0.5], [0.009, backH - deck - 0.13], [0.011, backH - deck - 0.07, { sharp: true }], [0, backH - deck - 0.07]], { segs: 6, caps: false }), Tm(x, deck, -D / 2 + post / 2)), 'oak', oak(21 + k, 0.97)));
  }
  // the mattress, tufted, its piping round both seams
  seatCushion(b, 'cloth', 'ticking', 0, deck - 0.03, 0.01, W - post * 2 - 0.01, matH, D - post * 2 - 0.01, seed + 40, 0.12, undefined, false);
  if (b.detail === 'high')
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++)
        b.small(tp('cloth', transform(turned([[0, 0], [0.01, 0, { fillet: 0.003 }], [0.009, 0.006, { fillet: 0.003 }], [0, 0.007]], { segs: 8 }), Tm(-W / 2 + 0.25 + i * ((W - 0.5) / 5), deck - 0.03 + matH - 0.012, -0.18 + j * 0.36)), 'ticking', { seed: seed + 41, shade: 0.85 }));
  // a cover thrown over the foot of the mattress
  const cover = clothSheet({
    nu: 22, nv: 20, t: m(0.008),
    at: (u, v) => {
      const x = W / 2 - post - 0.01 - u * 0.62;
      // flat over the top, then rolling over the front and back edges and hanging down the mattress's side (the outer
      // fifth of the rows on each side go to the fall, so it curves rather than folds)
      const half = (D - post * 2) / 2, top = deck - 0.03 + matH + 0.008;
      const w = (v - 0.5) * 2, a = Math.abs(w), sg = Math.sign(w) || 1;
      let y: number, z: number;
      if (a < 0.7) {
        y = top;
        z = sg * (a / 0.7) * (half - 0.03);
      } else {
        const t = (a - 0.7) / 0.3, ang = t * (Math.PI / 2);
        // a quarter turn of radius 0.04 over the edge, then straight down
        const r = 0.04, fall = Math.max(0, t - 0.5) * 2 * (matH * 0.7);
        y = top - r * (1 - Math.cos(Math.min(ang * 2, Math.PI / 2))) - fall;
        z = sg * (half - 0.03 + r * Math.sin(Math.min(ang * 2, Math.PI / 2)) + 0.004);
      }
      y += 0.008 * Math.sin(u * 9 + v * 3);
      return [m(x), m(y), m(z)];
    },
  });
  b.add(tp('cloth', cover, 'wool-blue', { seed: seed + 45 }));
  // bolsters at both ends, gathered with a button
  for (const s of [-1, 1]) {
    const bo = turned([[0, 0], [0.07, 0, { fillet: 0.02 }], [0.085, 0.04, { fillet: 0.03 }], [0.085, D - post * 2 - 0.12, { fillet: 0.03 }], [0.07, D - post * 2 - 0.08, { fillet: 0.02 }], [0, D - post * 2 - 0.08]], { segs: 18 });
    b.add(tp('cloth', transform(bo, chain(Tm(s * (W / 2 - post - 0.09), deck - 0.03 + matH + 0.085, -(D - post * 2 - 0.08) / 2), new Matrix4().makeRotationX(Math.PI / 2))), 'wool-rust', { seed: seed + 50 + s }));
  }
  // two cushions leaned against the back
  for (const [k, x, c] of [[0, -0.45, 'wool-moss'], [1, 0.05, 'wool-cream']] as const) {
    const cu = pillow({ w: 0.48, h: 0.16, d: 0.48, box: 1.0, waist: 0.03, seed: seed + 60 + k, sat: 0.1, segs: 16 });
    b.add(tp('cloth', transform(cu, chain(Tm(x + R.spread(0.03), deck - 0.03 + matH + 0.24, -D / 2 + post + 0.14), new Matrix4().makeRotationX(-Math.PI / 2 + 0.3), new Matrix4().makeRotationY(R.spread(0.15)), Tm(0, -0.08, 0))), c, { seed: seed + 61 + k }));
  }
  return stand(b);
}

/** The rocking chair: walnut, a spindle back under a curved crest, arms, a dished seat on long rockers. */
export function rockingChair(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('rockingChair', seed, 0.2);
  const W = 0.58, seatY = 0.44, seatD = 0.46;
  const wal = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.05, shade, warm: 0.02 });
  // the rockers: long arcs under the legs
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.03);
    const pts: Array<[number, number, number]> = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const z = 0.42 - t * 0.86;
      pts.push([x, 0.012 + Math.pow((z + 0.02) / 0.6, 2) * 0.09, z]);
    }
    b.add(tp('wood', curveTube(pts, 0.012, { section: sections.roundRect(m(0.004), m(0.016), 2), ends: 'round' }), 'walnut', wal(1 + s)));
  }
  // front and back legs; the back legs rise into the back posts, raked back
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.03);
    b.add(tp('wood', tube([[x, 0.03, 0.2], [x, seatY + 0.2, 0.21]], 0.016), 'walnut', wal(4 + s)));
    b.add(tp('wood', tube([[x, 0.03, -0.18], [x, seatY, -0.2], [x * 0.95, 1.06, -0.37]], 0.017, { bendR: 0.3 }), 'walnut', wal(6 + s)));
    // stretchers
    b.add(tp('wood', tube([[x, 0.18, 0.2], [x, 0.18, -0.18]], 0.009), 'walnut', wal(8 + s, 0.95)));
    // the arm: from the back post forward over the front leg, a little wider at the hand; its front third worn
    // paler and smoother where hands rest on it
    const arm = wear(tintThing(rbox(0, 0, 0, 0.06, 0.022, 0.46, 0.009), 'walnut', wal(10 + s)), 'oak', (_x, y, z) => 0.45 * ramp(m(0.06), m(0.2), z) * ramp(m(0.008), m(0.02), y));
    b.add(tp('wood', transform(arm, chain(Tm(x + s * 0.015, seatY + 0.2, 0.0), new Matrix4().makeRotationX(0.06)))));
    // the front leg's tenon through the arm, wedged: a disc of end grain, a hair proud
    b.small(tp('wood', transform(turned([[0, 0], [0.0075, 0, { sharp: true }], [0.0075, 0.004, { fillet: 0.0015 }], [0, 0.0045]], { segs: 10 }), Tm(x, seatY + 0.208, 0.2)), 'oak', { seed: seed + 70 + s, shade: 0.85 }));
    // the cushion's tie round the back leg: a wrap, a knot, two tails
    const tx = x, ty = seatY + 0.035, tz = -0.195;
    const wrap: Array<[number, number, number]> = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      wrap.push([tx + Math.cos(a) * 0.021, ty + 0.003 * Math.sin(a * 2), tz + Math.sin(a) * 0.021]);
    }
    b.small(tp('cloth', curveTube(wrap, 0.004, { segs: 5, n: 20 }), 'wool-rust', { seed: seed + 72 + s, shade: 0.9 }));
    b.small(tp('cloth', transform(turned([[0, 0], [0.008, 0.002, { fillet: 0.004 }], [0, 0.012]], { segs: 8 }), Tm(tx - s * 0.02, ty - 0.006, tz + 0.012)), 'wool-rust', { seed: seed + 74 + s, shade: 0.9 }));
    for (const k of [0, 1])
      b.small(tp('cloth', curveTube([[tx - s * 0.02, ty, tz + 0.015], [tx - s * (0.024 + k * 0.012), ty - 0.04, tz + 0.03 + k * 0.006], [tx - s * (0.02 + k * 0.016), ty - 0.08 - k * 0.012, tz + 0.034]], 0.0035, { segs: 4, n: 8, ends: 'flat' }), 'wool-rust', { seed: seed + 76 + s + k, shade: 0.95 }));
  }
  b.add(tp('wood', tube([[-W / 2 + 0.03, 0.2, 0.0], [W / 2 - 0.03, 0.2, 0.0]], 0.009), 'walnut', wal(12, 0.95)));
  // the seat: a dished board
  const seat = pillow({ w: W, h: 0.035, d: seatD, box: 0.18, sat: 0.35, satAt: [0, 0.1], waist: 0, seed: seed + 13 });
  b.add(tp('wood', transform(seat, Tm(0, seatY - 0.035, 0.0)), 'walnut', wal(13, 1.05)));
  // the back: a curved crest rail and seven spindles fanning slightly
  const crestY = 1.02, crestZ = -0.35;
  const crest: Array<[number, number, number]> = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8 - 0.5;
    crest.push([t * (W - 0.02), crestY + 0.03 * Math.cos(t * Math.PI), crestZ + 0.05 * (t * t * 4)]);
  }
  b.add(tp('wood', curveTube(crest, 0.03, { section: sections.roundRect(m(0.022), m(0.004), 2) }), 'walnut', wal(14)));
  for (let k = 0; k < 7; k++) {
    const t = (k + 0.5) / 7 - 0.5;
    b.add(tp('wood', tube([[t * (W - 0.12), seatY - 0.01, -0.19], [t * (W - 0.06), crestY - 0.02, crestZ + 0.05 * t * t * 4]], 0.0085 + R.range(0, 0.001)), 'walnut', wal(15 + k, 0.98)));
  }
  // a cushion tied on the seat
  b.add(tp('cloth', transform(pillow({ w: W - 0.06, h: 0.05, d: seatD - 0.06, box: 0.35, sat: 0.3, waist: 0.04, seed: seed + 30 }), Tm(0, seatY - 0.01, 0.01)), 'wool-rust', { seed: seed + 31 }));
  // its welt: a cord sewn round the seam, a shade darker
  b.small(tp('cloth', curveTube(loopPts(0, seatY + 0.013, 0.01, W - 0.07, seatD - 0.07, 0.05, 3), 0.0045, { segs: 4, n: 32 }), 'wool-rust', { seed: seed + 32, shade: 0.8 }));
  return stand(b);
}

/** The hammock: a striped canvas bed between spreader bars, roped to a laminated oak arc stand. */
export function hammock(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('hammock', seed, 0.25);
  const L = 3.0, tipY = 1.18, barX = 1.02, barY = 0.92, sag = 0.42, bedW = 0.9;
  // the stand: one long laminated arc, its feet two crossbars
  const arc: Array<[number, number, number]> = [];
  for (let k = 0; k <= 24; k++) {
    const t = k / 24 - 0.5;
    const x = t * (L - 0.06);
    const y = 0.07 + Math.pow(Math.abs(t) * 2, 2.6) * (tipY - 0.07);
    arc.push([x, y, 0]);
  }
  b.add(tp('wood', curveTube(arc, 0.045, { section: sections.roundRect(m(0.02), m(0.03), 3), n: 40, ends: 'round' }), 'oak', { seed: seed + 1, jitter: 0.03 }));
  // the laminations: thin darker lines along the arc's side (glue lines)
  if (b.detail === 'high')
    for (const dz of [-0.0505, 0.0505])
      for (const dy of [-0.012, 0.012])
        b.small(tp('wood', curveTube(arc.map(([x, y, z]) => [x, y + dy, z + dz] as [number, number, number]), 0.0012, { segs: 3, n: 36 }), 'walnut', { seed: seed + 2, shade: 0.6 }));
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    b.add(tp('wood', rbox(x, 0, 0, 0.09, 0.07, 0.95, 0.015), 'oak', { seed: seed + 3 + s, shade: 0.92 }));
    b.add(tp('rubber', rbox(x, 0, 0.42, 0.09, 0.012, 0.06, 0.004), 'ink', { seed: seed + 5 }));
    b.add(tp('rubber', rbox(x, 0, -0.42, 0.09, 0.012, 0.06, 0.004), 'ink', { seed: seed + 5 }));
    // brass bolts where the arc sits on its foot
    b.small(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.012, 0.006, { fillet: 0.003 }], [0, 0.008]], { segs: 8, band: 0 }), chain(Tm(x, 0.08, 0.05), new Matrix4().makeRotationX(Math.PI / 2))), 'brass', { seed: seed + 6 + s }));
    // the hook: a bolt screwed into the arc's inner face near its tip, standing out from it and curling down
    b.add(tp('metal', curveTube([[s * 1.39, 1.03, 0], [s * 1.31, 1.075, 0], [s * 1.275, 1.06, 0], [s * 1.278, 1.03, 0], [s * 1.292, 1.022, 0]], 0.0065, { segs: 6, n: 16 }), 'iron', { seed: seed + 8 }));
  }
  // the spreader bars and the bed between them
  const bed = clothSheet({
    nu: 28, nv: 10, t: m(0.006),
    at: (u, v) => {
      const x = (u - 0.5) * 2 * barX;
      const across = (v - 0.5) * bedW;
      // the bed hangs in a catenary-ish curve, and its sides lift as weight pulls the middle down
      const s = Math.sin(Math.PI * u);
      const y = barY - sag * Math.pow(s, 1.35) + Math.pow(Math.abs(across) / (bedW / 2), 2) * 0.12 * s;
      const z = across * (1 - 0.18 * s);
      return [m(x), m(y), m(z)];
    },
  });
  // stripes across its width: canvas, cream and rust
  const cA = rgbOf('canvas'), cB = mixRgb(rgbOf('canvas'), rgbOf('wool-rust'), 0.2), cC = rgbOf('wool-rust');
  colourBy(bed, (_x, _y, z) => {
    const v = (z / m(bedW) + 0.5) * 9;
    const band = Math.floor(v + 0.5);
    return band % 4 === 0 ? cC : band % 2 === 0 ? cB : cA;
  });
  b.add(tp('cloth', bed));
  // a seam folded round each spreader bar
  for (const s of [-1, 1]) {
    b.add(tp('wood', tube([[s * barX, barY, -bedW / 2 - 0.06], [s * barX, barY, bedW / 2 + 0.06]], 0.016, { ends: 'round' }), 'oak', { seed: seed + 10 + s }));
    b.add(tp('cloth', tube([[s * (barX - 0.002), barY, -bedW / 2], [s * (barX - 0.002), barY, bedW / 2]], 0.022, { ends: 'flat' }), 'canvas', { seed: seed + 12 + s, shade: 0.95 }));
    // the ring hangs on the hook; the ropes fan from it to holes along the bar
    const ring: [number, number, number] = [s * 1.29, 1.0, 0];
    for (let k = 0; k < 7; k++) {
      const z = -bedW / 2 + 0.03 + k * ((bedW - 0.06) / 6);
      b.add(tp('cloth', tube([[s * barX, barY, z], ring], 0.0035, { segs: 4 }), 'wool-cream', { seed: seed + 14 + k, shade: 0.9 + R.spread(0.04) }));
    }
    b.add(tp('metal', transform(turned([[0.02, 0], [0.026, 0.003, { fillet: 0.003 }], [0.02, 0.006, { fillet: 0.003 }]], { segs: 12, caps: false }), chain(Tm(...ring), new Matrix4().makeRotationZ(Math.PI / 2))), 'iron', { seed: seed + 22 }));
  }
  return stand(b);
}
