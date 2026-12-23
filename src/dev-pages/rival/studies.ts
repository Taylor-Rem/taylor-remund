import { idle, type Mood } from './actor.ts';
import { stroll } from './acting.ts';
import { clamp, smooth } from './run.ts';
import type { View } from './play.ts';
import { helix } from './room.ts';
const { cos, sin, PI } = Math;
export const loops = ['Footsteps', 'By feel', 'The look', 'Dignity'] as const;
export function studies(v: View) {
  const { patch, kit, frame } = v;
  patch.tool.visible = false;
  kit.gate.visible = kit.catcher.visible = false;
  patch.bird.visible = false;
  kit.wheelShade.visible = false;
  const spring = helix(kit.stage, 0.122, 0.46);
  return (idx: number, t: number, d: number) => {
    const p = idle(),
      u = t % 6;
    const face = idx === 2;
    p.x = -0.52;
    p.z = 2.96;
    p.pitch = -0.16;
    p.blink = clamp(1 - Math.abs(u - 4.46) * 12);
    p.ear = 0.203 * Math.max(0, sin(5 * t)) ** 17;
    spring.visible = idx === 1;
    if (idx === 0) {
      // A lateral pace interrupted by a sound. The wrists stay put for a beat.
      const side = t % 12 < 6 ? 1 : -1,
        run = smooth(u / 2.19);
      const stand = smooth((u - 1.83) / 0.43),
        go = smooth((u - 5.48) / 0.52);
      p.x = side * (-2.36 + run * 4.72);
      p.yaw = side * (1.571 - stand * 1.443 - go * 1.699);
      p.lean = 1.35 * (1 - stand + go) + 0.032;
      p.crouch = 0.64 * clamp(1 - Math.abs(u - 2) * 4);
      p.mood = u < 2 ? 'focus' : u < 3.17 ? 'alarm' : u < 4 ? 'doubt' : 'curious';
      p.turn = u < 2.2 ? 0.012 : side * 0.7 * (smooth((u - 2.38) / 0.46) - smooth((u - 3.69) / 0.37));
      p.paws = [
        [-0.415, 1.386, 0.59],
        [0.421, 1.397, 0.621],
      ];
      stroll(p, 1 - stand + go, run * 3.15);
    } else if (idx === 1) {
      const q = t * 4.18879,
        tilt = 0.384 * sin(q);
      p.lean = 0.114;
      p.yaw = -0.15;
      p.mood = u < 2.1 ? 'focus' : u < 4.42 ? 'doubt' : 'smug';
      p.turn = u < 2.1 ? 0.094 : 0.23;
      p.pitch = u < 2.1 ? 0.276 : -0.176;
      p.roll = 0.135 * cos(t * 2.09);
      p.gaze = u < 2.1 ? 0.38 : -0.11;
      p.paws = [
        [-0.286, 1.38 - 0.286 * tilt, 0.931 + 0.081 * cos(q)],
        [0.286, 1.38 + 0.286 * tilt, 0.931 - 0.081 * cos(q)],
      ];
      spring.position.set(p.x - 0.14, 1.38, p.z + 0.92);
      spring.rotation.set(0, 0.15 + 0.27 * cos(q), -PI / 2 + tilt, 'YZX');
      spring.rotateY(q);
    } else if (face) {
      const moods: Mood[] = ['focus', 'curious', 'alarm', 'doubt', 'deadpan', 'smug', 'listen'];
      const i = [0.91, 1.63, 2.12, 2.98, 3.96, 4.72].filter((z) => z < u).length;
      p.mood = moods[i]!;
      p.turn = [0.28, 0.61, 0.44, 0.23, 0.09, 0.036, 0.064][i]!;
      p.pitch = [0.24, 0.06, -0.1, -0.18, -0.067, -0.16, -0.116][i]!;
      p.roll = [0, -0.12, -0.07, 0.15, -0.13, 0.125, 0.081][i]!;
      p.gaze = i < 3 ? 1 : 0;
      p.crouch = i === 2 ? -0.17 : 0;
    } else {
      const slip = smooth((u - 1.12) / 0.21) - smooth((u - 2.47) / 0.59);
      const stiff = smooth((u - 2.7) / 0.42);
      p.lean = 0.14 + slip * (0.24 + 0.133 * sin(21 * u));
      p.tilt = 0.26 * slip * sin(u * 13);
      p.crouch = slip * 0.49 + clamp(1 - Math.abs(u - 2.63) * 3.4) * 0.37;
      p.mood = slip > 0.12 ? 'alarm' : stiff > 0.38 ? (u < 4.46 ? 'deadpan' : 'listen') : 'curious';
      p.hop = 0.99 * slip;
      p.tail = slip * 0.83;
      for (let i = 0; i < 2; i++)
        p.paws[i] = [
          (i ? 1 : -1) * (0.49 + slip * 0.51),
          1.25 + slip * (0.327 + 0.514 * sin(u * 22 + PI * i)),
          0.43 + slip * 0.37 * cos(22 * u + PI * i),
        ];
      if (stiff > 0.5) p.paws[0] = [-0.46, 1.23 + 0.16 * Math.max(0, sin(12 * u)) ** 3, 0.539];
    }
    patch.pose(p, t, d);
    if (idx === 0) frame(p.x * 0.66, 1.354, 2.6, 6.79, 4.12, 0.15, 0.171);
    else if (face) frame(p.x, 2.05, 2.9, 2.76, 2.28, 0, 0.068);
    else
      frame(
        p.x,
        idx === 1 ? 1.78 : 1.281,
        2.91,
        idx === 1 ? 3.5 : 4.79,
        idx === 1 ? 3.31 : 4.18,
        -0.107,
        0.141,
      );
    return p.mood;
  };
}
