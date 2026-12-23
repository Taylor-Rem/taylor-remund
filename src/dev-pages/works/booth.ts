import {
  type Obj,
  PI,
  box,
  group,
  cyl,
  ball,
  cable,
  ring,
  gold,
  brass,
  iron,
  oak,
  dark,
  maple,
  teal,
  red,
  ink,
  copper,
  ivory,
  mug,
  join,
  label,
  shade,
  dial,
  dome,
  glowDot,
  place,
  T,
  sin,
  cos,
} from './metal.ts';
import { idle, type actor } from '../rival/actor.ts';
import { type Motion, type Works, top, ease, path } from './motion.ts';
export function booth(g: Obj, puppet: Awaited<ReturnType<typeof actor>>) {
  const foot = top - 0.41,
    x = -6.457;
  const stage = group(g, x, foot, 0),
    fixed = group(stage);
  box(fixed, dark, 0, -0.326, 0, 3.743, 0.538, 4.805);
  for (let j = 0; j < 10; j++) box(fixed, j % 2 ? oak : maple, 0, -0.081, (j - 4.5) * 0.481, 3.77, 0.16, 0.48);
  box(fixed, brass, 0, -0.129, 2.413, 3.74, 0.068, 0.054);
  for (const s of [-1, 1]) {
    for (const z of [-1.96, 1.96]) {
      const a = 1.396 * s;
      box(fixed, dark, a, -foot / 2, z, 0.318, foot, 0.341);
      box(fixed, brass, a, -0.785, z, 0.38, 0.391, 0.397);
      box(fixed, iron, a, -foot + 0.521, z, 0.42, 1.036, 0.461);
    }
    box(fixed, iron, 1.396 * s, -4.88, 0, 0.387, 0.284, 4.254);
  }
  for (let j = 0; j < 6; j++) {
    const y = -1.061 - j * 0.593;
    box(fixed, oak, -0.36, y, 0.078, 1.776, 0.547, 3.841);
    box(fixed, dark, -0.36, y, 2.052, 1.605, 0.435, 0.084);
    box(fixed, brass, -0.36, y, 2.11, 0.585, 0.209, 0.074);
    box(fixed, ink, -0.36, y, 2.152, 0.39, 0.1, 0.048);
  }
  for (const s of [-1, 1]) box(fixed, iron, 0.892 + s * 0.399, -3.493, 2.511, 0.109, 7.096, 0.133);
  for (let j = 0; j < 14; j++)
    box(fixed, j === 6 ? maple : brass, 0.892, -0.123 - j * 0.506, 2.511, 0.97, 0.091, 0.168);
  box(fixed, teal, 0.015, 0.41, 1.269, 3.27, 0.817, 1.002, 0.081);
  box(fixed, oak, 0.015, 0.84, 1.27, 3.44, 0.129, 1.122);
  box(fixed, gold, 0.015, 0.81, 1.836, 3.39, 0.055, 0.035);
  dial(fixed, -1.172, 0.414, 1.803, 0.297);
  dial(fixed, 1.183, 0.414, 1.803, 0.297);
  const drum = group(stage, 0, 0.41, 1.839);
  for (const s of [-1, 1]) {
    const face = group(drum);
    if (s < 0) face.rotation.x = PI;
    box(face, iron, 0, 0, 0.11, 1.565, 0.498, 0.173);
    label(
      face,
      s === 1 ? 'DESKTOP' : 'LAPTOP',
      0,
      0,
      0.203,
      1.527,
      0.413,
      s === 1 ? '#123c39' : '#8f3320',
      '#ffebb7',
      false,
    );
  }
  const lever = group(stage, 0.557, 1.039, 1.155);
  lever.userData.action = 'wheel';
  cyl(fixed, ink, 0.557, 0.953, 1.155, 0.273, 0.154);
  cyl(lever, brass, 0, 0.479, 0, 0.061, 0.951);
  cyl(lever, iron, 0, 0.017, 0, 0.211, 0.295).rotation.x = PI / 2;
  ball(lever, red, 0, 0.936, 0, 0.198);
  const bell = group(stage, -1.419, 1.015, 1.343);
  bell.userData.action = 'bell';
  cyl(bell, ink, 0, -0.034, 0, 0.271, 0.117);
  ball(bell, brass, 0, 0.139, 0, 0.243).scale.y = 0.814;
  ring(bell, gold, 0, 0.05, 0, 0.236, 0.032);
  cyl(bell, ink, 0, 0.369, 0, 0.039, 0.117);
  cyl(bell, gold, 0, 0.438, 0, 0.104, 0.048);
  label(fixed, 'REV. 17b', -0.431, 0.921, 1.591, 0.735, 0.18);
  const key = group(stage, -0.625, 1.019, 0.824);
  key.userData.action = 'file';
  cyl(key, brass, 0, 0, 0, 0.15, 0.181);
  cyl(key, teal, 0, 0.116, 0, 0.163, 0.066);
  join(key);
  const book = group(fixed, -0.526, 1.028, 1.188);
  book.rotation.x = 0.581;
  box(book, dark, 0, 0, 0, 0.71, 0.083, 0.485);
  box(book, ivory, 0, 0.052, 0, 0.636, 0.034, 0.452);
  for (let i = 0; i < 4; i++)
    box(book, ink, -0.04, 0.074, -0.14 + i * 0.078, 0.491 - 0.067 * i, 0.008, 0.015, 0);
  // One-purpose retrofit: lift the saucer, then close two jaws under the rim.
  const stand = group(stage, -1.274, 0.071, -0.208);
  box(stand, oak, 0, 0.387, 0, 0.908, 0.76, 0.883);
  cyl(stand, ink, 0, 0.841, 0, 0.359, 0.24);
  const saucer = group(stand);
  cyl(saucer, brass, 0, 0, 0, 0.39, 0.061);
  mug(saucer, 0, 0).position.y = 0.031;
  const clamps = [-1, 1].map((s) => {
    const jaw = group(saucer);
    box(jaw, teal, 0, 0.181, 0, 0.177, 0.361, 0.067);
    box(jaw, copper, 0, 0.364, -s * 0.069, 0.217, 0.07, 0.186);
    return jaw;
  });
  const piston = cyl(stand, copper, 0, 1, 0, 0.203, 1);
  const cap = group(stand);
  cyl(cap, brass, 0, 0, 0, 0.249, 0.053);
  ball(cap, teal, 0, 0.049, 0, 0.078);
  cyl(stand, iron, -0.402, 1.023, 0, 0.033, 0.974);
  box(cap, ink, -0.227, 0.011, 0, 0.392, 0.063, 0.078);
  const bearing = group(stage, -1.64, 0, -1.16),
    lamp = group(bearing, 1.64, 0, 1.16);
  cable(lamp, copper, 0.068, [
    [-1.64, 0.26, -1.16],
    [-1.64, 3.67, -1.16],
    [-0.26, 4.21, -1.16],
    [1.917, 4.149, -0.991],
    [3.003, 3.581, -0.432],
  ]);
  dome(lamp, 3.003, 3.452, -0.432, 0.596);
  const lampLight = place(lamp.parent!, new T.PointLight(0xffb454, 11, 6), 4.64, 3, 0.73);
  const haze = glowDot(bearing, 4.64, 3.19, 0.74, 2.19);
  join(drum);
  join(lever);
  join(bell);
  join(fixed);
  join(lamp);
  const shadePatch = shade(stage, 0, 0, 0, 2.69, 1.652);
  stage.add(puppet.body);
  puppet.body.scale.multiplyScalar(1.178);
  return (m: Motion, r: Works, dt: number) => {
    const p = idle(),
      t = r.clock,
      u = r.elapsed;
    const sign = r.active ? 1 : -1,
      wheel = m.w > 0;
    const pull = wheel ? ease((u - 0.51) / 0.654) : 0;
    const point = wheel ? sign * (1 - 2 * pull) : sign;
    lever.rotation.z = 0.479 * point;
    drum.rotation.x = (r.turns + (wheel ? ease((u - 1.074) / 0.47) : 0)) * PI;
    const time = t - r.bellTime,
      noise = Math.exp(-Math.max(0, time) * 4) * sin(time * 42);
    bell.rotation.z = 0.239 * noise;
    const retreat = m.clear;
    bearing.rotation.y = retreat * 0.584;
    const press = m.c
      ? path(u, [
          [0, 0],
          [0.58, 0],
          [0.827, 1],
          [1.107, 1],
          [1.32, 0],
        ])
      : 0;
    key.position.y = 1.019 - 0.076 * press;
    lampLight.intensity = 11 - 9 * retreat;
    haze.material.opacity = 0.52 * (1 - retreat);
    const hold = wheel
      ? path(u, [
          [0, 0],
          [1.19, 0],
          [1.83, 1],
          [7.88, 1],
          [8.59, 0],
        ])
      : 0;
    saucer.position.y = 1.002 + 0.29 * hold;
    piston.scale.y = 0.151 + 0.294 * hold;
    piston.position.y = 0.932 + 0.15 * hold;
    cap.position.y = 1.89 - 0.12 * hold;
    for (const [i, j] of clamps.entries()) j.position.z = (i ? 1 : -1) * (0.389 - 0.107 * hold);
    const inspect = r.leg ? 1 - ease((u - 0.242) / 0.576) : 0;
    const reach = r.leg ? ease(u / 0.401) * (1 - ease((u - 1.17) / 0.489)) : 0;
    const gaze = r.leg ? ease((u - 1.56) / 0.641) * (1 - ease((u - r.end + 1.52) / 0.661)) : 0;
    const shocked = r.brake || (r.rings > 2 && time < 2.5);
    p.x = -0.117 + (wheel ? 0.322 : -0.236) * reach;
    p.z = 0.124 + 0.237 * reach;
    p.y = 0.016;
    p.yaw = 0.273 + 0.68 * gaze - (wheel ? 0 : 0.5 * reach);
    p.turn = shocked ? -p.yaw - 0.22 : 0.231 * gaze - 0.49 * inspect + 0.13 * sin(0.9 * t);
    p.lean = 0.116 + 0.211 * inspect + 0.12 * reach + 0.024 * sin(2 * t);
    p.crouch = 0.142 + 0.119 * sin(2 * t) + 0.219 * inspect;
    p.pitch = 0.083 + 0.31 * inspect + (wheel ? 0.362 : -0.53) * gaze;
    p.gaze = shocked ? -0.9 : 0.9 * gaze;
    p.mood = shocked
      ? time < 0.57
        ? 'alarm'
        : 'deadpan'
      : r.leg
        ? gaze > 0.45
          ? 'focus'
          : u < 1.08
            ? 'curious'
            : 'smug'
        : t % 9 < 2.45
          ? 'delight'
          : 'listen';
    if (!r.leg && t - r.lastSwitch < 3) {
      const beat = t - r.lastSwitch;
      p.yaw = 0.39;
      p.turn = 0.42 - 1.042 * ease((beat - 0.22) / 0.76);
      p.pitch = 0.07 - 0.139 * ease(beat / 0.5);
      p.roll = 0.115 * ease(beat / 0.9);
      p.mood = beat < 0.72 ? 'focus' : beat < 1.37 ? 'doubt' : 'smug';
    }
    if (shocked) {
      p.pitch = -0.073;
      p.roll = -0.097;
      p.lean = 0.059;
    }
    p.ear = 0.14 * noise;
    p.blink = Math.max(0, 1 - Math.abs((t % 4.47) - 3.771) * 10);
    p.tail = 0.32 + 0.19 * sin(2 * t);
    p.paws[0] = [-0.544, 1.137 + 0.102 * sin(3 * t), 0.754];
    p.paws[1] = [0.44, 1.147 + 0.048 * cos(3 * t), 0.659];
    if (wheel && reach > 0) {
      const target = new T.Vector3(
        0.557 - 0.936 * sin(lever.rotation.z) - p.x,
        1.039 + 0.936 * cos(lever.rotation.z) - p.y,
        1.155 - p.z,
      )
        .applyAxisAngle(new T.Vector3(0, 1, 0), -p.yaw)
        .divideScalar(1.178);
      p.paws[1] = new T.Vector3(...p.paws[1]).lerp(target, reach).toArray();
    } else if (reach > 0) {
      const goal = new T.Vector3(-0.625 - p.x, key.position.y + 0.219 - p.y, 0.824 - p.z)
        .applyAxisAngle(new T.Vector3(0, 1, 0), -p.yaw)
        .divideScalar(1.178);
      p.paws[0] = new T.Vector3(...p.paws[0]).lerp(goal, reach).toArray();
    }
    if (shocked) p.paws[0] = [-0.64, 1.96, 0.12];
    puppet.pose(p, t, dt);
    shadePatch.position.x = p.x;
  };
}
