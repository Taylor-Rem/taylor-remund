import {
  T,
  paint,
  box,
  ball,
  group,
  place,
  ring,
  cable,
  cyl,
  brass,
  teal,
  ink,
  gold,
  ivory,
  glow,
  timber,
  label,
  cog,
  mug,
} from '../hold/stage.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { PI, sin, cos } = Math;
const iron = paint('#223337'),
  blue = paint('#244c55'),
  oak = timber('#9e522e'),
  dark = timber('#522b20'),
  honey = timber('#ba683b'),
  pine = timber('#1a3937');
const ruby = paint('#da3a1b', 0.17, 0.26),
  steel = paint('#68807d', 0.54, 0.33);
type Obj = T.Object3D;
export type SetName = 'loft' | 'steps' | 'elbow' | 'tower';
export function helix(o: Obj, r: number, height: number, loops = 5) {
  const g = group(o);
  cable(
    g,
    gold,
    0.036,
    Array.from({ length: loops * 18 + 1 }, (_, i) => [
      r * cos((i * PI) / 9),
      height * (i / (18 * loops) - 0.5),
      r * sin((i * PI) / 9),
    ]),
  );
  return g;
}
// Batch the immobile carpentry and hardware by material. Moving parts never enter this group.
export function join(g: Obj) {
  g.updateWorldMatrix(true, true);
  const inverse = g.matrixWorld.clone().invert();
  const by = new Map<T.Material, T.BufferGeometry[]>();
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    // Most fillets and rivets are subpixel in the room shot.
    let source = o.geometry;
    const p = source.parameters;
    if (source.type === 'RoundedBoxGeometry') {
      const smallest = Math.min(p.width, p.height, p.depth);
      source =
        smallest < 0.073
          ? new T.BoxGeometry(p.width, p.height, p.depth)
          : new RoundedBoxGeometry(p.width, p.height, p.depth, 1, p.radius);
    }
    if (source.type === 'SphereGeometry') source = new T.SphereGeometry(p.radius, 12, 8);
    if (source.type === 'TorusGeometry') source = new T.TorusGeometry(p.radius, p.tube, 6, 28);
    if (source.type === 'CylinderGeometry')
      source = new T.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 18);
    const geo = source.index ? source.toNonIndexed() : source.clone();
    geo.applyMatrix4(o.matrixWorld).applyMatrix4(inverse);
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material)!.push(geo);
  });
  g.clear();
  for (const [mat, list] of by) {
    const geo = mergeGeometries(list)!;
    const m = new T.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    list.forEach((x) => x.dispose());
  }
}
let softness: T.CanvasTexture;
function fade() {
  if (softness) return softness;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, 'white');
  g.addColorStop(0.3, '#ffffffaa');
  g.addColorStop(0.67, '#ffffff32');
  g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return (softness = new T.CanvasTexture(c));
}
export function shade(o: Obj, x: number, y: number, z: number, w: number, d: number, alpha = 0.76) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      color: 0x150c0b,
      map: fade(),
      transparent: true,
      depthWrite: false,
      opacity: alpha,
    }),
  );
  m.rotation.x = -PI / 2;
  place(o, m, x, y + 0.009, z);
  return m;
}
function halo(o: Obj, x: number, y: number, z: number, size: number, alpha: number) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      color: 0xffad49,
      map: fade(),
      blending: T.AdditiveBlending,
      opacity: alpha,
      depthWrite: false,
    }),
  );
  m.scale.set(size, size, 1);
  place(o, m, x, y, z);
}
function chest(o: Obj, x: number, z: number, w: number, h: number, n: number, slide = false) {
  box(o, dark, x, h / 2, z, w, h, 1.65, 0.04);
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) * h) / n,
      d = slide ? (n - i) * 0.51 : 0;
    if (d) box(o, honey, x, y, z + 0.76 + d * 0.5, w - 0.16, h / n - 0.079, d);
    box(o, i % 2 ? oak : honey, x, y, z + 0.83 + d, w - 0.11, h / n - 0.06, 0.126, 0.04);
    box(o, dark, x, y, z + 0.91 + d, w - 0.31, h / n - 0.17, 0.036);
    box(o, brass, x, y, z + 0.94 + d, 0.44, 0.152, 0.04);
    box(o, ink, x, y, z + 0.967 + d, 0.29, 0.06, 0.035);
    box(o, gold, x, y - 0.046, z + 0.989 + d, 0.39, 0.06, 0.089);
  }
}
function bench(o: Obj, x: number, y: number, z: number, w: number, d: number) {
  const n = Math.ceil(d / 0.48);
  for (let i = 0; i < n; i++)
    box(o, i % 2 ? honey : oak, x, y - 0.109, z + ((i + 0.5 - n / 2) * d) / n, w, 0.218, d / n - 0.006, 0.022);
  box(o, dark, x, y - 0.229, z, w - 0.06, 0.121, d - 0.046);
  box(o, brass, x, y - 0.186, z + d * 0.5, w, 0.039, 0.029);
  for (const s of [-1, 1]) {
    box(o, brass, x + s * (w / 2 - 0.119), y - 0.085, z + d * 0.5, 0.214, 0.159, 0.039);
    ball(o, ink, x + s * (w / 2 - 0.119), y - 0.085, z + d * 0.5 + 0.027, 0.035);
  }
}
function light(o: Obj, x: number, y: number, z: number, r: number) {
  const g = group(o, x, y, z);
  cyl(g, teal, 0, 0, 0, r, 0.34, r * 0.48);
  cyl(g, brass, 0, 0.197, 0, 0.14, 0.122);
  cyl(g, ink, 0, 0.96, 0, 0.023, 1.54);
  ring(g, gold, 0, -0.164, 0, r, 0.032);
  cyl(g, glow, 0, -0.18, 0, r * 0.93, 0.018);
  ball(g, glow, 0, -0.19, 0, 0.167);
}
function pulley(o: Obj, x: number, y: number, z: number, r: number) {
  const g = group(o, x, y, z);
  g.rotation.x = PI / 2;
  cyl(g, iron, 0, 0, 0, r, 0.1);
  ring(g, brass, 0, 0.062, 0, r * 0.91, 0.044);
  cyl(g, gold, 0, 0.086, 0, r * 0.26, 0.062);
}
function ladder(o: Obj, x: number, y: number, z: number) {
  const g = group(o, x, 0, z);
  g.rotation.z = -0.087;
  g.rotation.x = -0.18;
  for (const s of [-1, 1]) box(g, oak, 0.416 * s, y * 0.5, 0, 0.135, y, 0.139);
  for (let i = 0.25; i < y; i += 0.435) box(g, honey, 0, i, 0, 0.91, 0.093, 0.14);
}
function can(o: Obj, x: number, y: number, z: number) {
  const g = group(o, x, y, z);
  cyl(g, blue, 0, 0.705, 0, 0.62, 1.41, 0.782);
  cyl(g, '#110f10', 0, 1.413, 0, 0.746, 0.01);
  for (let j = 0; j < 22; j++) {
    const a = group(g);
    a.rotation.y = (j * PI) / 11;
    box(a, steel, 0, 0.67, 0.703, 0.048, 1.08, 0.048).rotation.x = 0.114;
  }
  for (const dy of [0.081, 1.262, 1.436]) ring(g, steel, 0, dy, 0, 0.64 + dy * 0.11, 0.052);
  for (const s of [-1, 1]) ring(g, brass, s * 0.78, 1.18, 0, 0.146, 0.028).rotation.x = PI / 2;
  label(g, 'SPRINGS', 0, 0.772, 0.761, 0.838, 0.19, '#173539', '#f4c88a', false);
  for (let i = 0; i < 6; i++) {
    const a = group(g, 0.54 * cos(i * 1.02), 1.41, 0.5 * sin(i * 1.02));
    a.rotation.set(0.22 * i, 0.98 * i, i - 0.42);
    if (i % 2) ring(a, brass, 0, 0, 0, 0.15, 0.035).rotation.x = 1;
    else box(a, '#ad9662', 0, 0, 0, 0.19, 0.41, 0.09);
  }
  const lid = group(o, x - 0.81, y + 0.647, z + 0.16);
  lid.rotation.z = -0.95;
  cyl(lid, iron, 0, 0, 0, 0.753, 0.097);
  ring(lid, steel, 0, 0.05, 0, 0.711, 0.052);
  ring(lid, brass, 0, 0.09, 0, 0.133, 0.026).rotation.x = PI / 2;
}
function backdrop(o: Obj, variant: SetName) {
  let n = 41;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const snow = new T.MeshBasicMaterial({ color: '#b1cce4' });
  for (let i = -18; i <= 18; i++) box(o, pine, i * 0.543, 3, -3.73, 0.54, 16, 0.149, 0.013);
  for (let i = 0; i < 22; i++)
    box(o, i % 2 ? dark : timberFloor, 0, -0.095, i * 0.52 - 3.5, 19, 0.19, 0.51, 0.009);
  for (const x of [-7.25, -3.04, 1.15, 6.45]) box(o, dark, x, 2.97, -3.49, 0.23, 8, 0.36, 0.04);
  for (const y of [0.28, 6.58]) box(o, dark, 0, y, -3.49, 17, 0.23, 0.36);
  const wx = variant === 'tower' ? -4.33 : 3.75;
  const win = group(o, wx, 3.72, -3.49);
  box(win, new T.MeshBasicMaterial({ color: '#254160' }), 0, 0, 0, 4.17, 3.76, 0.081);
  for (let i = 0; i < 20; i++) {
    const x = rand() * 3.7 - 1.85,
      h = 1 + rand() * 1.93;
    for (let k = 0; k < 4; k++) {
      const pinecone = new T.Mesh(
        new T.ConeGeometry(0.276 + 0.05 * k, h * 0.45, 5),
        new T.MeshBasicMaterial({ color: i % 2 ? '#132639' : '#1a344d' }),
      );
      pinecone.scale.z = 0.055;
      place(win, pinecone, x, -1.72 + h * (0.761 - 0.181 * k), 0.052 + i * 0.004);
    }
  }
  for (let j = 0; j < 75; j++)
    box(win, snow, rand() * 4 - 2, rand() * 3.7 - 1.85, 0.14, 0.025, 0.028, 0.009, 0);
  for (const x of [-2.1, 0, 2.1]) box(win, dark, x, 0, 0.158, 0.136, 3.91, 0.121);
  for (const y of [-1.89, 0.094, 1.89]) box(win, dark, 0, y, 0.16, 4.39, 0.135, 0.121);
  box(win, oak, 0, -1.96, 0.23, 4.64, 0.178, 0.57);
  for (const x of [-4.53, -0.863, 3.35]) {
    if (Math.abs(wx - x) < 2.5) continue;
    for (let j = 0; j < 2; j++) {
      const y = 2.67 + 1.33 * j;
      bench(o, x, y, -3.073, 3.03, 0.77);
      for (let i = 0; i < 8; i++) {
        const h = 0.27 + rand() * 0.51,
          xx = x - 1.29 + i * 0.36;
        if (rand() > 0.5) {
          cyl(o, rand() > 0.55 ? blue : iron, xx, y + h / 2, -3, 0.143, h);
          cyl(o, brass, xx, y + h, -3, 0.158, 0.083);
          box(o, '#dbb27b', xx, y + 0.45 * h, -2.867, 0.159, 0.113, 0.02);
        } else {
          box(o, [dark, teal, ruby, ink, oak][i % 5]!, xx, y + h / 2, -3, 0.337, h, 0.5);
          for (const d of [0.09, 0.146]) box(o, brass, xx, y + d, -2.743, 0.278, 0.02, 0.012);
        }
      }
    }
  }
  const line = Array.from({ length: 23 }, (_, i) => [
    i * 0.701 - 7.7,
    5.73 + 0.49 * cos((i - 1) * 0.575),
    -2.66,
  ]);
  cable(o, ink, 0.019, line);
  for (const [x, y, z] of line) ball(o, glow, x!, y! - 0.06, z!, 0.061);
}
const timberFloor = timber('#623a29');
export function room(scene: T.Scene, variant: SetName) {
  const stage = group(scene),
    fixed = group(stage),
    a = variant === 'steps',
    b = variant === 'elbow';
  backdrop(fixed, variant);
  const loft = variant === 'loft';
  const deck = loft ? 1.82 : a ? 1.82 : b ? 1.46 : 2.86;
  const hole = 3.43,
    z = 0.65,
    tinX = loft ? -5.075 : a ? -4.35 : b ? -3.51 : -2.79,
    tinZ = loft ? -0.668 : a ? 0.45 : b ? 2.89 : -0.01;
  const tinY = loft ? 4.18 : a ? 0 : b ? 0.4 : 3.4;
  const h = deck;
  const hinge = group(stage, -3.294, 4.186, 0.298);
  if (loft) {
    // A 6.6 x 4.8 slab. No storage, holes or posts pass through it.
    bench(fixed, -0.67, h, 0.15, 6.6, 4.8);
    for (const x of [-3.76, 2.42])
      for (const z of [-2.03, 2.19]) {
        box(fixed, dark, x, 0.79, z, 0.26, 1.58, 0.29);
        box(fixed, brass, x, 0.145, z, 0.29, 0.124, 0.318);
      }
    chest(fixed, -2.27, 1.519, 2.89, h - 0.303, 3);
    chest(fixed, -2.27, -1.12, 2.89, h - 0.3, 3);
    box(fixed, iron, -0.67, h + 0.011, 0.158, 6.22, 0.025, 4.382);
    box(fixed, teal, -0.67, h + 0.026, 0.158, 6.13, 0.021, 4.28);
    const edge = paint('#c19958'),
      grid = paint('#377f70');
    for (let i = -8; i <= 8; i++) {
      box(fixed, grid, -0.67 + 0.36 * i, h + 0.038, 0.158, 0.009, 0.003, 3.976, 0);
      if (Math.abs(i) < 6) box(fixed, grid, -0.67, h + 0.038, 0.158 + 0.36 * i, 5.91, 0.003, 0.009, 0);
    }
    for (let j = -30; j <= 30; j++)
      box(fixed, edge, -0.67 + 0.098 * j, h + 0.041, 2.233, 0.011, 0.004, j % 5 ? 0.059 : 0.139, 0);
    for (const s of [-1, 1]) box(fixed, edge, -0.67 + 2.985 * s, h + 0.039, 0.15, 0.016, 0.004, 4.102, 0);
    // The loft is supported on the outside of the bench. Its front lip meets the last rung.
    bench(fixed, -4.52, tinY, -0.94, 3.54, 2.36);
    for (const x of [-6.011, -2.96]) {
      box(fixed, dark, x, 3.14, -2.42, 0.233, 6.28, 0.26);
      box(fixed, brass, x, tinY - 0.313, -2.42, 0.255, 0.146, 0.315);
      box(fixed, dark, x, tinY - 0.83, -1.32, 0.132, 2.3, 0.186).rotation.x = 0.876;
    }
    const rungs = group(hinge, 0, -2.41, 0);
    hinge.rotation.x = -0.194;
    for (const s of [-1, 1]) pulley(fixed, -3.294 + s * 0.422, 4.136, 0.316, 0.133);
    for (const s of [-1, 1]) {
      box(rungs, oak, 0.433 * s, 1.269, 0, 0.139, 2.698, 0.153);
      for (const y of [0.124, 2.56]) box(rungs, brass, 0.433 * s, y, 0, 0.149, 0.128, 0.171);
    }
    for (let i = 0; i < 6; i++) box(rungs, honey, 0, 0.294 + i * 0.413, 0, 0.948, 0.113, 0.143);
    // A hoist and counterweight leave the front of the loft open for the dive.
    box(fixed, dark, -0.28, 6.788, -2.343, 12.21, 0.174, 0.25);
    for (const x of [-6.068, -2.684, 4.794]) {
      pulley(fixed, x, 6.37, -2.146, 0.422);
      for (const s of [-1, 1]) cyl(fixed, brass, x + 0.419 * s, 4.344, -2.166, 0.023, 4.031);
    }
    box(fixed, dark, 5.35, 3.32, -2.26, 0.197, 6.67, 0.26);
    bench(fixed, -5.156, 1.32, -0.504, 2.21, 2.34);
    chest(fixed, -5.262, -0.65, 1.776, 1.044, 2);
    mug(fixed, -5.531, -0.14).position.y = 1.326;
    for (let i = 0; i < 3; i++) pulley(fixed, -5.049 + 0.313 * i, 1.597, 0.07, 0.213);
    light(fixed, 1.3, 5.154, -0.18, 0.608);
    halo(stage, 1.3, 4.838, 0.05, 2.2, 0.453);
    shade(stage, -5.24, 0.01, -0.37, 3.61, 3);
    shade(stage, -2.31, 0, 2.22, 5.971, 2.02);
    box(fixed, dark, 4.094, 1.504, -0.87, 2.912, 0.266, 0.35);
    label(fixed, 'PULL', 4.94, h - 0.414, 0.66, 0.822, 0.201, '#9e2d17', '#fff1c4', false);
  } else if (a) {
    bench(fixed, 0.47, h, -0.1, 4.32, 3.074);
    chest(fixed, -0.633, -0.14, 1.87, h - 0.28, 3);
    for (let i = 0; i < 2; i++) {
      const height = 0.51 + i * 0.538;
      chest(fixed, -2.898 + i * 0.867, 0.08, 0.91, height, 1);
      bench(fixed, -2.898 + i * 0.867, height, 0.08, 0.983, 1.81);
    }
    bench(fixed, -2.6, 2.02, -2.3, 3.6, 1.04);
    chest(fixed, -2.57, -2.65, 3.14, 1.8, 4);
    light(fixed, -2.55, 4.68, 0.27, 0.588);
    mug(fixed, -1.61, -2.13).position.y = 2.02;
  } else if (b) {
    bench(fixed, -0.318, h, -0.1, 5.9, 3.074);
    chest(fixed, -1.97, -0.15, 2.36, h - 0.28, 2);
    for (const s of [-1, 1]) {
      const x = s < 0 ? -4.4 : 5.09;
      bench(fixed, x, h, 1.62, s < 0 ? 2.26 : 1.42, 6.541);
      chest(fixed, x, 3.857, s < 0 ? 2.09 : 1.36, h - 0.244, 3);
      chest(fixed, x, -0.71, 1.37, h - 0.26, 2);
      light(fixed, x, 4.61, 1.15, 0.63);
      pulley(fixed, x, 1.92, 3.32, 0.451);
    }
    bench(fixed, -3.58, 0.415, 2.933, 2.33, 2.051);
    box(fixed, teal, 0, 0.02, 3.33, 5.48, 0.042, 2.57);
    const stool = group(fixed, -1.03, 0, 2.7);
    for (let j = 0; j < 5; j++) {
      const a = group(stool);
      a.rotation.y = j * 1.257;
      box(a, steel, 0, 0.166, 0.28, 0.086, 0.092, 0.63);
      ball(a, iron, 0, 0.099, 0.56, 0.109);
    }
    cyl(stool, brass, 0, 0.536, 0, 0.092, 0.89);
    cyl(stool, '#773220', 0, 1, 0, 0.532, 0.162);
    ring(stool, gold, 0, 1.05, 0, 0.51, 0.024);
    mug(fixed, 4.84, 2.44).position.y = h;
  } else {
    bench(fixed, 0.496, h, -0.1, 4.27, 3.074);
    chest(fixed, 1.36, -0.77, 1.93, h - 0.26, 5);
    bench(fixed, -3.12, 3.4, 0, 3.57, 2.07);
    bench(fixed, -1.9, 1.21, 0.21, 4.66, 2.33);
    chest(fixed, -3.33, 0.1, 1.7, 1.07, 2);
    ladder(fixed, -1.75, 3.62, 1.78);
    for (const x of [-4.81, -1.21, 4.94]) {
      box(fixed, dark, x, 3.31, -1, 0.17, 6.65, 0.26);
      pulley(fixed, x, 6.21, -0.77, 0.44);
      for (const s of [-1, 1]) cyl(fixed, brass, x + s * 0.43, 3.74, -0.772, 0.018, 4.87);
    }
    bench(fixed, 0.15, 6.68, -0.98, 10.34, 0.61);
    light(fixed, 2.23, 5.84, 0.1, 0.43);
    for (let i = 0; i < 3; i++) bench(fixed, 3.15 - i * 0.93, 0.48 + i * 0.49, 0.41, 1.26, 1.82);
    mug(fixed, -3.266, 0.446).position.y = 1.21;
  }
  can(fixed, tinX, tinY, tinZ);
  // Open chute with an actual break in the runway.
  bench(fixed, 3.48, h, -0.906, 1.73, 1.46);
  bench(fixed, 3.48, h, 1.397, 1.73, 0.123);
  if (!b) {
    bench(fixed, 4.98, h, -0.1, 1.44, 3.074);
    chest(fixed, 5, -0.19, 1.222, h - 0.284, 3);
  }
  box(fixed, '#160e0f', hole, h - 0.92, z, 1.68, 0.055, 1.57);
  for (const x of [2.63, 4.31]) box(fixed, iron, x, h - 0.52, z, 0.07, 0.992, 1.524);
  box(fixed, iron, hole, h - 0.52, -0.1, 1.69, 1.013, 0.085);
  for (const z0 of [-0.116, 1.412]) {
    box(fixed, brass, hole, h + 0.027, z0, 1.89, 0.055, 0.106);
    for (let i = 0; i < 8; i++)
      box(fixed, ink, 2.73 + i * 0.206, h + 0.061, z0, 0.098, 0.009, 0.108, 0).rotation.y = -0.38;
  }
  const skid = group(stage, 0, loft ? 0.036 : 0, 0);
  for (const z0 of [0.27, 1.017]) box(skid, brass, 0.897, h + 0.023, z0, 3.4, 0.036, 0.041);
  box(skid, loft ? pine : teal, -0.041, h + 0.014, 0.65, 1.9, 0.034, 1.346);
  for (const s of [-1, 1]) box(skid, gold, -0.041, h + 0.037, 0.65 + s * 0.59, 1.806, 0.009, 0.012);
  const lever = group(stage, 4.869, h + 0.22, 0.78);
  cyl(fixed, iron, 4.869, h + 0.103, 0.78, 0.346, 0.21);
  ring(fixed, gold, 4.869, h + 0.207, 0.78, 0.302, 0.032);
  cyl(lever, brass, 0, 0.46, 0, 0.067, 0.95);
  ball(lever, ruby, 0, 0.988, 0, 0.253);
  ring(lever, gold, 0, 0.797, 0, 0.131, 0.04);
  if (!loft) label(fixed, 'PULL', 4.94, h - 0.408, 0.684, 0.852, 0.213, '#9e2d17', '#fff1c4', false);
  const wheel = cog(stage, 1.538, h - 0.892, loft ? 1.87 : 0.922, 0.633, 17);
  wheel.rotation.x = PI / 2;
  const pinion = cog(stage, 2.292, h - 0.536, loft ? 1.93 : 0.962, 0.259);
  pinion.rotation.x = PI / 2;
  box(fixed, dark, 1.634, h - 0.976, 0.254, 0.202, 1.53, 0.514);
  const catcher = group(stage, hole, h - 0.45, z);
  cyl(catcher, teal, 0, 0, 0, 0.43, 0.137, 0.653);
  ring(catcher, gold, 0, 0.075, 0, 0.627, 0.054);
  const spring = helix(catcher, 0.226, 0.642, 4);
  spring.position.y = -0.362;
  const gate = group(stage, 2.31, h, 0.65);
  box(gate, ruby, 0, 0.149, 0, 0.124, 0.298, 0.96);
  for (let i = 0; i < 4; i++)
    box(gate, ivory, 0, 0.15, -0.33 + i * 0.223, 0.137, 0.32, 0.084).rotation.x = 0.32;
  cable(fixed, brass, 0.043, [
    [4.74, h, 0.72],
    [4.556, h - 0.375, 1.45],
    [3.875, h - 0.433, 1.518],
    [3.47, h - 0.823, 1.527],
  ]);

  // Soft pools of occlusion under contact points, even on low shadow-map settings.
  shade(stage, tinX, tinY, tinZ, 2.94, 2.49);
  shade(stage, 0.62, 0, 0.5, 10.6, 4.53);
  shade(stage, 4.92, 0, 0.41, 3.86, 3.09);
  shade(stage, 4.87, h, 0.78, 1.49, 1.22);
  if (a) {
    shade(stage, -2.481, 0, 0.22, 4.5, 3.3);
    halo(stage, -2.55, 4.37, 0.43, 2.13, 0.44);
    // Salvaged wheels from the last revision.
    for (let i = 0; i < 3; i++) pulley(fixed, -3.51 + 0.391 * i, 2.23, -2.09, i % 2 ? 0.247 : 0.166);
  }
  if (b) {
    for (const x of [-4.4, 5.09]) {
      shade(stage, x, 0, 3.91, 3.48, 3.14);
      halo(stage, x, 4.33, 1.2, 2.39, 0.46);
    }
    shade(stage, -1.03, 0.05, 2.7, 1.79, 1.78);
  }
  if (!loft && !b && !a) {
    for (const x of [-3.68, -2.03]) box(fixed, dark, x, 2.24, -0.75, 0.16, 2.38, 0.25);
    box(fixed, dark, 0.213, 1.37, -0.74, 0.19, 2.74, 0.25);
    halo(stage, 2.23, 5.51, 0.36, 2.33, 0.46);
  }
  for (let i = 0; i < 23; i++)
    halo(stage, i * 0.701 - 7.7, 5.67 + 0.49 * cos((i - 1) * 0.575), -2.56, 0.502, 0.6);
  join(fixed);
  for (const g of [wheel, pinion, gate, lever, catcher]) join(g);
  if (loft) join(hinge);
  scene.background = new T.Color('#101f26');
  scene.fog = new T.FogExp2('#132131', 0.012);
  scene.add(new T.HemisphereLight(0xffeedb, 0xc7a189, 0.88));
  const sun = place(scene, new T.DirectionalLight(0xffddba, 1.54), -4.4, 9, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -7.8, right: 7.8, top: 8.3, bottom: -6, near: 0.1, far: 26 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00025;
  place(scene, new T.DirectionalLight(0xa7d9ff, 1.96), 3.2, 4, -4);
  place(scene, new T.PointLight(0xffa545, 19, 7), a ? -2.56 : b ? -4.4 : 2.23, a ? 4.2 : b ? 4 : 5.45, 0.36);
  place(scene, new T.PointLight(0xff953a, 6, 5), 4.86, 3.31, 2.39);
  const feet = shade(stage, 0, 0, 0, 2.25, 1.25, 0.96),
    wheelShade = shade(stage, 0, h + 0.04, z, 1.79, 0.69, 0.9);
  return { hinge, skid, feet, wheelShade, stage, deck, lever, wheel, pinion, catcher, gate, tinX, tinZ, tinY };
}
