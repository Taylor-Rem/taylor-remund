import {
  T,
  group,
  ink,
  iron,
  enamel,
  teal,
  wine,
  oak,
  dark,
  maple,
  gold,
  brass,
  copper,
  tin as steel,
  box,
  ring,
  cyl,
  join,
  ball,
  helix,
  cable,
  dome,
  glowDot,
  place,
  shade,
  label,
  PI,
  sin,
  cos,
} from '../works/metal.ts';
import { ease, mix, path, port, type Motion } from '../works/motion.ts';
import { ledge, tin, service, type Shift } from './life.ts';
const up = new T.Vector3(0, 1, 0);
function span(o: T.Object3D, from: T.Vector3, to: T.Vector3) {
  const delta = to.clone().sub(from);
  o.position.copy(from).lerp(to, 0.5);
  o.scale.y = Math.max(0.001, delta.length());
  o.quaternion.setFromUnitVectors(up, delta.normalize());
}
export function station(g: T.Scene, s: Shift, tether = true) {
  const f = group(g),
    bridge = group(g),
    plank = group(bridge),
    saddle = group(bridge),
    lamp = group(bridge, -2.804, 0, -0.45);
  const deck = group(f, ...ledge);
  box(deck, oak, 0, -0.111, 0, 3.142, 0.221, 1.759);
  box(deck, brass, 0, -0.128, 0.883, 3.139, 0.045, 0.026);
  for (const sign of [-1, 1]) {
    box(deck, iron, sign * 1.23, -1.168, -0.611, 0.166, 2.399, 0.167);
    box(deck, copper, sign * 1.23, -0.644, -0.074, 0.085, 1.474, 0.109).rotation.x = 0.858;
    for (let i = 0; i < 3; i++) {
      const x = sign * (0.866 + i * 0.211);
      cyl(deck, i === 0 ? teal : i === 1 ? copper : brass, x, 0.281, -0.435, 0.104, 0.544);
      cyl(deck, brass, x, 0.621, -0.435, 0.125, 0.127);
    }
  }
  box(f, dark, -5.877, 7.09, -2.834, 2.643, 0.34, 2.308);
  for (let i = 0; i < 4; i++) box(f, brass, -5.671, 7.336 + 0.461 * i, -3.975, 1.103, 0.075, 0.112);
  for (const x of [-6.21, -5.145]) box(f, iron, x, 8.244, -3.97, 0.097, 2.251, 0.126);
  // Two fixed telescoping rails on the back wall leave the carousel's swept depth.
  for (const x of [-3.981, 1.653]) {
    box(f, dark, x, 3.47, -6.383, 0.35, 6.9, 0.375);
    box(f, teal, x, 6.885, -6.253, 0.399, 0.429, 1.286);
    box(bridge, iron, x, -0.33, -1.62, 0.218, 0.213, 3.972);
    box(bridge, brass, x, -0.27, -1.55, 0.13, 0.163, 3.896);
  }
  for (let j = 0; j < 4; j++)
    box(bridge, j === 2 ? maple : oak, -1.342, -0.115, (j - 1.5) * 0.386, 6.632, 0.229, 0.384, 0.025);
  box(bridge, brass, -1.342, -0.102, 0.787, 6.637, 0.049, 0.029);
  for (const x of [-4.424, 1.641]) {
    box(bridge, copper, x, 0.473, -0.664, 0.065, 0.936, 0.065);
    ball(bridge, brass, x, 0.948, -0.664, 0.091);
  }
  box(bridge, copper, -1.391, 0.868, -0.667, 6.119, 0.044, 0.052);
  // The last span is laid over the back lip of the parked bed.
  for (const sign of [-1, 1]) {
    box(plank, iron, -0.397 + sign * 0.71, 0.183, 1.19, 0.102, 0.216, 2.782);
    box(plank, brass, -0.397 + sign * 0.71, 0.333, 1.18, 0.128, 0.077, 2.788);
  }
  if (!s.chair) {
    for (let j = 0; j < 7; j++)
      box(plank, j === 4 ? maple : oak, -0.397, 0.374, 0.169 + j * 0.39, 1.535, 0.139, 0.386);
    for (let i = 0; i < 7; i++)
      for (const sign of [-1, 1])
        cyl(plank, brass, -0.397 + 0.662 * sign, 0.449, 0.166 + i * 0.39, 0.037, 0.02);
  } else {
    box(saddle, teal, 0, 0.194, 0, 1.43, 0.192, 0.771);
    cyl(saddle, oak, 0, 0.333, 0, 0.587, 0.136);
    for (const sign of [-1, 1]) cyl(saddle, brass, sign * 0.652, 0.22, 0, 0.148, 0.123).rotation.z = PI / 2;
    box(saddle, teal, 0, 0.611, -0.595, 1.044, 0.621, 0.179, 0.07);
  }
  // A home-made lamp, a pigeonhole of drivers and the unreliable relay.
  cyl(lamp, teal, 0, 0.116, 0, 0.235, 0.215);
  cable(lamp, brass, 0.054, [
    [0, 0.163, 0],
    [0, 2.874, 0],
    [0.332, 3.263, 0.157],
    [1.149, 3.374, 1.009],
    [1.81, 3.133, 1.227],
  ]);
  dome(lamp, 1.81, 2.995, 1.227, 0.519);
  const bulb = place(lamp, new T.PointLight(0xffce7f, 5, 5), 1.81, 2.741, 1.227);
  glowDot(lamp, 1.81, 2.69, 1.227, 1.593, 0.417);
  const rack = group(bridge, 1.319, 0.488, -0.439);
  box(rack, dark, 0, 0.181, 0, 1.128, 1.397, 0.155);
  box(rack, oak, 0, 0.066, 0.155, 1.16, 0.136, 0.324);
  for (let i = -2; i < 3; i++) {
    const tool = group(rack, i * 0.212, 0.129, 0.152);
    tool.rotation.z = i === 1 ? -0.186 : 0;
    cyl(tool, steel, 0, 0.08, 0, 0.028, 0.632);
    cyl(tool, [teal, brass, wine, copper, ink][i + 2]!, 0, 0.389, 0, 0.072, 0.425);
  }
  const relay = group(bridge, service[0], 0.297, 1.019);
  relay.userData.action = 'tap';
  box(relay, iron, 0, 0.195, 0, 1.193, 0.878, 0.642, 0.079);
  box(relay, teal, 0, 0.216, 0.33, 1.137, 0.774, 0.056);
  label(relay, 'K-7', 0.258, 0.041, 0.366, 0.49, 0.197, '#143c37', '#ffdf94', false);
  box(relay, brass, 0.293, 0.387, 0.371, 0.311, 0.158, 0.029);
  for (let i = 0; i < 5; i++) box(relay, ink, 0.167 + i * 0.06, 0.392, 0.396, 0.015, 0.109, 0.015, 0);
  cyl(relay, gold, -0.234, 0.273, 0.401, 0.227, 0.104).rotation.x = PI / 2;
  cyl(relay, '#f3e1a7', -0.234, 0.273, 0.466, 0.197, 0.053).rotation.x = PI / 2;
  for (const i of [-1, 1]) ball(relay, i === 1 ? copper : steel, 0.497 * i, -0.074, 0.365, 0.046);
  const plunger = group(relay);
  cyl(plunger, brass, 0, 0.694, 0, 0.135, 0.182);
  cyl(plunger, wine, 0, 0.796, 0, 0.201, 0.101);
  const gauge = group(relay, -0.234, 0.273, 0.505);
  box(gauge, wine, 0, 0.066, 0, 0.031, 0.188, 0.017);
  const shaking = helix(relay, 0.12, 0.423);
  shaking.position.set(0.443, 0.776, 0);
  const light = place(relay, new T.PointLight(0xff7e23, 0, 2.41), 0, 1.069, 0.17);
  const target = glowDot(relay, 0, 0.78, 0.238, 1.83);
  target.material.opacity = 0;
  // Salvage bin on the apron, outside the drive wheels.
  const bin = group(f, tin[0], 6.331, tin[2]);
  box(bin, dark, 0, -0.143, 0, 2.219, 0.281, 2.035);
  box(bin, brass, 0, -0.094, 1.019, 2.196, 0.081, 0.053);
  for (const x of [-0.895, 0.895]) {
    box(bin, iron, x, -3.267, 0.59, 0.194, 6.501, 0.221);
    box(bin, copper, x, -0.791, -0.562, 0.125, 1.642, 0.141).rotation.x = 0.827;
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * PI) / 18;
    box(bin, i % 3 ? iron : enamel, 0.91 * sin(a), 0.727, 0.91 * cos(a), 0.171, 1.458, 0.077).rotation.y = a;
  }
  for (const h of [0.129, 1.296, 1.451]) ring(bin, h === 1.451 ? brass : steel, 0, h, 0, 0.921, 0.059);
  cyl(bin, ink, 0, 0.439, 0, 0.893, 0.124);
  box(bin, brass, 0, 0.792, 0.965, 1.34, 0.464, 0.089);
  label(bin, 'SALVAGE', 0, 0.792, 1.018, 1.277, 0.393, '#182c2c', '#ffdf9d', false);
  for (const obj of [f, plank, saddle, rack]) join(obj);
  const line = cyl(g, copper, 0, 0, 0, 0.027, 1),
    clip = ball(g, gold, 0, 0, 0, 0.092);
  const feet = shade(g, 0, 0, 0, 1.882, 1.173);
  const arm = group(g, -4.667, 7.77, -2.419);
  cyl(arm, brass, 0, 0.34, 0, 0.053, 0.693);
  ring(arm, copper, 0, 0.694, 0, 0.176, 0.031).rotation.x = 0;
  const link = helix(arm, 0.106, 0.348);
  link.position.y = 0.413;
  const weights = [-1, 1].map((sign) => {
    const body = group(g, sign * 4.58, 4.28, 0);
    cyl(body, copper, 0, 0, 0, 0.361, 0.188).rotation.z = PI / 2;
    cyl(body, iron, sign * 0.1, 0, 0, 0.249, 0.147).rotation.z = PI / 2;
    join(body);
    return { body, sign };
  });
  let parked = 1.716;
  return (m: Motion) => {
    const t = s.time;
    const shift = path(m.w, [
      [0, 0],
      [2.09, 0],
      [2.741, 1],
      [7.08, 1],
      [7.411, 0],
    ]);
    for (const { body, sign } of weights) body.position.x = sign * (5.082 - 0.311 * shift);
    const away = s.out;
    bridge.position.set(0, 7.26, mix(-6.373, -3.119, away));
    plank.scale.z = Math.max(0.001, ease((away - 0.547) / 0.453));
    plank.visible = away > 0.55;
    saddle.visible = s.chair && plank.visible;
    if (s.kind === 'ride' || s.kind === 'work') parked = Math.max(0, Math.min(1.718, s.at[2] + 3.119));
    saddle.position.set(-0.393, 0, parked * away);
    lamp.rotation.y = -0.96 * (1 - away) - 0.174 * away;
    bulb.intensity = 3.074 * away;
    const hit = s.kind === 'tap' ? Math.max(0, 1 - Math.abs(s.age - 0.37) * 8) : 0;
    const jitter = s.noisy ? sin(t * 49) : 0.07 * sin(t * 3.836);
    gauge.rotation.z = 0.875 * jitter + 1.393 * hit;
    plunger.position.y = 0.064 * jitter - 0.179 * hit;
    relay.rotation.z = 0.037 * jitter;
    shaking.scale.y = 1 + 0.28 * jitter;
    light.intensity = s.noisy ? 1.09 + 0.78 * jitter : 0;
    target.material.opacity = s.noisy ? 0.628 + 0.21 * jitter : 0;
    line.visible = clip.visible =
      tether && (s.kind === 'spring' || s.armed || (s.kind === 'held' && s.grabs >= 5 && s.grabs % 2 === 1));
    clip.position.set(s.at[0], s.at[1] + 1.28, s.at[2] - 0.201);
    span(line, new T.Vector3(-4.667, 8.471, -2.419), clip.position);
    feet.position.set(s.at[0], s.at[1] + 0.03, s.at[2]);
    feet.visible = s.kind === 'work' || s.kind === 'run' || s.kind === 'perch';
    // Keep the hook high and clear of the work area until the operator reaches the booth.
    m.hook[0] = mix(m.hook[0], port(0)[0], away);
  };
}
