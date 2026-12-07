/**
 * Where the things stand (WD1): the house places them by id (contract.ts `THINGS`); it does not model them. Each
 * placement puts a thing's footprint middle at `at`, turned `yaw` degrees about the vertical (0: its front faces +z,
 * south; 90: east; -90: west; 180: north). The things' true sizes decide the rest (`resolvePlacements`): a thing
 * with `wall` stands with its back to that line (x or z, whichever its back faces), a thing `on` another stands on
 * that one's top. So nothing is laid out by a guessed size.
 *
 * The things Taylor has named are the only personal things here (the piano, the bass, the pickleball, the golf bag,
 * the skis, the boxing gloves, the books, the camera, the mug); the rest is the furniture any such house has.
 */
import type { ThingId, V3 } from '../contract.ts';
import { BAY, F, FB, HALL, HEARTH, LOFT, ROCK_Z } from './layout.ts';

export interface Placement {
  id: ThingId;
  at: V3;
  yaw: number;
  /** which part of the house it furnishes */
  area: 'hall' | 'vibe' | 'relax' | 'loft';
  seed?: number;
  /** hung from above: the house draws its cord from its top up to this height */
  hang?: number;
  /** a name another placement can stand `on` */
  key?: string;
  /** its back against this line (x or z: whichever axis its back faces along) */
  wall?: number;
  /** standing on the top of the placement with this key (listed before it) */
  on?: string;
  /** with `on`: how far up the support it stands, as a share of its height (a sofa's seat, not its back); default 1 */
  level?: number;
}

const P = (id: ThingId, area: Placement['area'], at: V3, yaw = 0, extra: Partial<Placement> = {}): Placement => ({ id, area, at, yaw, ...extra });

/** The two shelves under the loft along the north wall (built in: house/index.ts): their x, and their boards' tops. */
export const SHELVES = { left: [HALL.x0 + 0.4, -22.4], right: [-16.6, -14.2], depth: 1.3, y0: F, y1: F + 8, boards: 4 } as const;
export const shelfTop = (j: number): number => SHELVES.y0 + 0.3 + ((SHELVES.y1 - SHELVES.y0 - 0.5) * j) / SHELVES.boards + 0.06;

export const PLACEMENTS: readonly Placement[] = [
  // ---- the hall: under the loft, by the west door, the sport things; the reading corner by the south-east window
  P('skis', 'hall', [0, F, 27.2], 90, { wall: HALL.x0 }),
  P('golfBag', 'hall', [0, F, 24.4], 80, { wall: HALL.x0 }),
  P('stool', 'hall', [HALL.x0 + 2.6, F, 37.4], 20, { key: 'hall-stool' }),
  P('boxingGloves', 'hall', [HALL.x0 + 2.6, 0, 37.4], -30, { on: 'hall-stool' }),
  P('pickleball', 'hall', [-15.4, shelfTop(1), HALL.z0 + 0.75], 0),
  P('books', 'hall', [-24, shelfTop(2), HALL.z0 + 0.75], 0, { seed: 3 }),
  P('television', 'hall', [-19.5, F + 2.4, 0], 0, { wall: HALL.z0 + 0.05 }),
  P('rug', 'hall', [-19.5, F, 6], 0, { seed: 2 }),
  P('armchair', 'hall', [-21.5, F, 9.6], 160),
  P('sideTable', 'hall', [-17.8, F, 9.8], 0, { key: 'hall-tv-table', seed: 11 }),
  P('gameController', 'hall', [-17.8, 0, 9.8], 170, { on: 'hall-tv-table' }),
  P('armchair', 'hall', [19, F, 34.4], -150, { seed: 5 }),
  P('sideTable', 'hall', [22.8, F, 36.6], 0, { key: 'hall-side' }),
  P('mug', 'hall', [22.6, 0, 36.4], 30, { on: 'hall-side' }),
  P('floorLamp', 'hall', [16.2, F, 37.6], 0),
  P('plantTall', 'hall', [HALL.x1 - 2.2, F, HALL.z1 - 2.2], 0),
  P('plantBroad', 'hall', [HALL.x1 - 2.6, F, 2.2], 0),
  P('pendantGlobe', 'hall', [2, 12.4, 20], 0, { hang: 33 }),
  P('pendantGlobe', 'hall', [22, 11.8, 22], 0, { hang: 33, seed: 2 }),

  // ---- the Vibe Corner: the loft's west gable end, under the round window
  P('piano', 'vibe', [0, LOFT, 11.8], 90, { wall: HALL.x0 }),
  P('stool', 'vibe', [-22.4, LOFT, 11.8], 0, { seed: 4 }),
  P('bass', 'vibe', [0, LOFT, 27], 90, { wall: HALL.x0 }),
  P('rug', 'vibe', [-19.5, LOFT, 19.5], 90, { seed: 6 }),
  P('armchair', 'vibe', [-20.4, LOFT, 25.4], 135, { seed: 7 }),
  P('floorLamp', 'vibe', [-23.6, LOFT, 30.2], 0, { seed: 2 }),
  P('sideTable', 'vibe', [0, LOFT, 16.2], 90, { wall: HALL.x0, key: 'vibe-side', seed: 3 }),
  P('tableLamp', 'vibe', [-24.6, 0, 15.9], 0, { on: 'vibe-side' }),
  P('laptop', 'vibe', [-24.4, 0, 16.6], 70, { on: 'vibe-side' }),
  P('mug', 'vibe', [-24.7, 0, 16.8], 0, { on: 'vibe-side', seed: 4 }),
  P('bookshelf', 'vibe', [-20.5, LOFT, 0], 0, { wall: HALL.z0, key: 'vibe-shelf' }),
  P('plantTrailing', 'vibe', [-20.5, 0, HALL.z0 + 0.7], 0, { on: 'vibe-shelf' }),
  P('tripod', 'vibe', [-15.8, LOFT, 27.6], -120, { key: 'vibe-tripod' }),
  P('camera', 'vibe', [-15.8, 0, 27.6], -120, { on: 'vibe-tripod' }),

  // ---- the loft: the daybed under the skylight, its head under the view's eye
  P('daybed', 'loft', [-19.5, LOFT, 35], 90, { key: 'daybed' }),
  P('blanket', 'loft', [-19.4, 0, 37], 8, { on: 'daybed', level: 0.6 }),
  P('cushion', 'loft', [-19.5, 0, 32.6], 0, { on: 'daybed', level: 0.6 }),
  P('sideTable', 'loft', [-15.6, LOFT, 31.4], 0, { key: 'loft-side', seed: 6 }),
  P('tableLamp', 'loft', [-15.6, 0, 31.2], 0, { on: 'loft-side', seed: 2 }),
  P('books', 'loft', [-15.7, 0, 31.9], 20, { on: 'loft-side', seed: 5 }),

  // ---- the Relaxation Area: the glass bay, three steps down; the hearth in the rock at its north side
  P('rug', 'relax', [HEARTH.x - 1, FB, 19.5], 0, { seed: 8 }),
  P('sofa', 'relax', [36.6, FB, 27.2], 90, { key: 'sofa' }),
  P('blanket', 'relax', [36.4, 0, 25.2], 80, { on: 'sofa', level: 0.42, seed: 3 }),
  P('cushion', 'relax', [36.6, 0, 29.8], 70, { on: 'sofa', level: 0.42, seed: 2 }),
  P('rockingChair', 'relax', [HEARTH.x + 5.4, FB, ROCK_Z + 3.6], -140),
  P('sideTable', 'relax', [36.4, FB, 32.2], 0, { key: 'relax-side', seed: 9 }),
  P('lantern', 'relax', [36.4, 0, 32.2], 0, { on: 'relax-side' }),
  P('mug', 'relax', [36.1, 0, 31.6], 0, { on: 'relax-side', seed: 7 }),
  P('hammock', 'relax', [42.4, FB, BAY.z1 - 2.8], 0),
  P('firewood', 'relax', [HEARTH.x - HEARTH.breast / 2 - 1.9, FB, 0], 0, { wall: ROCK_Z + 1.1 }),
  P('fireTools', 'relax', [HEARTH.x + HEARTH.breast / 2 + 0.9, FB, 0], 0, { wall: ROCK_Z + 1.1 }),
  P('plantBroad', 'relax', [BAY.x1 - 2.2, FB, BAY.z0 + 3.4], 0, { seed: 3 }),
  P('plantTrailing', 'relax', [BAY.x1 - 1.6, FB, BAY.z1 - 1.6], 0, { seed: 4 }),
];

/**
 * Where each placement really stands, from the things' sizes (house units: width, height, depth): backs to their
 * walls, things on their supports' tops. Same order as `placements`.
 */
export function resolvePlacements(placements: readonly Placement[], sizeOf: (p: Placement) => V3): V3[] {
  const out: V3[] = [];
  const byKey = new Map<string, { at: V3; size: V3 }>();
  for (const p of placements) {
    const size = sizeOf(p);
    let [x, y, z] = p.at;
    if (p.wall !== undefined) {
      const yaw = (p.yaw * Math.PI) / 180;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const off = size[2] / 2 + 0.08;
      if (Math.abs(fx) > Math.abs(fz)) x = p.wall + Math.sign(fx) * off;
      else z = p.wall + Math.sign(fz) * off;
    }
    if (p.on !== undefined) {
      const s = byKey.get(p.on);
      if (!s) throw new Error(`furnish: ${p.id} is on "${p.on}", which is not placed before it`);
      y = s.at[1] + s.size[1] * (p.level ?? 1);
    }
    const at: V3 = [x, y, z];
    out.push(at);
    if (p.key) byKey.set(p.key, { at, size });
  }
  return out;
}

/** How bright a glowing thing's light is at full, and how far it reaches (the house's lamps are the glowing things). */
export const GLOW: Partial<Record<ThingId, { intensity: number; distance: number }>> = {
  floorLamp: { intensity: 110, distance: 24 },
  tableLamp: { intensity: 34, distance: 16 },
  pendantGlobe: { intensity: 320, distance: 34 },
  lantern: { intensity: 30, distance: 16 },
};
