/**
 * The house in numbers (WD1). House space is the bench stage's own (contract.ts): the bench top at y = 0, +x east,
 * -z north, +y up, one unit 0.3 m. Everything the building is made of, every glazed opening and every view is placed
 * from the values here, so a test can hold the whole building without drawing it.
 *
 * The building: a double-height timber hall on a rock shelf, its long axis east-west, its north side against the
 * mountain. The bench stands along the north service wall (the bench's own teal wall, framed by the hall's posts) with
 * its window, and a clerestory of its own above it. A loft runs across the west end, reached by a stair that climbs
 * the south wall; the Vibe Corner is the loft's west gable end under a round window, the daybed lies under a skylight
 * in the south slope of the roof. The east gable is glazed over the canyon; below it the hall opens, three steps down,
 * into the Relaxation Area: a glass bay whose north side is the living rock of the shelf, with the hearth set into it.
 *
 * The hall is as deep as it is (14 m) because the bench's own camera, which the bench view keeps exactly, stands about
 * 11 m out from the north wall and 7 m up: the hall holds it (`BENCH_CAMERA_ROOM`).
 */
import type { PaneSpec, V3 } from '../contract.ts';
import { ROOM } from '../../kit/pieces/room/index.ts';
import { WINDOW } from '../../kit/pieces/window/index.ts';

/** The hall's floor (the bench's FLOOR_Y) and the bay's, three steps of 0.5 lower. */
export const F = -3.5;
export const FB = -5.0;
export const STEP = 0.5;

/** The hall's inside faces. */
export const HALL = { x0: -26, x1: 30, z0: -5, z1: 42 } as const;
/** The eave (the walls' top inside) and the roof's pitch; the ridge runs along x over the hall's middle. */
export const EAVE = 18;
export const PITCH = 35;
export const RIDGE_Z = (HALL.z0 + HALL.z1) / 2;
const TAN = Math.tan((PITCH * Math.PI) / 180);
export const RIDGE = EAVE + ((HALL.z1 - HALL.z0) / 2) * TAN;
/** How deep the roof's frame hangs below its boarding (rafters and purlins). */
export const ROOF_DEPTH = 0.9;

/** The underside of the roof's boarding at z (inside the hall). */
export function roofY(z: number): number {
  return EAVE + ((HALL.z1 - HALL.z0) / 2 - Math.abs(z - RIDGE_Z)) * TAN;
}

/** The loft: its floor's top, the line of its edge (and its rail), and where the stair arrives. */
export const LOFT = 11.6;
export const LOFT_X = -13;
export const DECK = 0.55;
export const RAIL_H = 3.4;
/** The stair: along the south wall, climbing west from the hall floor to the loft's edge. */
export const STAIR = { z0: 37.4, z1: 41.4, tread: 0.9, risers: 25 } as const;
export const STAIR_X0 = LOFT_X + STAIR.tread * (STAIR.risers - 1); // its foot, east
/** The rail stops where the stair comes up. */
export const RAIL_Z1 = STAIR.z0 - 0.2;

/** The bents: post-and-collar frames across the hall (the loft's edge, the service wall's east end). */
export const BENTS = [LOFT_X - 0.45, 13.45] as const;
export const POST_W = 0.9;
/** The collar ties, high enough that a view from the loft never looks through one. */
export const COLLAR_Y = 27;

/**
 * The bench's own wall (the service wall): `back-wall` built 26 wide between the two north posts, its top the bench's
 * (the room's numbers, read from the bench's kit so the house cannot drift from them).
 */
export const SERVICE = { x0: -13, x1: 13, top: ROOM.wall.base + ROOM.wall.height } as const;
/** The bench's window: its opening on the service wall, where the bench's wall cuts it. */
export const BENCH_WINDOW = { x: ROOM.window.x, y: ROOM.window.y, w: WINDOW.w, h: WINDOW.h } as const;

/** The bay (the Relaxation Area): beyond the east gable, three steps down. Its north side is the rock. */
export const BAY = { x0: HALL.x1, x1: 48, z0: 9, z1: 34, roofIn: 8.6, roofOut: 6.6 } as const;
/** The bay's glass: from just above its floor to under its roof. */
export const BAY_GLASS = { y0: FB + 0.35, y1: 5.7 } as const;
/** The east gable's opening into the bay, and the glazing above it. */
export const EAST_OPENING = { z0: BAY.z0, z1: BAY.z1, top: 7.6 } as const;
export const GABLE_GLASS_Y0 = 9.6;
/** The hearth in the rock: the firebox's middle on x, its opening, and how far the stone breast stands into the bay. */
export const HEARTH = { x: 41, w: 4.4, h: 3.4, breast: 7.6, proud: 1.1, slab: 2.4, top: 13 } as const;
/** The rock's face along the bay's north side. */
export const ROCK_Z = BAY.z0;

/** The round window in the west gable, over the Vibe Corner, and the skylight over the daybed in the south slope. */
export const ROUND = { z: 19.5, y: LOFT + 7.4, r: 3.1 } as const;
export const SKYLIGHT = { x0: -23.5, x1: -15.5, z0: 31.6, z1: 39.6 } as const;

/** The wall's thickness (the glass stands this far out from the inside face, in the middle of the reveal). */
export const WALL_T = 0.8;
export const GLASS_SET = 0.45;

/** One glazed opening in a wall, in that wall's own frame: `a` runs along the wall, `y` up. */
export interface Opening {
  id: string;
  wall: 'north' | 'south' | 'west' | 'east' | 'bayEast' | 'baySouth';
  a0: number;
  a1: number;
  y0: number;
  y1: number;
  cols: number;
  rows: number;
  /** a deep sill to sit things on */
  sill?: boolean;
}

/** The hall's and the bay's windows (the gable glass, the round window and the skylight are their own). */
export const OPENINGS: readonly Opening[] = [
  // the bench's own window, in the service wall
  { id: 'bench-window', wall: 'north', a0: BENCH_WINDOW.x - BENCH_WINDOW.w / 2, a1: BENCH_WINDOW.x + BENCH_WINDOW.w / 2, y0: BENCH_WINDOW.y, y1: BENCH_WINDOW.y + BENCH_WINDOW.h, cols: 3, rows: 2 },
  // the clerestory over the bench: the mountain above it, and the sky
  { id: 'clerestory', wall: 'north', a0: -11, a1: 11, y0: 10.2, y1: 14.6, cols: 6, rows: 1 },
  // north-east: a tall window onto the rock and the fall
  { id: 'north-east', wall: 'north', a0: 18.5, a1: 25.5, y0: -0.5, y1: 14.6, cols: 3, rows: 3, sill: true },
  // the loft's north window
  { id: 'loft-north', wall: 'north', a0: -23.5, a1: -16.5, y0: LOFT + 1.6, y1: LOFT + 5.4, cols: 2, rows: 1 },
  // the south wall, over the canyon: three tall windows, the last down to a seat
  { id: 'south-west', wall: 'south', a0: -9.5, a1: -3.5, y0: 7.2, y1: 15.4, cols: 2, rows: 2 },
  { id: 'south-mid', wall: 'south', a0: 1.5, a1: 7.5, y0: 2.4, y1: 15.4, cols: 2, rows: 3 },
  { id: 'south-east', wall: 'south', a0: 14.5, a1: 23.5, y0: -1.2, y1: 15.4, cols: 3, rows: 3, sill: true },
  // the west gable under the loft, by the door
  { id: 'west-low', wall: 'west', a0: 8, a1: 13, y0: 0, y1: 6.8, cols: 2, rows: 2, sill: true },
  // the bay: all glass to the east and the south
  { id: 'bay-east', wall: 'bayEast', a0: BAY.z0 + 0.5, a1: BAY.z1 - 0.5, y0: BAY_GLASS.y0, y1: BAY_GLASS.y1, cols: 6, rows: 1 },
  { id: 'bay-south', wall: 'baySouth', a0: BAY.x0 + 0.6, a1: BAY.x1 - 0.5, y0: BAY_GLASS.y0, y1: BAY_GLASS.y1, cols: 4, rows: 1 },
];

/** The door in the west gable (solid timber, under the loft). */
export const DOOR = { a0: 30.5, a1: 34.5, y1: 4.2 } as const;

/**
 * A wall's frame: where `a` (along the wall) and `y` put a point, which way is in, and which way the glass's width runs
 * seen from inside (`along` = up × outward normal: so normal × along is up, as PaneSpec has it).
 */
export function wallFrame(wall: Opening['wall']): { point: (a: number, y: number, depth: number) => V3; normal: V3; along: V3 } {
  switch (wall) {
    case 'north':
      return { point: (a, y, d) => [a, y, HALL.z0 - d], normal: [0, 0, -1], along: [-1, 0, 0] };
    case 'south':
      return { point: (a, y, d) => [a, y, HALL.z1 + d], normal: [0, 0, 1], along: [1, 0, 0] };
    case 'west':
      // `a` runs along z
      return { point: (a, y, d) => [HALL.x0 - d, y, a], normal: [-1, 0, 0], along: [0, 0, 1] };
    case 'east':
      return { point: (a, y, d) => [HALL.x1 + d, y, a], normal: [1, 0, 0], along: [0, 0, -1] };
    case 'bayEast':
      return { point: (a, y, d) => [BAY.x1 + d, y, a], normal: [1, 0, 0], along: [0, 0, -1] };
    case 'baySouth':
      return { point: (a, y, d) => [a, y, BAY.z1 + d], normal: [0, 0, 1], along: [1, 0, 0] };
  }
}

/** The east gable's glazing: the whole gable above the bay's roof, from the north wall to the south, up to the roof. */
export const GABLE = { z0: HALL.z0, z1: HALL.z1, y0: GABLE_GLASS_Y0 } as const;

/** Every glazed opening of the house, as the sky wants them (contract.ts `PaneSpec`). */
export function panes(): PaneSpec[] {
  const out: PaneSpec[] = [];
  for (const o of OPENINGS) {
    const f = wallFrame(o.wall);
    out.push({ id: o.id, centre: f.point((o.a0 + o.a1) / 2, (o.y0 + o.y1) / 2, GLASS_SET), normal: f.normal, along: f.along, width: o.a1 - o.a0, height: o.y1 - o.y0, kind: 'wall' });
  }
  // the east gable: its bounding rectangle (the glass itself follows the roof)
  const gy1 = RIDGE;
  out.push({ id: 'east-gable', centre: [HALL.x1 + GLASS_SET, (GABLE.y0 + gy1) / 2, (GABLE.z0 + GABLE.z1) / 2], normal: [1, 0, 0], along: [0, 0, -1], width: GABLE.z1 - GABLE.z0, height: gy1 - GABLE.y0, kind: 'wall' });
  // the round window
  out.push({ id: 'round', centre: [HALL.x0 - GLASS_SET, ROUND.y, ROUND.z], normal: [-1, 0, 0], along: [0, 0, 1], width: ROUND.r * 2, height: ROUND.r * 2, kind: 'round' });
  // the skylight: in the south slope; normal up and south, along +x, so normal × along runs up the slope
  const s = Math.sin((PITCH * Math.PI) / 180), c = Math.cos((PITCH * Math.PI) / 180);
  const zm = (SKYLIGHT.z0 + SKYLIGHT.z1) / 2;
  const slope = (SKYLIGHT.z1 - SKYLIGHT.z0) / c;
  out.push({ id: 'skylight', centre: [(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, roofY(zm) + 0.25, zm], normal: [0, c, s], along: [1, 0, 0], width: SKYLIGHT.x1 - SKYLIGHT.x0, height: slope, kind: 'skylight' });
  return out;
}

/** Where the sky's pictures of the land are taken from: the middle of the house, about eye height in the hall. */
export const EYE: V3 = [(HALL.x0 + BAY.x1) / 2, F + 5.5, RIDGE_Z];

// ---------------------------------------------------------------- the inside, for the travel and the views

/** An axis-aligned solid the camera may not pass through (a test holds every travel path against these). */
export interface Solid {
  name: string;
  min: V3;
  max: V3;
}

/** Is a point inside the building's air: the hall below its roof, or the bay below its roof, clear of the floors? */
export function inAir(p: V3, margin = 0.3): boolean {
  const [x, y, z] = p;
  const inHall = x > HALL.x0 + margin && x < HALL.x1 - margin && z > HALL.z0 + margin && z < HALL.z1 - margin && y > F + margin && y < roofY(z) - ROOF_DEPTH - margin;
  const bayRoof = BAY.roofIn + ((BAY.roofOut - BAY.roofIn) * (x - BAY.x0)) / (BAY.x1 - BAY.x0);
  const inBay = x > HALL.x1 + margin && x < BAY.x1 - margin && z > BAY.z0 + margin && z < BAY.z1 - margin && y > FB + margin && y < bayRoof - 0.6 - margin;
  // through the east gable only where it opens into the bay
  const inOpening = Math.abs(x - HALL.x1) <= WALL_T / 2 + margin + 0.5 && z > EAST_OPENING.z0 + margin && z < EAST_OPENING.z1 - margin && y > FB + margin && y < EAST_OPENING.top - margin;
  return inHall || inBay || inOpening;
}

/** The solids inside the air: the loft, its rail and posts, the bents, the collars, the stair, the bench, the hearth. */
export function solids(): Solid[] {
  const out: Solid[] = [];
  out.push({ name: 'loft', min: [HALL.x0, LOFT - DECK - 0.6, HALL.z0], max: [LOFT_X, LOFT, HALL.z1] });
  out.push({ name: 'rail', min: [LOFT_X - 0.25, LOFT, HALL.z0], max: [LOFT_X + 0.25, LOFT + RAIL_H, RAIL_Z1] });
  for (const z of loftPosts()) out.push({ name: `loft-post@${z}`, min: [LOFT_X - 0.3, F, z - 0.3], max: [LOFT_X + 0.3, LOFT, z + 0.3] });
  for (const x of BENTS) {
    for (const z of [HALL.z0 + POST_W / 2, HALL.z1 - POST_W / 2]) out.push({ name: `bent-post@${x},${z}`, min: [x - POST_W / 2, F, z - POST_W / 2], max: [x + POST_W / 2, EAVE, z + POST_W / 2] });
    out.push({ name: `collar@${x}`, min: [x - 0.4, COLLAR_Y - 0.5, HALL.z0], max: [x + 0.4, COLLAR_Y + 0.5, HALL.z1] });
  }
  // the stair: under its line (the camera never goes below it)
  out.push({ name: 'stair', min: [LOFT_X, F, STAIR.z0], max: [STAIR_X0 + STAIR.tread, LOFT + RAIL_H, STAIR.z1] });
  // the bench and what stands on it (the sign, the tool wall, the lamp)
  out.push({ name: 'bench', min: [-11, F, HALL.z0], max: [11, 7.5, 5.6] });
  // the hearth's breast and the rock face
  out.push({ name: 'hearth', min: [HEARTH.x - HEARTH.breast / 2, FB, ROCK_Z - 2], max: [HEARTH.x + HEARTH.breast / 2, BAY.roofIn, ROCK_Z + HEARTH.proud + 0.2] });
  return out;
}

/** The loft's posts, under its edge. */
export function loftPosts(): number[] {
  return [HALL.z0 + 1.4, 9.5, 21, 32];
}

/** Is the point clear: in the air and outside every solid? */
export function clear(p: V3, margin = 0.3): boolean {
  if (!inAir(p, margin)) return false;
  for (const s of solids()) {
    if (p[0] > s.min[0] - margin && p[0] < s.max[0] + margin && p[1] > s.min[1] - margin && p[1] < s.max[1] + margin && p[2] > s.min[2] - margin && p[2] < s.max[2] + margin) return false;
  }
  return true;
}

/** What the bench's own camera needs of the hall: its home stands about here (measured on the page, 1440×900). */
export const BENCH_CAMERA_ROOM: V3 = [0, 21, 33];
