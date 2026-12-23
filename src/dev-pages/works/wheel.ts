import {
  type Obj,
  PI,
  sin,
  cos,
  group,
  ring,
  cyl,
  box,
  ball,
  brass,
  gold,
  ink,
  teal,
  copper,
  iron,
  tin,
  oak,
  dark,
  maple,
  enamel,
  wine,
  glow,
  join,
  radial,
  dial,
  cable,
  boltRow,
  label,
} from './metal.ts';
import { R, axle, top, type Motion, type Works } from './motion.ts';
function bed(g: Obj, i: number) {
  const a = group(g),
    b = group(a),
    paint = i ? wine : enamel;
  box(b, dark, 0, -0.34, 0, 6.6, 0.52, 4.8, 0.07);
  for (let j = 0; j < 10; j++) box(b, j % 2 ? maple : oak, 0, -0.08, (j - 4.5) * 0.48, 6.6, 0.16, 0.478, 0.023);
  box(b, paint, 0, -0.31, 2.401, 6.58, 0.47, 0.06);
  box(b, brass, 0, -0.047, 2.425, 6.61, 0.072, 0.073);
  box(b, iron, 0, 0.016, 0, 5.64, 0.036, 3.87);
  box(b, brass, 0, -0.31, 2.45, 2.46, 0.415, 0.07);
  label(
    b,
    i ? '02   LAPTOP' : '01   DESKTOP',
    0,
    -0.31,
    2.49,
    2.36,
    0.347,
    i ? '#6b231b' : '#103537',
    '#ffe19f',
    false,
  );
  for (const s of [-1, 1]) {
    boltRow(b, 2.168 * s, -0.31, 2.46, 4, s * 0.283);
    box(b, brass, s * 3.22, -0.29, 0, 0.185, 0.599, 4.825);
    cyl(b, tin, s * 3.46, 0, 0, 0.203, 0.68).rotation.z = PI / 2;
    box(b, ink, s * 1.55, -0.33, 2.458, 0.486, 0.232, 0.041);
    for (let j = 0; j < 3; j++) ball(b, j < 2 ? glow : teal, s * (1.41 + j * 0.14), -0.327, 2.5, 0.042);
  }
  const moving = group(a);
  const fan = group(a, -2.18, -0.29, 2.484);
  if (!i) {
    for (const x of [-2.16, 2.16]) {
      box(b, iron, x, -0.313, 2.454, 1.14, 0.399, 0.123);
      for (let j = -4; j <= 4; j++) box(b, ink, x + 0.111 * j, -0.303, 2.525, 0.061, 0.281, 0.03, 0);
    }
    for (const s of [-1, 1]) {
      const x = 3.014 * s;
      box(b, iron, x, 0.21, 0, 0.476, 0.42, 3.67);
      for (let j = -4; j < 5; j++) box(b, tin, x, 0.524, j * 0.291, 0.441, 0.243, 0.064);
      for (const h of [0.63, 0.81])
        cable(b, copper, 0.066, [
          [x, 0.3, 1.65],
          [x, h, 1.4],
          [x, h, -1.4],
          [x, 0.35, -1.65],
        ]);
      for (const j of [-1, 1]) cyl(b, brass, x, 0.377, 1.6 * j, 0.146, 0.14);
    }
    fan.position.set(-2.19, -0.314, 2.546);
    fan.scale.setScalar(1.29);
    ring(b, brass, fan.position.x, fan.position.y, 2.55, 0.313, 0.044).rotation.x = 0;
    cyl(b, ink, fan.position.x, fan.position.y, 2.53, 0.31, 0.056).rotation.x = PI / 2;
    for (let i = 0; i < 7; i++) {
      const a = (2 * PI * i) / 7;
      box(fan, tin, sin(a) * 0.128, cos(a) * 0.128, 0.028, 0.083, 0.17, 0.034).rotation.z = -a + 0.46;
    }
    ball(fan, gold, 0, 0, 0.041, 0.071);
    dial(b, 2.19, -0.315, 2.56, 0.302);
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.32;
      cyl(moving, brass, x, 0.392, -2.108, 0.111, 0.766);
      cyl(moving, copper, x, 0.79, -2.108, 0.14, 0.083);
    }
  } else {
    for (const s of [-1, 1]) {
      box(b, iron, s * 3, 0.078, 0, 0.462, 0.16, 3.512);
      for (let j = 0; j < 4; j++) {
        const k = group(b, s * 3, 0.226, j * 0.68 - 0.94);
        cyl(k, j === 2 ? copper : teal, 0, 0, 0, 0.139, 0.586).rotation.x = PI / 2;
        cyl(k, gold, 0, 0, 0.26, 0.141, 0.068).rotation.x = PI / 2;
      }
      box(b, brass, s * 2.04, -0.284, 2.478, 0.928, 0.273, 0.107);
      for (let k = 0; k < 5; k++)
        box(b, k < 4 ? teal : ink, s * (1.72 + k * 0.162), -0.28, 2.54, 0.123, 0.161, 0.056);
    }
    moving.position.set(0, 0, -2.16);
    box(moving, wine, 0, 0.612, 0, 4.56, 1.194, 0.141, 0.062);
    box(moving, brass, 0, 0.64, 0.085, 4.33, 0.945, 0.056);
    box(moving, ink, 0, 0.64, 0.12, 4.246, 0.881, 0.04);
    for (let j = -17; j <= 17; j++)
      box(
        moving,
        j % 7 === 0 ? gold : teal,
        j * 0.112,
        0.618,
        0.15,
        0.061,
        0.1 + 0.52 * (0.5 + 0.5 * sin(j * 0.89)),
        0.023,
        0,
      );
    for (const x of [-1.98, 1.98]) cyl(b, brass, x, 0.09, -2.139, 0.128, 0.473).rotation.z = PI / 2;
  }
  join(b);
  join(moving);
  if (!i) join(fan);
  return (f: Motion, t: number) => {
    a.position.fromArray(f.beds[i]!);
    fan.rotation.z = -t * 6.52;
    if (i) {
      moving.scale.y = 1 - 0.82 * f.clear;
      moving.rotation.x = -0.045;
    } else moving.scale.y = 1 - 0.8 * f.clear;
  };
}
// The wheel is an X-axis carrier. Each equal-size chain pair turns by -theta in its local frame.
export function carousel(g: Obj) {
  const fixed = group(g);
  cyl(fixed, iron, 0, axle, 0, 0.116, 9.31).rotation.z = PI / 2;
  const beds = [bed(g, 0), bed(g, 1)];
  const sides = [-1, 1].map((s) => {
    const x = 3.742 * s;
    const carrier = group(g, x, axle, 0);
    const rim = radial(carrier, R, 96, 0.158, 10);
    rim.rotation.y = (s * PI) / 2;
    const web = group(carrier);
    for (const sign of [-1, 1]) {
      const lane = sign === 1 ? 0.26 : 0.49;
      cyl(web, brass, s * 0.213, sign * R, 0, 0.256, 0.72).rotation.z = PI / 2;
      // Two open chains in separate planes, driving the opposite trunnions.
      for (const z of [-0.243, 0.243]) {
        box(web, ink, s * lane, (sign * R) / 2, z, 0.089, R, 0.064, 0);
        for (let j = 0; j < 17; j++)
          cyl(
            web,
            j === 5 ? copper : tin,
            s * (lane + 0.048),
            sign * (0.078 + j * 0.187),
            z,
            0.046,
            0.071,
          ).rotation.z = PI / 2;
      }
      for (const y of [0, sign * R]) {
        cyl(web, iron, s * lane, y, 0, 0.243, 0.127).rotation.z = PI / 2;
        ring(web, gold, s * (lane + 0.074), y, 0, 0.217, 0.029).rotation.y = PI / 2;
      }
    }
    join(web);
    const pointers = [-1, 1].map((sign) => {
      const mark = group(carrier, s * 0.614, sign * R, 0);
      cyl(mark, brass, 0, 0, 0, 0.19, 0.064).rotation.z = PI / 2;
      box(mark, ink, 0.039 * s, 0, 0, 0.024, 0.057, 0.332);
      ball(mark, glow, s * 0.061, 0, 0.117, 0.029);
      join(mark);
      return mark;
    });
    const housing = 4.553 * s;
    for (const dir of [-1, 1]) {
      const strut = group(fixed, housing, axle, 0);
      strut.rotation.x = dir * 0.435;
      box(strut, iron, 0, -2.28, 0, 0.23, 4.66, 0.26);
      box(strut, brass, s * 0.118, -2.28, 0, 0.039, 4.3, 0.074);
    }
    cyl(fixed, teal, housing, axle, 0, 0.489, 0.369).rotation.z = PI / 2;
    cyl(fixed, brass, housing + s * 0.2, axle, 0, 0.32, 0.14).rotation.z = PI / 2;
    box(fixed, dark, housing, 0.143, 0, 0.65, 0.28, 5.32);
    const pinionR = (R * 24) / 96,
      z = 2.29,
      y = axle - Math.sqrt((R + pinionR) ** 2 - z * z);
    const spur = group(g, x, y, z),
      pinion = radial(spur, pinionR, 24, 0.158, 5);
    pinion.rotation.y = (s * PI) / 2;
    const belt = group(g, 4.392 * s, y, z);
    const flywheel = radial(belt, 0.927, 0, 0.16, 6);
    flywheel.rotation.y = (s * PI) / 2;
    cyl(fixed, copper, s * 4.19, y, z, 0.124, 1.32).rotation.z = PI / 2;
    box(fixed, iron, s * 4.72, y / 2, z, 0.235, y, 0.432);
    cyl(fixed, gold, s * 4.72, y, z, 0.243, 0.293).rotation.z = PI / 2;
    // The docking dogs ride on a stationary yoke outside the chain planes.
    box(fixed, iron, housing, top - 0.31, 0, 0.251, 0.321, 4.364);
    for (const dir of [-1, 1]) {
      const bracket = group(fixed, housing, axle, 0);
      bracket.rotation.x = dir * 0.522;
      box(bracket, iron, 0, 1.635, 0, 0.213, 3.269, 0.273);
      box(bracket, copper, 0.113 * s, 1.635, 0, 0.034, 3.033, 0.075);
    }
    const pin = group(g, 0, top - 0.321, 0);
    for (const z of [-1.94, 1.94]) {
      box(fixed, iron, s * 4.53, top - 0.31, z, 0.391, 0.48, 0.52);
      cyl(pin, gold, s * 3.99, 0, z, 0.106, 1.51).rotation.z = PI / 2;
      cyl(pin, teal, s * 4.76, 0, z, 0.178, 0.25).rotation.z = PI / 2;
      box(fixed, iron, s * 4.602, top - 0.581, z, 0.25, 0.25, 0.62);
    }
    join(pin);
    return (m: Motion) => {
      carrier.rotation.x = -m.angle;
      for (const dot of pointers) dot.rotation.x = m.angle;
      spur.rotation.x = m.angle * 4 + (120 * Math.atan2(z, y - axle) - PI) / 24;
      belt.rotation.x = spur.rotation.x;
      pin.position.x = s * 0.673 * (1 - m.pin);
    };
  });
  join(fixed);
  return (m: Motion, r: Works) => {
    for (const show of sides) show(m);
    for (const show of beds) show(m, r.clock);
  };
}
