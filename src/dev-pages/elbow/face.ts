import { T, ball } from '../works/metal.ts';
import { idle, type actor, type Acting, type Mood } from '../rival/actor.ts';
import { ease, mix } from '../works/motion.ts';
export type Model = Awaited<ReturnType<typeof actor>>;
export const names = [
  'Rest',
  'At work',
  'Content',
  'Curious',
  'Concentrating',
  'Confused',
  'Suspicious',
  'Annoyed',
  'Resigned',
  'Almost laughing',
  'Satisfied',
  'Delighted',
  'Panic',
] as const;
export type Face = (typeof names)[number];
// Select the original brow rig, then set stitched corner height, right bias,
// eye opening, asymmetry, gaze, tilt, nod, turn, shoulder compression, mouth aperture.
const poses: Record<Face, [Mood, ...number[]]> = {
  Rest: ['listen', -0.073, 0, 1.071, 0, 0.05, 0.016, -0.018, 0, 0.12, 0],
  'At work': ['focus', -0.079, 0, 0.866, 0.021, -0.22, 0.04, 0.22, -0.16, 0.24, 0],
  Content: ['listen', -0.035, 0, 0.839, 0, 0.25, -0.083, -0.104, 0.186, 0.21, 0],
  Curious: ['curious', -0.061, 0.014, 1.16, 0.075, 0.96, 0.272, -0.097, 0.341, 0.035, 0.11],
  Concentrating: ['focus', -0.084, 0.009, 0.652, 0.036, 0.42, -0.11, 0.231, 0.108, 0.216, 0],
  Confused: ['doubt', -0.089, -0.036, 1.01, 0.176, -0.63, -0.263, 0.007, -0.103, 0.197, 0.13],
  Suspicious: ['doubt', -0.091, 0.008, 0.68, -0.073, 0.99, 0.021, 0.084, -0.19, 0.136, 0],
  Annoyed: ['deadpan', -0.124, 0.018, 0.56, 0.059, -0.65, -0.04, -0.169, -0.072, 0.19, 0],
  Resigned: ['deadpan', -0.088, 0, 0.126, 0, 0, 0.093, 0.146, -0.11, 0.561, 0],
  'Almost laughing': ['listen', -0.028, 0.054, 0.808, 0.061, -0.94, 0.103, 0.063, -0.369, 0.194, 0],
  Satisfied: ['smug', 0, 0.011, 0.846, -0.013, 0.02, -0.113, -0.157, 0.044, 0.065, 0],
  Delighted: ['delight', 0.052, 0, 1.25, 0.006, 0.041, 0.11, -0.069, 0.082, -0.115, 1],
  Panic: ['alarm', -0.129, 0, 1.51, 0, 0.47, -0.117, -0.236, 0.037, -0.273, 0.68],
};
export function direction(f: Face) {
  const p = idle(),
    v = poses[f];
  p.mood = v[0];
  p.gaze = v[5]!;
  p.roll = v[6]!;
  p.pitch = v[7]!;
  p.turn = v[8]!;
  p.crouch = v[9]!;
  if (f === 'Panic' || f === 'Delighted') {
    const s = f === 'Panic' ? 1 : 0.655;
    p.paws = [
      [-s, 1.83, 0.616],
      [s, 1.963, 0.641],
    ];
    p.tail = 0.86;
  } else if (f === 'Resigned') {
    p.paws = [
      [-0.57, 0.452, 0.39],
      [0.487, 0.517, 0.377],
    ];
    p.lean = 0.258;
  }
  return p;
}
export const beats: [number, Face][] = [
  [0, 'At work'],
  [1, 'Concentrating'],
  [2.48, 'Curious'],
  [2.91, 'Delighted'],
  [3.49, 'Almost laughing'],
  [4.57, 'Rest'],
  [5.56, 'Satisfied'],
  [7.17, 'Content'],
];
export function beat(t: number) {
  return beats.filter(([k]) => t % 8 >= k).at(-1)![1];
}
export function expression(model: Model) {
  const head = model.head;
  const eyes = ['Near eye', 'Far eye'].map((n) => head.getObjectByName(n)!);
  // Raise the thread and the truncated glass bead together. Keep the lower
  // rim planted, so opening a lid does not stretch the whole eye downward.
  const lift = eyes.map((eye) => {
    const mesh = eye.children.find((x) => x instanceof T.Mesh) as T.Mesh;
    const pos = mesh.geometry.getAttribute('position');
    const base = Array.from({ length: pos.count }, (_, i) => pos.getZ(i));
    const mask = base.map((z, i) => ease((z + 0.094) / 0.15) * Math.max(0, 1 - (pos.getX(i) / 0.24) ** 2));
    return (amount: number) => {
      for (let i = 0; i < pos.count; i++) pos.setZ(i, base[i]! + mask[i]! * amount);
      pos.needsUpdate = true;
    };
  });
  const ears = ['Notched ear', 'Pricked ear'].map((n) => head.getObjectByName(n)!);
  const rows = 8,
    cols = 22;
  const mouthGeo = new T.PlaneGeometry(1, 1, cols, rows);
  const verts = mouthGeo.getAttribute('position');
  const aperture = new T.Mesh(mouthGeo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const colors = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols) * 2 - 1;
      const c = new T.Color('#271418').lerp(
        new T.Color('#934942'),
        ease((j / rows - 0.48 - x * x * 0.773) * 3.04),
      );
      colors.push(c.r, c.g, c.b);
    }
  mouthGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  aperture.frustumCulled = false;
  head.add(aperture);
  const stitches: (() => void)[] = [];
  let values = poses.Rest.slice(1) as number[];
  for (const m of head.children) {
    if (!(m instanceof T.Mesh) || m.material.roughness !== 0.91) continue;
    const xyz = m.geometry.getAttribute('position'),
      color = m.geometry.getAttribute('color');
    const points: number[][] = [];
    for (let i = 0; i < xyz.count; i++) {
      const x = xyz.getX(i),
        y = xyz.getY(i),
        z = xyz.getZ(i);
      // Two asymmetrical embroidered curves, cap triangles and the left dimple
      // in the matte head mesh of patch.bin.gz. Exclude the separate nose.
      if (xyz.count === 3569 && i < 252 && color.getX(i) < 0.035) points.push([i, x, y, z]);
    }
    if (points.length)
      stitches.push(() => {
        for (const [i, x, y, z] of points) {
          const w = Math.min(1, Math.abs(x!) / (x! < 0 ? 0.494 : 0.334));
          const rest = Math.min(1, Math.max(0, -values[0]! / 0.081));
          const change =
            0.027 * values[9]! * Math.sin(w * Math.PI) +
            (values[0]! + Math.sign(x!) * values[1]!) * w * w +
            (x! < 0 ? -0.05 : 0) * w * w * rest;
          xyz.setXYZ(i!, x!, y! - 0.014 * w, z! + change + 0.028 * rest * Math.sin(Math.PI * w));
        }
        xyz.needsUpdate = true;
        // Sample the two stitched tubes along the muzzle. Build the inside
        // of the mouth down from the actual lip, tapering to both corners.
        for (let i = 0; i <= cols; i++) {
          const first = i <= 11 ? 36 + 6 * i : 120 + (i - 11) * 6;
          let x = 0,
            y = 0,
            z = 0;
          for (let j = first; j < first + 6; j++) {
            x += xyz.getX(j) / 6;
            y += xyz.getY(j) / 6;
            z += xyz.getZ(j) / 6;
          }
          const rim = Math.max(0, 1 - Math.pow(Math.abs(x + 0.048) / 0.324, 2));
          const open = values[9]!;
          const drop = (z + 0.757) * Math.pow(rim, 0.67) * open;
          for (let j = 0; j <= rows; j++) {
            const t = j / rows;
            verts.setXYZ(j * (cols + 1) + i, x, y - 0.005 - 0.019 * Math.sin(t * Math.PI) * open, z - drop * t);
          }
        }
        verts.needsUpdate = true;
      });
  }
  const tongue = ball(head, '#cd786a', 0, -1.406, -0.71, 1);
  return (p: Acting, f: Face, t: number, dt: number, poke = false) => {
    const v = poses[f];
    p.mood = v[0];
    model.pose(p, t, dt);
    values = values.map((x, i) => mix(x, Number(v[i + 1]), 1 - Math.exp(-dt * (i < 2 ? 13 : 20))));
    for (const move of stitches) move();
    const open = values[9]!;
    aperture.visible = open > 0.035;
    tongue.visible = poke;
    tongue.position.set(0.126, -1.38, -0.681);
    tongue.scale.set(0.05, 0.027, 0.066);
    for (let i = 0; i < 2; i++) {
      const sign = i * 2 - 1,
        eye = eyes[i]!,
        ear = ears[i]!;
      const wide = Math.max(0, values[2]! + sign * values[3]! - 1);
      lift[i]!(0.318 * wide);
      eye.scale.z = Math.max(0.045, (values[2]! + sign * values[3]! - wide * 0.77) * (1 - p.blink));
      eye.position.y -= 0.035 * ease((values[2]! - 1) * 4);
      eye.position.x = sign * 0.506 + 0.078 * p.gaze;
      ear.rotation.y +=
        sign * (f === 'Confused' && i === 0 ? 0.51 : f === 'Delighted' ? -0.145 : f === 'Resigned' ? 0.277 : 0);
    }
  };
}
