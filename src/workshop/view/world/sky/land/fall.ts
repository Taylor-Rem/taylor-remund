// The stream falling past the building, painted as water (the canyon study's fall.ts, laid into the panorama): its
// course is the map's; how it falls is the painter's: it leaves a notch, drops in leaps of different lengths, steps
// sideways on each ledge, throws spray at each foot, goes behind a buttress and comes out again, rests in a pool with
// pines by it, and runs on toward the river. It is near (fifty to a few hundred metres), so its depth goes with every
// mark and it moves against the far land when the camera moves.

import { range, type Rng } from './noise.ts';
import { LAND } from '../../palette/sky.ts';
import { mix, pine, rgbOf, type MarkSink, type MarkParams } from './paint.ts';
import type { Survey } from './survey.ts';

type Kind = 'leap' | 'ledge' | 'hidden' | 'pool' | 'run';
type Stage = { to: number; kind: Kind; step?: number };
const STAGES: Stage[] = [
  { to: 0.2, kind: 'leap' },
  { to: 0.24, kind: 'ledge', step: 1.3 },
  { to: 0.36, kind: 'leap' },
  { to: 0.44, kind: 'hidden', step: -1.6 },
  { to: 0.56, kind: 'leap' },
  { to: 0.61, kind: 'pool' },
  { to: 1, kind: 'run' },
];

interface Piece {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  wd: number;
  d: number;
  z: number;
  kind: Kind;
  f: number;
  lip: boolean;
  begin: boolean;
  foot: boolean;
  first: boolean;
}

export function paintFall(s: Survey, M: MarkSink, r: Rng): void {
  const fl = s.world.fall ?? [];
  if (fl.length < 2) return;
  const { ppd, w } = s.pano;
  const px = (m: number, d: number): number => (Math.atan2(m, d) * 180) / Math.PI * ppd;
  // the seen course, cut into short pieces
  const fine: Array<{ ax: number; ay: number; bx: number; by: number; wd: number; d: number; z: number }> = [];
  const SUB = 4;
  for (let i = 0; i < fl.length - 1; i++) {
    for (let k = 0; k < SUB; k++) {
      const u0 = k / SUB, u1 = (k + 1) / SUB;
      const a = { x: fl[i]!.x + (fl[i + 1]!.x - fl[i]!.x) * u0, y: fl[i]!.y + (fl[i + 1]!.y - fl[i]!.y) * u0, z: fl[i]!.z + (fl[i + 1]!.z - fl[i]!.z) * u0 };
      const b = { x: fl[i]!.x + (fl[i + 1]!.x - fl[i]!.x) * u1, y: fl[i]!.y + (fl[i + 1]!.y - fl[i]!.y) * u1, z: fl[i]!.z + (fl[i + 1]!.z - fl[i]!.z) * u1 };
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + 1.5 };
      const sm = s.see(mid, 3);
      if (!sm.vis) continue;
      const pa = s.see({ ...a, z: a.z + 0.4 }), pb = s.see({ ...b, z: b.z + 0.4 });
      let bx = pb.x;
      if (bx - pa.x > w / 2) bx -= w;
      if (pa.x - bx > w / 2) bx += w;
      const wa = fl[i]!.w + (fl[i + 1]!.w - fl[i]!.w) * u0;
      fine.push({ ax: pa.x, ay: pa.y, bx, by: pb.y, wd: Math.max(1.4, px(wa, sm.d)), d: sm.d, z: mid.z });
    }
  }
  if (fine.length < 6) return;
  const lens = fine.map((q) => Math.hypot(q.bx - q.ax, q.by - q.ay));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const out: Piece[] = [];
  let acc = 0, off = 0;
  let prev: Kind | null = null;
  for (const [i, q] of fine.entries()) {
    const f0 = acc / total;
    acc += lens[i]!;
    const f1 = acc / total;
    const si = STAGES.findIndex((t) => (f0 + f1) / 2 < t.to);
    const stg = STAGES[si < 0 ? STAGES.length - 1 : si]!;
    const from = si > 0 ? STAGES[si - 1]!.to : 0;
    const offA = off;
    if (stg.step) off += (stg.step * q.wd * lens[i]!) / Math.max(1, (stg.to - from) * total);
    out.push({ ax: q.ax + offA, ay: q.ay, bx: q.bx + off, by: q.by, wd: q.wd, d: q.d, z: q.z, kind: stg.kind, f: Math.min(1, ((f0 + f1) / 2 - from) / Math.max(1e-3, stg.to - from)), lip: stg.kind === 'leap' && prev !== 'leap', begin: stg.kind !== prev, foot: false, first: i === 0 });
    prev = stg.kind;
  }
  for (let i = 0; i < out.length - 1; i++) if (out[i]!.kind === 'leap' && out[i + 1]!.kind !== 'leap') out[i]!.foot = true;

  const foam = rgbOf(LAND.foam), rock = rgbOf(LAND.nearRock), forestDeep = rgbOf(LAND.forestDeep), water = rgbOf(LAND.water);
  for (const p of out) {
    if (p.kind === 'hidden') continue;
    const dx = p.bx - p.ax, dy = p.by - p.ay;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const mx = (p.ax + p.bx) / 2, my = (p.ay + p.by) / 2;
    // the water faces us
    const az = ((mx / ppd) * Math.PI) / 180;
    const P = (alb: [number, number, number], amb: number, extra: Partial<MarkParams> = {}): MarkParams => ({ alb, amb, nx: -Math.sin(az) * 0.5, ny: -Math.cos(az) * 0.5, d: p.d, z: p.z, ...extra });
    if (p.kind === 'leap') {
      const W = p.wd * (0.55 + 0.75 * p.f);
      if (p.lip && p.first) {
        const L = p.wd * 2.2;
        for (const sg of [-1, 1]) {
          const a = ang + Math.PI + sg * 0.55;
          M.add(p.ax + (Math.cos(a) * L) / 2, p.ay + (Math.sin(a) * L) / 2, a, L, Math.max(1, p.wd * 0.4), P(forestDeep, 0.25), { bristles: 2, dry: 0.2 });
        }
      }
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      for (let j = 0; j < 5; j++) {
        const o = range(r, -0.5, 0.5) * W;
        const shade = o > W * 0.25;
        M.add(mx + nx * o, my + ny * o + range(r, -0.3, 0.3) * len, ang + range(r, -0.04, 0.04), len * range(r, 1.2, 2.2), Math.max(1, W * range(r, 0.22, 0.4)), P(shade ? mix(foam, rock, 0.45) : foam, shade ? 0.45 : r() < 0.5 ? 0.85 : 0.7), { bristles: 3, dry: 0.45 + 0.35 * p.f, bend: 0.05 });
      }
      if (p.foot) {
        for (let j = 0; j < 7; j++) M.add(p.bx + range(r, -1.4, 1.4) * p.wd, p.by - range(r, 0, 1.6) * p.wd, 0, p.wd * range(r, 1.6, 3.2), p.wd * range(r, 1.2, 2.4), P(foam, j < 3 ? 0.85 : 0.7), { kind: 1, dry: 0.6 });
      }
    } else if (p.kind === 'ledge') {
      M.add(mx, my, ang, len * 1.3 + p.wd, Math.max(1, p.wd * 0.7), P(foam, 0.7), { bristles: 4, dry: 0.55, bend: 0.1 });
    } else if (p.kind === 'pool') {
      if (!p.begin) continue;
      const rx = p.wd * 1.7, ry = p.wd * 0.65;
      M.add(mx, my + ry * 0.35, 0, rx * 2.4, ry * 2.7, P(forestDeep, 0.25), { kind: 1, dry: 0 });
      M.add(mx, my, 0, rx * 2, ry * 2, P(water, 0.7, { water: 1, nx: 0, ny: 0 }), { kind: 1, dry: 0 });
      M.add(mx - rx * 0.2, my - ry * 0.1, 0, rx * 0.9, Math.max(1, ry * 0.35), P(foam, 0.8), { bristles: 2, dry: 0.3 });
      for (const [sx, hh] of [[-1.35, 4.2], [-1.75, 3], [1.45, 3.6]] as const) pine(s, M, r, mx + sx * rx, my + ry * 0.7, hh * p.wd, p.d, p.z, rgbOf(LAND.forest));
    } else {
      M.add(mx, my, ang, len * 1.4 + p.wd, Math.max(1, p.wd * 0.55), P(foam, 0.72), { bristles: 3, dry: 0.3, bend: 0.1 });
    }
  }
}
