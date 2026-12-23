import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { realize } from '../../workshop/view/kit/realize.ts';
import { patchFelt, posePatch, type PatchPose } from '../../workshop/view/kit/pieces/patch-felt/index.ts';
import { fetchPorter, poseFetch } from '../../workshop/view/kit/pieces/fetch-porter/index.ts';
import type { Materials } from '../../workshop/view/types.ts';
export { T, posePatch, poseFetch, type PatchPose };
type Paint = string | T.Material;
const mats = new Map<string, T.Material>();
export const paint = (color: string, metalness = 0.08, roughness = 0.56) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
export const brass = paint('#e9a74c', 0.46, 0.32),
  ink = paint('#172528'),
  teal = paint('#17706a'),
  red = paint('#d6341f'),
  gold = paint('#ffcf79', 0.36, 0.26),
  nickel = paint('#98b4bd', 0.47, 0.34),
  ivory = paint('#fff2c5'),
  glow = new T.MeshBasicMaterial({ color: '#fff3ad' });
function material(m: Paint) {
  if (typeof m !== 'string') return m;
  if (!mats.has(m)) mats.set(m, paint(m));
  return mats.get(m)!;
}
const kit: Materials = {
  of(c) {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: c === 'felt' ? 0.91 : c === 'glass' ? 0.14 : 0.42,
          metalness: c === 'brass' ? 0.42 : 0.02,
        }),
      );
    return mats.get(c)!;
  },
  textured(c) {
    return this.of(c);
  },
  update() {},
  dispose() {
    for (const m of mats.values()) m.dispose();
  },
};
export function place<O extends T.Object3D>(parent: T.Object3D, obj: O, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
export const group = (o: T.Object3D, x = 0, y = 0, z = 0) => place(o, new T.Group(), x, y, z);
export function patch(o: T.Object3D, scale: number, x: number, y: number, z: number) {
  const model = place(o, realize(patchFelt({ standIn: false, seed: 3 }), kit, { shadowProxy: false }), x, y, z);
  model.scale.setScalar(scale);
  return model;
}
export function fetchToy(o: T.Object3D, x: number, y: number, z: number) {
  const model = place(o, realize(fetchPorter({ detail: 'low' }), kit, { shadowProxy: false }), x, y, z);
  model.scale.setScalar(0.72);
  return model;
}
export function mesh(o: T.Object3D, g: T.BufferGeometry, m: Paint, x: number, y: number, z: number) {
  const a = place(o, new T.Mesh(g, material(m)), x, y, z);
  a.castShadow = true;
  a.receiveShadow = true;
  return a;
}
export const box = (
  o: T.Object3D,
  m: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.012,
) => mesh(o, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (o: T.Object3D, m: Paint, x: number, y: number, z: number, r: number, h: number, top = r) =>
  mesh(o, new T.CylinderGeometry(top, r, h, 40), m, x, y, z);
export const ball = (o: T.Object3D, m: Paint, x: number, y: number, z: number, r: number) =>
  mesh(o, new T.SphereGeometry(r, 32, 20), m, x, y, z);
export function ring(o: T.Object3D, m: Paint, x: number, y: number, z: number, r: number, t: number) {
  const a = mesh(o, new T.TorusGeometry(r, t, 10, 56), m, x, y, z);
  a.rotation.x = Math.PI / 2;
  return a;
}
export function cable(o: T.Object3D, m: Paint, r: number, points: number[][]) {
  return mesh(
    o,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))),
      Math.max(32, points.length * 2),
      r,
      8,
      false,
    ),
    m,
    0,
    0,
    0,
  );
}
export function cog(o: T.Object3D, x: number, y: number, z: number, r: number, n = 14) {
  const a = group(o, x, y, z);
  ring(a, brass, 0, 0, 0, r * 0.8, r * 0.12);
  for (let i = 0; i < n; i++) {
    const t = (i * Math.PI * 2) / n;
    box(a, brass, r * 0.92 * Math.sin(t), 0, r * 0.92 * Math.cos(t), (r * 2.7) / n, r * 0.21, r * 0.28, 0).rotation.y =
      t;
  }
  for (let i = 0; i < 3; i++) box(a, brass, 0, 0, 0, r * 0.17, r * 0.17, 1.53 * r, 0).rotation.y = (i * Math.PI) / 3;
  cyl(a, ink, 0, 0, 0, r * 0.24, r * 0.3);
  cyl(a, gold, 0, 0, 0, r * 0.14, r * 0.36);
  return a;
}
function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  draw(e.getContext('2d')!);
  const t = new T.CanvasTexture(e);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function label(
  o: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg = '#173639',
  fg = '#ffe0a2',
  flat = true,
) {
  const width = Math.round((w / h) * 96);
  const map = texture(width, 96, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, width, 96);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 64px monospace';
    c.fillText(text, width / 2, 50, width * 0.9);
  });
  const p = mesh(o, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true }), x, y, z);
  p.castShadow = false;
  if (flat) p.rotation.x = -Math.PI / 2;
  return p;
}
let seed = 14;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
export function timber(color: string) {
  const map = texture(1024, 256, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 2100; i++) {
      c.beginPath();
      const y = rand() * 262 - 4,
        x = rand() * 1300 - 300;
      c.strokeStyle = rand() < 0.55 ? 'rgba(36,12,7,.13)' : 'rgba(252,181,117,.11)';
      c.lineWidth = rand() * 1.8;
      c.moveTo(x, y);
      c.bezierCurveTo(x + 42, y + 3 * Math.cos(y / 10), x + 120, y - 8 * Math.sin(y / 50), x + rand() * 660, y);
      c.stroke();
    }
  });
  return new T.MeshStandardMaterial({ map, roughness: 0.76 });
}
export function bench(o: T.Object3D, width: number, depth: number, back: number, n: number) {
  const woods = ['#865034', '#77412b', '#96573a', '#8a4830'].map(timber);
  for (let i = 0; i < n; i++)
    box(o, woods[i % 4]!, 0, -0.115, back + (depth * (i + 0.5)) / n, width, 0.23, depth / n - 0.005, 0.014);
  box(o, brass, 0, -0.093, back + depth, width, 0.036, 0.024);
}
export function mug(o: T.Object3D, x: number, z: number) {
  const a = group(o, x, 0, z);
  cyl(a, ivory, 0, 0.207, 0, 0.185, 0.4, 0.215);
  ring(a, teal, 0, 0.407, 0, 0.21, 0.014);
  cyl(a, '#371f16', 0, 0.411, 0, 0.191, 0.004);
  ring(a, ivory, -0.212, 0.22, 0, 0.11, 0.028).rotation.x = 0;
  ring(a, teal, 0, 0.07, 0, 0.189, 0.013);
  return a;
}
export function room(o: T.Object3D) {
  const wall = timber('#163335');
  for (let i = -14; i <= 14; i++) box(o, wall, i * 0.54, 1, -3.65, 0.536, 9, 0.15, 0.018);
  box(o, '#261c1c', 0, -0.25, -3.45, 16, 0.18, 0.34);
  const sky = texture(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0e223e');
    g.addColorStop(1, '#6597a7');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = '#bbdef0';
      c.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 13; i++) {
        c.fillStyle = ['#385676', '#233f56', '#132937'][j]!;
        const x = rand() * 512,
          y = 180 + j * 100 - rand() * 134;
        for (let k = 0; k < 8; k++) {
          c.beginPath();
          c.moveTo(x, y + k * 35);
          c.lineTo(x - 22 - 7 * k, y + k * 35 + 100);
          c.lineTo(x + 22 + 7 * k, y + k * 35 + 100);
          c.fill();
        }
      }
  });
  mesh(o, new T.PlaneGeometry(2.8, 2.7), new T.MeshBasicMaterial({ map: sky }), 2.55, 1.66, -3.52);
  for (const x of [1.14, 2.55, 3.96]) box(o, '#321e1a', x, 1.66, -3.44, 0.092, 2.86, 0.14);
  for (const y of [0.3, 1.68, 3.04]) box(o, '#321e1a', 2.55, y, -3.44, 2.93, 0.1, 0.16);
  box(o, wall, 2.55, 0.24, -3.35, 3.18, 0.11, 0.52);
  const shelf = timber('#613522');
  box(o, shelf, -2.1, 0.3, -3.18, 4, 0.15, 0.69);
  for (let i = 0; i < 11; i++) {
    const h = 0.62 + rand() * 0.4,
      x = -3.7 + 0.22 * i;
    box(o, ['#68291e', '#1c5044', '#ce8532', '#203b47'][i % 4]!, x, 0.38 + h / 2, -3.14, 0.21, h, 0.4);
    box(o, brass, x, 0.52, -2.933, 0.18, 0.028, 0.01);
  }
  const lamp = group(o, -1.91, 0, -0.73);
  cyl(lamp, ink, 0, 0.06, 0, 0.34, 0.12, 0.28);
  ring(lamp, brass, 0, 0.12, 0, 0.24, 0.022);
  cable(lamp, brass, 0.044, [
    [0, 0, 0],
    [-0.19, 1, 0],
    [0, 1.58, 0],
    [0.32, 1.67, 0],
    [0.4, 1.5, 0],
  ]);
  const shade = group(lamp, 0.4, 1.47, 0);
  shade.rotation.z = 0.37;
  cyl(shade, teal, 0, -0.12, 0, 0.4, 0.33, 0.148);
  ring(shade, brass, 0, -0.282, 0, 0.399, 0.02);
  cyl(shade, glow, 0, -0.29, 0, 0.387, 0.016);
  ball(shade, glow, 0, -0.3, 0, 0.125);
  place(shade, new T.PointLight(0xffbf69, 2.9, 4, 1.7), 0, -0.45, 0);
}
export function stage() {
  const canvas = document.querySelector('canvas')!;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.04, 120);
  scene.background = new T.Color('#102629');
  scene.add(new T.HemisphereLight(0xfff3de, 0xd0af97, 1.24));
  const sun = place(scene, new T.DirectionalLight(0xffe4bf, 1.94), -3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.006;
  sun.shadow.bias = -0.00015;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 });
  place(scene, new T.DirectionalLight(0x9beaff, 2.0), 2, 3, -4);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    cam.aspect = canvas.clientWidth / canvas.clientHeight;
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  const ray = new T.Raycaster();
  function pick(x: number, y: number) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((2 * (x - b.left)) / b.width - 1, 1 - (2 * (y - b.top)) / b.height), cam);
    for (const hit of ray.intersectObjects(scene.children)) {
      let o: T.Object3D | null = hit.object,
        id = '';
      for (; o; o = o.parent) {
        if (!o.visible) {
          id = '';
          break;
        }
        id ||= o.userData['action'];
      }
      if (id) return id;
    }
    return '';
  }
  return { renderer, scene, cam, canvas, sun, pick, reduced };
}
