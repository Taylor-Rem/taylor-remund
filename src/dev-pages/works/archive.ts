import {
  type Obj,
  group,
  iron,
  maple,
  dark,
  copper,
  brass,
  gold,
  ink,
  box,
  cyl,
  ring,
  PI,
  join,
  label,
  boltRow,
  teal,
  span,
  rope,
  radial,
} from './metal.ts';
import { type Layout, type Motion, port, header, spinRadius, spacing } from './motion.ts';
import { lugX, lugZ } from './projects.ts';
export function library(g: Obj, l: Layout) {
  const fixed = group(g),
    [x, y, z] = port(l);
  const drawers = [0, 1, 2].map((i) => {
    const u = group(g);
    box(u, dark, 0, -0.179, 0, 5.63, 0.353, 3.897, 0.042);
    box(u, brass, 0, -0.139, 1.961, 5.622, 0.045, 0.056);
    box(u, iron, 0, -0.244, 1.966, 1.86, 0.243, 0.074);
    label(u, 'FILE  0' + (i + 1), 0, -0.244, 2.012, 1.74, 0.228, '#132524', '#ffda93', false);
    for (const s of [-1, 1]) {
      box(u, teal, 2.682 * s, -0.161, 1.953, 0.291, 0.316, 0.087);
      boltRow(u, s * 2.672, -0.152, 2.004, 1, 0);
    }
    join(u);
    return u;
  });
  const lift = group(g),
    rotor = group(g),
    balance = group(g);
  if (l === 0) {
    // Tall lift behind the landing. Each drawer runs on its own pair of runners.
    lift.position.set(x, 0, -4.63);
    for (const s of [-1, 1]) {
      for (const side of [-1, 1]) {
        const px = x + 3.191 * s,
          pz = -4.63 + side * 2.05;
        box(fixed, dark, px, 5.72, pz, 0.371, 11.44, 0.366);
        box(fixed, brass, px, 5.735, pz + 0.19, 0.097, 11.37, 0.036);
        box(fixed, iron, px, 0.416, pz, 0.52, 0.832, 0.516);
      }
      box(lift, teal, 2.965 * s, 0, 0, 0.224, 5.2, 4.01);
      for (let i = -1; i <= 1; i++) {
        box(lift, brass, s * 2.965, i * spacing - 0.223, 2.078, 0.277, 0.279, 0.174);
        box(lift, iron, s * 2.58, i * spacing - 0.396, 0, 0.342, 0.142, 3.906);
      }
      box(fixed, iron, x + 3.036 * s, 2.463, 0, 0.351, 4.927, 0.399);
      box(fixed, copper, x + 3.036 * s, 4.86, -0.25, 0.458, 0.25, 4.585);
      box(fixed, brass, x + s * 2.707, 4.916, -0.103, 0.29, 0.075, 3.944);
      box(fixed, iron, x + 2.86 * s, 2.45, 2.008, 0.327, 4.9, 0.327);
    }
    box(fixed, maple, x, 11.51, -4.63, 6.85, 0.27, 4.652);
    box(fixed, teal, x, 11.482, -2.282, 5.172, 0.55, 0.17);
    label(fixed, 'T H E   S T A C K S', x, 11.5, -2.179, 4.66, 0.408, '#103637', '#ffc983', false);
    const bx = x + 3.821;
    box(balance, iron, bx, 0, -2.556, 0.676, 1.842, 0.598);
    for (const h of [-0.67, 0.67]) box(balance, gold, bx, h, -2.556, 0.731, 0.184, 0.674);
    for (let j = 0; j < 4; j++) box(balance, copper, bx, -0.35 + j * 0.23, -2.249, 0.518, 0.164, 0.044);
    box(fixed, iron, bx, 5.98, -2.926, 0.149, 11.97, 0.228);
    box(fixed, dark, bx - 0.369, 11.61, -2.601, 1.414, 0.183, 0.256);
  } else if (l === 1) {
    rotor.position.set(x, y - 0.569, -spinRadius);
    cyl(fixed, iron, x, 2, -spinRadius, 1.079, 4.02);
    for (const h of [0.42, 3.75, 4.17]) cyl(fixed, brass, x, h, -spinRadius, 1.58, 0.224);
    ring(rotor, copper, 0, 0, 0, spinRadius, 0.163);
    for (let i = 0; i < 3; i++) {
      const arm = group(rotor);
      arm.rotation.y = (i * 2 * PI) / 3;
      box(arm, teal, 0, 0, 2.47, 0.542, 0.363, 5.58);
      cyl(arm, brass, 0, 0.12, spinRadius, 0.486, 0.181);
    }
    cyl(rotor, teal, 0, -0.158, 0, 1.134, 0.842);
  } else {
    for (const side of [-1, 1]) {
      box(fixed, iron, 0, y - 0.56, z + side * 1.504, 29, 0.241, 0.257);
      for (let j = -3; j <= 3; j++)
        box(fixed, dark, 4.7 * j, (y - 0.56) * 0.5, z + side * 1.504, 0.267, y - 0.56, 0.39);
    }
  }
  join(lift);
  join(fixed);
  join(rotor);
  join(balance);
  const sheave = l === 0 ? radial(group(g, x + 3.321, 11.947, -2.5), 0.512, 0) : null;
  const cords = l === 0 ? [rope(g, x + 3.828, -2.507, 0.042), rope(g, x + 2.814, -2.507, 0.042)] : [];
  return (f: Motion) => {
    for (const [i, d] of drawers.entries()) d.position.fromArray(f.slots[i]!);
    lift.position.y = y + (1 - f.index) * spacing;
    rotor.rotation.y = (-f.index * 2 * PI) / 3;
    balance.position.y = 10.076 - lift.position.y;
    if (sheave) {
      sheave.rotation.z = -lift.position.y / 0.512;
      span(cords[0]!, balance.position.y + 0.86, 11.965);
      span(cords[1]!, lift.position.y + 2.317, 11.965);
    }
  };
}
export function crane(g: Obj, l: Layout) {
  const [x, , z] = port(l),
    fixed = group(g),
    head = group(g),
    fork = group(g),
    cage = group(fork);
  const len = Math.hypot(x, z) + 5.9;
  const beam = group(fixed, x / 2, header, z / 2);
  if (l === 2) beam.rotation.y = PI / 2;
  for (const s of [-1, 1]) {
    box(beam, iron, 0, 0, 1.145 * s, len, 0.436, 0.236);
    box(beam, brass, 0, -0.183, 1.145 * s, len, 0.073, 0.447);
    box(beam, maple, 0, 0.227, 1.145 * s, len, 0.146, 0.463);
    for (let j = 0; j < len; j++) box(beam, ink, j - len / 2 + 0.53, 0.04, 1.145 * s, 0.42, 0.171, 0.255, 0);
    for (const end of [-1, 1]) {
      const px = end * (len / 2 - 0.215);
      cyl(beam, copper, px, 1, 1.145 * s, 0.082, 1.9);
      box(beam, iron, px, 1.83, 0, 0.332, 0.33, 3.34);
    }
  }
  const winch = group(g);
  box(head, teal, 0, -0.05, 0, 1.426, 0.653, 1.915, 0.09);
  for (const s of [-1, 1]) {
    box(head, brass, 0, 0.37, 1.14 * s, 1.534, 0.21, 0.48);
    box(head, iron, 0, -0.384, 0.93 * s, 1.82, 0.105, 0.418);
    box(head, copper, 0, -0.075, 1.472 * s, 1.51, 0.46, 0.129);
    box(cage, iron, 0, 1.56, s * lugZ, 2 * lugX + 0.386, 0.132, 0.164);
    box(cage, gold, 0, 1.621, s * lugZ, 2 * lugX + 0.346, 0.046, 0.194);
    box(cage, teal, s * lugX, 1.56, 0, 0.194, 0.15, 2 * lugZ);
  }
  label(head, 'H O I S T', 0, -0.083, 1.55, 1.344, 0.351, '#692716', '#ffeab7', false);
  const hooks: { s: number; jaw: Obj }[] = [],
    cables: Obj[] = [];
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      const px = s * lugX,
        pz = d * lugZ;
      const jaw = group(fork, px, 0, pz);
      hooks.push({ s, jaw });
      cyl(jaw, '#a7b9b3', -s * 0.147, 0.926, 0, 0.039, 1.215);
      cyl(jaw, brass, -s * 0.147, 1.285, 0, 0.079, 0.634);
      box(jaw, copper, -s * 0.108, 0.286, 0, 0.155, 0.067, 0.126);
      box(cage, teal, px, 1.56, pz, 0.491, 0.23, 0.34);
      const v = group(head);
      v.rotation.y = -Math.atan2(pz, px);
      box(v, iron, 1.634, -0.431, 0, 2.978, 0.117, 0.093);
      cables.push(cyl(head, '#cc9c60', px, 0, pz, 0.033, 1));
      cyl(head, brass, px, -0.445, pz, 0.121, 0.191).rotation.x = PI / 2;
      cyl(cage, brass, px, 1.741, pz, 0.089, 0.15);
      join(jaw);
    }
  for (let j = -6; j <= 6; j++)
    cyl(winch, j % 2 ? brass : ink, j * 0.083, 0, 0, 0.17, 0.081).rotation.z = PI / 2;
  box(winch, teal, 0, 0, 0.174, 1.06, 0.045, 0.03);
  join(winch);
  join(fixed);
  join(head);
  join(cage);
  return (f: Motion) => {
    const [a, h, b] = f.hook;
    head.position.set(a, header, b);
    winch.position.set(a, header - 0.443, b);
    winch.rotation.x = h / 0.17;
    fork.position.fromArray(f.hook);
    for (const cord of cables) span(cord, h + 1.61 - header, -0.437);
    for (const { jaw, s } of hooks) jaw.position.x = s * (lugX - 0.175 * (1 - f.jaws));
  };
}
