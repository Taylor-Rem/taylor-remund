import {
  T,
  PI,
  sin,
  cos,
  group,
  brass,
  copper,
  iron,
  ink,
  box,
  ring,
  cyl,
  join,
  helix,
} from '../works/metal.ts';
import { ease, mix, type Point } from '../works/motion.ts';
import { idle, type Acting } from '../rival/actor.ts';
import { Shift, lerp, tin } from './life.ts';
import { expression, direction, type Model, type Face } from './face.ts';
export const size = 1.108;
const axis = new T.Vector3(0, 1, 0);
const blendAngle = (a: number, b: number, k: number) => a + k * Math.atan2(sin(b - a), cos(b - a));
export function perform(
  g: T.Scene,
  m: Model,
  variation?: (pose: Acting, face: Face) => Face,
  finish?: () => void,
) {
  const paint = expression(m);
  g.add(m.body);
  m.body.scale.setScalar(size);
  const rigid = group(g),
    driver = group(rigid),
    wrench = group(rigid);
  cyl(driver, iron, 0, -0.301, 0, 0.032, 0.749);
  cyl(driver, copper, 0, 0.052, 0, 0.11, 0.427);
  cyl(driver, brass, 0, 0.281, 0, 0.119, 0.046);
  box(driver, ink, 0, 0.271, 0.02, 0.039, 0.081, 0.166);
  box(wrench, iron, 0, 0.276, 0, 0.118, 0.865, 0.094);
  ring(wrench, brass, 0, 0.715, 0, 0.17, 0.063).rotation.x = 0;
  ring(wrench, iron, 0, -0.179, 0, 0.082, 0.037).rotation.x = 0;
  join(driver);
  join(wrench);
  const spring = helix(g, 0.147, 0.538, 6);
  const prior = idle();
  let yaw = 0;
  const setHand = (p: Acting, i: number, v: Point) =>
    (p.paws[i] = new T.Vector3(...v)
      .sub(new T.Vector3(p.x, p.y, p.z))
      .applyAxisAngle(axis, -p.yaw)
      .divideScalar(size)
      .toArray());
  return (s: Shift, op: Acting, dt: number, bird: T.Vector3) => {
    const k = s.kind,
      t = s.age,
      u = s.phase,
      j = s.job,
      time = s.time,
      r = s.works;
    let f: Face = 'Rest',
      p = idle(),
      poke = false;
    p.x = s.at[0];
    p.y = s.at[1];
    p.z = s.at[2];
    p.pitch = 0.063;
    p.crouch = 0.139;
    p.tail = 0.19 + 0.125 * sin(2 * time);
    p.paws = [
      [-0.538, 1.019, 0.583],
      [0.53, 1.029, 0.498],
    ];
    const loc: Point = [-3.133, 8.304, -2.048];
    let hit: Point | undefined;
    if (k === 'operator') {
      f = r.leg ? (r.elapsed < 0.57 ? 'At work' : r.elapsed > r.end - 1 ? 'Content' : 'Concentrating') : 'Rest';
      p = { ...op, x: op.x - 6.457, y: op.y + 7.05, z: op.z };
    } else if (k === 'work') {
      f =
        j < 0.864
          ? 'At work'
          : j < 3.93
            ? 'Concentrating'
            : j < 4.158
              ? 'Curious'
              : j < 4.703
                ? 'Delighted'
                : j < 5.756
                  ? 'Almost laughing'
                  : j < 6.674
                    ? 'Rest'
                    : j < 7.751
                      ? 'Satisfied'
                      : j < 9
                        ? 'Content'
                        : 'Curious';
      Object.assign(p, direction(f), { x: p.x, y: p.y, z: p.z });
      const searching = ease((j - 8.59) / 0.727);
      const wind = 1 - ease((j - 3.76) / 0.55);
      p.lean = 0.107 + wind * (0.588 + 0.058 * sin(6 * time)) + 0.327 * searching;
      p.crouch += 0.522 * wind + 0.271 * searching;
      p.pitch += 0.135 * wind + 0.29 * searching;
      if (s.chair) {
        p.feet = [
          [-0.333, -0.318, 0.51],
          [0.362, -0.231, 0.54],
        ];
        p.crouch += 0.23;
      }
      if (j > 4.443 && j < 4.9) p.gaze = -0.95;
      if (j > 8) {
        p.turn = 0.37 * sin((j - 8.42) * 2.398);
        p.gaze = 0.82 * sin((j - 8.162) * 2.398);
        const roll = sin(time * 5);
        p.paws = [
          [-0.274, 1.16 + 0.139 * roll, 0.843],
          [0.268, 1.16 - 0.139 * roll, 0.892],
        ];
      }
      if (j < 4.12) {
        const target: Point =
          r.current === 0
            ? [bird.x + 0.028, bird.y + 0.237, bird.z + 0.106]
            : r.current === 1
              ? [0, 8.165, 0]
              : r.current === 2
                ? [0, 7.903, 0]
                : [0, 8.752, 0];
        hit = target;
        const twist = 0.061 * sin(time * 14);
        setHand(p, 1, [
          target[0] + 0.199 + twist,
          target[1] + 0.533 + 0.066 * cos(8 * time),
          target[2] - 0.165,
        ]);
        setHand(p, 0, [target[0] - 0.427, target[1] - 0.037, target[2] - 0.147]);
        poke = j > 1.781 && j < 2.52;
      }
    } else if (k === 'run') {
      const rush = Math.min(1, s.move!.d * 1.75);
      const stride = ease(u / 0.124) * ease((1 - u) / 0.14);
      p.yaw = s.direction;
      p.pace = stride * rush;
      p.crouch = 0.378 * stride;
      p.lean = 1.31 * stride;
      p.pitch = -0.114;
      p.step = (ease(u) * Math.hypot(s.move!.end[0] - s.from[0], s.move!.end[2] - s.from[2])) / 1.62;
      p.tail = 0.68;
      f = 'At work';
      p.turn = 0.12 * sin(7 * t);
    } else if (k === 'jump') {
      p.yaw = s.direction;
      p.pitch = 0.18 - 0.57 * cos(u * PI);
      p.lean = 0.37 + 0.47 * sin(PI * u);
      p.tail = 0.846;
      p.paws = [
        [-0.418, 1.626, 0.908],
        [0.428, 1.506, 1.038],
      ];
      p.feet = [
        [-0.223, 0.325, -0.39],
        [0.249, 0.28, -0.24],
      ];
      f = 'Concentrating';
    } else if (k === 'climb') {
      p.yaw = -PI;
      p.lean = 0.16;
      p.pitch = -0.396;
      f = 'At work';
      p.feet = [];
      const height = p.y,
        phase = height / 0.506;
      for (let i = 0; i < 2; i++) {
        const v = (phase + i) % 2,
          up = ease((v - 1) / 0.912);
        const off = 0.357 + (0.506 * (Math.floor((phase + i) / 2) * 2 - i + up * 2) - height);
        const lift = 0.157 * sin(PI * up),
          x = (i ? 1 : -1) * 0.272;
        p.feet.push([x, off / size, 0.47 - lift]);
        p.paws[i] = [x, Math.min(1.88, (off + 1.518) / size), 0.53 - lift];
      }
      p.turn = 0.16 * sin(t * 9);
      p.tail = 0.78;
    } else if (k === 'ride') {
      p.feet = [
        [-0.28, -0.291, 0.51],
        [0.24, -0.117, 0.42],
      ];
      p.crouch = 0.394;
      p.roll = 0.156 * sin(PI * u);
      p.lean = -0.094;
      f = 'Content';
    } else if (k === 'held') {
      f =
        s.shake > 0.86
          ? 'Panic'
          : t < 0.47
            ? 'At work'
            : t < 1.36
              ? 'Confused'
              : t < 2.89
                ? 'Suspicious'
                : t < 4.89
                  ? 'Annoyed'
                  : 'Resigned';
      p.gaze = 0.12 + 0.61 * ease((t - 0.21) / 0.37);
      p.pitch = 0.133 - 0.617 * ease((t - 0.59) / 0.82);
      p.turn = -0.278 * ease((t - 0.53) / 0.67);
      p.roll = 0.072 * sin(5 * t);
      p.lean = 0.079;
      p.tail = 0.49 * sin(8 * t);
      p.tilt = 0.031 * s.vx;
      p.crouch = 0.032;
      p.blink = Math.max(0, 1 - Math.abs(t - 3.458) * 2.732);
      p.feet = [
        [-0.329, -0.138, 0.078 + 0.24 * sin(6 * t)],
        [0.334, -0.102, -0.187 * sin(6 * t)],
      ];
      p.paws =
        s.shake > 0.68
          ? [
              [-0.931, 1.989, 0.024],
              [0.946, 2.036, 0.1],
            ]
          : t > 1.46
            ? [
                [0.241, 1.246, 0.691],
                [-0.196, 1.116, 0.721],
              ]
            : [
                [-0.458, 0.816, 0.592],
                [0.474, 1.014, 0.706],
              ];
    } else if (k === 'flight' || k === 'spring') {
      f = k === 'spring' ? 'Satisfied' : 'Panic';
      p.tilt = -0.348 * sin(t * 7);
      p.tail = 1.07;
      p.paws = [
        [-0.88, 1.836 + 0.26 * sin(19 * t), 0.353],
        [0.95, 2.016 - 0.211 * sin(19 * t), 0.31],
      ];
      p.feet = [
        [-0.294, 0.27, 0.513],
        [0.384, 0.225, -0.168],
      ];
      p.crouch = -0.149;
      p.ear = -0.25;
      p.turn = s.vx * 0.026;
    } else if (k === 'land') {
      f = s.grabs >= 5 && s.grabs % 2 ? 'Satisfied' : 'Confused';
      p.crouch = 0.823 * sin((t * PI) / 0.42);
      p.lean = 0.41;
      p.roll = 0.268 * sin(t * 15);
      p.hop = 0.561;
      p.tail = 0.934;
      p.paws = [
        [-0.512, 0.291, 0.553],
        [0.527, 0.372, 0.593],
      ];
    } else if (k === 'salvage') {
      const sink = ease(u / 0.19) - ease((u - 0.497) / 0.241);
      p.y = tin[1] - 0.96 * sink;
      p.pitch = 0.29 * sink;
      p.lean = 0.267 + 0.533 * sink;
      p.tail = 0.89;
      p.paws[1] = [0.814, 0.724 + 1.52 * ease((u - 0.43) / 0.26), 0.234];
      f = u < 0.591 ? 'At work' : u < 0.871 ? 'Delighted' : 'Almost laughing';
    } else if (k === 'perch') {
      p.yaw = 0.571;
      p.lean = 0.444;
      p.crouch = 0.677;
      p.paws = [
        [-0.266, 0.83, 0.691],
        [0.322, 0.847, 0.732],
      ];
      p.roll = 0.23;
      p.pitch = 0.204;
      f = t > 0.567 ? 'Curious' : 'At work';
    } else if (k === 'listen' || k === 'check') {
      const late = k === 'check' && s.noisy;
      p.pitch = 0.105;
      p.turn = (k === 'listen' ? -0.775 : 0.752) * ease((t - 0.159) / 0.43);
      p.gaze = k === 'listen' ? -1 : 0.897;
      p.ear = 0.27 * sin(t * 14);
      p.tail = 0.478;
      if (late) {
        p.turn = 0;
        p.gaze = -1;
        p.pitch = -0.048;
      }
      f = late
        ? 'Resigned'
        : s.helped
          ? 'Curious'
          : k === 'listen'
            ? 'Suspicious'
            : !s.fault
              ? 'Content'
              : 'Rest';
    } else if (k === 'tap') {
      p.lean = 0.27;
      p.pitch = 0.128;
      p.paws[1] = [0.419, 1.686 - 0.741 * ease((t - 0.178) / 0.18), 0.899];
      p.paws[0] = [-0.411, 1.027, 0.701];
      p.gaze = -0.72;
      p.turn = -0.621;
      f = 'At work';
      hit = loc;
    } else {
      f =
        s.grabs >= 5 && s.time - s.releaseTime < 4
          ? 'Satisfied'
          : s.time - s.releaseTime < 9
            ? 'Resigned'
            : 'Rest';
      p.paws[0] = [-0.324, 1.178 + 0.161 * sin(t * 15), 0.64];
      p.paws[1] = [0.317, 1.171 + 0.141 * cos(t * 15), 0.631];
      p.crouch = 0.294 + 0.11 * sin(6.5 * t);
    }
    if (s.time - s.surprised < 1.468 && !s.occupied && k !== 'tap') {
      p.gaze = -0.974;
      p.turn = -0.614 * ease((s.time - s.surprised - 0.134) / 0.363);
      f = r.rings >= 3 && r.clock - r.bellTime < 2 ? 'Annoyed' : 'Curious';
      if (f === 'Annoyed') p.paws[0] = [-0.895, 1.98, 0.084];
    }
    if (variation) f = variation(p, f);
    p.blink = Math.max(p.blink, 1 - Math.abs((time % 5.063) - 3.621) * 13);
    p.lean += 0.016 * cos(time * 3.163);
    const speed = 1 - Math.exp(-dt * (s.occupied ? 26 : 16));
    yaw = blendAngle(yaw, p.yaw, speed);
    p.yaw = yaw;
    for (const key of [
      'pitch',
      'roll',
      'lean',
      'crouch',
      'turn',
      'gaze',
      'tilt',
      'tail',
      'pace',
      'hop',
    ] as const) {
      p[key] = mix(prior[key], p[key], key === 'gaze' ? 1 - Math.exp(-dt * 39) : speed);
      prior[key] = p[key];
    }
    p.paws = p.paws.map((v, i) => lerp(prior.paws[i]!, v, speed)) as Acting['paws'];
    prior.paws = p.paws;
    paint(p, f, time, dt, poke);
    finish?.();
    m.body.updateMatrixWorld(true);
    const hand = (i: number) => m.body.localToWorld(new T.Vector3(...p.paws[i]!));
    rigid.visible = s.driver || k === 'tap' || (s.trinket && !s.occupied);
    wrench.visible = !s.driver;
    driver.visible = s.driver;
    rigid.position.copy(hand(1));
    wrench.scale.y = 1;
    rigid.rotation.set(0.22, 0, -0.289);
    if (hit && driver.visible) {
      const v = rigid.position.clone().sub(new T.Vector3(...hit));
      driver.scale.y = v.length() / 0.674;
      rigid.quaternion.setFromUnitVectors(axis, v.normalize());
      rigid.rotateY(0.861 * sin(13 * time));
    } else if (k === 'tap') {
      const swing = ease((t - 0.143) / 0.22) * (1 - ease((t - 0.371) / 0.26));
      const d = new T.Vector3(...loc).sub(rigid.position);
      wrench.scale.y = mix(1, d.length() / 0.728, swing);
      rigid.quaternion.setFromUnitVectors(axis, new T.Vector3(0, 1, 0).lerp(d.normalize(), swing).normalize());
    }
    spring.visible = k === 'perch' || (k === 'work' && j > 8);
    spring.position.copy(hand(0)).lerp(hand(1), 0.5);
    spring.rotation.set(0, time * 2, -PI / 2 + 0.263 * cos(time * 5), 'ZXY');
    return f;
  };
}
