/**
 * The furniture that is nobody's in particular (the rug, the side table, the bookshelf, the stool, a cushion) and
 * the blanket he offered for the Relaxation Area with "perhaps" (2026-11-30): a blanket that has been sat on.
 */
import { Matrix4 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { tp, clothSheet, colourBy, rgbOf, mixRgb, woven, tintThing, wear, ramp } from '../kit/things.ts';
import { begin, stand, box, cbox, rbox, turned, tube, Tm, m, pillow } from './shared.ts';

/** A flat-woven wool rug: a rust ground, a cream field with a stepped blue figure, a moss border, fringed ends. */
export function rug(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('rug', seed, 0.05);
  const W = 2.4, D = 1.6, T = 0.008;
  const ground = rgbOf('wool-rust'), field = rgbOf('wool-cream'), fig = rgbOf('wool-blue'), border = rgbOf('wool-moss');
  const NU = 40, NV = 24;
  // the pattern, cell by cell (woven: hard steps)
  const pattern = (i: number, j: number): readonly [number, number, number] => {
    const u = (i + 0.5) / NU, v = (j + 0.5) / NV;
    const e = Math.min(u * W, (1 - u) * W, v * D, (1 - v) * D); // metres to the edge
    if (e < 0.065) return ground;
    if (e < 0.14) return border;
    if (e < 0.2) return ground;
    // the field: a stepped diamond at the middle, a lattice round it
    const cx = (u - 0.5) * W, cz = (v - 0.5) * D;
    const d = Math.abs(cx) / 0.5 + Math.abs(cz) / 0.35;
    const step = Math.floor(((Math.abs(cx) % 0.36) / 0.36 + (Math.abs(cz) % 0.24) / 0.24) * 2);
    if (d < 0.45) return ground;
    if (d < 0.75) return fig;
    if (step === 2) return mixRgb(fig, field, 0.35);
    return field;
  };
  // lying flat, one corner turned up a little and a soft ruck across it
  const ruckAt = 0.3 + R.spread(0.05);
  const lift = (x: number, z: number): number => {
    const u = x / m(W) + 0.5, v = z / m(D) + 0.5;
    const curl = Math.max(0, (u - 0.93) / 0.07) * Math.max(0, (v - 0.85) / 0.15);
    return m(0.006 * Math.exp(-Math.pow((u - ruckAt) * 9, 2)) + curl * curl * 0.05);
  };
  b.add(tp('cloth', woven({ w: m(W), d: m(D), t: m(T), nu: NU, nv: NV, cell: pattern, lift })));
  // the fringes at both short ends: the warp's loose ends, cream strands with shadow between
  const strand = rgbOf('wool-cream'), gap = mixRgb(rgbOf('wool-cream'), rgbOf('leather-dark'), 0.45);
  for (const s of [-1, 1]) {
    const len = 0.05 + R.range(0, 0.015);
    const fringe = woven({ w: m(len), d: m(D - 0.04), t: m(0.003), nu: 1, nv: 24, cell: (_i, j) => (j % 2 ? gap : strand) });
    b.add(tp('cloth', transform(fringe, Tm(s * (W / 2 + len / 2), 0, 0))));
  }
  return stand(b);
}

/**
 * The doormat: plain coir for inside a door, its edge bound in dark cloth, the pile rough and worn down and darker
 * along the middle where feet land. No pattern at all (nothing that could read as a word or a picture).
 */
export function doormat(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('doormat', seed, 0.05);
  const W = 0.75, D = 0.45, T = 0.016, bind = 0.025;
  const NU = 16, NV = 10;
  const coir = rgbOf('coir'), trodden = mixRgb(rgbOf('coir'), rgbOf('soil'), 0.4);
  // the middle, where feet land: an oval across the mat a little off centre (seeded)
  const mx = R.spread(0.06), mz = R.spread(0.03);
  const worn = (x: number, z: number): number => Math.max(0, 1 - Math.hypot((x - mx) / 0.26, (z - mz) / 0.15));
  const p1 = R.range(0, 6.3), p2 = R.range(0, 6.3);
  const pile = woven({
    w: m(W - bind * 2), d: m(D - bind * 2), t: m(T), nu: NU, nv: NV,
    cell: () => coir,
    // the pile rough (seeded bristle-height noise), pressed down where it is trodden
    lift: (x, z) => {
      const xm = x * 0.3, zm = z * 0.3;
      return m(0.0025 * Math.sin(xm * 97 + zm * 31 + p1) * Math.sin(zm * 83 - xm * 19 + p2) - 0.005 * worn(xm, zm));
    },
  });
  // the colour smooth across the corners (not cell by cell): a slow mottle in the fibre, darker where it is trodden
  colourBy(pile, (x, _y, z) => {
    const xm = x * 0.3, zm = z * 0.3;
    const k = 1 + 0.045 * Math.sin(xm * 23 + zm * 7 + p1) * Math.sin(zm * 29 - xm * 5 + p2);
    const c = mixRgb(coir, trodden, Math.min(1, worn(xm, zm) * 1.2));
    return [c[0] * k, c[1] * k, c[2] * k];
  });
  b.add(tp('cloth', transform(pile, Tm(0, 0.002, 0))));
  // the binding round the edge: a band of dark cloth folded over the cut pile
  for (const s of [-1, 1]) {
    b.add(tp('cloth', box(0, 0, s * (D / 2 - bind / 2), W, T + 0.004, bind, 0.004), 'leather-dark', { seed: seed + 1 + s, shade: 1.1 }));
    b.add(tp('cloth', box(s * (W / 2 - bind / 2), 0, 0, bind, T + 0.004, D - bind * 2 + 0.002, 0.004), 'leather-dark', { seed: seed + 3 + s, shade: 1.1 }));
  }
  return stand(b);
}

/** A round side table: a walnut top on a turned pedestal with three splayed feet. */
export function sideTable(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('sideTable', seed, 0.15);
  const H = 0.56, r = 0.25;
  // the top; its rounded edge rubbed paler where hands and knees have passed it, more on the side that faces the
  // room (+z) than at the back, in patches round it (seeded)
  const top = tintThing(turned([[0, 0], [r - 0.01, 0, { fillet: 0.006 }], [r, 0.012, { fillet: 0.012 }], [r, 0.022, { fillet: 0.008 }], [0, 0.026]], { segs: 40 }), 'walnut', { seed: seed + 1, jitter: 0.03 });
  const ph = R.range(0, 6.3);
  wear(top, 'oak', (x, y, z) => {
    const rr = Math.hypot(x, z);
    if (rr < m(r - 0.012)) return 0;
    const a = Math.atan2(z, x);
    return ramp(m(0.004), m(0.014), y) * (0.18 + 0.14 * Math.sin(a) + 0.1 * Math.sin(a * 3 + ph));
  });
  b.add(tp('wood', transform(top, Tm(0, H - 0.026, 0))));
  // an apron under the top
  b.add(tp('wood', transform(turned([[0, 0], [r * 0.6, 0, { sharp: true }], [r * 0.6, 0.05, { fillet: 0.006 }], [0, 0.05]], { segs: 28 }), Tm(0, H - 0.076, 0)), 'walnut', { seed: seed + 2, shade: 0.9 }));
  // the pedestal, turned: a vase, a ring, a column
  b.add(tp('wood', transform(turned([[0, 0], [0.06, 0, { fillet: 0.01 }], [0.075, 0.08, { fillet: 0.04 }], [0.035, 0.16, { fillet: 0.02 }], [0.045, 0.19, { fillet: 0.006 }], [0.03, 0.22, { fillet: 0.01 }], [0.028, 0.4], [0.045, 0.42, { fillet: 0.008 }], [0.04, H - 0.076, { sharp: true }], [0, H - 0.076]], { segs: 18 }), Tm(0, 0.04, 0)), 'walnut', { seed: seed + 3 }));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a), z = Math.sin(a);
    b.add(tp('wood', tube([[x * 0.04, 0.1, z * 0.04], [x * 0.16, 0.035, z * 0.16], [x * 0.24, 0.012, z * 0.24]], 0.016, { bendR: 0.12, ends: 'round' }), 'walnut', { seed: seed + 4 + k }));
    // a turned pad under each leg's end, so it stands on a foot rather than a cut stick
    b.add(tp('wood', transform(turned([[0, 0], [0.024, 0, { fillet: 0.003 }], [0.021, 0.014, { fillet: 0.005 }], [0, 0.017]], { segs: 14 }), Tm(x * 0.245, -0.004, z * 0.245)), 'walnut', { seed: seed + 8 + k, shade: 0.85 }));
  }
  return stand(b);
}

/** A bookshelf: oak, five shelves, a back of boards; left empty for whatever the house puts on it. */
export function bookshelf(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('bookshelf', seed, 0.2);
  const W = 0.9, H = 1.8, D = 0.32, t = 0.025;
  const oak = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.06, shade, warm: 0.02 });
  for (const s of [-1, 1]) b.add(tp('wood', box(s * (W / 2 - t / 2), 0, 0, t, H, D, 0.006), 'oak', oak(1 + s)));
  b.add(tp('wood', box(0, H - t, 0.005, W + 0.02, t, D + 0.02, 0.008), 'oak', oak(3, 1.03)));
  // a plinth set back under the bottom shelf
  b.add(tp('wood', box(0, 0, D / 2 - 0.04, W - t * 2, 0.07, 0.02, 0.004), 'oak', oak(4, 0.9)));
  // shelves: fixed spacing, each sagging the least amount
  const ys = [0.07, 0.42, 0.76, 1.1, 1.44];
  ys.forEach((y, k) => b.add(tp('wood', box(0, y, 0.005, W - t * 2, t, D - 0.03, 0.005), 'oak', oak(5 + k, 0.98 + R.spread(0.03)))));
  // the back: vertical tongue-and-groove boards
  const n = 6;
  for (let k = 0; k < n; k++) b.add(tp('wood', box(-W / 2 + t + (k + 0.5) * ((W - t * 2) / n), 0.0, -D / 2 + 0.008, (W - t * 2) / n - 0.002, H - t, 0.012, 0.003), 'oak', oak(12 + k, 0.82)));
  // shelf pins under each shelf (brass)
  if (b.detail === 'high')
    for (const y of ys.slice(1))
      for (const s of [-1, 1])
        for (const z of [-D / 2 + 0.05, D / 2 - 0.06]) b.small(tp('brass', cbox(s * (W / 2 - t) - 0.004 * s, y - 0.006, z - 0.003, s * (W / 2 - t) + 0.006 * -s, y, z + 0.003, 0.001), 'brass', { seed: seed + 30 }));
  return stand(b);
}

/** A three-legged stool: an ash seat, worn, on splayed legs with a ring of stretchers. */
export function stool(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('stool', seed, 0.12);
  const H = 0.62, r = 0.17;
  const seat = turned([[0, 0], [r - 0.01, 0, { fillet: 0.006 }], [r, 0.016, { fillet: 0.014 }], [r - 0.005, 0.035, { fillet: 0.01 }], [0, 0.03]], { segs: 32 });
  b.add(tp('wood', transform(seat, Tm(0, H - 0.035, 0)), 'ash', { seed: seed + 1 }));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2 + R.spread(0.05);
    const x = Math.cos(a), z = Math.sin(a);
    const leg = tintThing(tube([[x * 0.09, H - 0.03, z * 0.09], [x * 0.2, 0.012, z * 0.2]], 0.017, { ends: 'round' }), 'oak', { seed: seed + 2 + k });
    // the feet greyed by the floor
    b.add(tp('wood', wear(leg, 'soil', (_x, y) => 0.35 * (1 - ramp(m(0.01), m(0.05), y)))));
    // the leg's tenon comes through the seat, wedged across the grain: end grain, a dark kerf
    const ty = H - 0.035 + 0.0327;
    b.small(tp('wood', transform(turned([[0, 0], [0.0165, 0, { sharp: true }], [0.0165, 0.0012, { fillet: 0.0006 }], [0, 0.0014]], { segs: 12 }), Tm(x * 0.09, ty - 0.0008, z * 0.09)), 'oak', { seed: seed + 8 + k, shade: 0.78 }));
    b.small(tp('wood', transform(rbox(0, 0, 0, 0.03, 0.0012, 0.0016, 0.0004), chain(Tm(x * 0.09, ty - 0.0002, z * 0.09), new Matrix4().makeRotationY(-a))), 'bark', { seed: seed + 11 + k }));
    const a2 = a + (Math.PI * 2) / 3;
    const p = (t: number, aa: number): [number, number, number] => [Math.cos(aa) * (0.09 + 0.11 * t), H - 0.03 - (H - 0.042) * t, Math.sin(aa) * (0.09 + 0.11 * t)];
    b.add(tp('wood', tube([p(0.72, a), p(0.72, a2)], 0.009), 'oak', { seed: seed + 5 + k, shade: 0.95 }));
  }
  return stand(b);
}

/** A loose cushion: wool, with piping, the shape of having been leaned on. */
export function looseCushion(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('cushion', seed, 0.1);
  const w = 0.45, h = 0.14, d = 0.45;
  b.add(tp('cloth', pillow({ w, h, d, box: 1.0, waist: 0.04, sat: 0.18, satAt: [0.4, 0.3], seed: seed + 1 }), 'wool-moss', { seed: seed + 2 }));
  // a button in the middle, pulled in
  b.add(tp('cloth', transform(turned([[0, 0], [0.014, 0, { fillet: 0.004 }], [0.013, 0.008, { fillet: 0.004 }], [0, 0.009]], { segs: 10 }), Tm(R.spread(0.01), h * 0.86, 0)), 'wool-cream', { seed: seed + 3 }));
  return stand(b);
}

/** The blanket: a wool throw, folded in thirds and then sat on, one corner fallen open, a fringe at one end. */
export function blanket(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('blanket', seed, 0.1);
  const W = 0.55, D = 0.42;
  const base = rgbOf('wool-rust'), deep = mixRgb(rgbOf('wool-rust'), rgbOf('leather-dark'), 0.4);
  // three layers, each a little different, pressed down in the middle where it was sat on
  for (let k = 0; k < 3; k++) {
    const y0 = 0.012 + k * 0.026;
    const g = clothSheet({
      nu: 18, nv: 10, t: m(0.016),
      at: (u, v) => {
        const x = (u - 0.5) * (W - k * 0.01), z = (v - 0.5) * (D - k * 0.012);
        const press = 0.018 * k * Math.exp(-((u - 0.45) ** 2) * 6 - (v - 0.5) ** 2 * 6);
        const lump = 0.004 * Math.sin(u * 11 + k * 2 + R.range(0, 1)) * Math.sin(v * 7 + k);
        // the top layer's front corner has fallen open and hangs over the front
        let y = y0 - press + lump;
        let zz = z;
        if (k === 2 && u > 0.55 && v > 0.65) {
          const t = Math.min(1, ((u - 0.55) / 0.45) * ((v - 0.65) / 0.35) * 3);
          y += 0.012 * t;
          zz += 0.03 * t;
        }
        return [m(x), m(y), m(zz)];
      },
    });
    // one colour a layer (no stripe: vertex colour on a coarse grid steps into shapes that read as writing); the
    // middle layer shows darker where it turns under the top one
    colourBy(g, () => (k === 1 ? deep : base));
    b.add(tp('cloth', g));
  }
  // the fold's rolled edges at left and right
  for (const s of [-1, 1]) b.add(tp('cloth', tube([[s * (W / 2 - 0.005), 0.035, -D / 2 + 0.01], [s * (W / 2 - 0.005), 0.035, D / 2 - 0.01]], 0.03, { ends: 'round', segs: 10 }), 'wool-rust', { seed: seed + 10 + s, shade: 0.95 }));
  // a fringe at the visible end
  if (b.detail === 'high')
    for (let k = 0; k < 22; k++) {
      const x = -W / 2 + 0.03 + k * ((W - 0.06) / 21);
      b.small(tp('cloth', tube([[x, 0.07, D / 2 - 0.01], [x + R.spread(0.005), 0.05, D / 2 + 0.03]], 0.0025, { segs: 3 }), 'wool-rust', { seed: seed + 20 + k, shade: 1.12 }));
    }
  return stand(b);
}
