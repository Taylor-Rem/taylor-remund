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
function splitLog(R: ReturnType<typeof rng>, len: number, r: number): ReturnType<typeof extrude> {
  // the section: a sector of a circle (a quarter or a third), its bark side a little ragged
  const a0 = R.range(0, 6.28), span = R.range(1.3, 2.2);
  const pts: Array<[number, number]> = [[0, 0]];
  for (let k = 0; k <= 8; k++) {
    const a = a0 + (k / 8) * span;
    const rr = r * (1 + R.spread(0.05));
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const g = extrude(pts.map(([x, y]) => [m(x), m(y)] as [number, number]), m(len), { radius: m(0.006), bevel: m(0.006), segs: 2 });
  // bark on the outside, split wood on the faces, end grain darker
  const bark = rgbOf('bark'), split = rgbOf('birch'), end = mixRgb(rgbOf('birch'), rgbOf('oak'), 0.55);
  const nrm = g.getAttribute('normal');
  colourBy(g, (x, y, z, i) => {
    const nz = Math.abs(nrm.getZ(i));
    if (nz > 0.7) return end;
    const rad = Math.hypot(x, y) / m(r);
    return rad > 0.82 ? bark : split;
  });
  return g;
}

export function firewood(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('firewood', seed, 0.12);
  const W = 0.6, D = 0.36, len = 0.4;
  // the rack: an iron cradle, two hoops and a base
  for (const s of [-1, 1]) {
    b.add(tp('metal', curveTube([[s * W / 2, 0.42, -D / 2], [s * W / 2, 0.06, -D / 2], [s * W / 2, 0.02, 0], [s * W / 2, 0.06, D / 2], [s * W / 2, 0.42, D / 2]], 0.008, { segs: 6, n: 40 }), 'iron', { seed: seed + 1 + s }));
    b.add(tp('metal', tube([[s * W / 2, 0.02, -D / 2 + 0.03], [s * W / 2, 0.0, -D / 2 - 0.02]], 0.008), 'iron', { seed: seed + 3 }));
    b.add(tp('metal', tube([[s * W / 2, 0.02, D / 2 - 0.03], [s * W / 2, 0.0, D / 2 + 0.02]], 0.008), 'iron', { seed: seed + 3 }));
  }
  for (const z of [-0.12, 0.12]) b.add(tp('metal', tube([[-W / 2, 0.045, z], [W / 2, 0.045, z]], 0.007), 'iron', { seed: seed + 4 }));
  // the logs: in layers, alternating, crossing the rack (length along x)
  const rows = [5, 4, 4, 3];
  let k = 0;
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const r = R.range(0.055, 0.07);
      const z = -D / 2 + 0.06 + (i + (row % 2) * 0.5) * ((D - 0.12) / Math.max(1, n - 1 + (row % 2) * 0.5)) + R.spread(0.01);
      const y = 0.08 + row * 0.085 + R.spread(0.008);
      const g = splitLog(R, len + R.spread(0.03), r);
      b.add(tp('wood', transform(g, chain(Tm(-len / 2 + R.spread(0.02), y, z), new Matrix4().makeRotationY(Math.PI / 2 + R.spread(0.04)), new Matrix4().makeRotationZ(R.range(0, 6.28)))), undefined));
      // the end grain's rings: a darker heart on the visible end
      k++;
    }
  });
  void k;
  return stand(b);
}

export function fireTools(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('fireTools', seed, 0.1);
  const H = 0.78;
  // the stand: a weighted base, a post, a hook bar with four hooks
  b.add(tp('metal', turned([[0, 0], [0.12, 0, { fillet: 0.006 }], [0.12, 0.015, { fillet: 0.008 }], [0.04, 0.035, { fillet: 0.02 }], [0, 0.04]], { segs: 28 }), 'iron', { seed: seed + 1 }));
  b.add(tp('metal', tube([[0, 0.03, 0], [0, H, 0]], 0.009), 'iron', { seed: seed + 2 }));
  b.add(tp('brass', transform(turned([[0, 0], [0.012, 0, { sharp: true }], [0.022, 0.02, { fillet: 0.01 }], [0.008, 0.05, { fillet: 0.004 }], [0, 0.055]], { segs: 12 }), Tm(0, H, 0)), 'brass', { seed: seed + 3 }));
  const hookY = H - 0.06;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const c = Math.cos(a), s = Math.sin(a);
    b.add(tp('metal', curveTube([[0, hookY, 0], [c * 0.06, hookY, s * 0.06], [c * 0.075, hookY + 0.02, s * 0.075]], 0.004, { segs: 4 }), 'iron', { seed: seed + 4 + k }));
    // each tool hangs from its hook: a brass-knobbed handle, an iron shaft, its head near the floor
    const top: [number, number, number] = [c * 0.068, hookY - 0.01, s * 0.068];
    const foot: [number, number, number] = [c * 0.1, 0.07, s * 0.1];
    b.add(tp('brass', transform(turned([[0, 0], [0.01, 0, { fillet: 0.004 }], [0.014, 0.025, { fillet: 0.008 }], [0, 0.04]], { segs: 10 }), Tm(top[0], top[1] - 0.005, top[2])), 'brass', { seed: seed + 8 + k }));
    b.add(tp('metal', curveTube([[top[0], top[1] - 0.004, top[2]], [top[0], top[1] + 0.015, top[2]], [c * 0.06, hookY + 0.025, s * 0.06]], 0.0025, { segs: 4 }), 'iron', { seed: seed + 12 }));
    b.add(tp('metal', tube([top, foot], 0.0055), 'iron', { seed: seed + 16 + k }));
    const head = chain(Tm(...foot), new Matrix4().makeRotationY(-a));
    if (k === 0) {
      // the poker: a hooked tip, darkened
      b.add(tp('metal', transform(curveTube([[0, 0, 0], [0, -0.05, 0], [0.02, -0.065, 0], [0.035, -0.05, 0]], 0.005, { segs: 5 }), head), 'iron', { seed: seed + 20, shade: 0.7 }));
    } else if (k === 1) {
      // the shovel: a flat pan with turned-up sides
      b.add(tp('metal', transform(rbox(0, -0.065, 0, 0.09, 0.006, 0.1, 0.003), head), 'iron', { seed: seed + 21 }));
      for (const sd of [-1, 1]) b.add(tp('metal', transform(rbox(sd * 0.045, -0.062, 0, 0.004, 0.02, 0.1, 0.002), head), 'iron', { seed: seed + 22 }));
    } else if (k === 2) {
      // the brush: a bound tuft of dark bristles
      b.add(tp('metal', transform(turned([[0, 0], [0.016, 0, { sharp: true }], [0.016, 0.02], [0, 0.02]], { segs: 10 }), chain(head, Tm(0, -0.02, 0))), 'brass', { seed: seed + 23 }));
      b.add(tp('cloth', transform(turned([[0, 0], [0.03, 0, { fillet: 0.01 }], [0.022, 0.05], [0, 0.05]], { segs: 12 }), chain(head, Tm(0, -0.07, 0))), 'leather-dark', { seed: seed + 24 }));
    } else {
      // the tongs: two arms with claws, pinned
      for (const sd of [-1, 1]) b.add(tp('metal', transform(curveTube([[sd * 0.004, 0.04, 0], [sd * 0.014, -0.03, 0], [sd * 0.01, -0.065, 0.01]], 0.0035, { segs: 4 }), head), 'iron', { seed: seed + 25 }));
    }
  }
  void R;
  return stand(b);
}
