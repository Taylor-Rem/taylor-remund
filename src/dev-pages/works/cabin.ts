import { type Layout } from './motion.ts';
import {
  T,
  group,
  box,
  place,
  wall,
  oak,
  dark,
  maple,
  iron,
  brass,
  cyl,
  teal,
  ball,
  glow,
  cable,
  join,
  glowDot,
  shade,
  sin,
  cos,
} from './metal.ts';
export function cabin(scene: T.Scene, l: Layout) {
  const f = group(scene),
    back = l === 2 ? -12.58 : l === 1 ? -11.75 : -7.28;
  for (let i = -18; i <= 27; i++) box(f, wall, i * 0.96, 7.6, back, 0.951, 23, 0.26, 0.025);
  for (let i = 0; i < 37; i++) box(f, i % 2 ? dark : oak, 4, -0.163, back + i * 0.839, 45, 0.321, 0.836, 0.028);
  for (let i = -2; i <= 3; i++) {
    box(f, dark, i * 7.943, 7.31, back + 0.312, 0.335, 16, 0.341);
    box(f, maple, i * 7.943, 7.31, back + 0.503, 0.104, 16, 0.052);
  }
  for (const h of [0.624, 6.38, 11.91, 13.91]) box(f, dark, 3, h, back + 0.252, 41, 0.319, 0.433);
  for (const z of [-1.16, 1.16]) box(f, dark, 3, 13.94, z, 43, 0.354, 0.343);
  const posts = group(scene);
  for (const s of [-1, 1]) {
    const post = group(posts, s === 1 ? (l === 0 ? 12.93 : l === 1 ? 19.34 : 8.93) : -9.22, 0, -1.13);
    box(post, dark, 0, 6.975, 0, 0.542, 14, 0.522);
    box(post, iron, 0, 0.672, 0, 0.68, 1.34, 0.72);
    box(post, oak, -s * 1.02, 12.895, 0, 0.243, 2.862, 0.25).rotation.z = s * 0.773;
    for (const y of [1.41, 6.31, 11.917, 13.9]) box(post, brass, 0, y, 0, 0.6, 0.143, 0.6);
  }
  const sky = document.createElement('canvas');
  sky.width = 760;
  sky.height = 640;
  const ctx = sky.getContext('2d')!,
    grad = ctx.createLinearGradient(0, 0, 0, 640);
  grad.addColorStop(0, '#0d1e3c');
  grad.addColorStop(0.91, '#588fba');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 760, 640);
  for (let i = 0; i < 203; i++) {
    ctx.fillStyle = '#d1e9ff';
    ctx.fillRect(380 + 378 * sin(i * 232.69), 300 + 292 * cos(i * 374.135), (i % 4) + 1, (i % 4) + 1);
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 15; i++) {
      const x = i * 58 + 30 * sin(i * 47),
        y = 253 + j * 126 + 94 * sin(i * 472 + j);
      ctx.fillStyle = ['#294d6a', '#173349', '#102333'][j]!;
      for (let k = 0; k < 7; k++) {
        const h = y + k * 44;
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x - 25 - 6 * k, h + 87);
        ctx.lineTo(x + 25 + 6 * k, h + 87);
        ctx.fill();
      }
    }
  const texture = new T.CanvasTexture(sky);
  texture.colorSpace = T.SRGBColorSpace;
  for (const x of [-3.957, 3.93, 12.1]) {
    const a = group(f, x, 8.994, back + 0.329);
    a.add(new T.Mesh(new T.PlaneGeometry(6.96, 5.36), new T.MeshBasicMaterial({ map: texture })));
    for (let i = -2; i < 3; i++) box(a, dark, i * 1.74, 0, 0.081, i % 2 ? 0.083 : 0.152, 5.38, 0.141);
    for (let i = -1; i <= 1; i++) box(a, dark, 0, i * 2.643, 0.085, 7.192, 0.132, 0.157);
    box(a, oak, 0, -2.57, 0.169, 7.297, 0.186, 0.57);
  }
  for (const x of [-4, 4, 12]) {
    for (let j = 0; j < 3; j++) {
      const y = 1 + j * 1.58;
      box(f, oak, x, y, back + 0.67, 7.46, 0.153, 1.19);
      for (let k = -6; k <= 6; k++) {
        const h = 0.58 + 0.294 * sin(k * 15.93 + 19 * j);
        const px = x + 0.541 * k;
        cyl(f, [teal, dark, iron, oak][(k + 6 + j) % 4]!, px, y + 0.1 + h * 0.5, back + 0.741, 0.205, h);
        cyl(f, oak, px, y + 0.091 + h, back + 0.741, 0.211, 0.086);
      }
    }
  }
  const str = Array.from({ length: 49 }, (_, j) => [
    (j - 20) * 0.63,
    12.376 - 0.864 * Math.abs(sin(j * 0.263)),
    -4.99,
  ]);
  cable(f, iron, 0.02, str);
  for (const [x, y, z] of str) {
    ball(f, glow, x!, y! - 0.07, z!, 0.061);
    glowDot(scene, x!, y! - 0.07, z!, 0.914);
  }
  join(f);
  join(posts);
  shade(scene, 0, 0, 0, 13.63, 10.37);
  shade(scene, -6.314, 0, 0, 7.583, 8.482);
  shade(scene, 8.51, 0, -2.15, 10, 9);
  scene.background = new T.Color('#12262d');
  scene.fog = new T.FogExp2('#19252c', 0.0093);
  scene.add(new T.HemisphereLight(0xffeee2, 0xe6b692, 0.825));
  const sun = place(scene, new T.DirectionalLight(0xffdeae, 1.55), -8, 17, 9);
  sun.target.position.y = 4;
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -13, right: 16, top: 11, bottom: -10, near: 0.1, far: 42 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.017;
  sun.shadow.bias = -0.000157;
  place(scene, new T.DirectionalLight(0x97dcff, 1.54), 4, 4, -7);
  place(scene, new T.PointLight(0xffa95a, 29, 10), 1, 10.46, 1);
  place(scene, new T.PointLight(0xff893f, 42, 8), -0.5, 3.8, 2.06);
  place(scene, new T.PointLight(0xffa144, 26, 9), 8.5, 8.94, -1.17);
  return posts;
}
