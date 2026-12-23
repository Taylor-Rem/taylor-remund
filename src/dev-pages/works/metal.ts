import {
  T,
  paint,
  timber,
  brass,
  gold,
  teal,
  ink,
  nickel,
  box,
  group,
  cyl,
  ring,
  ball,
  glow,
  place,
} from '../hold/stage.ts';
import { join } from '../rival/room.ts';
export * from '../hold/stage.ts';
export { join, shade, helix } from '../rival/room.ts';
export type Obj = T.Object3D;
export const oak = timber('#925132'),
  dark = timber('#582e23'),
  maple = timber('#bc7645'),
  iron = paint('#324348', 0.44, 0.45),
  tin = paint('#749496', 0.35, 0.39),
  copper = paint('#ce6835', 0.47, 0.38),
  enamel = paint('#106064', 0.31, 0.31),
  wine = paint('#962f24', 0.25, 0.41),
  wall = timber('#1e3937');
export const { PI, sin, cos } = Math;
export const dial = (g: Obj, x: number, y: number, z: number, r: number) => {
  const a = group(g, x, y, z);
  cyl(a, brass, 0, 0, 0, r, 0.086).rotation.x = PI / 2;
  cyl(a, '#ffebba', 0, 0, 0.06, 0.87 * r, 0.038).rotation.x = PI / 2;
  for (let i = -4; i <= 4; i++) {
    const ang = i * 0.49;
    box(
      a,
      i > 2 ? wine : ink,
      sin(ang) * r * 0.68,
      cos(ang) * r * 0.68,
      0.085,
      r * 0.087,
      r * 0.21,
      0.017,
      0,
    ).rotation.z = -ang;
  }
  box(a, wine, 0.159 * r, 0.174 * r, 0.101, 0.07 * r, 0.62 * r, 0.026, 0).rotation.z = -0.76;
  ball(a, ink, 0, 0, 0.104, r * 0.104);
};
export function radial(o: Obj, r: number, n: number, tooth: number = 0, spokes = 6) {
  // Local XY, spindle along Z.
  const g = group(o);
  ring(g, iron, 0, 0, 0, r * 0.95, r * 0.05).rotation.x = 0;
  ring(g, brass, 0, 0, 0.023, r * 0.976, Math.min(0.049, r * 0.055)).rotation.x = 0;
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * PI) / spokes;
    box(
      g,
      i === 2 ? copper : teal,
      r * 0.48 * sin(a),
      r * 0.48 * cos(a),
      0,
      r * 0.102,
      0.91 * r,
      0.137,
      0,
    ).rotation.z = -a;
    ball(g, gold, r * 0.877 * sin(a), r * 0.877 * cos(a), 0.093, Math.min(0.061, r * 0.059));
  }
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * PI) / n;
    box(g, brass, r * sin(a), r * cos(a), 0, (2.8 * r) / n, tooth || (r * 4.3) / n, 0.147, 0).rotation.z = -a;
  }
  cyl(g, brass, 0, 0, 0, Math.min(0.32, 0.24 * r), 0.226).rotation.x = PI / 2;
  cyl(g, ink, 0, 0, 0, Math.min(0.21, 0.16 * r), 0.263).rotation.x = PI / 2;
  join(g);
  return g;
}
export function dome(g: Obj, x: number, y: number, z: number, r: number) {
  cyl(g, teal, x, y, z, r, 0.38, r * 0.46);
  ring(g, gold, x, y - 0.19, z, r, 0.036);
  cyl(g, glow, x, y - 0.195, z, r * 0.95, 0.017);
  cyl(g, brass, x, y + 0.25, z, r * 0.22, 0.2);
  ball(g, glow, x, y - 0.22, z, 0.178);
}
export function rope(g: Obj, x: number, z: number, r = 0.021) {
  return cyl(g, ink, x, 0, z, r, 1);
}
export function span(obj: Obj, a: number, b: number) {
  obj.position.y = (a + b) / 2;
  obj.scale.y = Math.max(0.001, b - a);
}
export function boltRow(g: Obj, x: number, y: number, z: number, n: number, dx: number) {
  for (let i = 0; i < n; i++)
    cyl(g, i === 2 ? nickel : brass, x + dx * i, y, z, 0.043, 0.047).rotation.x = PI / 2;
}
export function glowDot(g: Obj, x: number, y: number, z: number, sz: number, opacity = 0.52) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!,
    gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#ffc683');
  gr.addColorStop(0.18, '#ffba5f77');
  gr.addColorStop(1, '#ff830000');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  const mat = new T.SpriteMaterial({
    map: new T.CanvasTexture(c),
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity,
  });
  const s = place(g, new T.Sprite(mat), x, y, z);
  s.scale.setScalar(sz);
  return s;
}
