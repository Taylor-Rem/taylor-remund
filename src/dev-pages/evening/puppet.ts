// @ts-nocheck
// Astra's actor (rival/actor.ts), copied for one change: the tail can be given its own points, so it can swing.
import * as T from 'three';
import { loadPatch } from '../hold/puppet.ts';
import { ball, group, paint } from '../hold/stage.ts';

const { sin, cos, PI } = Math;
const v = (...args: [number, number, number]) => new T.Vector3(...args);
const up = v(0, 0, 1);
const scale = 0.448;
const fur = paint('#524c43', 0, 1),
  paw = paint('#302421', 0, 0.96),
  charcoal = paint('#26302e', 0, 0.87);
export const feelings = {
  // lid height, brow lift, left-right bias, ear angle, corner of mouth
  listen: [1, 0, 0, 0, 0],
  focus: [0.79, -0.06, 0.026, 0.1, -0.045],
  doubt: [0.72, -0.03, 0.145, -0.2, -0.025],
  alarm: [1.66, 0.148, 0.04, 0.28, -0.105],
  delight: [1.14, 0.071, 0.025, 0.21, 0.075],
  deadpan: [0.59, -0.08, -0.015, -0.39, -0.052],
  curious: [1.18, 0.013, -0.09, 0.12, 0.01],
  smug: [0.84, -0.025, 0.072, -0.01, 0.062],
} as const;
export type Mood = keyof typeof feelings;
export type Vec = [number, number, number];
export type Acting = {
  tailPts?: T.Vector3[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  crouch: number;
  tilt: number;
  turn: number;
  pitch: number;
  roll: number;
  gaze: number;
  blink: number;
  ear: number;
  mood: Mood;
  tail: number;
  step: number;
  pace: number;
  paws: [Vec, Vec];
  hop: number;
  feet?: Vec[];
};
export function idle(): Acting {
  return {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    lean: 0.09,
    crouch: 0,
    tilt: 0,
    turn: 0.064,
    pitch: -0.12,
    roll: 0.08,
    gaze: 0,
    blink: 0,
    ear: 0,
    mood: 'listen',
    tail: 0,
    step: 0,
    pace: 0,
    paws: [
      [-0.49, 1.36, 0.62],
      [0.49, 1.36, 0.62],
    ],
    hop: 0,
  };
}
function ellipsoid(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
) {
  const mesh = ball(parent, m, x, y, z, 1);
  mesh.scale.set(a, b, c);
  return mesh;
}
function link(o: T.Object3D, a: T.Vector3, b: T.Vector3, width: number, extra: number) {
  const d = b.clone().sub(a);
  o.position.copy(a).lerp(b, 0.5);
  o.scale.set(width, width, d.length() * 0.5 + extra);
  o.quaternion.setFromUnitVectors(up, d.normalize());
}
// One continuous tapered brush with a moving centre line. Rings follow distance along the brush.
function brush(parent: T.Object3D) {
  const geo = new T.BufferGeometry(),
    N = 42,
    M = 16;
  const pos = new T.BufferAttribute(new Float32Array((N + 1) * M * 3), 3);
  const rgb = [],
    idx = [];
  for (let i = 0; i <= N; i++) {
    const band = i > 36 || Math.floor(i / 5) % 2 === 1;
    for (let j = 0; j < M; j++) {
      const c = new T.Color(band ? '#383531' : '#aa9880').multiplyScalar(0.94 + 0.08 * Math.sin(j * i * 5));
      rgb.push(c.r, c.g, c.b);
      const a = i * M + j,
        b = i * M + ((j + 1) % M);
      if (i < N) idx.push(a, b, a + M, b, b + M, a + M);
    }
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(idx);
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
  const tail = new T.Mesh(geo, m);
  tail.frustumCulled = false;
  tail.castShadow = true;
  parent.add(tail);
  return (t: number, p: Acting, hip: number) => {
    const u = p.pace,
      k = p.tail;
    const path = new T.CatmullRomCurve3(p.tailPts ?? [
      v(0, hip + 0.14, -0.13),
      v(-0.36 * (1 - u), hip + 0.14 + k * 0.11, -0.69),
      v(-1.06 + u * 0.69 + 0.16 * sin(t * 2), hip - 0.32 + 0.42 * k, -0.95 - 0.57 * u),
      v(
        -1.65 + 1.22 * u + 0.23 * sin(2 * t - 0.9),
        0.38 + 0.19 * u + 0.69 * k + 0.085 * sin(3 * t),
        -0.59 - 1.63 * u,
      ),
      v(
        -1.89 + 1.6 * u + 0.28 * sin(2 * t - 1.3),
        0.56 + 0.34 * u + 1.16 * k + 0.21 * sin(3 * t - 0.38),
        -0.17 - 2.32 * u,
      ),
    ]);
    const pathPoints = path.getPoints(N);
    const ax = v(0, 1, 0),
      a = v(0, 0, 0),
      b = a.clone(),
      d = a.clone();
    for (let i = 0; i <= N; i++) {
      d.subVectors(pathPoints[Math.min(i + 1, N)]!, pathPoints[Math.max(i - 1, 0)]!).normalize();
      a.crossVectors(d, ax).normalize();
      b.crossVectors(d, a);
      ax.copy(b).negate();
      const f = i / N,
        r = (0.136 + 0.148 * sin(f * PI * 0.87)) * Math.min(1, Math.sqrt((1 - f) * 7));
      for (let j = 0; j < M; j++) {
        const q = (j * 2 * PI) / M;
        const pt = pathPoints[i]!.clone()
          .addScaledVector(a, r * cos(q))
          .addScaledVector(b, r * sin(q));
        pos.setXYZ(i * M + j, pt.x, pt.y, pt.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

// Bind the cream brow markings and the two embroidered mouth corners once, including the wool.
function expression(head: T.Object3D) {
  const bindings: ((lift: number, bias: number, smile: number) => void)[] = [];
  for (const m of head.children) {
    if (!(m instanceof T.Mesh || m instanceof T.LineSegments)) continue;
    const xyz = m.geometry.getAttribute('position');
    const selected: number[] = [],
      base: number[] = [],
      masks: number[] = [],
      sides: number[] = [],
      stitch: number[] = [];
    for (let i = 0; i < xyz.count; i++) {
      const x = xyz.getX(i),
        y = xyz.getY(i),
        z = xyz.getZ(i),
        ax = Math.abs(x);
      const brow =
        y < -0.38 && z > 0.08 && z < 0.89
          ? Math.exp(-(((ax - 0.53) / 0.37) ** 4 + ((z - 0.39) / 0.235) ** 2))
          : 0;
      const corner =
        m.geometry.getAttribute('color').getX(i) < 0.035 &&
        y < -1.065 &&
        z < -0.45 &&
        ax > 0.08 &&
        ax < 0.55 &&
        m.material.roughness === 0.91
          ? Math.min(1, (ax - 0.08) / 0.33) * Math.max(0, 1 - Math.abs(z + 0.55) * 3)
          : 0;
      if (brow < 0.01 && !corner) continue;
      selected.push(i);
      base.push(z);
      masks.push(brow);
      sides.push(Math.sign(x));
      stitch.push(corner);
    }
    if (selected.length)
      bindings.push((lift, bias, smile) => {
        for (let j = 0; j < selected.length; j++)
          xyz.setZ(selected[j]!, base[j]! + (lift + bias * sides[j]!) * masks[j]! + smile * stitch[j]!);
        xyz.needsUpdate = true;
      });
  }
  return (lift: number, bias: number, smile: number) => bindings.forEach((fn) => fn(lift, bias, smile));
}

export async function actor() {
  const { part } = await loadPatch('portrait');
  const body = new T.Group(),
    rig = group(body);
  rig.scale.setScalar(scale);
  rig.rotation.x = -PI / 2;
  for (const name of [
    'PATCH • bust',
    'Driver paw',
    'Screw paw',
    'Sleeve • elbow',
    'Sleeve • forearm',
    'Bound cuff',
    'Sleeve • elbow.001',
    'Sleeve • forearm.001',
    'Bound cuff.001',
  ])
    rig.add(part(name));
  const head = part('01 • head turn'),
    torso = part('PATCH • bust'),
    morph = expression(head);
  const brushPose = brush(body);
  // Fold the long portrait sleeve caps into the shoulder seams, so the free forelegs can swing.
  for (const m of torso.children)
    if (m instanceof T.Mesh || m instanceof T.LineSegments) {
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i),
          x = pos.getX(i);
        const amount =
          T.MathUtils.clamp((Math.abs(x) - 1.04) * 3.1, 0, 1) * T.MathUtils.clamp((-z - 1.23) * 1.9, 0, 1);
        pos.setXYZ(i, x * (1 - 0.24 * amount), pos.getY(i), z + Math.max(0, -z - 1.4) * amount * 0.77);
      }
    }
  const hips = ellipsoid(body, charcoal, 0, 0, 0, 0.547, 0.355, 0.446);
  const legs = Array.from({ length: 2 }, () => {
    const foot = group(body);
    ellipsoid(foot, paw, 0, 0, 0.046, 0.176, 0.125, 0.27);
    for (let j = -2; j <= 2; j++)
      ellipsoid(foot, paw, j * 0.062, -0.016, 0.244 - 0.016 * j * j, 0.044, 0.078, 0.114);
    const thigh = ball(body, fur, 0, 0, 0, 1),
      ankle = ball(body, paw, 0, 0, 0, 1);
    return { foot, thigh, ankle };
  });
  const spring = group(body);
  const bird = part('Wren • centre of gravity');
  bird.removeFromParent();
  bird.scale.setScalar(0.86);
  const birdGroup = new T.Group();
  birdGroup.add(bird);
  bird.position.set(0, 0, 0);
  bird.rotation.set(-PI / 2, 0, 0);
  const hatch = part('Open trapdoor');
  hatch.removeFromParent();
  hatch.rotation.set(-0.46, 0, 0);
  const tool = part('Screwdriver');
  tool.removeFromParent();
  tool.scale.setScalar(0.55);
  const sides = [-1, 1] as const;
  let face = [...feelings.listen] as number[];
  function pose(p: Acting, t: number, dt: number) {
    body.position.set(p.x, p.y, p.z);
    body.rotation.set(0, p.yaw, p.tilt, 'YXZ');
    const hip = 0.915 - 0.35 * p.crouch + 0.055 * Math.sin(p.step * 4 * PI) * p.pace;
    hips.position.y = hip;
    const front = 2.35;
    torso.rotation.set(p.lean, 0, 0, 'ZYX');
    torso.position.set(0, -front * sin(p.lean), hip / scale + front * cos(p.lean));
    head.rotation.set(p.pitch - p.lean, p.roll, p.turn, 'ZYX');
    const next = feelings[p.mood],
      w = 1 - Math.exp(-dt * 14);
    face = face.map((x, i) => T.MathUtils.lerp(x, next[i]!, w));
    morph(face[1]!, face[2]!, face[4]!);
    const eyelid = Math.max(0.055, face[0]! * (1 - p.blink));
    brushPose(t, p, hip);
    for (const s of sides) {
      const i = s < 0 ? 0 : 1,
        suffix = i ? '.001' : '';
      const eye = part(i ? 'Far eye' : 'Near eye');
      eye.position.set(
        s * 0.506 + 0.054 * p.gaze,
        -0.914 + s * 0.017 * p.gaze,
        -0.023 + 0.026 * (face[0]! - 1),
      );
      eye.scale.set(1 + Math.max(0, s * p.turn) * 0.26, 1, eyelid);
      const ear = part(i ? 'Pricked ear' : 'Notched ear');
      ear.rotation.y = s * (0.49 - face[3]! * 0.68) + (i ? 0.28 : 1) * p.ear;
      ear.rotation.x = 0.01 + face[3]! * 0.33;
      const { foot, thigh, ankle } = legs[i]!;
      // Pace, with a short hind lead. Linear ground stroke and a fast, low recovery.
      const stride = (lag: number) => {
        const u = (p.step + i * 0.5 + lag + 100) % 1;
        return u < 0.56
          ? ([0.42 - 1.5 * u, 0] as const)
          : ([-0.42 + (0.84 * (u - 0.56)) / 0.44, 0.176 * sin((PI * (u - 0.56)) / 0.44)] as const);
      };
      const [dz, dy] = stride(0.065);
      foot.position.set(
        s * 0.265,
        0.121 + dy * p.pace + p.hop * (i ? 0.18 : 0.29),
        0.1 * s + p.pace * (dz - 0.195),
      );
      if (p.feet) foot.position.fromArray(p.feet[i]!);
      foot.rotation.set(dy * p.pace, -s * -0.17, 0);
      const knee = v(0.31 * s, hip * 0.58 + 0.06, 0.277 + foot.position.z * 0.75);
      link(thigh, knee, v(0.28 * s, hip, -0.06), 0.222, 0.14);
      link(ankle, foot.position, knee, 0.148, 0.071);
      const [fz, fy] = stride(0);
      const target = v(...p.paws[i]).lerp(v(s * 0.342, 0.159 + fy, 1.09 + fz), p.pace);
      const wrist = v(target.x, -target.z, target.y).divideScalar(scale);
      const shoulder = v(s * 1.01, -0.09, -1.39)
        .applyQuaternion(torso.quaternion)
        .add(torso.position);
      const elbow = shoulder
        .clone()
        .lerp(wrist, 0.47)
        .add(v(s * (0.47 - 0.25 * p.pace), 0.31, -0.51 + 0.5 * p.pace));
      const hand = part(i ? 'Screw paw' : 'Driver paw');
      hand.position.copy(wrist);
      hand.rotation.set(0.16 + 0.69 * p.pace, s * 0.13, -s * 0.18, 'ZYX');
      hand.scale.setScalar(1.15);
      const cuff = part('Bound cuff' + suffix);
      const d = wrist.clone().sub(elbow).normalize();
      cuff.position.copy(wrist).addScaledVector(d, -0.389);
      cuff.quaternion.setFromUnitVectors(up, d);
      link(part('Sleeve • elbow' + suffix), shoulder, elbow, 0.385, 0.27);
      link(part('Sleeve • forearm' + suffix), elbow, cuff.position, 0.339, 0.2);
    }
  }
  function flutter(angle: number, nod: number) {
    for (const id of ['Wind-up | wing', 'Wind-up | wing.001']) part(id).rotation.y = angle;
    part('Wren | neck').rotation.y = nod;
  }
  return { body, spring, pose, head, bird: birdGroup, flutter, tool, hatch };
}
