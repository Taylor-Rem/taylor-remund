/**
 * The bass: Taylor's (named 2026-11-19, "a bass guitar"). Four strings, on a floor stand, leaning back, its strap
 * still on and hanging. A generic offset body in a worn sunburst (no maker's headstock shape, no logo, no name).
 *
 *   silhouette   the long neck rising from the body, leaning back in the stand's yoke
 *   parts        body, neck and fingerboard, headstock and four tuners, pickups, bridge, knobs, strings; the stand;
 *                the strap
 *   fine         frets and dots, pole pieces, saddles, strap buttons, the sunburst's edge, the strap's stitched
 *                ends, the stand's rubber pads, wear through the finish where an arm rests
 */
import { Matrix4, Vector3 } from 'three';
import type { Piece } from '../../kit/types.ts';
import type { KitPart } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { tp, finishAll, rgbOf, mixRgb, colourBy, clothSheet } from '../kit/things.ts';
import { begin, stand, cbox, rbox, extrudeM, turned, tube, curveTube, Tm, m, DEG } from './shared.ts';

/** The body's outline in metres, front view, the neck joint at the top (y = 0.0) and the tail at y = -0.5. */
function bodyOutline(R: ReturnType<typeof rng>): Array<[number, number]> {
  // an offset double cutaway: the upper horn longer, the waist pinched, the lower bout wide
  const pts: Array<[number, number]> = [];
  const ctrl: Array<[number, number]> = [
    [0.045, -0.01], [0.075, 0.06], [0.105, 0.122], [0.135, 0.128], [0.155, 0.08], [0.155, 0.0], [0.14, -0.08], [0.13, -0.15],
    [0.15, -0.23], [0.175, -0.32], [0.17, -0.42], [0.12, -0.49], [0.0, -0.515], [-0.12, -0.49], [-0.17, -0.42], [-0.18, -0.32],
    [-0.16, -0.23], [-0.135, -0.15], [-0.14, -0.07], [-0.15, 0.0], [-0.14, 0.05], [-0.11, 0.062], [-0.075, 0.032], [-0.045, -0.01],
  ];
  // smooth it: a closed Catmull-Rom through the control points
  const n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n]!, p1 = ctrl[i]!, p2 = ctrl[(i + 1) % n]!, p3 = ctrl[(i + 2) % n]!;
    for (let k = 0; k < 4; k++) {
      const t = k / 4, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]) + R.spread(0.0005), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return pts;
}

export function bass(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('bass', seed, 0.18);
  const lean = 14 * DEG; // back from upright
  const hi = b.detail === 'high';
  // the instrument is built standing straight up, its back at z = 0, its front toward +z, the body's bottom at
  // y = 0, then leaned back and stood in the stand
  const T0 = 0.045; // body thickness
  const bodyH = 0.515;
  const inst: KitPart[] = [];
  {
    const outline = bodyOutline(R).map(([x, y]) => [x, y + bodyH] as [number, number]);
    const body = extrudeM(outline, T0, { radius: 0.004, bevel: 0.008, bevelBase: 0.006, segs: 4 });
    // sunburst: dark at the rim, honey in the middle (the finish worn pale near the edge where the arm rests)
    const dark = rgbOf('bass-sunburst'), mid = mixRgb(rgbOf('ash'), rgbOf('amber'), 0.35);
    colourBy(body, (x, y) => {
      const u = x / m(0.17), v = (y - m(bodyH * 0.45)) / m(0.27);
      const r = Math.min(1, Math.hypot(u, v));
      const t = Math.pow(Math.max(0, (r - 0.35) / 0.65), 1.4);
      return mixRgb(mid, mixRgb(dark, rgbOf('piano-black'), 0.35), t);
    });
    inst.push(tp('lacquer', finishAll(body, 0.9)));
    // the pickguard: a thin plate following the upper body
    const pg: Array<[number, number]> = [[-0.1, 0.3], [-0.09, 0.44], [-0.05, 0.5], [0.045, 0.5], [0.09, 0.565], [0.118, 0.56], [0.118, 0.47], [0.1, 0.36], [0.07, 0.27], [0.03, 0.238], [-0.06, 0.25]];
    inst.push(tp('lacquer', finishAll(transform(extrudeM(pg, 0.003, { radius: 0.02, bevel: 0.0012 }), Tm(0, 0, T0)), 0.7), 'ivory', { seed: seed + 2, shade: 0.92 }));
    // pickups: two dark bars with pole pieces
    for (const [y, w] of [[0.34, 0.075], [0.2, 0.085]] as const) {
      inst.push(tp('rubber', transform(rbox(0, 0, 0, w, 0.02, 0.014, 0.004, { segs: 2 }), chain(Tm(0, y, T0 - 0.004), new Matrix4().makeRotationX(Math.PI / 2))), 'ink', { seed: seed + 3 }));
      if (hi)
        for (let k = 0; k < 4; k++) {
          const pole = turned([[0, 0], [0.0025, 0, { sharp: true }], [0.0025, 0.0022], [0, 0.0024]], { segs: 6, band: 0 });
          inst.push(tp('metal', transform(pole, chain(Tm(-0.027 + k * 0.018, y, T0 + 0.0145), new Matrix4().makeRotationX(Math.PI / 2))), 'steel', { seed: seed + 4 + k }));
        }
    }
    // the bridge: a bent plate with four saddles, at the tail
    inst.push(tp('metal', cbox(-0.04, 0.1, T0, 0.04, 0.155, T0 + 0.004, 0.001), 'steel', { seed: seed + 9, shade: 1.1 }));
    inst.push(tp('metal', cbox(-0.04, 0.1, T0, 0.04, 0.106, T0 + 0.016, 0.001), 'steel', { seed: seed + 10 }));
    for (let k = 0; k < 4; k++) inst.push(tp('metal', cbox(-0.032 + k * 0.018, 0.118, T0 + 0.004, -0.022 + k * 0.018, 0.138, T0 + 0.012 + R.range(0, 0.002), 0.001), 'steel', { seed: seed + 11 + k }));
    // the control plate and three knobs
    inst.push(tp('metal', transform(extrudeM([[-0.015, -0.08], [0.015, -0.08], [0.015, 0.0], [-0.015, 0.0]], 0.002, { radius: 0.014, bevel: 0.0008 }), chain(Tm(0.1, 0.19, T0), new Matrix4().makeRotationZ(-0.5))), 'steel', { seed: seed + 15 }));
    for (let k = 0; k < 3; k++) {
      const knob = turned([[0, 0], [0.011, 0, { fillet: 0.002 }], [0.0095, 0.016, { fillet: 0.003 }], [0, 0.017]], { segs: 12 });
      inst.push(tp('lacquer', finishAll(transform(knob, chain(Tm(0.1 + Math.sin(0.5) * k * 0.026, 0.19 - Math.cos(0.5) * k * 0.026, T0 + 0.002), new Matrix4().makeRotationX(Math.PI / 2))), 0.8), 'piano-black', { seed: seed + 16 + k, shade: 1.6 }));
    }
    // strap buttons: one on the upper horn, one at the tail
    const sb = turned([[0, 0], [0.006, 0, { sharp: true }], [0.004, 0.008], [0.008, 0.011, { fillet: 0.002 }], [0, 0.013]], { segs: 8, band: 0 });
    inst.push(tp('metal', transform(sb.clone(), chain(Tm(0.13, 0.64, T0 / 2), new Matrix4().makeRotationZ(-0.9))), 'steel', { seed: seed + 20 }));
    inst.push(tp('metal', transform(sb, chain(Tm(0, 0, T0 / 2), new Matrix4().makeRotationZ(Math.PI))), 'steel', { seed: seed + 21 }));
  }
  // the neck: from the body's top (y = 0.5) to the headstock (y = 1.12), tapering, a fingerboard on its face
  const n0 = bodyH - 0.06, n1 = 1.01;
  {
    const neck = transform(rbox(0, 0, 0, 0.055, n1 - n0, 0.024, 0.01, { segs: 3 }), Tm(0, n0, 0.037));
    // taper it: wider at the body
    const pos = neck.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - m(n0)) / m(n1 - n0);
      pos.setX(i, pos.getX(i) * (1.12 - 0.3 * t));
    }
    pos.needsUpdate = true;
    inst.push(tp('wood', neck, 'ash', { seed: seed + 30, jitter: 0.04 }));
    const fb = transform(rbox(0, 0, 0, 0.056, n1 - n0 - 0.04, 0.007, 0.002, { segs: 1 }), Tm(0, n0 + 0.02, 0.0525));
    const fpos = fb.getAttribute('position');
    for (let i = 0; i < fpos.count; i++) {
      const t = (fpos.getY(i) - m(n0)) / m(n1 - n0);
      fpos.setX(i, fpos.getX(i) * (1.12 - 0.3 * t));
    }
    fpos.needsUpdate = true;
    inst.push(tp('wood', fb, 'walnut', { seed: seed + 31, shade: 0.55 }));
    // frets: 20, closer together toward the body; and dots
    if (hi) {
      const scale = 0.86; // nut to bridge (a 34-inch scale)
      for (let k = 1; k <= 20; k++) {
        const d = scale - scale / Math.pow(2, k / 12);
        const y = n1 - 0.02 - d;
        if (y < n0 + 0.03) break;
        const t = (y - n0) / (n1 - n0);
        const w = 0.056 * (1.12 - 0.3 * t);
        inst.push(tp('metal', cbox(-w / 2, y - 0.0012, 0.0555, w / 2, y + 0.0012, 0.0575, 0.0005), 'steel', { seed: seed + 40 + k, shade: 1.15 }));
        if ([3, 5, 7, 9, 15, 17].includes(k) || k === 12) {
          const dy = y + (scale / Math.pow(2, (k - 1) / 12) - scale / Math.pow(2, k / 12)) / 2;
          for (const x of k === 12 ? [-0.012, 0.012] : [0]) inst.push(tp('lacquer', transform(turned([[0, 0], [0.0035, 0, { sharp: true }], [0.0035, 0.0006], [0, 0.0008]], { segs: 8, band: 0 }), chain(Tm(x, dy, 0.0562), new Matrix4().makeRotationX(Math.PI / 2))), 'ivory', { seed: seed + 70 + k }));
        }
      }
    }
    // the nut
    inst.push(tp('lacquer', cbox(-0.022, n1 - 0.022, 0.049, 0.022, n1 - 0.017, 0.06, 0.001), 'ivory', { seed: seed + 60 }));
    // the headstock: a plain paddle, slightly asymmetric, no maker's shape and nothing on it
    const head: Array<[number, number]> = [[-0.028, 0], [0.028, 0], [0.04, 0.05], [0.045, 0.16], [0.03, 0.2], [-0.02, 0.205], [-0.04, 0.17], [-0.035, 0.05]];
    inst.push(tp('wood', transform(extrudeM(head, 0.016, { radius: 0.012, bevel: 0.004 }), Tm(0, n1 - 0.01, 0.033)), 'ash', { seed: seed + 61, shade: 0.95 }));
    // four tuners down one side: posts on the face, keys out to the side
    for (let k = 0; k < 4; k++) {
      const y = n1 + 0.03 + k * 0.042;
      inst.push(tp('metal', transform(turned([[0, 0], [0.006, 0, { sharp: true }], [0.005, 0.012], [0.0035, 0.014], [0.0035, 0.024], [0, 0.025]], { segs: 8, band: 0 }), chain(Tm(0.018, y, 0.049), new Matrix4().makeRotationX(Math.PI / 2))), 'steel', { seed: seed + 80 + k }));
      inst.push(tp('metal', transform(turned([[0, 0], [0.007, 0, { fillet: 0.002 }], [0.007, 0.012], [0, 0.012]], { segs: 8, band: 0 }), chain(Tm(0.036, y, 0.041), new Matrix4().makeRotationZ(-Math.PI / 2))), 'steel', { seed: seed + 84 + k }));
      inst.push(tp('metal', transform(rbox(0, 0, 0, 0.012, 0.024, 0.004, 0.002, { segs: 1 }), Tm(0.054, y - 0.012, 0.041)), 'steel', { seed: seed + 88 + k, shade: 1.1 }));
    }
    // strings: from the bridge's saddles over the nut to the posts
    for (let k = 0; k < 4; k++) {
      const x0 = -0.027 + k * 0.018;
      const xn = -0.015 + k * 0.01;
      const yp = n1 + 0.03 + (3 - k) * 0.042;
      inst.push(tp('metal', tube([[x0, 0.128, T0 + 0.013], [xn, n1 - 0.019, 0.0615], [0.018, yp, 0.066]], 0.0007 + (3 - k) * 0.0002, { segs: 4, ends: 'flat', bendR: 0.005 }), 'brass', { seed: seed + 90 + k, shade: 1.1 }));
    }
  }
  // lean the instrument back and stand it in the stand's cradle (its tail on the cradle at y = 0.17)
  const lift = 0.17;
  const toStand = chain(Tm(0, lift, 0.05), new Matrix4().makeRotationX(-lean));
  for (const q of inst) b.add({ ...q, geometry: transform(q.geometry, chain(toStand, Tm(0, 0, -T0 / 2))) });

  // ---- the stand: three tubular legs, a mast, a padded cradle under the body, a yoke at the neck
  {
    const steel = (g: ReturnType<typeof tube>, k: number) => tp('steel', g, 'ink', { seed: seed + 100 + k, shade: 1.3 });
    const hub: [number, number, number] = [0, 0.16, -0.03];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2 + Math.PI / 3;
      const foot: [number, number, number] = [Math.cos(a) * 0.22, 0.012, -0.03 + Math.sin(a) * 0.2];
      b.add(steel(tube([hub, foot], 0.007, { segs: 6 }), k));
      b.add(tp('rubber', transform(turned([[0, 0], [0.012, 0, { fillet: 0.003 }], [0.01, 0.022, { fillet: 0.004 }], [0, 0.022]], { segs: 8 }), Tm(foot[0], 0, foot[2])), 'ink', { seed: seed + 104 + k }));
    }
    // the cradle: two padded arms forward under the body
    for (const s of [-1, 1]) {
      b.add(steel(tube([[0, 0.16, -0.03], [s * 0.1, 0.17, 0.02], [s * 0.12, 0.21, 0.07]], 0.006, { bendR: 0.03 }), 4 + s));
      b.add(tp('rubber', tube([[s * 0.11, 0.18, 0.04], [s * 0.12, 0.215, 0.075]], 0.012, { ends: 'round' }), 'ink', { seed: seed + 110 + s, shade: 1.2 }));
    }
    // the mast up behind the neck, to a padded yoke
    const top = new Vector3(0, lift + 0.86 * Math.cos(lean), 0.05 - 0.86 * Math.sin(lean) - 0.035);
    b.add(steel(tube([[0, 0.16, -0.03], [0, top.y - 0.05, top.z - 0.02]], 0.008), 8));
    b.add(steel(tube([[-0.045, top.y + 0.02, top.z + 0.025], [-0.04, top.y - 0.03, top.z], [0.04, top.y - 0.03, top.z], [0.045, top.y + 0.02, top.z + 0.025]], 0.005, { bendR: 0.02 }), 9));
    b.add(tp('rubber', tube([[-0.04, top.y - 0.028, top.z], [0.04, top.y - 0.028, top.z]], 0.009), 'ink', { seed: seed + 115 }));
    b.add(tp('rubber', transform(turned([[0, 0], [0.012, 0, { fillet: 0.004 }], [0.012, 0.05, { fillet: 0.004 }], [0, 0.05]], { segs: 10 }), Tm(0, 0.13, -0.03)), 'ink', { seed: seed + 116, shade: 1.3 }));
  }

  // ---- the strap: from the horn's button, hanging in a loop off the stand to the tail button
  {
    const toW = (x: number, y: number, z: number): [number, number, number] => {
      const v = new Vector3(m(x), m(y), m(z - T0 / 2)).applyMatrix4(toStand);
      return [v.x * 0.3, v.y * 0.3, v.z * 0.3];
    };
    const horn = toW(0.14, 0.645, T0 / 2), tail = toW(0, -0.012, T0 / 2);
    const sway = R.spread(0.02);
    const pts: Array<[number, number, number]> = [
      horn, [horn[0] + 0.05, horn[1] - 0.1, horn[2] + 0.03], [0.2 + sway, 0.42, 0.13], [0.21 + sway, 0.2, 0.12], [0.16, 0.08, 0.1], [0.08, 0.1, 0.09], [tail[0] + 0.02, tail[1] + 0.02, tail[2] + 0.02], tail,
    ];
    const curve = pts.map((p) => new Vector3(...p));
    const strap = clothSheet({
      nu: 2, nv: 40, t: m(0.004),
      at: (u, v) => {
        const i = v * (curve.length - 1);
        const k = Math.min(curve.length - 2, Math.floor(i));
        const f = i - k;
        const p0 = curve[Math.max(0, k - 1)]!, p1 = curve[k]!, p2 = curve[k + 1]!, p3 = curve[Math.min(curve.length - 1, k + 2)]!;
        const cr = (a: number, bb: number, c: number, d: number) => 0.5 * (2 * bb + (-a + c) * f + (2 * a - 5 * bb + 4 * c - d) * f * f + (-a + 3 * bb - 3 * c + d) * f * f * f);
        const x = cr(p0.x, p1.x, p2.x, p3.x), y = cr(p0.y, p1.y, p2.y, p3.y), z = cr(p0.z, p1.z, p2.z, p3.z);
        // the strap's width lies across the hang, turned a little as it falls
        const tw = v * 1.2;
        const w = 0.05 * (u - 0.5);
        return [m(x + w * Math.cos(tw) * 0.6), m(y), m(z + w * Math.sin(tw) + w * 0.6)];
      },
    });
    b.add(tp('leather', strap, 'leather-dark', { seed: seed + 120 }));
    // its stitched ends: a doubled tab at each button
    for (const p of [horn, tail]) b.small(tp('leather', rbox(p[0], p[1] - 0.04, p[2], 0.05, 0.06, 0.008, 0.003, { segs: 2 }), 'leather', { seed: seed + 121 }));
  }
  return stand(b);
}
