/**
 * W3 (sketch, not merged): small shared parts, from W2 (branch worktree-agent-aa2a95ea5751f855f), first from W1b (branch
 * worktree-agent-a10bd3d1130663e5f). Every mesh from the kit, every colour a palette token.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { KitPart } from '../../types.ts';
import type { Token } from '../../../palette.ts';
import { aim, chain, part, T } from '../../compose.ts';
import { extrude, lathe } from '../../solids.ts';
import { profile } from '../../profile.ts';
import { polylinePath, sweep } from '../../sweep.ts';
import { transform } from '../../deform.ts';
import { setFinish } from '../../space.ts';
import { bevelBox, stud } from '../../cheap.ts';
import { hexBolt, knurlGeom, pilotLamp } from '../../details.ts';

export type V3 = [number, number, number];
export const DEG = Math.PI / 180;

/** A round rod from `a` to `b` (open ends). */
export function rodG(a: readonly number[], b: readonly number[], r: number, segs = 10): BufferGeometry {
  const d: V3 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const L = Math.hypot(...d);
  return transform(lathe(profile(r, 0).to(r, L), { segs, support: false, caps: false }), aim([a[0]!, a[1]!, a[2]!], d));
}

/** A tube swept through points (rounded corners), closed ends. */
export function tubeG(pts: readonly V3[], r: number, bend = 0.12, segs = 10): BufferGeometry {
  return sweep(polylinePath(pts.map((p) => new Vector3(...p)), bend, 8), { radius: r, segs, ends: 'flat' });
}

/** A turned brass cup (a token's place): outer radius r, height h, standing on y = 0. */
export function cupG(r: number, h: number, wall = 0.007): BufferGeometry {
  return lathe(
    profile(0, 0)
      .to(r * 0.86, 0, { sharp: true })
      .to(r, h * 0.35, { fillet: h * 0.3 })
      .to(r, h, { fillet: wall * 0.45 })
      .to(r - wall, h, { fillet: wall * 0.45 })
      .to(r - wall, wall * 1.6, { fillet: wall })
      .to(0, wall * 1.6),
    { segs: 14, support: false },
  );
}

/** A coin-like token lying flat on y = 0: radius r, thickness t, a milled rim. */
export function tokenG(r: number, t: number): BufferGeometry {
  return lathe(
    profile(0, 0)
      .to(r * 0.94, 0, { chamfer: t * 0.2 })
      .to(r, t * 0.25)
      .to(r, t * 0.75)
      .to(r * 0.94, t, { chamfer: t * 0.2 })
      .to(r * 0.72, t)
      .to(r * 0.68, t * 0.82)
      .to(0, t * 0.82),
    { segs: 14, support: false },
  );
}

/** The rubber payment: a fat ring. */
export function rubberTokenG(r: number, t: number): BufferGeometry {
  return lathe(profile(r * 0.38, 0).to(r * 0.9, 0, { fillet: t * 0.4 }).to(r, t * 0.5, { fillet: t * 0.45 }).to(r * 0.9, t, { fillet: t * 0.4 }).to(r * 0.38, t, { fillet: t * 0.3 }).close(), { segs: 14, support: false });
}

/** A five-pointed star in the (x, y) plane, `t` thick toward +Z. */
export function starG(rOut: number, t: number): BufferGeometry {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? rOut : rOut * 0.45;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return extrude(pts, t, { radius: 0.004, bevel: Math.min(0.004, t * 0.3), segs: 1 });
}

/** A brass rim of index ticks round a circle (for a turning ring): `n` small brass tongues on radius r at height y. */
export function ticks(r: number, y: number, n: number, every = 5, token: Token = 'brass'): KitPart[] {
  const out: KitPart[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const long = i % every === 0;
    const h = long ? 0.05 : 0.028;
    const g = bevelBox({ min: [-0.004, -h / 2, -0.005], max: [0.004, h / 2, 0.004], c: 0.002, omit: ['nz'] });
    out.push(part('brass', transform(g, chain(T(Math.cos(a) * r, y, Math.sin(a) * r), new Matrix4().makeRotationY(Math.PI / 2 - a))), token, { seed: i, jitter: 0.05 }));
  }
  return out;
}

/** A row of pilot lamps along +X from `at`, facing `dir` (default +Z). Lit ones are listed in `on`. */
export function lampRow(at: V3, n: number, pitch: number, r: number, on: readonly number[], dir: V3 = [0, 0, 1], seed = 1): KitPart[] {
  const out: KitPart[] = [];
  for (let i = 0; i < n; i++) {
    const L = pilotLamp({ r, seed: seed + i * 7 });
    const m = aim([at[0] + i * pitch, at[1], at[2]], dir);
    out.push(...L.fixed.map((p) => ({ ...p, geometry: transform(p.geometry, m) })));
    const lens = on.includes(i) ? L.lit : L.unlit;
    out.push({ ...lens, geometry: transform(lens.geometry, m) });
  }
  return out;
}

/** A drum counter (three brass wheels in a steel case, a window in front), front face at z = 0 facing +Z, centred at the origin. */
export function counter(w = 0.17, h = 0.08, seed = 1): KitPart[] {
  const out: KitPart[] = [];
  out.push(part('steel', bevelBox({ min: [-w / 2, -h / 2, -0.07], max: [w / 2, h / 2, 0], c: 0.012 }), 'teal-panel', { seed, shade: 0.9 }));
  // the window's brass frame and the wheels behind it
  out.push(setFinish(part('brass', bevelBox({ min: [-w / 2 + 0.012, -h / 2 + 0.012, -0.002], max: [w / 2 - 0.012, h / 2 - 0.012, 0.008], c: 0.004 }), 'brass', { seed: seed + 1, warm: 0.03 }), 0.5));
  const n = 3;
  const ww = (w - 0.04) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.02 + ww * (i + 0.5);
    const wheel = transform(lathe(profile(0, -ww * 0.42).to(h * 0.3, -ww * 0.42, { chamfer: 0.003 }).to(h * 0.3, ww * 0.42, { chamfer: 0.003 }).to(0, ww * 0.42), { segs: 12, support: false }), chain(T(x, 0, -0.018), new Matrix4().makeRotationZ(Math.PI / 2)));
    out.push(part('paper', wheel, 'paper', { seed: seed + 3 + i, shade: 0.92 }));
  }
  return out;
}

/** A hex bolt seated at `p` on a face with normal `n`. */
export function boltAt(p: V3, n: V3, af = 0.03, seed = 1, brass = false): KitPart[] {
  const parts = hexBolt({ af, washer: false, cheap: true, seed, ...(brass ? { material: 'brass' as const, token: 'brass' as const } : {}) });
  const m = aim(p, n);
  return parts.map((q) => ({ ...q, geometry: transform(q.geometry, m) }));
}

/** A small brass rivet head seated at `p` on a face with normal `n`. */
export function rivetAt(p: V3, n: V3, r = 0.012, seed = 1): KitPart {
  return part('brass', transform(stud(r, r * 0.5, 6), aim(p, n)), 'brass', { seed, jitter: 0.06 });
}

/** A knurled brass knob (a thumbwheel or a handwheel's hub) standing on y = 0. */
export function knobG(r: number, h: number): BufferGeometry {
  return knurlGeom(r, h, 24, r * 0.06);
}

/** A strip of blank label tape (no words) in the (x, y) plane, facing +Z, centred. */
export function blankTape(w: number, h: number, token: Token = 'ink', seed = 1): KitPart {
  return part('tape', bevelBox({ min: [-w / 2, -h / 2, 0], max: [w / 2, h / 2, 0.004], c: 0.0015, omit: ['nz'] }), token, { seed, jitter: 0.03 });
}

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
interface Rest {
  p: Vector3;
  q: Quaternion;
}
function rest(o: Object3D): Rest {
  const u = o.userData as { w1Rest?: Rest };
  u.w1Rest ??= { p: o.position.clone(), q: o.quaternion.clone() };
  return u.w1Rest;
}
/** Pose a node: turned by `a` (radians) about its own axis from where it was built (posed states only). */
export function turn(o: Object3D, axis: 'x' | 'y' | 'z', a: number): void {
  const r = rest(o);
  o.position.copy(r.p);
  o.quaternion.copy(r.q).multiply(new Quaternion().setFromAxisAngle(AXES[axis], a));
}
/** Pose a node: moved `d` along its own direction `dir` from where it was built. */
export function slide(o: Object3D, dir: V3, d: number): void {
  const r = rest(o);
  o.quaternion.copy(r.q);
  o.position.copy(r.p).add(new Vector3(...dir).applyQuaternion(r.q).multiplyScalar(d));
}
/** Pose a node: moved by `d` (in its parent's frame) and turned by `a` about its own axis, from where it was built. */
export function move(o: Object3D, d: V3, axis: 'x' | 'y' | 'z' = 'x', a = 0): void {
  const r = rest(o);
  o.position.copy(r.p).add(new Vector3(...d));
  o.quaternion.copy(r.q).multiply(new Quaternion().setFromAxisAngle(AXES[axis], a));
}
/** Pose a node to a world-space matrix (its parent is the piece's root at the origin). */
export function setTo(o: Object3D, m: Matrix4): void {
  rest(o);
  m.decompose(o.position, o.quaternion, new Vector3());
}
