/**
 * Beside the hearth (furniture; the hearth and its fire are the house's): split logs stacked in an iron rack, and
 * a stand of fire tools, the poker's tip darkened by the fire.
 */
import { Matrix4 } from 'three';
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { extrude } from '../../kit/solids.ts';
import { tp, colourBy, rgbOf, mixRgb } from '../kit/things.ts';
import { begin, stand, rbox, turned, tube, curveTube, Tm, m } from './shared.ts';

/** One split log: a wedge of round with bark on its curved side, pale split faces, darker end grain. */
interface Split {
  g: ReturnType<typeof extrude>;
  /** across the section (local x), from apex side to far side, and its height (local y), metres */
  x0: number;
  x1: number;
  top: number;
}

/**
 * One split log lying on one of its split faces: the section is a sector of a round (a quarter to a third), its
 * apex at the origin and its first split face along +x on y = 0, so it rests flat; extruded `len` along z.
 */
function splitLog(R: ReturnType<typeof rng>, len: number, r: number): Split {
  const span = R.range(1.25, 2.0);
  const pts: Array<[number, number]> = [[0, 0]];
  let x0 = 0, x1 = 0, top = 0;
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * span;
    const rr = k === 0 ? r : r * (1 + R.spread(0.04));
    const p: [number, number] = [Math.cos(a) * rr, k === 0 ? 0 : Math.sin(a) * rr];
    pts.push(p);
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    top = Math.max(top, p[1]);
  }
  const g = extrude(pts.map(([x, y]) => [m(x), m(y)] as [number, number]), m(len), { radius: 0, bevel: m(0.005), segs: 1 });
  // bark on the outside, split wood on the faces, end grain darker
  const bark = rgbOf('bark'), split = rgbOf('birch'), end = mixRgb(rgbOf('birch'), rgbOf('oak'), 0.55);
  const nrm = g.getAttribute('normal');
  colourBy(g, (x, y, _z, i) => {
    if (Math.abs(nrm.getZ(i)) > 0.7) return end;
    return Math.hypot(x, y) / m(r) > 0.82 ? bark : split;
  });
  return { g, x0, x1, top };
}

/**
 * Split logs stacked in an iron rack: two U-shaped ends joined by two rails along the bottom, on four short feet.
 * The logs (length along x) are longer than the rack, so they rest on the rails and overhang both ends; each lies on
 * a split face, and each row rests on the highest log under it.
 */
export function firewood(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('firewood', seed, 0.12);
  const W = 0.36, D = 0.36, len = 0.46, railY = 0.05, ironR = 0.008;
  for (const s of [-1, 1]) {
    const x = (s * W) / 2;
    // an end: a U of bar, its bottom on the feet
    b.add(tp('metal', tube([[x, 0.42, -D / 2], [x, railY, -D / 2], [x, railY, D / 2], [x, 0.42, D / 2]], ironR, { bendR: 0.04 }), 'iron', { seed: seed + 1 + s }));
    for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) b.add(tp('metal', tube([[x, 0, z], [x, railY, z]], ironR), 'iron', { seed: seed + 3 }));
  }
  // the rails the logs lie on, running end to end
  const railZ = 0.11;
  for (const z of [-railZ, railZ]) b.add(tp('metal', tube([[-W / 2, railY, z], [W / 2, railY, z]], ironR * 0.9), 'iron', { seed: seed + 4 }));
  // the logs, row by row across the rack (z), each row on the tops of the one below
  type Laid = { z0: number; z1: number; top: number };
  let below: Laid[] = [{ z0: -D / 2, z1: D / 2, top: railY + ironR }];
  const rows = 4;
  for (let row = 0; row < rows; row++) {
    const laid: Laid[] = [];
    let z = -D / 2 + 0.014 + (row % 2) * 0.03 + R.range(0, 0.01);
    for (;;) {
      const r = R.range(0.06, 0.075);
      const log = splitLog(R, len + R.spread(0.03), r);
      const w = log.x1 - log.x0;
      if (z + w > D / 2 - 0.012) break;
      // rest on the highest thing under its span (sunk a hair, so it sits rather than hovers)
      let base = 0;
      for (const l of below) if (l.z1 > z && l.z0 < z + w) base = Math.max(base, l.top);
      base -= 0.003;
      // the log's section lies across z: turned a quarter about y, one way or the other (which split face shows)
      const flip = R() < 0.5;
      const ox = R.spread(0.02);
      const place = flip
        ? chain(Tm(-len / 2 + ox, base, z + log.x1), new Matrix4().makeRotationY(Math.PI / 2))
        : chain(Tm(len / 2 + ox, base, z - log.x0), new Matrix4().makeRotationY(-Math.PI / 2));
      b.add(tp('wood', transform(log.g, place)));
      laid.push({ z0: z, z1: z + w, top: base + log.top });
      z += w + R.range(0.004, 0.012);
    }
    below = laid;
  }
  return stand(b);
}

/** A stand of fire tools: a weighted base, a post with four hooks, and the four tools hanging from them. */
export function fireTools(seed = 1): Piece {
  const b = begin('fireTools', seed, 0.1);
  const H = 0.78;
  // the stand: a weighted base, a post, a hook bar with four hooks
  b.add(tp('metal', turned([[0, 0], [0.12, 0, { fillet: 0.006 }], [0.12, 0.015, { fillet: 0.008 }], [0.04, 0.035, { fillet: 0.02 }], [0, 0.04]], { segs: 20 }), 'iron', { seed: seed + 1 }));
  b.add(tp('metal', tube([[0, 0.03, 0], [0, H, 0]], 0.009), 'iron', { seed: seed + 2 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.022, 0.02, { fillet: 0.01 }], [0.008, 0.05, { fillet: 0.004 }], [0, 0.055]], { segs: 12 }), Tm(0, H, 0)), 'brass', { seed: seed + 3 }));
  const hookY = H - 0.06;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const c = Math.cos(a), s = Math.sin(a);
    b.add(tp('metal', curveTube([[0, hookY, 0], [c * 0.06, hookY, s * 0.06], [c * 0.075, hookY + 0.02, s * 0.075]], 0.004, { segs: 4, n: 10 }), 'iron', { seed: seed + 4 + k }));
    // each tool hangs from its hook: a brass-knobbed handle, an iron shaft, its head well above the base
    const top: [number, number, number] = [c * 0.068, hookY - 0.01, s * 0.068];
    const foot: [number, number, number] = [c * 0.11, 0.24, s * 0.11];
    b.add(tp('brass', transform(turned([[0, 0], [0.01, 0, { fillet: 0.004 }], [0.014, 0.025, { fillet: 0.008 }], [0, 0.04]], { segs: 10 }), Tm(top[0], top[1] - 0.005, top[2])), 'brass', { seed: seed + 8 + k }));
    b.add(tp('metal', curveTube([[top[0], top[1] - 0.004, top[2]], [top[0], top[1] + 0.015, top[2]], [c * 0.06, hookY + 0.025, s * 0.06]], 0.0025, { segs: 4, n: 10 }), 'iron', { seed: seed + 12 }));
    b.add(tp('metal', tube([top, foot], 0.0055, { segs: 6 }), 'iron', { seed: seed + 16 + k }));
    // the head's frame: at the shaft's foot, local x pointing out from the post, z along the circle
    const head = chain(Tm(...foot), new Matrix4().makeRotationY(-a));
    if (k === 0) {
      // the poker: a straight spike and a hook curling out from it, the tip darkened
      b.add(tp('metal', transform(tube([[0, 0.01, 0], [0, -0.12, 0]], 0.0055, { ends: 'round', segs: 6 }), head), 'iron', { seed: seed + 20, shade: 0.7 }));
      b.add(tp('metal', transform(curveTube([[0, -0.06, 0], [0.03, -0.072, 0], [0.042, -0.05, 0], [0.036, -0.035, 0]], 0.0045, { segs: 5, n: 16 }), head), 'iron', { seed: seed + 20, shade: 0.7 }));
    } else if (k === 1) {
      // the shovel: a broad flat pan hanging upright, its sides turned out, a collar where the shaft goes in
      b.add(tp('metal', transform(rbox(0.004, -0.16, 0, 0.005, 0.135, 0.11, 0.004), head), 'iron', { seed: seed + 21 }));
      for (const sd of [-1, 1]) b.add(tp('metal', transform(rbox(0.014, -0.16, sd * 0.055, 0.022, 0.12, 0.004, 0.002), head), 'iron', { seed: seed + 22 }));
      b.add(tp('metal', transform(rbox(0.006, -0.03, 0, 0.014, 0.03, 0.03, 0.006), head), 'iron', { seed: seed + 22, shade: 0.85 }));
    } else if (k === 2) {
      // the brush: a brass ferrule and a full, flared head of dark bristles
      b.add(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.016, 0.03, { fillet: 0.003 }], [0, 0.03]], { segs: 12 }), chain(head, Tm(0, -0.03, 0))), 'brass', { seed: seed + 23 }));
      b.add(tp('cloth', transform(turned([[0, 0], [0.034, 0, { fillet: 0.012 }], [0.024, 0.09, { fillet: 0.01 }], [0.016, 0.1], [0, 0.1]], { segs: 14 }), chain(head, Tm(0, -0.13, 0))), 'bark', { seed: seed + 24 }));
    } else {
      // the tongs: two arms from a pin, spreading, their claws turned in
      b.add(tp('brass', transform(turned([[0, 0], [0.008, 0, { sharp: true }], [0.008, 0.012, { sharp: true }], [0, 0.012]], { segs: 10 }), chain(head, Tm(0, -0.02, -0.006), new Matrix4().makeRotationX(Math.PI / 2))), 'brass', { seed: seed + 25 }));
      for (const sd of [-1, 1])
        b.add(tp('metal', transform(curveTube([[0, 0, 0], [0, -0.03, sd * 0.012], [0, -0.1, sd * 0.03], [0, -0.135, sd * 0.03], [0, -0.15, sd * 0.012]], 0.004, { segs: 4, n: 18 }), head), 'iron', { seed: seed + 25 }));
    }
  }
  return stand(b);
}
