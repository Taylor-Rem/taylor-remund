import {
  type Obj,
  box,
  group,
  brass,
  gold,
  ink,
  teal,
  copper,
  iron,
  oak,
  dark,
  ball,
  cyl,
  glow,
  PI,
  sin,
  cos,
  wine,
  enamel,
  label,
  join,
  radial,
} from './metal.ts';
import { type Motion, type Works, titles } from './motion.ts';
import type { actor } from '../rival/actor.ts';
export const actions = ['Wind the wren', 'Move a payment', 'Turn the bridge', 'Call a vote'];
export const lugX = 2.51,
  lugZ = 1.625;
export function projects(g: Obj, patch: Awaited<ReturnType<typeof actor>>) {
  const trays = titles.map((name, i) => {
    const a = group(g),
      b = group(a);
    a.userData.action = 'project' + i;
    box(b, dark, 0, 0.083, 0, 5.46, 0.166, 3.66, 0.059);
    box(b, [enamel, '#355b4e', '#879451', wine][i]!, 0, 0.17, 0, 5.292, 0.038, 3.54, 0.012);
    for (const s of [-1, 1]) {
      box(b, brass, 0, 0.149, 1.813 * s, 5.445, 0.061, 0.05);
      box(b, brass, 2.713 * s, 0.146, 0, 0.055, 0.074, 3.609);
      for (const z of [lugZ, -lugZ]) {
        cyl(b, iron, lugX * s, 0.203, z, 0.147, 0.064);
        cyl(b, gold, lugX * s, 0.279, z, 0.069, 0.145);
        cyl(b, brass, lugX * s, 0.363, z, 0.119, 0.068);
      }
    }
    box(b, brass, 0, 0.184, 1.828, 2.784, 0.33, 0.067);
    label(b, name.toUpperCase(), 0, 0.184, 1.866, 2.698, 0.273, '#18282b', '#ffe4bd', false);
    let animate: (t: number, state: number) => void;
    if (i === 0) {
      a.add(patch.bird);
      patch.bird.scale.setScalar(1.16);
      for (const z of [-0.351, 0.351]) box(b, gold, 0, 0.21, z, 4.76, 0.054, 0.044);
      for (let j = -10; j <= 10; j++) box(b, oak, j * 0.223, 0.193, 0, 0.081, 0.036, 1);
      for (const x of [-2.11, 2.11]) {
        box(b, iron, x, 0.307, 0, 0.138, 0.193, 1.04);
        for (const z of [-0.374, 0.374]) ball(b, copper, x, 0.44, z, 0.123);
      }
      const drum = radial(a, 0.518, 20);
      drum.position.set(-1.605, 0.27, 1.09);
      drum.rotation.x = -PI / 2;
      for (let j = 0; j < 4; j++)
        cyl(b, brass, 1.02 + j * 0.215, 0.35 + 0.061 * j, -1.12, 0.077, 0.37 + 0.121 * j);
      animate = (t, s) => {
        const v = t * (0.69 + 0.21 * s);
        patch.bird.position.set(sin(v) * 1.19, 0.758 + 0.029 * cos(7 * v), 0);
        patch.bird.rotation.y = cos(v) * 0.54;
        patch.flutter(0.27 + 0.41 * sin(v * 10), -0.2 + 0.22 * cos(v * 4));
        drum.rotation.z = v;
      };
    } else if (i === 1) {
      const stacks: Obj[] = [];
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 0.654,
          stack = group(a, x, 0.218, 0);
        stacks.push(stack);
        box(b, dark, x, 0.236, 0, 0.561, 0.091, 2.65);
        box(b, brass, x, 0.293, 0, 0.065, 0.057, 2.488);
        for (let j = 0; j < 6; j++) cyl(stack, j % 2 ? gold : brass, 0, 0.114 * j + 0.096, 0, 0.247, 0.103);
        join(stack);
      }
      animate = (t, s) =>
        stacks.forEach((stack, i) => {
          const d = (i + 7 - s * 2) % 7;
          stack.position.z = 0.61 * cos(d * 0.81 + t * 0.56);
          stack.scale.y = 0.4 + d * 0.196;
        });
    } else if (i === 2) {
      for (let j = 0; j < 19; j++) {
        const z = (j - 9) * 0.186;
        box(b, '#4c9baf', 0.29 * sin(z * 2.2), 0.2, z, 0.54, 0.032, 0.23, 0).rotation.y = 0.44 * cos(z * 2.2);
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j < 13; j++) {
          const x = s * (1.31 + 0.816 * sin(j * 1.71)),
            z = (0.71 + 0.57 * cos(j * 3.15)) * (j < 6 ? -1 : 1);
          cyl(b, j % 2 ? teal : '#1f5237', x, 0.436, z, 0.179, 0.48 + 0.13 * sin(j), 0.001);
        }
        for (let k = 0; k < 5; k++) {
          box(
            b,
            s > 0 ? wine : '#275189',
            s * (0.91 + 0.17 * (k % 2)),
            0.32,
            (k - 2) * 0.181,
            0.134,
            0.239,
            0.142,
          );
          ball(b, gold, s * (0.91 + 0.17 * (k % 2)), 0.474, (k - 2) * 0.181, 0.069);
        }
        cyl(b, iron, 1.446 * s, 0.65, 0.066, 0.022, 0.925);
        box(b, s < 0 ? '#275189' : wine, 1.446 * s + 0.209, 0.953, 0.066, 0.431, 0.279, 0.037);
      }
      const bridge = group(a, 0, 0.279, 0);
      for (let j = -6; j <= 6; j++) box(bridge, oak, j * 0.086, 0, 0, 0.08, 0.092, 0.361);
      join(bridge);
      animate = (t, s) => {
        bridge.rotation.y = (s * PI) / 4 + 0.022 * sin(t);
      };
    } else {
      const voters = [-1, 0, 1].map((k) => {
        const v = group(a, k * 1.49, 0.787, 0);
        cyl(b, iron, k * 1.49, 0.263, 0, 0.59, 0.14);
        cyl(b, brass, k * 1.49, 0.44, 0, 0.2, 0.302);
        box(v, [enamel, copper, iron][k + 1]!, 0, 0, 0, 0.899, 0.659, 0.69, 0.135);
        for (const s of [-1, 1]) {
          cyl(v, brass, s * 0.21, 0.05, 0.351, 0.154, 0.089).rotation.x = PI / 2;
          ball(v, glow, s * 0.21, 0.054, 0.394, 0.074);
          box(v, ink, s * 0.21, 0.21, 0.413, 0.287, 0.074, 0.069).rotation.z = 0.34 * k * s;
        }
        box(v, brass, 0, -0.19, 0.35, 0.338, 0.052, 0.035);
        cyl(v, brass, 0, 0.42, 0, 0.034, 0.21);
        ball(v, gold, 0, 0.57, 0, 0.098);
        join(v);
        return v;
      });
      animate = (t, s) =>
        voters.forEach((v, k) => {
          v.rotation.x = k === s ? 0.31 * sin(5 * t) : 0;
          v.rotation.y = k !== s ? 0.55 * sin(4 * t + k) : 0;
        });
    }
    join(b);
    return (f: Motion, r: Works) => {
      a.position.fromArray(f.pos[i]!);
      animate(r.ticks[i]!, r.settings[i]!);
    };
  });
  return (m: Motion, r: Works) => trays.forEach((fn) => fn(m, r));
}
