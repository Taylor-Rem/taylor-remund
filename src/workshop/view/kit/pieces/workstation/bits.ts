/**
 * W3 (a sketch for the owner; not for merging): small shared parts, from W2 (branch worktree-agent-aa2a95ea5751f855f), first
 * from W1a (branch worktree-agent-a6194c3059a8085fa), trimmed, plus a spur gear and a hex nut. Every colour a palette token; every
 * mesh from the kit; no words anywhere (blank tape, pips).
 *
 *  - handwheel: a spoked wheel, its face along +Y, a turned wooden handle standing off the rim.
 *  - ballLever: a steel lever on a hub, a black ball grip; its pivot is the node's origin, it stands along +Y.
 *  - pullHandle: the EJECT: a brass T-pull on a rod out of a collar, facing +Y.
 *  - funnel: the HOPPER, a brass funnel with a rolled lip, its throat at the origin.
 *  - gearG: a spur gear lying in the (x, z) plane, `t` thick up +Y.
 *  - coin / rubberToken / starFlag: the ledger's tokens and the flag over a month.
 */
import { BufferAttribute, Matrix4, Vector3, type BufferGeometry } from 'three';
import type { KitPart, Token } from '../../types.ts';
import { ATTR } from '../../types.ts';
import { lathe, extrude } from '../../solids.ts';
import { profile } from '../../profile.ts';
import { hexHead } from '../../cheap.ts';
import { aim, chain, part, place, T, type NodeBuilder } from '../../compose.ts';
import { transform } from '../../deform.ts';
import { setFinish } from '../../space.ts';
import { sweep } from '../../sweep.ts';
import { linear } from '../../../palette.ts';

export type V3 = [number, number, number];
/** Turns the kit's +Y to +Z (toward the visitor). */
export const Y_TO_Z = new Matrix4().makeRotationX(Math.PI / 2);
/** Turns the kit's +Y to +X. */
export const Y_TO_X = new Matrix4().makeRotationZ(-Math.PI / 2);

/** A round rod from a to b. */
export function rod(a: readonly number[], b: readonly number[], r: number, segs = 8): BufferGeometry {
  const d: V3 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const L = Math.hypot(...d);
  return transform(lathe(profile(r, 0).to(r, L), { segs, support: false, caps: false }), aim([a[0]!, a[1]!, a[2]!], d));
}

/** A turned disc/drum along +Y from y0 to y1, radius r, its edges eased by c. */
export function drum(r: number, y0: number, y1: number, c = 0.01, segs?: number): BufferGeometry {
  const h = y1 - y0;
  const cc = Math.min(c, h / 2.2, r / 3);
  return lathe(profile(0, y0).to(r, y0, { fillet: cc, segs: 2 }).to(r, y1, { fillet: cc, segs: 2 }).to(0, y1), segs ? { segs } : {});
}

/** Mix two palette tokens into a geometry's colour (copper is brass taken toward the orange enamel). Derived, not a literal. */
export function mixTint(g: BufferGeometry, a: Token, b: Token, t: number, shade = 1): BufferGeometry {
  const ca = linear(a), cb = linear(b);
  const c = [0, 1, 2].map((k) => (ca[k]! * (1 - t) + cb[k]! * t) * shade);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set(c, i * 3);
  g.setAttribute(ATTR.color, new BufferAttribute(arr, 3));
  return g;
}

/** A spoked handwheel, its face along +Y, centred on the origin (the rim's middle at y = 0). `r` the rim's middle radius. */
export function handwheel(n: NodeBuilder, o: { r: number; seed: number; spokes?: number; t?: number; handle?: boolean; token?: Token }): void {
  const r = o.r, t = o.t ?? Math.max(0.014, r * 0.11);
  const tok = o.token ?? 'brass';
  const cls = tok === 'brass' ? 'brass' : 'steel';
  const rim = lathe(profile(r - t, -t * 0.8).to(r + t, -t * 0.8, { fillet: t * 0.7, segs: 2 }).to(r + t, t * 0.8, { fillet: t * 0.7, segs: 2 }).to(r - t, t * 0.8, { fillet: t * 0.7, segs: 2 }).close(), { segs: Math.max(18, Math.round(r * 120)), support: false });
  n.add(setFinish(part(cls, rim, tok, { seed: o.seed, warm: 0.03 }), 0.45));
  n.add(part(cls, drum(t * 2.2, -t * 1.6, t * 2.4, t * 0.6, 12), tok, { seed: o.seed + 1, shade: 0.9 }));
  const k = o.spokes ?? 4;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2 + 0.3;
    n.add(part(cls, rod([Math.cos(a) * t * 1.8, 0, Math.sin(a) * t * 1.8], [Math.cos(a) * (r - t * 0.6), 0, Math.sin(a) * (r - t * 0.6)], t * 0.55, 6), tok, { seed: o.seed + 2 + i, shade: 0.95 }));
  }
  if (o.handle !== false) {
    const a = 0.3 + Math.PI / k;
    const hx = Math.cos(a) * r, hz = Math.sin(a) * r;
    n.add(part('metal', rod([hx, 0, hz], [hx, t * 1.6, hz], t * 0.35, 6), 'steel', { seed: o.seed + 9 }));
    const hl = r * 0.55 + 0.04;
    const g = lathe(profile(0, 0).to(t * 0.9, 0, { fillet: t * 0.3, segs: 1 }).to(t * 1.15, hl * 0.55).to(t * 0.95, hl, { fillet: t * 0.5, segs: 2 }).to(0, hl), { segs: 10, support: false });
    n.add(part('wood', transform(g, T(hx, t * 1.4, hz)), 'wood', { seed: o.seed + 10, shade: 0.75 }));
  }
}

/** A lever: a hub boss at the origin (axis +Z), a steel bar up +Y `len` long, a black ball. Node `name` at `at`. */
export function ballLever(n: NodeBuilder, name: string, o: { len: number; seed: number; ball?: number; at: Matrix4; boss?: number }): NodeBuilder {
  const lv = n.node(name, o.at);
  const b = o.boss ?? 0.05;
  lv.add(setFinish(part('brass', transform(drum(b, -0.02, 0.05, 0.01, 14), Y_TO_Z), 'brass', { seed: o.seed }), 0.5));
  lv.add(part('brass', transform(drum(b * 0.45, 0.05, 0.065, 0.004, 10), Y_TO_Z), 'brass', { seed: o.seed + 1, shade: 0.8 }));
  const w0 = 0.032, w1 = 0.022;
  const bar = extrude([[-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, o.len], [-w1 / 2, o.len]], 0.018, { bevel: 0.004, detail: 'low' });
  lv.add(part('steel', transform(bar, T(0, 0, 0.012)), 'teal-light', { seed: o.seed + 2, shade: 0.9 }));
  const br = o.ball ?? 0.05;
  const ball = lathe(profile(0, -br).curve(br, 0, br, -br, 4).curve(0, br, br, br, 4), { segs: 16, support: false });
  lv.add(setFinish(part('rubber', transform(ball, T(0, o.len + br * 0.7, 0.02)), 'ink', { seed: o.seed + 3 }), 0.8));
  return lv;
}

/** The EJECT: a brass T-pull on a steel rod out of a collar, facing +Y (the collar on y = 0). Node `name` slides along Y. */
export function pullHandle(n: NodeBuilder, name: string, o: { seed: number; span?: number; at: Matrix4 }): NodeBuilder {
  const span = o.span ?? 0.12;
  n.add(...place([part('brass', drum(0.03, 0, 0.018, 0.006, 14), 'brass', { seed: o.seed })], o.at));
  const h = n.node(name, o.at);
  h.add(part('metal', rod([0, 0, 0], [0, 0.07, 0], 0.009, 8), 'steel', { seed: o.seed + 1 }));
  const bar = lathe(profile(0, -span / 2).to(0.013, -span / 2, { fillet: 0.006, segs: 2 }).to(0.016, 0).to(0.013, span / 2).to(0, span / 2, { fillet: 0.006, segs: 2 }), { segs: 12, support: false });
  h.add(setFinish(part('brass', transform(bar, chain(T(0, 0.08, 0), Y_TO_X)), 'brass', { seed: o.seed + 2, warm: 0.05 }), 0.7));
  return h;
}

/** The HOPPER: a brass funnel, its throat (radius `throat`) at the origin, its mouth `mouth` wide at `h`, a rolled lip. Along +Y. */
export function funnel(o: { mouth: number; throat: number; h: number; seed: number; neck?: number }): KitPart[] {
  const t = 0.008;
  const neck = o.neck ?? 0.06;
  const p = profile(o.throat - t, -neck)
    .to(o.throat, -neck, { sharp: true })
    .to(o.throat, 0, { fillet: 0.02, segs: 2 })
    .to(o.mouth, o.h, { fillet: 0.006, segs: 1 })
    .to(o.mouth + 0.012, o.h + 0.006, { fillet: 0.006, segs: 2 })
    .to(o.mouth + 0.004, o.h + 0.018, { fillet: 0.006, segs: 2 })
    .to(o.mouth - t, o.h + 0.006, { sharp: true })
    .to(o.throat - t, t, { fillet: 0.02, segs: 2 })
    .close();
  const g = lathe(p, { segs: 28, support: false });
  const out: KitPart[] = [setFinish(part('brass', g, 'brass', { seed: o.seed, warm: 0.04 }), 0.4)];
  out.push(part('steel', lathe(profile(0, -neck * 0.6).to(o.throat - t * 1.1, -neck * 0.6, { sharp: true }).to(o.throat - t * 1.1, -neck * 0.55).to(0, -neck * 0.55), { segs: 12, support: false, caps: false }), 'ink', { seed: o.seed + 1 }));
  const seamA = new Vector3(o.throat + 0.002, 0.01, 0), seamB = new Vector3(o.mouth + 0.002, o.h - 0.004, 0);
  out.push(part('brass', sweep({ points: [seamA, seamB] }, { radius: 0.004, segs: 4, ends: 'flat' }), 'brass', { seed: o.seed + 2, shade: 0.85 }));
  return out;
}

/** A spur gear lying in the (x, z) plane from y = 0 to `t`: `teeth` teeth of height `h` on pitch radius `r`, a hub hole of `hole`. */
export function gearG(r: number, teeth: number, h: number, t: number, hole = 0): BufferGeometry {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const da = (Math.PI * 2) / teeth;
    for (const [f, rr] of [[0, r - h / 2], [0.18, r + h / 2], [0.5, r + h / 2], [0.68, r - h / 2]] as const) pts.push([Math.cos(a + f * da) * rr, Math.sin(a + f * da) * rr]);
  }
  const holes: Array<Array<[number, number]>> = [];
  if (hole > 0) {
    const c: Array<[number, number]> = [];
    const k = Math.max(16, Math.round(hole * 90));
    for (let i = 0; i < k; i++) c.push([Math.cos((i / k) * Math.PI * 2) * hole, Math.sin((i / k) * Math.PI * 2) * hole]);
    holes.push(c);
  }
  return extrude(pts, t, { axis: 'y', radius: 0, bevel: Math.min(0.004, t * 0.2), segs: 1, detail: 'low', ...(holes.length ? { holes, holeRadius: 0 } : {}) });
}

/** A hex nut lying flat (origin its bottom centre), steel. */
export function nut(af: number, seed: number, spin = 0): KitPart[] {
  return [setFinish(part('metal', hexHead(af, af * 0.5, spin), 'steel', { seed, shade: 1.05 }), 0.5), part('steel', transform(lathe(profile(0, 0).to(af * 0.28, 0).to(af * 0.28, 0.002).to(0, 0.002), { segs: 10, support: false, caps: false }), T(0, af * 0.5 + 0.0005, 0)), 'ink', { seed: seed + 1 })];
}

export const TOKEN = { r: 0.05, t: 0.015, rubberR: 0.052, rubberT: 0.026 } as const;

/** A metal token lying flat (origin its bottom centre), in its tier's finish: 0 brass, 1 copper, 2 steel. */
export function coin(tier: number, seed: number): KitPart[] {
  const r = TOKEN.r, t = TOKEN.t;
  const g = lathe(profile(0, 0).to(r, 0, { fillet: 0.003, segs: 1 }).to(r, t * 0.8, { fillet: 0.003, segs: 1 }).to(r * 0.82, t).to(r * 0.78, t * 0.75).to(0, t * 0.75), { segs: 18, support: false });
  if (tier === 0) return [setFinish(part('brass', g, 'brass', { seed, warm: 0.04 }), 0.6)];
  if (tier === 1) return [setFinish(part('brass', mixTint(g, 'brass', 'paint-orange', 0.8, 0.95)), 0.6)];
  return [setFinish(part('metal', g, 'steel', { seed, shade: 1.1 }), 0.6)];
}

/** The rubber payment (one that bounced): a fat black ring, flat (origin its bottom centre). */
export function rubberToken(seed: number): KitPart[] {
  const r = TOKEN.rubberR, t = TOKEN.rubberT;
  const g = lathe(profile(r * 0.35, 0).to(r, 0, { fillet: t * 0.4, segs: 2 }).to(r, t, { fillet: t * 0.4, segs: 2 }).to(r * 0.35, t, { fillet: 0.003, segs: 1 }).close(), { segs: 16, support: false });
  return [part('rubber', g, 'ink', { seed })];
}

/** The red-star flag on a sprung brass arm: hinge at the origin, the arm up +Y. Faces +Z. */
export function starFlag(seed: number, arm = 0.13, sr = 0.045): KitPart[] {
  const out: KitPart[] = [];
  out.push(part('brass', transform(drum(0.012, -0.012, 0.012, 0.003, 10), Y_TO_Z), 'brass', { seed }));
  out.push(part('brass', rod([0, 0, 0.004], [0, arm, 0.004], 0.006, 6), 'brass', { seed: seed + 1 }));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 === 0 ? sr : sr * 0.45;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const star = extrude(pts, 0.012, { bevel: 0.003, radius: 0.002, detail: 'low' });
  out.push(part('wood', transform(star, T(0, arm + sr * 0.8, -0.002)), 'cable-red', { seed: seed + 2, shade: 1.25 }));
  return out;
}
