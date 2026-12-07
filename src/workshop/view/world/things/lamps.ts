/**
 * The lights (furniture): a floor lamp, a table lamp, a pendant globe, a lantern. Each has a source one can see,
 * and says where it is (`glow`): the house puts the real light there. A shade or a globe reads as lit from inside
 * when the lamps are on (the things' materials `setLit`), a bulb or a flame glows; off, they are cloth, opal glass,
 * a pale bulb and a wick.
 *
 * The lantern is a hero: a hurricane lantern with its fount, burner, glass and guard, its bail, soot on the glass.
 */
import { Matrix4 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform, deform } from '../../kit/deform.ts';
import { chain, noShadow } from '../../kit/compose.ts';
import { tp, finishAll, clothSheet } from '../kit/things.ts';
import { begin, stand, rbox, turned, tube, curveTube, Tm, m } from './shared.ts';

/** Where each lamp's light comes from, in metres from its origin (the table maps these to house units). */
export const GLOW_AT = {
  floorLamp: [0, 1.38, 0] as const,
  tableLamp: [0, 0.36, 0] as const,
  pendantGlobe: [0, 0.17, 0] as const,
  lantern: [0, 0.13, 0] as const,
};

/** A drum shade: cloth wrapped round, tapering, open top and bottom, its rims wire. */
function drumShade(rTop: number, rBot: number, h: number, y0: number): ReturnType<typeof clothSheet> {
  return clothSheet({
    nu: 40, nv: 6, t: m(0.003), wrapU: true,
    at: (u, v) => {
      const a = u * Math.PI * 2;
      const r = rBot + (rTop - rBot) * v;
      return [m(Math.cos(a) * r), m(y0 + v * h), m(Math.sin(a) * r)];
    },
  });
}

/** A bulb: a pear of glass on a short neck, glowing when lit. */
function bulb(y: number, r = 0.03): ReturnType<typeof turned> {
  return transform(turned([[0, 0], [r * 0.45, 0, { sharp: true }], [r * 0.5, r * 0.6], [r, r * 1.6, { fillet: r * 0.6 }], [r * 0.6, r * 2.5, { fillet: r * 0.4 }], [0, r * 2.7]], { segs: 16 }), Tm(0, y, 0));
}

export function floorLamp(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('floorLamp', seed, 0.15);
  const H = 1.62;
  // a weighted round base, a brass stem with a joint, a socket, a linen drum shade
  b.add(tp('metal', turned([[0, 0], [0.15, 0, { fillet: 0.006 }], [0.15, 0.018, { fillet: 0.012 }], [0.05, 0.04, { fillet: 0.03 }], [0, 0.045]], { segs: 36 }), 'iron', { seed: seed + 1 }));
  b.add(tp('brass', tube([[0, 0.04, 0], [0, 0.8, 0]], 0.011), 'brass', { seed: seed + 2 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.018, 0, { fillet: 0.004 }], [0.018, 0.03, { fillet: 0.004 }], [0, 0.03]], { segs: 12 }), Tm(0, 0.8, 0)), 'brass', { seed: seed + 3, shade: 0.9 }));
  b.add(tp('brass', tube([[0, 0.83, 0], [0, 1.3, 0]], 0.009), 'brass', { seed: seed + 4 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.02, 0, { fillet: 0.004 }], [0.022, 0.06, { fillet: 0.004 }], [0.012, 0.07], [0, 0.07]], { segs: 12 }), Tm(0, 1.28, 0)), 'brass', { seed: seed + 5 }));
  // the harp that holds the shade
  b.add(tp('brass', curveTube([[-0.12, 1.32, 0], [-0.1, 1.44, 0], [0, 1.6, 0], [0.1, 1.44, 0], [0.12, 1.32, 0]], 0.003, { segs: 5 }), 'brass', { seed: seed + 6 }));
  // the finial that holds the shade down on the harp, just above the shade's top
  b.small(tp('brass', transform(turned([[0, 0], [0.008, 0, { sharp: true }], [0.011, 0.012, { fillet: 0.004 }], [0.006, 0.024, { fillet: 0.003 }], [0.004, 0.03, { fillet: 0.002 }], [0, 0.034]], { segs: 10 }), Tm(0, 1.598, 0)), 'brass', { seed: seed + 10, shade: 0.95 }));
  // the height joint's thumbscrew, its knurled head turned out to one side
  b.small(tp('brass', transform(turned([[0, 0], [0.003, 0, { sharp: true }], [0.003, 0.012], [0.009, 0.013, { fillet: 0.002 }], [0.009, 0.022, { fillet: 0.002 }], [0, 0.023]], { segs: 10 }), chain(Tm(0.016, 0.815, 0), new Matrix4().makeRotationZ(-Math.PI / 2))), 'brass', { seed: seed + 11, shade: 0.85 }));
  b.add(noShadow(tp('glow', bulb(1.34, 0.032), 'bulb-warm')));
  // the shade
  b.add(tp('shade', drumShade(0.17, 0.23, 0.32, H - 0.33), 'linen', { seed: seed + 7 }));
  for (const [r, y] of [[0.17, H - 0.01], [0.23, H - 0.33]] as const)
    b.add(tp('brass', transform(turned([[r, 0], [r + 0.004, 0.002, { fillet: 0.002 }], [r, 0.004]], { segs: 40, caps: false }), Tm(0, y - 0.002, 0)), 'brass', { seed: seed + 8 }));
  // the pull chain
  const pull = 1.18 + R.spread(0.01);
  b.small(tp('brass', tube([[0.02, 1.3, 0], [0.025, pull, 0.005]], 0.0015, { segs: 3 }), 'brass', { seed: seed + 9 }));
  b.small(tp('brass', transform(turned([[0, 0], [0.004, 0.002, { fillet: 0.003 }], [0.0045, 0.012, { fillet: 0.003 }], [0, 0.015]], { segs: 8 }), Tm(0.025, pull - 0.014, 0.005)), 'brass', { seed: seed + 12 }));
  // the shade's seam at its back: the cloth's two ends lapped and glued
  b.small(tp('shade', transform(rbox(0, 0, 0, 0.012, 0.318, 0.003, 0.001), chain(Tm(0, H - 0.33, -0.232), new Matrix4().makeRotationX(Math.atan((0.23 - 0.17) / 0.32)))), 'linen', { seed: seed + 13, shade: 0.92 }));
  // (no cord across the floor: the house runs no cords, and the lamp stands centred on its light)
  return stand(b);
}

export function tableLamp(seed = 1): Piece {
  const b = begin('tableLamp', seed, 0.1);
  // a glazed clay gourd, a brass neck, a pleated-looking linen shade
  const body = turned([[0, 0], [0.07, 0, { fillet: 0.01 }], [0.1, 0.06, { fillet: 0.05 }], [0.09, 0.15, { fillet: 0.05 }], [0.04, 0.22, { fillet: 0.02 }], [0.03, 0.25, { sharp: true }], [0, 0.25]], { segs: 32 });
  // finish 1 above the foot: glazed; a dry clay foot ring
  const s = body.getAttribute('surf');
  const pos = body.getAttribute('position');
  for (let i = 0; i < s.count; i++) s.setZ(i, pos.getY(i) > m(0.015) ? 1 : 0);
  b.add(tp('clay', body, 'glaze-teal', { seed: seed + 1 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.022, 0, { fillet: 0.004 }], [0.012, 0.02], [0.01, 0.07], [0.016, 0.08, { fillet: 0.003 }], [0, 0.085]], { segs: 12 }), Tm(0, 0.25, 0)), 'brass', { seed: seed + 2 }));
  b.add(noShadow(tp('glow', bulb(0.33, 0.024), 'bulb-warm')));
  // the socket's turn key, under the shade's edge where a hand finds it
  b.small(tp('brass', transform(turned([[0, 0], [0.0025, 0, { sharp: true }], [0.0025, 0.014], [0.006, 0.015, { fillet: 0.002 }], [0.006, 0.02, { fillet: 0.002 }], [0, 0.021]], { segs: 8 }), chain(Tm(0.012, 0.318, 0), new Matrix4().makeRotationZ(-Math.PI / 2))), 'brass', { seed: seed + 4 }));
  b.small(tp('brass', transform(rbox(0, 0, 0, 0.003, 0.012, 0.009, 0.001), Tm(0.034, 0.312, 0)), 'brass', { seed: seed + 5 }));
  // the harp's finial on the shade's top
  b.small(tp('brass', transform(turned([[0, 0], [0.007, 0, { sharp: true }], [0.009, 0.01, { fillet: 0.004 }], [0.004, 0.02, { fillet: 0.002 }], [0, 0.024]], { segs: 10 }), Tm(0, 0.52, 0)), 'brass', { seed: seed + 6 }));
  b.small(tp('brass', tube([[0, 0.36, 0], [0, 0.52, 0]], 0.0025, { segs: 4 }), 'brass', { seed: seed + 7 }));
  const shade = drumShade(0.1, 0.17, 0.22, 0.3);
  // soft pleats round the shade
  deform(shade, (x, y, z) => {
    const a = Math.atan2(z, x);
    const k = 1 + 0.015 * Math.cos(a * 36);
    return [x * k, y, z * k];
  }, { keepSurf: true });
  b.add(tp('shade', shade, 'linen', { seed: seed + 3 }));
  return stand(b);
}

export function pendantGlobe(seed = 1): Piece {
  const b = begin('pendantGlobe', seed, 0.1);
  const D = 0.34, drop = 0.75;
  // the opal globe with its brass gallery, hung on a cloth cord from a ceiling cup
  const globe = turned([[0, 0], [D * 0.25, 0.006, { fillet: 0.03 }], [D / 2, D * 0.45, { fillet: 0.12 }], [D * 0.42, D * 0.82, { fillet: 0.06 }], [D * 0.16, D - 0.01, { fillet: 0.01 }], [D * 0.15, D, { sharp: true }], [0, D]], { segs: 36 });
  b.add(tp('shade', finishAll(globe, 1), 'globe-glass', { seed: seed + 1 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.06, 0, { fillet: 0.004 }], [0.065, 0.025, { fillet: 0.006 }], [0.03, 0.05, { fillet: 0.01 }], [0.012, 0.06], [0, 0.06]], { segs: 20 }), Tm(0, D - 0.01, 0)), 'brass', { seed: seed + 2 }));
  b.add(noShadow(tp('glow', bulb(D * 0.35, 0.03), 'bulb-warm')));
  b.add(tp('cloth', tube([[0, D + 0.05, 0], [0, D + drop - 0.03, 0]], 0.0045, { segs: 6 }), 'ink', { seed: seed + 3, shade: 1.4 }));
  // the cord's grip where it enters the gallery, and the gallery's three thumbscrews holding the glass
  b.small(tp('brass', transform(turned([[0, 0], [0.008, 0, { fillet: 0.002 }], [0.007, 0.025, { fillet: 0.002 }], [0, 0.028]], { segs: 10 }), Tm(0, D + 0.045, 0)), 'brass', { seed: seed + 5, shade: 0.9 }));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    b.small(tp('brass', transform(turned([[0, 0], [0.0025, 0, { sharp: true }], [0.0025, 0.008], [0.006, 0.009, { fillet: 0.002 }], [0.006, 0.014, { fillet: 0.002 }], [0, 0.015]], { segs: 8 }), chain(Tm(Math.cos(a) * 0.058, D + 0.004, Math.sin(a) * 0.058), new Matrix4().makeRotationY(-a), new Matrix4().makeRotationZ(-Math.PI / 2))), 'brass', { seed: seed + 6 + k }));
  }
  b.add(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.05, 0.03, { fillet: 0.006 }], [0.05, 0.04, { sharp: true }], [0, 0.04]], { segs: 20 }), Tm(0, D + drop - 0.04, 0)), 'brass', { seed: seed + 4 }));
  return stand(b);
}

/** The lantern (a hero): a hurricane lantern, its flame the light. */
export function lantern(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('lantern', seed, 0.06);
  const hi = b.detail === 'high';
  // the fount: a squat tank on a rolled foot
  b.add(tp('brass', turned([[0, 0], [0.07, 0, { fillet: 0.004 }], [0.074, 0.008, { fillet: 0.004 }], [0.066, 0.014], [0.08, 0.035, { fillet: 0.025 }], [0.07, 0.06, { fillet: 0.02 }], [0.03, 0.072, { fillet: 0.01 }], [0, 0.072]], { segs: 32 }), 'brass', { seed: seed + 1, jitter: 0.03 }));
  // a dent in the fount (seeded): it has been knocked about
  // the filler cap
  b.add(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.012, 0.01, { fillet: 0.003 }], [0, 0.012]], { segs: 10 }), Tm(0.05, 0.055, 0.02)), 'brass', { seed: seed + 2, shade: 0.85 }));
  // the burner and its wick-winder
  b.add(tp('metal', transform(turned([[0, 0], [0.032, 0, { sharp: true }], [0.036, 0.012, { fillet: 0.003 }], [0.03, 0.03], [0.022, 0.034], [0, 0.034]], { segs: 18 }), Tm(0, 0.07, 0)), 'brass', { seed: seed + 3, shade: 0.75 }));
  b.add(tp('metal', transform(turned([[0, 0], [0.004, 0, { sharp: true }], [0.004, 0.035], [0.011, 0.037, { fillet: 0.002 }], [0.011, 0.045, { fillet: 0.002 }], [0, 0.045]], { segs: 10 }), chain(Tm(0.034, 0.088, 0), new Matrix4().makeRotationZ(-Math.PI / 2))), 'brass', { seed: seed + 4 }));
  // the wick and the flame
  b.add(tp('cloth', rbox(0, 0.1, 0, 0.014, 0.008, 0.004, 0.0015), 'leather-dark', { seed: seed + 5 }));
  const flame = turned([[0, 0], [0.006, 0.004, { fillet: 0.004 }], [0.009, 0.016, { fillet: 0.008 }], [0.005, 0.034, { fillet: 0.006 }], [0, 0.05]], { segs: 14 });
  b.add(noShadow(tp('glow', transform(flame, chain(Tm(0, 0.107, 0), new Matrix4().makeScale(1, 1, 0.55))), 'flame')));
  // the globe: clear glass, a bulging chimney, soot at its throat
  const glass = turned([[0.034, 0], [0.048, 0.02, { fillet: 0.02 }], [0.07, 0.08, { fillet: 0.05 }], [0.05, 0.15, { fillet: 0.04 }], [0.032, 0.175, { fillet: 0.01 }], [0.032, 0.185]], { segs: 32, caps: false });
  b.add(tp('clear', transform(glass, Tm(0, 0.1, 0)), 'glaze-cream', { seed: seed + 6 }));
  // the guard: wire hoops and uprights round the glass
  for (const [r, y] of [[0.08, 0.17], [0.06, 0.24]] as const)
    b.add(tp('metal', transform(turned([[r - 0.003, 0], [r, 0.0015, { fillet: 0.0015 }], [r - 0.003, 0.003]], { segs: 32, caps: false }), Tm(0, y, 0)), 'iron', { seed: seed + 7 }));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const p = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
    b.add(tp('metal', curveTube([p(0.07, 0.07), p(0.082, 0.17), p(0.06, 0.245), p(0.045, 0.285)], 0.0022, { segs: 4 }), 'iron', { seed: seed + 8 + k }));
  }
  // the top: a vented cap with a crown
  b.add(tp('brass', transform(turned([[0, 0], [0.045, 0, { fillet: 0.004 }], [0.05, 0.012, { fillet: 0.006 }], [0.035, 0.03, { fillet: 0.01 }], [0.018, 0.035], [0, 0.036]], { segs: 24 }), Tm(0, 0.282, 0)), 'brass', { seed: seed + 12, shade: 0.9 }));
  if (hi)
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      b.small(tp('metal', transform(rbox(0, 0, 0, 0.004, 0.008, 0.006, 0.0015, { segs: 1 }), chain(Tm(Math.cos(a) * 0.043, 0.292, Math.sin(a) * 0.043), new Matrix4().makeRotationY(-a))), 'ink', { seed: seed + 13 }));
    }
  // the bail: a wire handle stood up from two ears on the guard's top hoop, with a wooden grip (upright, so the lantern
  // stands centred on its flame)
  const tilt = 0;
  const bail = (t: number): [number, number, number] => {
    const a = Math.PI * t;
    const x = -Math.cos(a) * 0.062, y = Math.sin(a) * 0.15;
    return [x, 0.24 + y * Math.cos(tilt), y * Math.sin(tilt)];
  };
  b.add(tp('metal', curveTube(Array.from({ length: 13 }, (_, k) => bail(k / 12)), 0.0025, { segs: 4, n: 40 }), 'iron', { seed: seed + 14 }));
  const gp = bail(0.5);
  b.add(tp('wood', transform(turned([[0, 0], [0.008, 0, { fillet: 0.003 }], [0.009, 0.03], [0.008, 0.06, { fillet: 0.003 }], [0, 0.06]], { segs: 10 }), chain(Tm(gp[0] - 0.03, gp[1], gp[2]), new Matrix4().makeRotationZ(-Math.PI / 2))), 'ash', { seed: seed + 15 }));
  for (const s of [-1, 1]) b.add(tp('metal', transform(turned([[0, 0], [0.006, 0, { fillet: 0.002 }], [0.006, 0.006, { fillet: 0.002 }], [0, 0.006]], { segs: 8 }), chain(Tm(s * 0.057, 0.24, 0), new Matrix4().makeRotationZ(-s * Math.PI / 2))), 'iron', { seed: seed + 16 }));
  return stand(b);
}
