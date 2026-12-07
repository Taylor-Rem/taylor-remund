// The stream falling past the building (the canyon study's fall.ts, laid into the panorama): its course is the map's;
// how it falls is the painter's. It leaves a notch and drops in leaps of different lengths, stepping sideways on each
// ledge, goes behind a buttress and comes out again, lands in a pool that sits in a notch of the cliff, pours over the
// pool's front lip and runs on toward the river as water that holds the sky, narrow, meandering, hidden here and there
// by its banks. Only the pool and the run are painted into the panorama, as marks. The falling water is not: this
// returns its course as a few segments (where each starts and ends, as seen from the eye, and how wide it is there),
// and the outside's shader draws it on the rock it pours down (glsl.ts `fallVeil`), slender, its strands moving, lit
// as the rock round it. The spray at each foot is drawn live by the shader too, soft and translucent, from the places
// this returns. The fall is near (fifty to a few hundred metres), so its depth goes with every mark and it moves
// against the far land when the camera moves.

import { range, type Rng } from './noise.ts';
import { LAND } from '../../palette/sky.ts';
import { mix, pine, rgbOf, type MarkSink, type MarkParams } from './paint.ts';
import type { Survey } from './survey.ts';

type Kind = 'leap' | 'ledge' | 'hidden' | 'pool' | 'run';
type P3m = { x: number; y: number; z: number };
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

/** How much wider than the map's stream the falling water is drawn: a fall seen across a canyon reads by its curtain
 *  and its spray, not by the width of the channel that feeds it. */
const CURTAIN = 2;
/** The most spray clouds the shader draws, and the floats each takes (map x, y, z, radius in metres). */
export const SPRAYS = 4;
export const SPRAY_FLOATS = 4;
/** The falling water as the shader draws it: up to FALL_SEGS pieces of its course, each FALL_FLOATS floats (from x, y,
 *  z and its half-width, to x, y, z and its half-width; map metres from the eye; half-width 0 past the last). */
export const FALL_SEGS = 12;
export const FALL_FLOATS = 8;
/** How much of the map's stream's width the falling water's curtain is, each side of its line (narrow: Taylor,
 *  2026-12-07, the fall second after the lake and the range). */
const VEIL = 0.75;
export interface FallBake {
  spray: Float32Array;
  veil: Float32Array;
}

type RGB = [number, number, number];

interface Piece {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** where the piece begins and ends, on the map, and the stream's width (m) at each */
  start: P3m;
  end: P3m;
  w0: number;
  w1: number;
  wd: number;
  d: number;
  z: number;
  /** metres of drop per metre of run (a run's rapids are where it is steep) */
  drop: number;
  kind: Kind;
  f: number;
  lip: boolean;
  begin: boolean;
  foot: boolean;
  first: boolean;
}

/** Paints the fall's pool and run; returns where its spray hangs (SPRAYS × SPRAY_FLOATS, radius 0 where there is
 *  none) and the pieces of its falling water, which the outside's shader draws on the rock they pour down (a curtain
 *  laid into the panorama would be seen magnified in the house's big glass, its edges in the panorama's steps). */
export function paintFall(s: Survey, M: MarkSink, r: Rng): FallBake {
  const sprays = new Float32Array(SPRAYS * SPRAY_FLOATS);
  const veil = new Float32Array(FALL_SEGS * FALL_FLOATS);
  const fl = s.world.fall ?? [];
  if (fl.length < 2) return { spray: sprays, veil };
  const { ppd, w } = s.pano;
  const px = (m: number, d: number): number => (Math.atan2(m, d) * 180) / Math.PI * ppd;
  // the seen course, cut into short pieces
  const fine: Array<Omit<Piece, 'kind' | 'f' | 'lip' | 'begin' | 'foot' | 'first'>> = [];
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
      const wa = fl[i]!.w + (fl[i + 1]!.w - fl[i]!.w) * u0, wb = fl[i]!.w + (fl[i + 1]!.w - fl[i]!.w) * u1;
      const run = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      fine.push({ ax: pa.x, ay: pa.y, bx, by: pb.y, start: a, end: b, w0: wa, w1: wb, wd: Math.max(1.4, px(wa, sm.d)), d: sm.d, z: mid.z, drop: (a.z - b.z) / run });
    }
  }
  if (fine.length < 6) return { spray: sprays, veil };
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
    out.push({ ...q, ax: q.ax + offA, bx: q.bx + off, kind: stg.kind, f: Math.min(1, ((f0 + f1) / 2 - from) / Math.max(1e-3, stg.to - from)), lip: stg.kind === 'leap' && prev !== 'leap', begin: stg.kind !== prev, foot: false, first: i === 0 });
    prev = stg.kind;
  }
  for (let i = 0; i < out.length - 1; i++) if (out[i]!.kind === 'leap' && out[i + 1]!.kind !== 'leap') out[i]!.foot = true;

  // the falling water's pieces (its leaps and the ledges it slides down), for the shader: narrow at each lip, spreading
  // as it drops; pairs of neighbours joined until they fit
  type Seg = { a: P3m; b: P3m; wa: number; wb: number };
  let segs: Seg[] = [];
  const spread = (f: number): number => 0.5 * CURTAIN * VEIL * (0.5 + 0.85 * f);
  for (const p of out) {
    if (p.kind !== 'leap' && p.kind !== 'ledge') continue;
    segs.push({ a: p.start, b: p.end, wa: p.w0 * spread(p.kind === 'leap' ? Math.max(0, p.f - 0.05) : 0.6), wb: p.w1 * spread(p.kind === 'leap' ? p.f : 0.6) });
  }
  while (segs.length > FALL_SEGS) {
    const merged: Seg[] = [];
    for (let i = 0; i < segs.length; i += 2) {
      const a = segs[i]!, b = segs[i + 1];
      merged.push(b && Math.hypot(b.a.x - a.b.x, b.a.y - a.b.y, b.a.z - a.b.z) < 0.5 ? { a: a.a, b: b.b, wa: a.wa, wb: b.wb } : a);
      if (b && merged[merged.length - 1]!.b !== b.b) merged.push(b);
    }
    if (merged.length === segs.length) break;
    segs = merged;
  }
  segs.slice(0, FALL_SEGS).forEach((q, i) => {
    veil.set([q.a.x - s.eye.x, q.a.y - s.eye.y, q.a.z - s.eye.z, q.wa, q.b.x - s.eye.x, q.b.y - s.eye.y, q.b.z - s.eye.z, q.wb], i * FALL_FLOATS);
  });

  const foam = rgbOf(LAND.foam), rock = rgbOf(LAND.nearRock), deep = rgbOf(LAND.rockDeep);
  const forest = rgbOf(LAND.forest), water = rgbOf(LAND.water);
  const wetRock = mix(rock, deep, 0.55);
  let nSpray = 0;
  const addSpray = (x: number, y: number, d: number, radius: number): void => {
    if (nSpray >= SPRAYS) return;
    const { az, el } = s.angle(x, y);
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, k = Math.max(1, d - radius * 0.5);
    const q = { x: s.eye.x + Math.sin(a) * Math.cos(e) * k, y: s.eye.y + Math.cos(a) * Math.cos(e) * k, z: s.eye.z + Math.sin(e) * k };
    sprays.set([q.x, q.y, q.z + radius * 0.25, radius], nSpray * SPRAY_FLOATS);
    nSpray++;
  };
  // the meander's phase runs on along the whole run
  let along = 0;
  for (const p of out) {
    if (p.kind === 'hidden') continue;
    const dx = p.bx - p.ax, dy = p.by - p.ay;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const mx = (p.ax + p.bx) / 2, my = (p.ay + p.by) / 2;
    // the water faces us; what lies flat (a ledge, a pool's rim) faces the sky
    const az = ((mx / ppd) * Math.PI) / 180;
    const P = (alb: RGB, amb: number, extra: Partial<MarkParams> = {}): MarkParams => ({ alb, amb, nx: -Math.sin(az) * 0.5, ny: -Math.cos(az) * 0.5, d: p.d, z: p.z, ...extra });
    const flat = { nx: -Math.sin(az) * 0.15, ny: -Math.cos(az) * 0.15 };
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    // the water's width wanders a little from piece to piece, so its edges are never ruled
    // narrow at the lip, spreading as it drops
    const W = p.wd * CURTAIN * (0.5 + 0.85 * p.f) * (0.82 + 0.36 * Math.abs(Math.sin(p.ay * 0.37 + p.ax * 0.11)));
    if (p.kind === 'leap') {
      // the curtain is the shader's (see above); at its foot the water goes into mist, which the shader draws soft and
      // lit as the land round it: no drawn figure
      if (p.foot) addSpray(p.bx, p.by, p.d, 3.4 + 1.2 * p.f);
    } else if (p.kind === 'ledge') {
      continue;
    } else if (p.kind === 'pool') {
      if (!p.begin) continue;
      pool(s, M, r, P, flat, mx, my, p, W, { foam, rock, deep, water, wetRock, forest });
      addSpray(mx, my - p.wd, p.d, 2.4);
    } else {
      // the run: narrow water holding the sky, meandering a little, white where it drops, hidden by its banks here
      // and there
      // far off its rapids are too small to see white: it is a thread of sky in the grass, wandering, often hidden
      const near = 1 - Math.min(1, Math.max(0, (p.d - 120) / 200));
      const rapids = Math.min(1, Math.max(0, (p.drop - 0.12) / 0.25)) * near;
      const k = Math.max(1, Math.ceil(len / 9));
      const wdR = Math.max(0.9, p.wd * 0.28);
      for (let j = 0; j < k; j++) {
        along += len / k;
        // far off, its banks hide it in places; near, it is one thread
        if (near < 0.5 && Math.sin(along * 0.05 + 0.7) > 0.36) continue;
        const t = (j + 0.5) / k;
        const wig = (Math.sin(along * 0.11 + 1.3) * 0.5 + Math.sin(along * 0.037 + 4.1) * 0.8) * (1 - 0.6 * rapids);
        const amp = Math.max(wdR, (1 - near) * 3.2);
        const cx = p.ax + dx * t + nx * wig * amp, cy = p.ay + dy * t + ny * wig * amp;
        // water holding the sky (its drops' white is too small to paint at this distance)
        M.add(cx, cy, ang + range(r, -0.06, 0.06) + Math.cos(along * 0.11 + 1.3) * 0.2, (len / k) * range(r, 1.6, 2) + wdR, wdR, P(mix(water, foam, 0.25 * near), 0.7 - 0.25 * (1 - near), { water: 0.75 - 0.35 * (1 - near), nx: 0, ny: 0 }), { bristles: 2, dry: 0.2, bend: range(r, -0.3, 0.3) });
      }
    }
  }
  return { spray: sprays, veil };
}

/** The pool, seen from well above: a roundish basin in the rock. Its rim is wet dark rock, its water dark with the
 *  cliff it holds and bright with the sky only on its far side, churned white where the fall comes in; the near lip
 *  catches the sky's light, broken where the water spills over into the run. Pines stand at its sides. */
function pool(s: Survey, M: MarkSink, r: Rng, P: (alb: RGB, amb: number, extra?: Partial<MarkParams>) => MarkParams, flat: { nx: number; ny: number }, mx: number, my: number, p: Piece, W: number, c: Record<'foam' | 'rock' | 'deep' | 'water' | 'wetRock' | 'forest', RGB>): void {
  // a basin low in the rock, wider than it is deep as seen from the house
  const rx = W * 0.8, ry = rx * 0.42;
  const cy = my + ry * 0.2;
  // the basin: rows of wet rock, a little larger than the water, its outline broken
  const rows = 5;
  for (let j = 0; j < rows; j++) {
    const t = (j + 0.5) / rows * 2 - 1;
    const half = Math.sqrt(1 - t * t) * rx * 1.3;
    M.add(mx + range(r, -0.1, 0.1) * rx, cy + t * ry * 1.25, range(r, -0.05, 0.05), half * 2 * range(r, 0.9, 1.1), (ry * 2.5) / rows, P(c.wetRock, range(r, 0.15, 0.24)), { bristles: 4, dry: 0.35, bend: range(r, -0.2, 0.2) });
  }
  // the water: dark, holding the rock round it; the sky in it only toward its far side
  for (let j = 0; j < rows; j++) {
    const t = (j + 0.5) / rows * 2 - 1;
    const half = Math.sqrt(1 - t * t) * rx;
    const far = t < -0.2;
    M.add(mx + range(r, -0.05, 0.05) * rx, cy + t * ry, range(r, -0.03, 0.03), half * 2, (ry * 2.1) / rows, P(far ? mix(c.water, c.foam, 0.2) : mix(c.water, c.deep, 0.35), far ? 0.7 : 0.4, { water: far ? 0.9 : 0.35, nx: 0, ny: 0 }), { bristles: 3, dry: 0.12 });
  }
  // where the fall comes in at the back: a paler, broken patch lying flat on the water (no splayed figure)
  for (let j = 0; j < 3; j++) M.add(mx + range(r, -0.25, 0.25) * W, cy - ry * range(r, 0.45, 0.8), range(r, -0.12, 0.12), W * range(r, 0.4, 0.7), Math.max(1, W * 0.16), P(mix(c.water, c.foam, 0.35), 0.52, flat), { bristles: 1, dry: 0 });
  // the near lip catching the sky, broken where the water spills over it
  const gap = (r() < 0.5 ? -1 : 1) * rx * 0.3;
  for (let j = 0; j < 5; j++) {
    const a = Math.PI * (0.15 + 0.7 * (j / 4));
    const x = mx + Math.cos(a) * rx * 1.05, y = cy + Math.sin(a) * ry * 1.05;
    if (Math.abs(x - (mx + gap)) < rx * 0.2) continue;
    M.add(x, y, a - Math.PI / 2 + range(r, -0.15, 0.15), rx * range(r, 0.45, 0.65), ry * range(r, 0.3, 0.45), P(mix(c.rock, c.foam, 0.1), range(r, 0.62, 0.78), flat), { bristles: 4, dry: 0.4, bend: range(r, -0.3, 0.3) });
  }
  M.add(mx + gap, cy + ry * 1.25, Math.PI / 2 + range(r, -0.1, 0.1), ry * 1.2, Math.max(1, W * 0.22), P(mix(c.foam, c.water, 0.4), 0.6), { bristles: 2, dry: 0.35 });
  for (const [sx, hh] of [[-1.6, 4.2], [-2, 3], [1.7, 3.6]] as const) pine(s, M, r, mx + sx * rx, cy + ry * 0.5, hh * p.wd * 1.2, p.d, p.z, c.forest);
}
