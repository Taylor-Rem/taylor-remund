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
import type { ThingId, V3, ViewId } from '../contract.ts';
import { BAY, DOOR, F, FB, HALL, HEARTH, LOFT, ROCK_Z, roofY } from './layout.ts';

export interface Placement {
  id: ThingId;
  at: V3;
  yaw: number;
  /** which part of the house it furnishes */
  area: 'hall' | 'vibe' | 'relax' | 'loft';
  seed?: number;
  /** hung from a ceiling at this height: the thing (cord and cup included) reaches up to it, its origin below */
  hang?: number;
  /** with `hang`: hung on a long drop from higher up (the roof's boarding over the hall): a flex from `hang` up to it */
  drop?: number;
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

/** The underside of the bay's lean-to rafters at this x (they run east-west every 3.1 from z 9.3: house/index.ts). */
const bayCeiling = (x: number): number => BAY.roofIn + ((BAY.roofOut - BAY.roofIn) * (x - BAY.x0)) / (BAY.x1 - BAY.x0) - 0.81;
const BAY_RAFTER = (k: number): number => BAY.z0 + 0.3 + 3.1 * k;

/**
 * The island in the hall's middle (the rug's middle), between the bench and the bay and in the morning's bars of sun;
 * its globes' cups at `hang`, on drops from the roof. In the room's picture it sits between the bench on the left and
 * the bay's fire on the right, so the eye goes bench, island, hearth, canyon.
 */
const ISLAND = { x: 10, z: 15, hang: 5.8 } as const;

/*
 * Each view's things, chosen for it (house/views.ts has the paintings):
 *  room  near: the loft rail; middle: the bench, then the gear by the north wall and the island in the hall's middle
 *        (the rug, the sofa and two chairs turned to the fire, the globes over it); far: the bay and its hearth.
 *  vibe  near: the armchair's back, the lamp and the laptop on the side table; middle: the piano along the right-hand
 *        wall, its lamp, the camera on its tripod against the round window; far: the town through the glass.
 *  relax near: the sofa's arm with the blanket; middle: the rug, the rocking chair turned to the fire; far: the land.
 *  loft  near: the lamp on the table at the daybed's head; middle: the daybed, its cushion and blanket, a row of
 *        books on the floor along the wall beside it, the shelf in the corner; far: the skylight between the
 *        rafters, and the small north window under it.
 */
export const PLACEMENTS: readonly Placement[] = [
  // ---- the hall: the gear against the north wall east of the bench, under the north-east window
  P('skis', 'hall', [14.9, F, 0], 0, { wall: HALL.z0 + 0.1 }),
  P('golfBag', 'hall', [16.5, F, 0], 12, { wall: HALL.z0 + 0.1 }),
  P('stool', 'hall', [20.8, F, -3.6], 8, { key: 'hall-stool' }),
  P('boxingGloves', 'hall', [20.6, 0, -3.95], -20, { on: 'hall-stool' }),
  P('pickleball', 'hall', [21.0, 0, -3.2], 15, { on: 'hall-stool' }),
  // the island in the hall's middle: the big rug running east from the sofa toward the fire; the sofa at its west end
  // turned to the fire across the hall (its back to the room's camera), a blanket over its arm; an armchair either
  // side, turned in and toward the fire; the table between them with a mug; the lamp behind the sofa's south end;
  // two globes low over the table on long drops from the roof
  P('rug', 'hall', [ISLAND.x + 1.4, F, ISLAND.z], 0, { seed: 2 }),
  P('sofa', 'hall', [ISLAND.x - 2.3, F, ISLAND.z], 98, { key: 'hall-sofa', seed: 4 }),
  P('blanket', 'hall', [ISLAND.x - 2.1, 0, ISLAND.z + 1.9], 104, { on: 'hall-sofa', level: 0.42, seed: 5 }),
  P('armchair', 'hall', [ISLAND.x + 3.1, F, ISLAND.z - 3.1], 24, { seed: 5 }),
  P('armchair', 'hall', [ISLAND.x + 3.1, F, ISLAND.z + 3.1], 156, { seed: 9 }),
  P('sideTable', 'hall', [ISLAND.x + 1.6, F, ISLAND.z], 0, { key: 'hall-side' }),
  P('mug', 'hall', [ISLAND.x + 1.4, 0, ISLAND.z - 0.2], 30, { on: 'hall-side' }),
  P('floorLamp', 'hall', [ISLAND.x - 2.5, F, ISLAND.z + 4.4], 0),
  P('pendantGlobe', 'hall', [ISLAND.x + 1.6, 0, ISLAND.z - 2.0], 0, { hang: ISLAND.hang, drop: roofY(ISLAND.z - 2.0), key: 'globe-island-n' }),
  P('pendantGlobe', 'hall', [ISLAND.x + 1.6, 0, ISLAND.z + 2.0], 0, { hang: ISLAND.hang, drop: roofY(ISLAND.z + 2.0), seed: 3, key: 'globe-island-s' }),
  P('plantTall', 'hall', [HALL.x1 - 2.2, F, HALL.z1 - 2.2], 0),
  P('plantBroad', 'hall', [HALL.x1 - 2.6, F, 2.2], 0),
  // under the loft by the west door: the den (the television, a chair, the shelves with books)
  P('books', 'hall', [-24, shelfTop(2), HALL.z0 + 0.75], 0, { seed: 3 }),
  P('television', 'hall', [-19.5, F + 2.4, 0], 0, { wall: HALL.z0 + 0.05 }),
  P('rug', 'hall', [-19.5, F, 6], 0, { seed: 12 }),
  P('armchair', 'hall', [-21.5, F, 9.6], 160),
  P('sideTable', 'hall', [-17.8, F, 9.8], 0, { key: 'hall-tv-table', seed: 11 }),
  P('gameController', 'hall', [-17.8, 0, 9.8], 170, { on: 'hall-tv-table' }),
  // inside the west door, its long side along the wall
  P('doormat', 'hall', [HALL.x0 + 1.15, F, (DOOR.a0 + DOOR.a1) / 2], 90, { seed: 2 }),

  // ---- the Vibe Corner: the loft's south-west end, under the dormer and its round window (the stair's head, east of
  // x -16 from z 37, kept clear)
  P('piano', 'vibe', [0, LOFT, 33.2], 90, { wall: HALL.x0 }),
  P('stool', 'vibe', [-22.7, LOFT, 33.2], 0, { seed: 4 }),
  P('bass', 'vibe', [-24.6, LOFT, 0], 180, { wall: HALL.z1 }),
  P('floorLamp', 'vibe', [-24.6, LOFT, 37.7], 0, { seed: 2 }),
  P('rug', 'vibe', [-19.6, LOFT, 34.0], 90, { seed: 6 }),
  P('armchair', 'vibe', [-16.6, LOFT, 31.4], -60, { seed: 7 }),
  P('sideTable', 'vibe', [-15.2, LOFT, 34.4], 0, { key: 'vibe-side', seed: 3 }),
  P('tableLamp', 'vibe', [-15.4, 0, 34.1], 0, { on: 'vibe-side' }),
  P('laptop', 'vibe', [-15.0, 0, 34.8], -110, { on: 'vibe-side' }),
  P('mug', 'vibe', [-14.6, 0, 33.8], 0, { on: 'vibe-side', seed: 4 }),
  // the camera on its tripod at the round window's west half, aimed out at the town (whose line passes east of it)
  P('tripod', 'vibe', [-20.9, LOFT, 40.0], -6, { key: 'vibe-tripod' }),
  P('camera', 'vibe', [-20.9, 0, 40.0], -6, { on: 'vibe-tripod' }),

  // ---- the loft: the daybed under the skylight (north of the Vibe Corner), its head north with the cushion, the lamp
  // on the table at its head, books on the floor along the wall by it; the shelf at the loft's north end under the
  // small north window
  P('daybed', 'loft', [-19.7, LOFT, 23.6], 90, { key: 'daybed' }),
  P('cushion', 'loft', [-19.8, 0, 21.2], 10, { on: 'daybed', level: 0.6 }),
  P('blanket', 'loft', [-19.5, 0, 25.6], 8, { on: 'daybed', level: 0.6 }),
  P('sideTable', 'loft', [-22.9, LOFT, 20.4], 0, { key: 'loft-side', seed: 6 }),
  P('tableLamp', 'loft', [-23.0, 0, 20.1], 0, { on: 'loft-side', seed: 2 }),
  P('books', 'loft', [0, LOFT, 24.0], 90, { wall: HALL.x0, seed: 5 }),
  P('bookshelf', 'loft', [0, LOFT, -1.8], 90, { wall: HALL.x0, key: 'loft-shelf' }),
  P('plantTrailing', 'loft', [-25.3, 0, -1.8], 0, { on: 'loft-shelf' }),

  // ---- the Relaxation Area: the glass bay, three steps down; the hearth in the rock at its north side
  // the rug before the fire; the rocking chair by it, turned to it, a blanket on its seat, the side table at its
  // elbow with the lantern and a mug; the sofa against the south glass, turned to the fire (the relax view stands at
  // the top of the steps, north-west of it, so it is out of the picture); the hammock along the east glass
  P('rug', 'relax', [HEARTH.x, FB, ROCK_Z + 7.6], 0, { seed: 8 }),
  P('rockingChair', 'relax', [HEARTH.x + 4.0, FB, ROCK_Z + 6.4], -134, { key: 'rocker' }),
  P('blanket', 'relax', [HEARTH.x + 4.1, 0, ROCK_Z + 6.5], -120, { on: 'rocker', level: 0.42, seed: 3 }),
  P('sideTable', 'relax', [BAY.x1 - 1.1, FB, ROCK_Z + 4.4], 0, { key: 'relax-side', seed: 9 }),
  P('lantern', 'relax', [BAY.x1 - 1.3, 0, ROCK_Z + 4.1], 0, { on: 'relax-side' }),
  P('mug', 'relax', [BAY.x1 - 0.8, 0, ROCK_Z + 4.8], 0, { on: 'relax-side', seed: 7 }),
  P('sofa', 'relax', [38.0, FB, 31.2], 182, { key: 'sofa' }),
  P('cushion', 'relax', [35.9, 0, 31.5], 12, { on: 'sofa', level: 0.42, seed: 2 }),
  P('hammock', 'relax', [0, FB, BAY.z1 - 4.8], -90, { wall: BAY.x1 - 0.4 }),
  P('firewood', 'relax', [HEARTH.x - HEARTH.breast / 2 - 1.9, FB, 0], 0, { wall: ROCK_Z + 1.1 }),
  P('fireTools', 'relax', [HEARTH.x + HEARTH.breast / 2 + 0.9, FB, 0], 0, { wall: ROCK_Z + 1.1 }),
  P('plantBroad', 'relax', [BAY.x1 - 2.2, FB, ROCK_Z + 11.2], 0, { seed: 3 }),
  P('plantTrailing', 'relax', [BAY.x0 + 3.0, FB, 30.4], 0, { seed: 4 }),
  // two globes hung from the lean-to's rafters: by the rock west of the fire (its light on the hearth's side and the
  // rug; out of the relax view's picture, which it hung across the top of, just above the eye, in the second review),
  // and over the sofa
  P('pendantGlobe', 'relax', [33, 0, BAY_RAFTER(2)], 0, { hang: bayCeiling(33), key: 'globe-rug' }),
  P('pendantGlobe', 'relax', [38.5, 0, BAY_RAFTER(7)], 0, { hang: bayCeiling(38.5), seed: 2, key: 'globe-sofa' }),
];

/** A lamp's name among the lights: its placement's key, or its id at its area (one of each per area otherwise). */
export const lampId = (p: Placement): string => p.key ?? `${p.id}@${p.area}`;

/**
 * Which lamps (and the fire) give real light in each view: those that change its picture, nearest first, never more
 * than the house's real lights (light.ts SLOTS). The rest read as lit by their glowing shades and painted pools.
 */
export const VIEW_LIGHTS: Readonly<Record<ViewId, readonly string[]>> = {
  // (the bay's globes far off read by their glowing globes and pools)
  room: ['globe-island-n', 'globe-island-s', 'fire', 'floorLamp@hall'],
  // the bench has its own lamp; the house's share there is nothing
  bench: [],
  // (the round window's cool light against the lamps' amber; the skylight's fill on the daybed: index.ts SKIES)
  vibe: ['floorLamp@vibe', 'tableLamp@vibe', 'window@vibe'],
  relax: ['fire', 'globe-rug', 'globe-sofa', 'lantern@relax'],
  loft: ['tableLamp@loft', 'sky@loft'],
};

/** The floor a placement's area stands on (house units): where a lamp's painted pool lies. */
export const AREA_FLOOR: Readonly<Record<Placement['area'], number>> = { hall: F, vibe: LOFT, loft: LOFT, relax: FB };

/** How far a lamp's painted pool spreads (house units). */
export const POOL: Partial<Record<ThingId, number>> = { floorLamp: 4.6, tableLamp: 3.2, pendantGlobe: 5.2, lantern: 2.6 };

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
    if (p.hang !== undefined) y = p.hang - size[1];
    const at: V3 = [x, y, z];
    out.push(at);
    if (p.key) byKey.set(p.key, { at, size });
  }
  return out;
}

/**
 * The boxes the hanging things fill (cord and cup included), for the travel to keep clear of: from where they hang
 * down to their foot, their width either way (they hang plumb, so their turn does not matter for a round globe).
 */
export function hangingBoxes(sizeOf: (p: Placement) => V3, placements: readonly Placement[] = PLACEMENTS): Array<{ min: V3; max: V3 }> {
  const at = resolvePlacements(placements, sizeOf);
  const out: Array<{ min: V3; max: V3 }> = [];
  placements.forEach((p, i) => {
    if (p.hang === undefined) return;
    const s = sizeOf(p), c = at[i]!;
    const r = Math.max(s[0], s[2]) / 2;
    out.push({ min: [c[0] - r, c[1], c[2] - r], max: [c[0] + r, p.drop ?? p.hang, c[2] + r] });
  });
  return out;
}

/** How bright a glowing thing's light is at full, and how far it reaches (the house's lamps are the glowing things). */
export const GLOW: Partial<Record<ThingId, { intensity: number; distance: number; lift?: number }>> = {
  // (the lamps' lights low inside their shades, so the shade glows from within and its top does not flare when it is
  // seen from above: the second review of WD1. The floor lamp's a little under its bulb, near the shade's foot. The
  // table lamp's sat above the shade's top at first, and the rim and the finial flared; halfway up the shade, the
  // inside of its top still did; at the shade's foot, the flat of the glazed gourd round the neck took the bulb's
  // light from a few centimetres and burned a ring of bright mint (WD1c). So it is just inside the gourd's top, under
  // the neck: every face of the gourd and of the neck faces away from it and takes none of it, the shade is lit from
  // inside up from its foot, and the table round the lamp as from under the shade)
  floorLamp: { intensity: 110, distance: 24, lift: -0.25 },
  tableLamp: { intensity: 30, distance: 20, lift: -0.45 },
  // (low: in the bay at night the fire leads)
  pendantGlobe: { intensity: 130, distance: 30 },
  lantern: { intensity: 30, distance: 16 },
};
