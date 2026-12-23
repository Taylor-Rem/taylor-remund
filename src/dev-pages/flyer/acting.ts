import { T, sin, cos, PI } from '../works/metal.ts';
import { ease } from '../works/motion.ts';
import type { Acting } from '../rival/actor.ts';
import type { Model, Face } from '../elbow/face.ts';
import { perform, size } from '../elbow/act.ts';
import { Flyer, limit, grip } from './life.ts';

export function player(scene: T.Scene, model: Model, s: Flyer, reduced: MediaQueryList) {
  // The flight roll pivots at his middle, independently of head and arm acting.
  let tilt = 0,
    lean = 0;
  function variation(p: Acting, f: Face): Face {
    const t = s.age,
      b = s.display,
      side = s.sign;
    if (s.beat) {
      p.yaw = p.turn = p.gaze = p.roll = p.tilt = 0;
      p.pitch = -0.07;
      p.crouch = 0.04;
      p.lean = 0.09;
      p.paws = [
        [-0.53, 0.83, 0.48],
        [0.53, 0.85, 0.46],
      ];
      p.feet = undefined;
    }
    tilt = 0;
    lean = 0;
    if (b === 'held') {
      const eager = s.playful || s.revision;
      f =
        t < 0.43 && !eager
          ? 'Confused'
          : s.shake > 0.59
            ? 'Delighted'
            : eager
              ? t % 3 < 1.35
                ? 'Almost laughing'
                : 'Delighted'
              : t < 1.3
                ? 'Curious'
                : t < 2.15
                  ? 'Suspicious'
                  : 'Almost laughing';
      p.tilt = 0.012 * s.vx;
      p.turn = 0.011 * s.vx;
      p.gaze = limit(s.vx * 0.08, -1, 1);
      p.pitch = 0.07 - 0.33 * ease((t - 0.31) / 0.61);
      p.tail = 0.31 + 0.61 * sin(t * 6) + 0.018 * s.vx;
      if (eager) {
        const kick = sin(11 * t);
        p.paws = [
          [-0.93, 1.91 + 0.18 * kick, 0.32],
          [0.96, 1.88 - 0.18 * kick, 0.47],
        ];
        p.feet = [
          [-0.26, 0.07, 0.07 + 0.31 * kick],
          [0.29, 0.07, -0.31 * kick],
        ];
        if (s.glasses && t < 0.47) p.paws[1] = [0.63, 2.18, 0.51];
      }
    } else if (b === 'flight') {
      f = t < 0.24 && s.launchSpeed > 6 ? 'Panic' : s.trick < 0 ? 'Curious' : 'Delighted';
      p.tail = 0.45 + 0.04 * s.vy + 0.34 * sin(12 * t);
      p.turn = 0.014 * s.vx;
      p.pitch = -0.11;
      p.tilt = 0;
      p.paws = [
        [-1.13, 1.4, 0.16],
        [1.13, 1.38, 0.16],
      ];
      p.feet = [
        [-0.32, 0.12, -0.39],
        [0.3, 0.19, -0.25],
      ];
      if (s.trick === 1) {
        p.paws[side > 0 ? 1 : 0] = [side * 0.92, 2.34, 0.37];
        p.paws[side > 0 ? 0 : 1] = [-side * 0.67, 0.67, -0.13];
      } else if (s.trick === 2 && Math.abs(s.vy) > 2) {
        p.crouch = 1.08;
        p.lean = 0.49;
        p.pitch = 0.32;
        p.tail = 1.27;
        p.feet = [
          [-0.34, 0.61, 0.6],
          [0.34, 0.61, 0.6],
        ];
        p.paws = [
          [-0.33, 0.71, 0.75],
          [0.33, 0.71, 0.75],
        ];
      }
    } else if (b === 'pilot' || b === 'corkscrew') {
      const bad = b === 'corkscrew';
      f = bad
        ? t < 0.79
          ? 'Confused'
          : t < 1.18
            ? 'Panic'
            : 'Delighted'
        : t < 0.38
          ? 'Concentrating'
          : t < 1.38
            ? 'Satisfied'
            : 'Content';
      p.gaze = bad && t < 0.81 ? -1 : 0;
      p.turn = bad ? -0.94 * ease(t / 0.27) * (1 - ease((t - 0.74) / 0.25)) : 0.19 * side;
      p.pitch = bad && t < 0.82 ? 0.25 : -0.16;
      p.paws = [
        [-1, 1.46 + 0.19 * sin(t * 14), 0.42],
        [1, 1.46 - 0.19 * sin(t * 14), 0.42],
      ];
      p.feet = [
        [-0.29, 0.14, -0.21],
        [0.27, 0.28, -0.43],
      ];
      p.tail = 0.59 + 0.36 * sin(t * 9);
      p.ear = 0.2 * sin(t * 16);
    } else if (b === 'swing') {
      f = t < 0.37 ? 'Curious' : t < 1.25 ? 'Delighted' : 'Almost laughing';
      p.paws = [
        [-0.53, grip / size, 0.028],
        [0.53, grip / size, 0.03],
      ];
      p.feet = [
        [-0.37, 0.23, 0.48 * sin(t * 6)],
        [0.38, 0.22, 0.51 * sin(t * 6 + 0.41)],
      ];
      p.roll = 0.19 * cos(t * 6);
      p.crouch = 0.34;
      p.lean = 0.14;
      p.tail = 0.49 + 0.34 * sin(t * 7);
      p.pitch = -0.36 * ease(1 - t * 2);
      p.turn = 0.46 * ease((t - 1) / 0.48);
      p.gaze = ease((t - 0.8) / 0.31);
      lean = s.swingAngle * 0.62;
    } else if (b === 'build') {
      const u = s.built;
      f = u < 0.49 ? 'Curious' : u < 2.22 ? 'Concentrating' : 'Almost laughing';
      p.lean = 0.14;
      p.crouch = 0.097;
      p.pitch = 0.23;
      p.gaze = sin(4 * u) * 0.7;
      p.turn = 0.15 * sin(4 * u - 0.6);
      p.paws = [
        [-0.83, 0.93, 1.06],
        [0.61, 1.22 + 0.18 * cos(22 * u), 1.27],
      ];
    } else if (b === 'invite') {
      const step = ease(t / 0.73),
        back = ease((t - 3.48) / 0.86);
      const snout = ease((t - 0.78) / 0.57) * (1 - ease((t - 1.34) / 0.49)),
        arms = ease((t - 2.11) / 0.33) * (1 - ease((t - 3.24) / 0.28));
      p.yaw = s.approach * (0.61 * (1 - step) - 0.42 * back);
      const retreat = ease((t - 1.45) / 0.48);
      p.step = step * 1.68 + back * 1.68 - retreat * 0.47;
      p.pace = sin(step * PI) * 0.72 + sin(back * PI) * 0.71 + 0.24 * sin(PI * retreat);
      p.lean = 0.12 + p.pace + 0.51 * snout;
      p.gaze = s.approach * (1 - ease((t - 0.58) / 0.48));
      p.turn = s.approach * 0.29 * (1 - ease((t - 0.94) / 0.59));
      p.pitch = 0.19 * snout - 0.22 * arms;
      p.roll = 0.13 * sin(t * 4);
      p.tail = 0.32 + 0.35 * sin(t * 7);
      const fit = s.glasses ? ease((t - 1.68) / 0.31) * (1 - ease((t - 2.09) / 0.31)) : 0;
      p.paws = [
        [-0.55 - 0.47 * arms, 1.03 + 1.02 * arms, 0.55],
        [0.56 + 0.43 * arms, 1.07 + 1.01 * arms + 0.97 * fit, 0.57],
      ];
      p.crouch = 0.15 + 0.29 * snout - 0.18 * arms * cos(t * 12);
      f = t < 1.31 ? 'Curious' : t < 2.23 ? 'Almost laughing' : t < 3.47 ? 'Delighted' : 'Content';
    } else if (b === 'bow') {
      p.paws[1] = [0.38 + 0.35 * ease(t / 0.39), 2.07 - 0.86 * ease((t - 0.62) / 0.38), 0.41];
      p.roll = -0.18;
      p.pitch = -0.19;
      f = t < 0.26 ? 'Rest' : 'Satisfied';
    } else if (b === 'nest') {
      const pop = ease((t - 0.83) / 0.46);
      p.y -= 0.26 + 2.46 * (1 - pop);
      p.lean = 0.38 * (1 - pop);
      p.crouch = 0.65;
      p.paws[1] = [0.71, 1.02 + 2.2 * ease((t - 0.16) / 0.29) - 1.78 * pop, 0.31];
      p.pitch = -0.14;
      p.roll = 0.13 * sin(t * 13);
      p.tail = 0.17;
      f = t < 1.09 ? 'Confused' : t < 1.8 ? 'Delighted' : 'Almost laughing';
    } else if (b === 'slide') {
      p.crouch = 1.15;
      p.lean = -0.32;
      p.pitch = -0.15;
      tilt = 0.18 * sin(t * 9);
      p.feet = [
        [-0.34, 0.14, 0.63],
        [0.38, 0.15, 0.61],
      ];
      p.paws = [
        [-0.83, 0.32, 0.09],
        [0.83, 0.32, 0.03],
      ];
      f = 'Delighted';
    } else if (b === 'land') {
      const stand = ease(t / 0.38);
      p.crouch = 0.76 * (1 - stand);
      p.lean = 0.52 * (1 - stand);
      p.hop = 0;
      p.roll = 0.19 * sin(t * 9) * Math.exp(-t * 1.5);
      p.pitch = -0.14 * stand;
      p.paws = [
        [-0.52, 0.32 + stand * 0.74, 0.47],
        [0.55, 0.34 + stand * (0.76 + 0.94 * sin(PI * ease((t - 0.17) / 0.47))), 0.44],
      ];
      f = t < 0.31 ? 'Confused' : t < 0.54 ? 'Rest' : t < 0.82 ? 'Delighted' : 'Almost laughing';
    } else if (b === 'dress' && s.time - s.lastPlay < 15) {
      f = 'Content';
      p.paws[1] = [0.83, 1.22 + 0.8 * sin(s.phase * PI), 0.15];
    }
    if (b === 'run') p.tail = 0.52 + 0.22 * sin(p.step * 2 * PI);
    if (b === 'jump') p.crouch = 0.47 * (1 - ease(s.phase / 0.21));
    if (f === 'Delighted' && (b === 'nest' || b === 'land' || b === 'invite')) {
      p.blink = 0.83 * ease(sin(t * 17));
      p.crouch += 0.103 * sin(t * 25);
      p.pitch -= 0.07 * sin(t * 24);
    }
    return f;
  }
  function finish() {
    const obj = model.body;
    const impact = s.pad < 0.28 ? s.impulse * sin((PI * s.pad) / 0.28) * Math.exp(-6 * s.pad) : 0;
    const deform = reduced.matches
      ? 0
      : limit((s.display === 'flight' ? Math.abs(s.vy) * 0.006 : 0) - 0.49 * impact, -0.29, 0.16);
    obj.scale.set(size * (1 - deform * 0.52), size * (1 + deform), size);
    const floorEase = s.display === 'flight' ? ease(s.at[1] / 1.38) : 1;
    const angle = s.bank - (1 - floorEase) * Math.atan2(sin(s.bank), cos(s.bank));
    const roll = reduced.matches
      ? 0
      : tilt + (s.display === 'swing' ? lean : s.kind === 'flight' ? angle : 0);
    const pivot = s.display === 'swing' ? grip : 1.43;
    obj.rotation.z += roll;
    obj.position.x += pivot * sin(roll);
    obj.position.y += pivot * (1 - cos(roll));
    model.head.getObjectByName('Notched ear')!.rotation.y +=
      0.075 * sin(2.91 * s.time) + 0.22 * Math.max(0, sin(1.69 * s.time)) ** 24;
  }
  return perform(scene, model, variation, finish);
}
