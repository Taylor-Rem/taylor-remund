import { idle, type Acting } from './actor.ts';
import { mix, smooth, clamp, type Run } from './run.ts';
const { PI, sin, cos } = Math;
type Key = [number, ...number[]];
function curve(t: number, keys: Key[]) {
  let a = keys[0]!;
  for (let j = 1; j < keys.length; j++) {
    const b = keys[j]!;
    if (t < b[0]) return a.slice(1).map((x, i) => mix(x, b[i + 1]!, smooth((t - a[0]) / (b[0] - a[0]))));
    a = b;
  }
  return a.slice(1);
}
function route(p: Acting, t: number, keys: Key[]) {
  const [x, y, z, yaw, lean, crouch, tilt] = curve(t, keys);
  Object.assign(p, { x, y, z, yaw, lean, crouch, tilt });
}
const trip: Key[] = [
  // x, ground, depth, body yaw, spine pitch, compression, lateral roll
  [0, -0.29, 1.11, -0.54, 0.15, 0.34, 0.14, 0],
  [1.26, -0.29, 1.11, -0.54, 0.15, 0.41, 0.2, 0],
  [1.85, -0.36, 1.11, -0.54, 0.06, 0.03, 0, -0.03],
  [2.31, -0.48, 1.11, -0.54, -0.14, 0.08, 0, 0.025],
  [2.63, -0.81, 1.11, -0.35, -1.13, 0.46, 0.65, 0.08],
  [2.98, -1.54, 1.66, 0.09, -1.29, 0.34, 0, 0.08],
  [3.23, -2.06, 1.067, 0.37, -1.35, 0.49, 0.66, 0.01],
  [3.4, -2.32, 1.216, 0.59, -1, 0.23, 0, -0.14],
  [3.68, -2.85, 0.54, 0.93, -0.91, 0.67, 0.64, 0.03],
  [3.91, -2.65, 0.77, 1.48, -0.07, 0.34, 0.12, -0.22],
  [4.16, -2.06, 0.04, 2.19, -0.64, 0.78, 0.62, -0.04],
  [4.38, -2.02, 0, 2.26, -1.52, 1.35, 0.21, 0],
  [4.98, -3.93, 0, 2.17, -1.77, 1.38, 0.14, 0],
  [5.18, -4.29, 0, 1.64, -2.96, 0.65, 0.58, -0.036],
  [5.47, -4.31, 1.76, 1.12, -3.12, 0.74, 0.12, -0.085],
  [5.73, -4.35, 2.71, 0.49, -3.14, 1.05, 0.1, 0.06],
  [6.04, -4.35, 2.16, 0.48, -3.14, 0.1, 0.25, 0.045],
];
const home: Key[] = [
  [0, -4.35, -0.191, 0.45, 0.17, 0.18, 0.13, 0],
  [0.34, -4.35, -0.76, 0.45, 0.38, 0.23, 0.25, 0.01],
  [0.76, -4.02, 1.46, 1.27, 0.17, 0.26, 0, -0.16],
  [1.21, -3.71, 0, 2.14, 0.55, 0.78, 0.9, -0.26],
  [1.45, -3.45, 0, 2.28, 0.92, 0.13, 0.16, 0.18],
  [1.81, -3.04, 0, 2.24, 1.47, 1.17, 0.15, 0.03],
  [2.57, -1.02, 0, 2.17, 1.46, 1.31, 0.07, 0],
  [3.01, 0.617, 0, 2.11, 0.73, 0.43, 0.49, 0.04],
  [3.4, 1.26, 0, 2.27, 0.28, 0.29, 0.21, -0.037],
  [3.72, 0.97, 0, 2.25, -1.18, 0.64, 0.9, 0.03],
  [4.04, 0.43, 1.35, 1.53, -1.91, 0.24, 0, -0.19],
  [4.38, -0.35, 1.834, 1.02, -1.817, 0.235, 0.31, 0.081],
  [4.68, -0.53, 1.89, 0.15, -0.076, 0.26, 0.01, 0.07],
  [4.97, -0.29, 1.11, -0.54, 0.13, 0.442, 0.52, 0],
  [5.34, -0.29, 1.11, -0.54, 0.11, 0.18, 0.06, 0],
];
function aim(p: Acting, turn: number, pitch: number, roll: number, gaze = 0) {
  p.turn = turn;
  p.pitch = pitch;
  p.roll = roll;
  p.gaze = gaze;
}
export function stroll(p: Acting, speed: number, time: number) {
  p.step = time;
  p.pace = clamp(speed);
  p.turn *= 1 - 0.85 * p.pace;
  p.pitch = mix(p.pitch, 0.07, p.pace);
  p.roll += sin(time * 2 * PI) * 0.062 * p.pace;
  p.tail = 0.18 + 0.37 * sin(PI * time);
}
export function acting(r: Run) {
  const p = idle(),
    t = r.time,
    f = r.tripTime,
    b = r.back;
  const startled = t - r.startle,
    clang = t - r.lever,
    look = t - r.ping;
  const blink = (u: number) => clamp(1 - Math.abs(u) * 12);
  const peer = r.helps > 0 && !r.pushed;
  p.blink = Math.max(blink((t % 4.23) - 3.4), blink(f - 1.7));
  p.ear = 0.16 * Math.max(0, sin(t * 3.3)) ** 22;
  p.tail = 0.16 + 0.17 * sin(t * 1.58);
  if (b > 0) {
    route(p, b, home);
    p.mood = r.lost ? 'deadpan' : 'delight';
    p.blink = Math.max(blink(b - 1.24), blink(b - 4.97), blink(b - 5.86));
    p.hop = smooth((b - 0.35) / 0.46) * (1 - smooth((b - 0.85) / 0.37));
    if (b < 1.83) {
      p.mood = b < 1.2 ? 'alarm' : 'deadpan';
      p.roll = 0.21 * sin(b * 9);
      p.paws = [
        [-0.92, 1.64 + 0.33 * sin(b * 19), 0.24],
        [0.98, 1.833 - 0.38 * sin(b * 17), 0.27],
      ];
      p.tail = 0.94;
    } else if (b < 3.32) {
      aim(p, -0.34, 0.12, -0.13);
      stroll(p, Math.min((b - 1.81) * 5, (3.1 - b) * 4), b * 2.24);
    } else if (b < 5.33) {
      p.paws = [
        [-0.48, 1.27, 0.72],
        [0.48, 1.29, 0.72],
      ];
      p.pitch = 0.16;
      p.hop = 0.57;
      if (r.lost) {
        p.paws = [
          [-0.456, 1.12, 1.019],
          [0.456, 1.12, 1.019],
        ];
        p.lean *= 0.39;
        p.yaw *= 0.57;
      }
    } else if (r.building) {
      const work = b < 8.15;
      p.turn = work ? 0.64 : 0.08;
      p.pitch = work ? 0.31 : -0.21;
      p.roll = work ? -0.146 : 0.1;
      p.mood = work ? 'focus' : 'smug';
      p.ear = work ? 0.15 * sin(b * 16) : -0.23;
      p.paws = [
        [0.24, 1.19, 0.943],
        [0.86, 1.17 + 0.29 * sin(b * 10), 0.88],
      ];
    } else {
      const proud = r.result === 'foiled';
      const happy = r.result === 'saved';
      p.mood = happy ? 'delight' : proud ? 'smug' : 'doubt';
      p.paws = happy
        ? [
            [-0.325, 1.21, 0.89],
            [0.53, 1.41, 0.84],
          ]
        : [
            [-0.56, 1.13, 0.774],
            [0.53, 1.06, 0.86],
          ];
      aim(p, 0.056, b < 5.76 ? 0.324 : -0.216, proud ? 0.124 : 0.076);
      p.tail = happy ? 0.77 : 0.46;
      if (happy) {
        p.ear = -0.27;
        p.paws[1][1] += Math.max(0, sin((b - 5.9) * 9)) * 0.36;
        p.crouch = 0.21 * Math.max(0, sin((b - 5.9) * 9));
      }
    }
  } else if (f < 5.73) {
    route(p, f, trip);
    if (f < 2.63) {
      const beat = sin(f * 12);
      p.mood = f < 1.33 ? 'focus' : r.losses === 1 ? 'doubt' : r.rig ? 'smug' : 'curious';
      p.paws = [
        [-0.144, 1.646 + 0.037 * beat, 1.13],
        [0.632, 1.176, 1.088],
      ];
      const release = smooth((f - 1.23) / 0.52);
      p.paws[0] = [mix(-0.144, -0.611, release), mix(p.paws[0][1], 1.31, release), mix(1.13, 0.51, release)];
      p.paws[1] = [mix(0.632, 0.54, release), 1.22, mix(1.088, 0.61, release)];
      aim(
        p,
        f < 1.65 ? 0.096 : f < 2.11 ? 0.016 : -0.838,
        f < 1.35 ? 0.344 : f < 2.13 ? -0.19 : 0.074,
        -0.072 + 0.135 * release,
        f < 1.9 ? 0.19 : -0.82,
      );
      if (f > 1.49) p.ear = -0.22 + 0.03 * beat;
    } else {
      p.hop = sin(((f - 2.62) * PI) / 0.58) ** 2;
      p.paws = [
        [-0.699, 1.48 + 0.384 * sin(f * 16), 0.634],
        [0.632, 1.46 - 0.38 * sin(f * 16), 0.733],
      ];
      p.mood = f > 3.54 && f < 4.323 ? 'alarm' : 'focus';
      aim(p, -0.11, 0.169, -0.119);
      stroll(p, Math.min((f - 4.11) * 4.1, (5.29 - f) * 3.8), (f - 4.11) * 2.04);
      if (f > 5.25)
        p.paws = [
          [-0.389, 1.576, 1.186],
          [0.411, 1.531, 1.228],
        ];
    }
  } else {
    // Head first. The spring comes up alone. A sound brings the eyes up next.
    const emerge = clamp((f - 7.67) / 0.68);
    const upside = f < 7.26;
    if (upside) {
      route(p, f, trip);
      p.y += 0.128 * sin(f * 19);
      p.tilt = 0.108 * sin(f * 14);
      p.tail = 0.37;
    } else {
      const u = smooth(emerge);
      p.x = -4.35;
      p.z = 0.45;
      p.y = -1.65 + u * 1.029;
      p.turn = 0.61;
      p.yaw = 0.163;
      p.lean = 0.048;
      p.pitch = -0.147;
      p.paws = [
        [-0.52, 1.224, 0.29],
        [0.228, 1.296, 0.52],
      ];
      if (f < 8.17)
        p.paws[1] = [0.284, 1.38 + 2.12 * smooth((f - 7.26) / 0.26) - 1.96 * smooth((f - 7.64) / 0.53), 0.328];
      p.mood = 'curious';
      p.roll = -0.133;
      if (f >= 8.24) {
        const aware = r.guard && r.suspicion > 0.18;
        const surprise = r.lost && (r.after < 1.05 || f < 8.94);
        const audience =
          (r.lost && r.result !== 'alone' && !surprise) ||
          r.result === 'foiled' ||
          aware ||
          r.bird === 'braked' ||
          r.bird === 'caught';
        const peek = smooth((f - 8.24) / 0.67);
        p.y += peek * (0.427 + 0.04 * sin(t * 3)) + 0.32 * Number(surprise) * sin(PI * clamp(r.after));
        p.mood = surprise
          ? 'alarm'
          : aware
            ? 'doubt'
            : r.result === 'foiled' || r.bird === 'caught'
              ? 'smug'
              : r.lost
                ? 'deadpan'
                : r.bird === 'braked'
                  ? 'delight'
                  : 'curious';
        aim(
          p,
          audience ? -0.018 : 0.64,
          audience ? -0.231 : -0.082,
          audience ? 0.085 : -0.098,
          audience ? 0 : 0.9,
        );
        p.paws = [
          [-0.483, 1.515 - p.y, 0.615],
          [0.475, 1.559 - p.y, 0.513],
        ];
        p.ear = surprise ? -0.38 : peer ? -0.21 : 0.043;
        if (r.result === 'lost' && r.after > 1.18) {
          p.mood = 'listen';
          p.blink = 0;
          p.gaze = 0;
        }
        if (r.result === 'alone' && r.after > 1.2) p.turn = 0.69;
        if (r.lastStop > 0 && t - r.lastStop < 2.5) {
          p.mood = 'delight';
          p.roll = 0.17 + 0.09 * sin(t * 10);
        }
        if (r.result === 'sprung') {
          p.roll = -0.28;
          p.ear = 0.18;
          p.mood = 'deadpan';
        }
      }
    }
  }
  if (b === 0 && !(f >= 5.22 && f < 8.36)) {
    if (look < 1.4 || clang < 0.75 || startled < 0.88 || r.bird === 'held' || (r.guard && r.suspicion > 0.39)) {
      const alarm = startled < 0.69 || clang < 0.51;
      p.mood = alarm ? 'alarm' : r.guard ? 'doubt' : 'curious';
      p.turn = Math.min(0.93, Math.max(-0.93, -p.yaw + 0.067));
      p.pitch = -0.224;
      p.roll = alarm ? -0.121 : 0.104;
      p.ear = alarm ? -0.33 : 0.18;
      if (alarm) {
        p.crouch -= 0.116;
        p.tail = 0.84;
        p.blink = 0;
      }
    }
  }
  if (r.bird === 'return') {
    p.mood = 'smug';
    p.ear = -0.154;
    p.roll = 0.08;
    p.turn = 0.01;
    p.pitch = -0.22;
  }
  if (r.cocked && b > 2.1 && b < 3.61) {
    p.mood = 'alarm';
    p.pace = 0;
    p.lean = 0.08;
    p.pitch = -0.57;
    p.paws = [
      [-0.56, 1.35, 1],
      [0.56, 1.35, 1],
    ];
    p.yaw = 0.28;
  }
  if (look < 0.73 && f >= 5.73 && f < 7.26) {
    p.tilt += 0.21 * sin(look * 22);
    p.tail = 0.87;
  }
  return p;
}

// The loft shares the same event clock. The route, paw contacts and dismount are different.
const ascent: Key[] = [
  [2.31, -0.48, 1.11, -0.54, -0.14, 0.08, 0, 0.025],
  [2.61, -0.73, 1.11, -0.29, -1.12, 0.49, 0.47, 0],
  [2.94, -1.271, 2.26, 0.172, -1.48, 0.92, 0, -0.05],
  [3.21, -1.69, 1.86, 0.87, -1.49, 1.21, 0.27, 0.08],
  [3.61, -2.975, 1.86, 1.282, -2.68, 0.65, 0.34, -0.037],
  [3.76, -3.294, 1.86, 1.293, -PI, 0.274, 0.48, 0],
  [4.97, -3.31, 4.18, 0.867, -PI, 0.29, 0.08, 0],
  [5.15, -3.537, 4.34, -0.082, -1.62, 0.29, 0.351, -0.037],
  [5.39, -4.028, 5.27, -0.381, -1.618, 0.749, 0.15, -0.05],
  [5.73, -5.075, 6.89, -0.668, -PI, 1.05, 0.1, 0.06],
];
const descent: Key[] = [
  [0, -5.075, 3.99, -0.668, 0.17, 0.18, 0.13, 0],
  [0.31, -5.075, 3.636, -0.668, 0.38, 0.23, 0.25, 0.01],
  [0.692, -5.081, 5.71, 0.29, 0.296, 0.28, 0, -0.17],
  [0.921, -5.07, 4.38, 1.167, 0.282, 0.33, 0, -0.09],
  [1.29, -5.129, 1.331, 1.775, 0.061, 0.94, 0.66, -0.1],
  [1.548, -4.48, 1.6, 2.581, 1.137, 0.51, 0.4, 0.23],
  [1.91, -3.618, 0, 3.383, 1.348, 1.02, 0.79, 0.113],
  [2.15, -3.027, 0, 3.64, 1.48, 1.34, 0.1, 0],
  [2.94, 0.371, 0, 3.662, 1.456, 1.314, 0.094, 0.01],
  [3.38, 1.258, 0, 3.749, 0.264, 0.305, 0.15, 0],
  [3.72, 0.987, 0, 3.63, -1.18, 0.64, 0.9, 0.03],
  [4.084, 0.384, 2.07, 2.957, -1.913, 0.242, 0, -0.13],
  [4.36, -0.42, 1.86, 1.947, -1.101, 0.148, 0.48, 0.043],
  [4.84, -0.501, 1.86, -0.39, -0.08, 0.259, 0.01, 0.03],
  [5.34, -0.29, 1.86, -0.54, 0.29, 0.791, 0.883, 0],
];
export function loftPose(p: Acting, r: Run) {
  const f = r.tripTime,
    b = r.back;
  if (b > 0 && b < 4.87) {
    route(p, b, descent);
    if (b < 1.91) {
      p.pace = 0;
      p.mood = b < 0.87 ? 'smug' : b < 1.54 ? 'alarm' : 'doubt';
      p.tail = 0.81;
      p.ear = 0.17 * sin(b * 18);
      p.hop = 0.6;
      p.paws = [
        [-0.9, 1.9, 0.23],
        [0.79, 1.81 + 0.31 * cos(b * 21), 0.29],
      ];
    } else if (b < 3.29) {
      if (!r.cocked) stroll(p, Math.min((b - 1.91) * 6, (3.236 - b) * 5), (b - 1.917) * 2.58);
      else {
        p.lean = 0.128;
        p.yaw = 0.483;
        p.pitch = -0.43;
        p.pace = 0;
      }
    } else if (b > 3.68) {
      p.lean = 0.259;
      p.yaw *= 0.524;
    }
  } else if (b === 0 && f >= 5.73) {
    p.x = -5.075;
    p.y += 4.18;
    p.z = -0.668;
  } else if (b === 0 && f > 2.31) {
    route(p, f, ascent);
    p.pace = 0;
    p.tail = 0.31;
    if (f < 3.74) {
      stroll(p, Math.min((f - 2.79) * 3.3, (3.684 - f) * 4.5), 2.121 * (f - 2.79));
    } else if (f <= 5.09) {
      const s = clamp((f - 3.76) / 1.21);
      const phase = s * 5.4;
      p.tilt = 0.06 * sin(phase * PI);
      p.yaw = -PI;
      p.turn = 0.2 * sin(phase * PI);
      p.pitch = -0.36;
      p.tail = 0.17 + 0.3 * cos(phase * PI);
      p.hop = 0;
      // Alternate contacts. A planted foot stays on its rung as the hip travels.
      p.feet = [];
      for (let i = 0; i < 2; i++) {
        const beat = (phase + i) % 2;
        const stride = smooth((beat - 1) * 1.08);
        const height = 0.312 + 0.411 * (Math.floor((phase + i) / 2) * 2 - i + 2 * stride);
        const y = Math.max(0.134, Math.min(2.51, height));
        const lift = sin(stride * PI);
        p.feet.push([(2 * i - 1) * 0.271, 1.82 + y - p.y, p.z - 0.926 + y * 0.191 - 0.124 * lift]);
        const grip = Math.min(4.294, 1.82 + y + 1.29);
        p.paws[i] = [(2 * i - 1) * 0.396, grip - p.y, p.z - 0.779 + (grip - 1.82) * 0.194 - 0.19 * lift];
      }
    }
  } else {
    // Patch works from the back edge on the same large cutting mat as his invention.
    p.y = 1.861;
    p.crouch += 0.788;
    p.lean += 0.361;
    p.pitch += 0.041;
    for (const hand of p.paws) hand[1] -= 0.691;
    if (b > 0 && b < 5.32) p.z = -0.54;
    if (f < 2.31) {
      const exit = smooth((f - 1.63) / 0.67);
      p.crouch -= exit * 0.41;
      p.lean -= exit * 0.28;
    }
  }
  return p;
}
