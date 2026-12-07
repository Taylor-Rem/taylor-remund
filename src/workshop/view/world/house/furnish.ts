/**
 * Where the things stand (WD1): the house places them by id (contract.ts `THINGS`); it does not model them. Each
 * placement puts a thing's footprint middle at `at` (its floor or whatever it stands on), turned `yaw` degrees about
 * the vertical (0: its front faces +z, south; 90: east; -90: west; 180: north).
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
  /** which part of the house it furnishes (for the report and the lights' names) */
  area: 'hall' | 'vibe' | 'relax' | 'loft';
  seed?: number;
  /** hung from above: the house draws its cord from here up to this height */
  hang?: number;
}

const P = (id: ThingId, area: Placement['area'], at: V3, yaw = 0, extra: Partial<Placement> = {}): Placement => ({ id, area, at, yaw, ...extra });

export const PLACEMENTS: readonly Placement[] = [
  // ---- the hall: under the loft, by the west door, the sport things; the reading corner by the south-east window
  P('skis', 'hall', [HALL.x0 + 0.6, F, 27.2], 90),
  P('golfBag', 'hall', [HALL.x0 + 1.2, F, 24.6], 70),
  P('stool', 'hall', [HALL.x0 + 2.4, F, 37.6], 20),
  P('boxingGloves', 'hall', [HALL.x0 + 2.4, F + 2.2, 37.6], -30),
  P('pickleball', 'hall', [-17.5, F + 2.75, -4.3], 0),
  P('books', 'hall', [-21.5, F + 4.75, -4.4], 0, { seed: 3 }),
  P('television', 'hall', [-19.5, F + 2.4, -4.6], 0),
  P('rug', 'hall', [-19.5, F, 6], 0, { seed: 2 }),
  P('armchair', 'hall', [-22, F, 9.5], 160),
  P('gameController', 'hall', [-22, F + 1.9, 9.5], 170),
  P('armchair', 'hall', [19, F, 34.5], -150, { seed: 5 }),
  P('sideTable', 'hall', [22.6, F, 36.4], 0),
  P('mug', 'hall', [22.4, F + 1.8, 36.2], 30),
  P('floorLamp', 'hall', [16.2, F, 37.6], 0),
  P('plantTall', 'hall', [HALL.x1 - 1.6, F, HALL.z1 - 1.6], 0),
  P('plantBroad', 'hall', [HALL.x1 - 2.2, F, 1.6], 0),
  P('pendantGlobe', 'hall', [2, 13.2, 20], 0, { hang: 33 }),
  P('pendantGlobe', 'hall', [22, 12.6, 22], 0, { hang: 33, seed: 2 }),

  // ---- the Vibe Corner: the loft's west gable end, under the round window
  P('piano', 'vibe', [HALL.x0 + 1.15, LOFT, 11.8], 90),
  P('stool', 'vibe', [HALL.x0 + 3.4, LOFT, 11.8], 0, { seed: 4 }),
  P('bass', 'vibe', [HALL.x0 + 1.4, LOFT, 26.8], 80),
  P('rug', 'vibe', [-19.5, LOFT, 19.5], 90, { seed: 6 }),
  P('armchair', 'vibe', [-20.5, LOFT, 25.5], 135, { seed: 7 }),
  P('floorLamp', 'vibe', [-23.6, LOFT, 29.4], 0, { seed: 2 }),
  P('sideTable', 'vibe', [-23.8, LOFT, 16.2], 90, { seed: 3 }),
  P('tableLamp', 'vibe', [-23.8, LOFT + 1.8, 16.0], 0),
  P('laptop', 'vibe', [-23.6, LOFT + 1.8, 16.9], 70),
  P('bookshelf', 'vibe', [-21, LOFT, HALL.z0 + 0.6], 0),
  P('plantTrailing', 'vibe', [-21, LOFT + 6, HALL.z0 + 0.7], 0),
  P('tripod', 'vibe', [-15.8, LOFT, 27.6], -120),
  P('camera', 'vibe', [-15.8, LOFT + 4.8, 27.6], -120),
  P('mug', 'vibe', [-23.9, LOFT + 1.8, 15.4], 0, { seed: 4 }),

  // ---- the loft: the daybed under the skylight
  P('daybed', 'loft', [-19.5, LOFT, 33.8], 0),
  P('blanket', 'loft', [-19.4, LOFT + 1.6, 36.4], 8),
  P('cushion', 'loft', [-19.5, LOFT + 1.6, 31.7], 0),
  P('sideTable', 'loft', [-16.2, LOFT, 31.4], 0, { seed: 6 }),
  P('tableLamp', 'loft', [-16.2, LOFT + 1.8, 31.2], 0, { seed: 2 }),
  P('books', 'loft', [-16.3, LOFT + 1.8, 31.9], 20, { seed: 5 }),

  // ---- the Relaxation Area: the glass bay, three steps down; the hearth in the rock at its north side
  P('rug', 'relax', [HEARTH.x - 1, FB, 19.5], 0, { seed: 8 }),
  P('sofa', 'relax', [36.6, FB, 27.2], 90),
  P('blanket', 'relax', [36.8, FB + 2.0, 25.2], 80, { seed: 3 }),
  P('cushion', 'relax', [37.0, FB + 1.9, 29.8], 70, { seed: 2 }),
  P('rockingChair', 'relax', [HEARTH.x + 5.4, FB, ROCK_Z + 3.4], -140),
  P('sideTable', 'relax', [36.4, FB, 32.2], 0, { seed: 9 }),
  P('lantern', 'relax', [36.4, FB + 1.8, 32.2], 0),
  P('mug', 'relax', [36.1, FB + 1.8, 31.6], 0, { seed: 7 }),
  P('hammock', 'relax', [42.4, FB, BAY.z1 - 2.6], 0),
  P('firewood', 'relax', [HEARTH.x - HEARTH.breast / 2 - 1.8, FB, ROCK_Z + 1.4], 0),
  P('fireTools', 'relax', [HEARTH.x + HEARTH.breast / 2 + 0.9, FB, ROCK_Z + 1.6], 0),
  P('plantBroad', 'relax', [BAY.x1 - 1.8, FB, BAY.z0 + 2.2], 0, { seed: 3 }),
  P('plantTrailing', 'relax', [BAY.x1 - 1.4, FB, BAY.z1 - 1.4], 0, { seed: 4 }),
];

/** How bright a glowing thing's light is at full (the house's lamps are the glowing things it places). */
export const GLOW_INTENSITY: Partial<Record<ThingId, number>> = {
  floorLamp: 70,
  tableLamp: 26,
  pendantGlobe: 110,
  lantern: 22,
};
