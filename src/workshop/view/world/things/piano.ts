/**
 * The piano: Taylor's (named 2026-11-19). An upright in a satin walnut case, played and liked: the fallboard open,
 * the keys a little uneven in tone, the edges where hands go rubbed through the lacquer's sheen. No maker's mark,
 * no candle sconces, nothing on it he has not named.
 *
 *   silhouette   the tall case, the keyboard's shelf, the two front legs and toe blocks
 *   parts        cheeks, lid, the framed upper and lower panels, the fallboard's roll, 88 keys, key slip, pedals
 *   fine         the panels' mouldings, the lid's brass hinge, the fallboard's felt and its keyhole, keys
 *                yellowed one by one, the pedals worn bright where feet go
 */
import type { Piece } from '../../kit/types.ts';
import { rng } from '../../kit/rng.ts';
import { transform } from '../../kit/deform.ts';
import { chain } from '../../kit/compose.ts';
import { Matrix4 } from 'three';
import { tp, finishAll, rgbOf, mixRgb, colourBy } from '../kit/things.ts';
import { begin, stand, rbox, cbox, extrudeM, turned, Tm } from './shared.ts';
import type { PieceBuilder } from '../../kit/compose.ts';
import type { Colour } from '../kit/things.ts';

/** A framed panel: rails and stiles standing proud of a recessed field, in metres, its face toward +z at z1. */
export function framedPanel(b: PieceBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, frame: number, colour: Colour, seed: number, cls: 'lacquer' | 'wood' = 'lacquer'): void {
  const R = rng(seed);
  const field = 0.008;
  const sh = (k: number) => ({ seed: seed + k, jitter: 0.04, shade: 1 + R.spread(0.03) });
  const fin = (g: ReturnType<typeof rbox>) => (cls === 'lacquer' ? finishAll(g, 0.35) : g);
  // the frame is crisp joinery: chamfered boxes, not rounded ones (and a fraction of the triangles)
  const pbox = (cx: number, y0: number, cz: number, w: number, h: number, d: number, r: number) => cbox(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, Math.min(r, 0.003));
  // the field, set back
  b.add(tp(cls, fin(cbox(x0 + frame * 0.6, y0 + frame * 0.6, z0, x1 - frame * 0.6, y1 - frame * 0.6, z1 - field, 0.002)), colour, sh(1)));
  // a raised middle on the field (the fielded panel's bevel reads as a lighter band)
  b.add(tp(cls, fin(pbox((x0 + x1) / 2, y0 + frame * 1.4, z1 - field - 0.004, x1 - x0 - frame * 2.8, y1 - y0 - frame * 2.8, 0.012, 0.004)), colour, sh(2)));
  // stiles and rails
  b.add(tp(cls, fin(pbox(x0 + frame / 2, y0, (z0 + z1) / 2, frame, y1 - y0, z1 - z0, 0.004)), colour, sh(3)));
  b.add(tp(cls, fin(pbox(x1 - frame / 2, y0, (z0 + z1) / 2, frame, y1 - y0, z1 - z0, 0.004)), colour, sh(4)));
  b.add(tp(cls, fin(pbox((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0 - frame * 2 + 0.002, frame, z1 - z0, 0.004)), colour, sh(5)));
  b.add(tp(cls, fin(pbox((x0 + x1) / 2, y1 - frame, (z0 + z1) / 2, x1 - x0 - frame * 2 + 0.002, frame, z1 - z0, 0.004)), colour, sh(6)));
  // the moulding round the field: a small bead inside the frame
  if (b.detail === 'high') {
    const bead = 0.006;
    const zb = z1 - 0.002;
    b.small(
      tp(cls, fin(pbox((x0 + x1) / 2, y0 + frame - bead / 2, zb - bead / 2, x1 - x0 - frame * 2, bead, bead, bead / 2.2)), colour, sh(7)),
      tp(cls, fin(pbox((x0 + x1) / 2, y1 - frame - bead / 2, zb - bead / 2, x1 - x0 - frame * 2, bead, bead, bead / 2.2)), colour, sh(8)),
      tp(cls, fin(pbox(x0 + frame, y0 + frame, zb - bead / 2, bead, y1 - y0 - frame * 2, bead, bead / 2.2)), colour, sh(9)),
      tp(cls, fin(pbox(x1 - frame, y0 + frame, zb - bead / 2, bead, y1 - y0 - frame * 2, bead, bead / 2.2)), colour, sh(10)),
    );
  }
}

export function piano(seed = 1): Piece {
  const R = rng(seed);
  const b = begin('piano', seed, 0.25);
  const W = 1.48, H = 1.22, D = 0.34;
  const cheek = 0.045;
  const ix = W / 2 - cheek; // inside face of a cheek
  const keyTop = 0.74, keyFront = 0.235, keyBack = 0.075;
  const lac = (g: ReturnType<typeof rbox>, f = 0.35) => finishAll(g, f);
  const wal = (k: number, shade = 1) => ({ seed: seed + k, jitter: 0.03, shade });

  // ---- the case: two cheeks, the back, the top
  for (const s of [-1, 1]) {
    b.add(tp('lacquer', lac(rbox(s * (W / 2 - cheek / 2), 0.0, -D / 2, cheek, H - 0.03, D, 0.008)), 'walnut', wal(1 + s)));
    // the key cheek: the arm that holds the keyboard's end, rounded at its front
    b.add(tp('lacquer', lac(rbox(s * (ix - 0.025), 0.66, keyFront / 2 - 0.005, 0.05, 0.13, keyFront + 0.01, 0.012)), 'walnut', wal(3 + s)));
    // the front leg under it: a square post with a chamfered foot, on its toe block
    b.add(tp('lacquer', lac(rbox(s * (ix - 0.025), 0.06, keyFront - 0.04, 0.05, 0.6, 0.05, 0.006)), 'walnut', wal(5 + s)));
    b.add(tp('lacquer', lac(rbox(s * (ix - 0.025), 0.0, (keyFront - 0.06) / 2, 0.055, 0.06, keyFront + 0.02, 0.01)), 'walnut', wal(7 + s, 0.9)));
    // a turned boss under the key cheek, where the leg meets it
    const boss = turned([[0, 0], [0.032, 0, { fillet: 0.006 }], [0.026, 0.018, { fillet: 0.006 }], [0.034, 0.04, { fillet: 0.006 }], [0, 0.042]], { segs: 12 });
    b.add(tp('lacquer', lac(transform(boss, Tm(s * (ix - 0.025), 0.62, keyFront - 0.04)), 0.35), 'walnut', wal(9 + s)));
  }
  b.add(tp('lacquer', lac(rbox(0, 0.02, -D + 0.012, W - 0.02, H - 0.06, 0.024, 0.004), 0.1), 'walnut', wal(11, 0.85)));
  // the lid: a little overhang all round, its front edge rounded
  b.add(tp('lacquer', lac(rbox(0, H - 0.03, -D / 2 + 0.008, W + 0.02, 0.03, D + 0.03, 0.012), 0.5), 'walnut', wal(12, 1.05)));
  // the lid's hinge at the back: a long brass strip with knuckles
  b.small(() => {
    const parts = [tp('brass', cbox(-W / 2 + 0.12, H, -D + 0.04, W / 2 - 0.12, H + 0.003, -D + 0.062, 0.001), 'brass', { seed: seed + 13 })];
    const kn = turned([[0, 0], [0.004, 0, { sharp: true }], [0.004, 0.05], [0, 0.05]], { segs: 6, band: 0 });
    for (let i = 0; i < 12; i++) {
      const x = -W / 2 + 0.12 + (i + 0.5) * ((W - 0.24) / 12);
      parts.push(tp('brass', transform(kn.clone(), chain(Tm(x - 0.025, H + 0.003, -D + 0.04), new Matrix4().makeRotationZ(-Math.PI / 2))), 'brass', { seed: seed + 14 + i, shade: 0.9 }));
    }
    return parts;
  });

  // ---- the upper front: a framed panel, a ledge for music
  framedPanel(b, -ix, ix, 0.86, H - 0.03, -0.035, 0.0, 0.06, 'walnut', seed + 20);
  b.add(tp('lacquer', lac(rbox(0, 0.86, 0.015, ix * 2 - 0.2, 0.022, 0.05, 0.008), 0.4), 'walnut', wal(21)));
  // the fallboard, folded back: its rounded roll above the keys, the felt strip under it
  b.add(tp('lacquer', lac(rbox(0, 0.775, 0.035, ix * 2 - 0.004, 0.075, 0.07, 0.03), 0.5), 'walnut', wal(22, 1.05)));
  b.add(tp('felt', cbox(-ix, 0.768, keyBack - 0.012, ix, 0.778, keyBack + 0.002, 0.002), 'cable-red', { seed: seed + 23, shade: 0.8 }));
  // its lock: a small round keyhole and nothing else (no plate: a plate there reads as a maker's badge)
  b.small(() => {
    const hole = turned([[0, 0], [0.0045, 0, { sharp: true }], [0.0045, 0.0008, { fillet: 0.0004 }], [0, 0.0008]], { segs: 12, band: 0 });
    return [tp('rubber', transform(hole, chain(Tm(0, 0.812, 0.0698), new Matrix4().makeRotationX(Math.PI / 2))), 'ink', { seed: seed + 24 })];
  });

  // ---- the keyboard: keybed, key slip, 52 white keys and 36 black
  b.add(tp('lacquer', lac(rbox(0, 0.66, keyFront / 2 - 0.02, ix * 2 - 0.1, 0.04, keyFront + 0.01, 0.004)), 'walnut', wal(30, 0.8)));
  b.add(tp('lacquer', lac(rbox(0, 0.685, keyFront + 0.004, ix * 2 - 0.1, 0.05, 0.022, 0.006), 0.5), 'walnut', wal(31)));
  const kw = (ix * 2 - 0.1) / 52;
  const keyR = rng(seed + 40);
  const ivory = rgbOf('ivory');
  const old = mixRgb(ivory, rgbOf('glaze-cream'), 0.9);
  for (let i = 0; i < 52; i++) {
    const x = -(ix - 0.05) + (i + 0.5) * kw;
    const dip = keyR() < 0.06 ? 0.002 : 0; // one or two keys sit a hair low
    const g = cbox(x - kw / 2 + 0.0006, keyTop - 0.022 - dip, keyBack, x + kw / 2 - 0.0006, keyTop - dip, keyFront, 0.0018);
    const t = keyR.range(0, 0.35) + (keyR() < 0.15 ? 0.4 : 0);
    const c = mixRgb(ivory, old, t);
    b.add({ ...tp('lacquer', finishAll(colourBy(g, () => c), 0.8)) });
  }
  // the black keys: in twos and threes (the bottom A-B pair's B-flat first, then C# D#, F# G# A# up the octaves)
  const blackAfter = new Set([0]); // B-flat between the first A and B
  for (let i = 2; i < 52; i++) {
    const n = (i - 2) % 7; // 0 = C
    if (n === 0 || n === 1 || n === 3 || n === 4 || n === 5) blackAfter.add(i);
  }
  blackAfter.delete(51);
  for (const i of blackAfter) {
    const x = -(ix - 0.05) + (i + 1) * kw;
    const g = cbox(x - kw * 0.28, keyTop - 0.004, keyBack, x + kw * 0.28, keyTop + 0.012, keyBack + 0.095, 0.003);
    b.add(tp('lacquer', finishAll(g, 0.9), 'piano-black', { seed: seed + 50 + i, jitter: 0.08 }));
  }

  // ---- below: the lower panel, the kick board, the pedals
  framedPanel(b, -ix, ix, 0.08, 0.66, -0.045, -0.012, 0.07, 'walnut', seed + 60);
  b.add(tp('lacquer', lac(rbox(0, 0.0, -0.02, ix * 2, 0.08, 0.04, 0.006), 0.2), 'walnut', wal(61, 0.75)));
  for (const [k, x] of [[0, -0.07], [1, 0], [2, 0.07]] as const) {
    // a pedal: a lever out of the kick board, bent down a little, its foot rounded and worn bright
    const outline: Array<[number, number]> = [[0, 0.012], [0.1, 0.008], [0.135, 0.0], [0.135, -0.006], [0.1, -0.004], [0, 0.0]];
    const g = extrudeM(outline, 0.022, { radius: 0.004, bevel: 0.003 });
    const pd = transform(g, chain(Tm(x + 0.011, 0.045 + R.spread(0.002), 0.0), new Matrix4().makeRotationY(-Math.PI / 2)));
    b.add(tp('brass', pd, 'brass', { seed: seed + 70 + k, shade: 1.05 }));
  }
  b.small(() => [tp('felt', cbox(-0.12, 0.04, 0.0, 0.12, 0.06, 0.004, 0.002), 'ink', { seed: seed + 74 })]);

  return stand(b);
}
