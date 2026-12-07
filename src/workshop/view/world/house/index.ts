/**
 * The house (WD1): the building round the bench, built from layout.ts's numbers with the world's kit, furnished by
 * id with whatever `ThingOf` it is given (builder-13's things, or the stand-in boxes), its glass handed to the sky
 * (`setGlass(outside)`), lit from the sky's state (`light`). Two steps, so the building can be made and tested in
 * Node and drawn on any stage: `buildHouse` makes the kit pieces; `mountHouse` realises them on a stage.
 */
import { Color, Group, type Material, type Mesh, type Object3D } from 'three';
import type { House, Outside, PaneSpec, Pose, SkyState, SoundScene, Thing, ThingOf, V3, ViewId } from '../contract.ts';
import type { Piece } from '../../kit/types.ts';
import { floorsPiece, framePiece, gableRoofPiece, leanToPiece, wallsPiece, type BoardWallOptions, type FrameOptions } from '../kit/house.ts';
import { doorPiece, dormerRoofPiece, dropCordPiece, gableFramePiece, gableGlassPiece, glassPiece, railPiece, roundSurroundPiece, shelvesPiece, skylightFramePiece, stairPiece, stepsPiece, windowFramesPiece, type FrameSpec } from '../kit/house-parts.ts';
import { GRATE_Y, firePiece, fireplace, flameMesh, hearthPiece, rockFacePiece, type HearthOptions } from '../kit/house-hearth.ts';
import { lightPoolMesh } from '../kit/house-light.ts';
import { flameMaterial, lightPoolMaterial } from '../materials/house.ts';
import {
  BAY, BENTS, COLLAR_Y, DECK, DOOR, DORMER, EAST_OPENING, EAVE, EYE, F, FB, GABLE, HALL, HEARTH, LOFT, LOFT_X, OPENINGS, PITCH, POST_W, RAIL_H, RAIL_Z1,
  RIDGE, RIDGE_Z, ROCK_Z, ROUND, SERVICE, SKYLIGHT, STAIR, STEP, dormerY, loftPosts, panes, roofY, type Opening,
} from './layout.ts';
import { POSES } from './views.ts';
import { AREA_FLOOR, GLOW, PLACEMENTS, POOL, VIEW_LIGHTS, lampId, resolvePlacements, type Placement } from './furnish.ts';
import { HouseLights, fireFlicker, lampLevel, type LampSpec, type SkySpec } from './light.ts';
import { mergeStatic } from '../kit/house-merge.ts';
import { houseLinear } from '../palette/house.ts';

/**
 * The fire's strengths: its light (out in front of the opening; it leads the bay at night, the lamps there kept low),
 * how far that reaches, the flames' gain (over 1: their hot middles bloom), the glow on the firebox's back.
 */
const FIRE = { light: 220, reach: 40, flame: 3.2, glow: 0.9 } as const;

/**
 * The windows the sky's light comes in by, as sources a view may light (house/furnish.ts VIEW_LIGHTS): the skylight's
 * soft cool fill falling on the daybed and the boards round the glass, a little of it kept at night (so the roof's
 * timbers read round the glass: the second review of WD1); the round window's cool light on
 * the Vibe Corner's floor and the piano's top, a little of it kept at night (blue against the lamps' amber).
 */
const SKYLIGHT_MID = (SKYLIGHT.z0 + SKYLIGHT.z1) / 2;
const SKIES: readonly SkySpec[] = [
  { id: 'sky@loft', at: [(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, roofY(SKYLIGHT_MID) - 8, SKYLIGHT_MID], intensity: 70, distance: 30, night: 0.2 },
  { id: 'window@vibe', at: [ROUND.x, ROUND.y - 0.4, HALL.z1 - 2.2], intensity: 40, distance: 24, night: 0.3 },
];

export { POSES, poseFor, fovFor, LEAN, APPROACH, HUB } from './views.ts';
export { travel, smoother } from './travel.ts';
export { standInSky, createStandInOutside, standInThing } from './stand-in.ts';

/** What `buildHouse` makes: every piece, where it goes, and what the lights need. */
export interface HouseBuild {
  /** the building: walls, frame, roof, floors, joinery, rock, hearth (placed as built) */
  architecture: Piece[];
  /** one piece per glazed opening, with its pane */
  glass: Array<{ pane: PaneSpec; piece: Piece }>;
  /** the fire: the grate, logs and embers (at `floor`), its flames (each at its own spot), where its light stands, where the firebox's back glows */
  fire: { logs: Piece; floor: V3; flames: Array<{ seed: number; h: number; w: number; at: V3; phase: number }>; light: V3; glow: V3 };
  /** the things, by placement */
  things: Array<{ placement: Placement; thing: Thing; piece: Piece }>;
  /** the lamps the glowing things give */
  lamps: LampSpec[];
  panes: PaneSpec[];
  triangles: number;
}

/** A wall opening as a frame for its wall's line. */
function frameOf(o: Opening): FrameSpec {
  const sides: Record<Opening['wall'], [FrameSpec['side'], number]> = {
    north: ['north', HALL.z0],
    south: ['south', HALL.z1],
    west: ['west', HALL.x0],
    east: ['east', HALL.x1],
    bayEast: ['east', BAY.x1],
    baySouth: ['south', BAY.z1],
  };
  const [side, line] = sides[o.wall];
  return { side, line, u0: o.a0, u1: o.a1, y0: o.y0, y1: o.y1, cols: o.cols, rows: o.rows, ...(o.sill ? { sill: true } : {}) };
}

/** Half the round window's square of timber (the wall is cut to it; it fits under the dormer's gable). */
const ROUND_SQUARE = ROUND.r + 0.6;

const holesOn = (wall: Opening['wall']) => OPENINGS.filter((o) => o.wall === wall).map((o) => ({ u0: o.a0, u1: o.a1, y0: o.y0, y1: o.y1 }));

export function buildHouse(thingOf: ThingOf): HouseBuild {
  const architecture: Piece[] = [];
  const bayRoof = (x: number): number => BAY.roofIn + ((BAY.roofOut - BAY.roofIn) * (x - BAY.x0)) / (BAY.x1 - BAY.x0);

  // ---- the walls: boarded, cut for their openings
  const walls: BoardWallOptions[] = [
    // north: the service wall (the bench's own) fills the middle low down
    { side: 'north', line: HALL.z0, from: HALL.x0, to: HALL.x1, base: F, top: () => EAVE + 0.4, seed: 801, holes: [{ u0: SERVICE.x0, u1: SERVICE.x1, y0: F - 1, y1: SERVICE.top, lined: false }, ...holesOn('north')] },
    // south: up to the eave, and over the loft's west end up into the dormer's gable, round the round window's square
    {
      side: 'south', line: HALL.z1, from: HALL.x0, to: HALL.x1, base: F, seed: 802,
      top: (x) => (x > DORMER.x0 - 0.4 && x < DORMER.x1 + 0.4 ? Math.max(EAVE, dormerY(x)) + 0.4 : EAVE + 0.4),
      holes: [...holesOn('south'), { u0: ROUND.x - ROUND_SQUARE, u1: ROUND.x + ROUND_SQUARE, y0: ROUND.y - ROUND_SQUARE, y1: ROUND.y + ROUND_SQUARE, lined: false }],
    },
    // the west gable, up to the roof; the door (solid timber above: the up-canyon weather comes from there)
    {
      side: 'west', line: HALL.x0, from: HALL.z0, to: HALL.z1, base: F, top: (z) => roofY(z) + 0.3, seed: 803,
      holes: [...holesOn('west'), { u0: DOOR.a0, u1: DOOR.a1, y0: F - 1, y1: DOOR.y1, lined: false }],
    },
    // the east gable: boarded up to the gable glass, open into the bay
    { side: 'east', line: HALL.x1, from: HALL.z0, to: HALL.z1, base: F, top: () => GABLE.y0, seed: 804, holes: [{ u0: EAST_OPENING.z0, u1: EAST_OPENING.z1, y0: FB - 1, y1: EAST_OPENING.top, lined: false }] },
    // the bay's glass walls: a low sill below, a header above
    { side: 'east', line: BAY.x1, from: BAY.z0, to: BAY.z1, base: FB, top: () => BAY.roofOut + 0.3, seed: 805, holes: holesOn('bayEast') },
    { side: 'south', line: BAY.z1, from: BAY.x0, to: BAY.x1, base: FB, top: (x) => bayRoof(x) + 0.3, seed: 806, holes: holesOn('baySouth') },
  ];
  architecture.push(wallsPiece('house-walls', walls));
  // the east gable's header over the bay opening, between the opening and the gable glass
  // (part of the east wall above; nothing to add)

  // ---- the frame: the two bents, corner posts, wall plates, the loft's edge and posts, the service wall's head
  const posts: FrameOptions['posts'][number][] = [];
  const members: FrameOptions['members'][number][] = [];
  for (const x of BENTS) {
    for (const z of [HALL.z0 + POST_W / 2, HALL.z1 - POST_W / 2]) posts.push({ at: [x, z], y0: F, y1: EAVE + 0.3 });
    // principal rafters on the bent, from the eave to the ridge
    for (const s of [-1, 1] as const) {
      const ze = s < 0 ? HALL.z0 + 0.3 : HALL.z1 - 0.3;
      members.push({ a: [x, EAVE - 0.4, ze], c: [x, RIDGE - 1.2, RIDGE_Z], w: 0.7, d: 1.3 });
      // a knee brace from the post to the rafter
      members.push({ a: [x, EAVE - 4.2, ze - s * 0.3], c: [x, EAVE + 1.5, ze - s * 3.4], w: 0.5, d: 0.6 });
    }
    // the collar tie, across between the rafters
    const half = (HALL.z1 - HALL.z0) / 2;
    const dz = half - (COLLAR_Y - EAVE) / Math.tan((PITCH * Math.PI) / 180);
    members.push({ a: [x, COLLAR_Y, RIDGE_Z - dz + 0.4], c: [x, COLLAR_Y, RIDGE_Z + dz - 0.4], w: 0.7, d: 1.1 });
    // a king post from the collar to the ridge
    members.push({ a: [x, COLLAR_Y + 0.5, RIDGE_Z], c: [x, RIDGE - 1.4, RIDGE_Z], w: 0.6, d: 0.6 });
  }
  for (const [x, z] of [[HALL.x0 + 0.45, HALL.z0 + 0.45], [HALL.x0 + 0.45, HALL.z1 - 0.45], [HALL.x1 - 0.45, HALL.z0 + 0.45], [HALL.x1 - 0.45, HALL.z1 - 0.45]] as const) posts.push({ at: [x, z], y0: F, y1: EAVE + 0.3 });
  // posts either side of the bay's opening, and at the bay's glass corners
  for (const z of [EAST_OPENING.z0 - 0.3, EAST_OPENING.z1 + 0.3]) posts.push({ at: [HALL.x1 - 0.2, z], y0: F, y1: GABLE.y0, w: 0.8 });
  posts.push({ at: [BAY.x1 - 0.3, BAY.z1 - 0.3], y0: FB, y1: BAY.roofOut, w: 0.7 });
  posts.push({ at: [BAY.x1 - 0.3, BAY.z0 + 0.6], y0: FB, y1: BAY.roofOut, w: 0.7 });
  // the bay opening's head beam
  members.push({ a: [HALL.x1 - 0.2, EAST_OPENING.top + 0.4, EAST_OPENING.z0 - 0.6], c: [HALL.x1 - 0.2, EAST_OPENING.top + 0.4, EAST_OPENING.z1 + 0.6], w: 0.9, d: 0.8 });
  // wall plates along the eaves
  members.push({ a: [HALL.x0, EAVE - 0.3, HALL.z0 + 0.35], c: [HALL.x1, EAVE - 0.3, HALL.z0 + 0.35], w: 0.8, d: 0.7 });
  // the south plate stops either side of the dormer (its round window comes up through the eave's line)
  members.push({ a: [HALL.x0, EAVE - 0.3, HALL.z1 - 0.35], c: [DORMER.x0, EAVE - 0.3, HALL.z1 - 0.35], w: 0.8, d: 0.7 });
  members.push({ a: [DORMER.x1, EAVE - 0.3, HALL.z1 - 0.35], c: [HALL.x1, EAVE - 0.3, HALL.z1 - 0.35], w: 0.8, d: 0.7 });
  // the service wall's head over the bench, and its posts are the bents'
  members.push({ a: [SERVICE.x0 - 0.4, SERVICE.top + 0.25, HALL.z0 + 0.3], c: [SERVICE.x1 + 0.4, SERVICE.top + 0.25, HALL.z0 + 0.3], w: 0.7, d: 0.6 });
  // the loft: its edge beam on the bent and the posts, the posts
  members.push({ a: [LOFT_X - 0.45, LOFT - DECK - 0.5, HALL.z0], c: [LOFT_X - 0.45, LOFT - DECK - 0.5, HALL.z1], w: 0.9, d: 1.0 });
  for (const z of loftPosts()) posts.push({ at: [LOFT_X - 0.45, z], y0: F, y1: LOFT - DECK - 1.0, w: 0.7 });
  // the loft's joists, across from the west wall to the edge beam
  for (let z = HALL.z0 + 1.6; z < HALL.z1 - 0.5; z += 2.2) members.push({ a: [HALL.x0, LOFT - DECK - 0.35, z], c: [LOFT_X - 0.9, LOFT - DECK - 0.35, z], w: 0.4, d: 0.7 });
  architecture.push(framePiece('house-frame', { posts, members, seed: 811 }));

  // ---- the roof, and the bay's lean-to
  architecture.push(gableRoofPiece({ x0: HALL.x0 - 0.4, x1: HALL.x1 + 0.4, z0: HALL.z0, z1: HALL.z1, eave: EAVE, pitch: PITCH, every: 4.2, hole: SKYLIGHT, notch: { xc: DORMER.xc, half: DORMER.half, zBack: DORMER.zBack, zFront: DORMER.zFront }, seed: 821 }));
  architecture.push(dormerRoofPiece({ xc: DORMER.xc, half: DORMER.half, eave: EAVE, ridge: DORMER.ridge, pitch: DORMER.pitch, zBack: DORMER.zBack, zFront: DORMER.zFront, seed: 823 }));
  architecture.push(leanToPiece({ x0: BAY.x0, x1: BAY.x1, z0: BAY.z0, z1: BAY.z1, y0: BAY.roofIn, y1: BAY.roofOut, every: 3.1, seed: 822 }));

  // ---- floors: the hall, the loft's deck (its edge showing), the bay three steps down
  architecture.push(
    floorsPiece('house-floors', [
      { x0: HALL.x0, x1: HALL.x1, z0: HALL.z0, z1: HALL.z1, y: F, seed: 831 },
      { x0: HALL.x0, x1: LOFT_X, z0: HALL.z0, z1: HALL.z1, y: LOFT, seed: 832, thick: 0.16, tones: ['loft-deck', 'pine-floor', 'loft-deck'] },
      { x0: BAY.x0, x1: BAY.x1, z0: BAY.z0, z1: BAY.z1, y: FB, seed: 833, run: 'z' },
    ], [{ min: [LOFT_X - 0.95, LOFT - DECK, HALL.z0], max: [LOFT_X + 0.05, LOFT, HALL.z1], run: 'z', seed: 701 }]),
  );
  architecture.push(stepsPiece({ x: HALL.x1, z0: EAST_OPENING.z0 + 0.1, z1: EAST_OPENING.z1 - 0.1, y: F, n: 2, rise: STEP, tread: 1.0, seed: 834 }));

  // ---- the joinery: the windows' frames, the gable's glazing, the round window, the skylight, the stair, the rail, the shelves, the door
  architecture.push(windowFramesPiece(OPENINGS.map(frameOf)));
  architecture.push(gableFramePiece({ x: HALL.x1, z0: GABLE.z0, z1: GABLE.z1, y0: GABLE.y0, roofY: (z) => roofY(z), cols: 8, transoms: [GABLE.y0 + 7.5, GABLE.y0 + 15], seed: 841 }));
  architecture.push(roundSurroundPiece({ at: [ROUND.x, ROUND.y, HALL.z1], inward: 'north', r: ROUND.r, margin: ROUND_SQUARE - ROUND.r, seed: 842 }));
  architecture.push(skylightFramePiece({ ...SKYLIGHT, roofY: (z) => roofY(z), seed: 843 }));
  architecture.push(stairPiece({ xTop: LOFT_X, z0: STAIR.z0, z1: STAIR.z1, y0: F, y1: LOFT, risers: STAIR.risers, tread: STAIR.tread, seed: 844 }));
  architecture.push(railPiece({ x: LOFT_X - 0.2, z0: HALL.z0 + 0.5, z1: RAIL_Z1, y: LOFT, h: RAIL_H, seed: 845 }));
  architecture.push(
    shelvesPiece('house-shelves', [
      { x0: HALL.x0 + 0.4, x1: -22.4, z: HALL.z0 + 0.05, y0: F, y1: F + 8, depth: 1.3, shelves: 4, seed: 851 },
      { x0: -16.6, x1: LOFT_X - 1.2, z: HALL.z0 + 0.05, y0: F, y1: F + 8, depth: 1.3, shelves: 4, seed: 852 },
    ]),
  );
  architecture.push(doorPiece({ x: HALL.x0 - 0.3, z0: DOOR.a0, z1: DOOR.a1, floor: F, top: DOOR.y1, seed: 891 }));

  // ---- the rock and the hearth in it
  // (the rock and the breast stop under the lean-to's boards: nothing of them shows on the roof through the glass)
  architecture.push(rockFacePiece({ x0: BAY.x0 + 0.6, x1: BAY.x1 + 2, face: ROCK_Z, y0: FB, y1: BAY.roofOut - 1.4, bulge: 0.9, seed: 861, gap: [HEARTH.x - HEARTH.breast / 2 - 0.2, HEARTH.x + HEARTH.breast / 2 + 0.2], ceiling: bayRoof }));
  // and its west end, carried into the hall's wall so no gap shows between them when one looks round from the steps
  architecture.push(rockFacePiece({ x0: BAY.x0 - 0.4, x1: BAY.x0 + 1.6, face: ROCK_Z, y0: FB, y1: BAY.roofOut - 1.4, bulge: 0.9, seed: 864, name: 'house-rock-west', ceiling: bayRoof }));
  const hearth: HearthOptions = { x: HEARTH.x, face: ROCK_Z, floor: FB, w: HEARTH.w, h: HEARTH.h, breast: HEARTH.breast, proud: HEARTH.proud, top: HEARTH.top, ceiling: bayRoof, slab: HEARTH.slab, seed: 862 };
  architecture.push(hearthPiece(hearth));
  const fp = fireplace(hearth);
  const on = (dx: number, dy: number, dz: number): V3 => [fp.floor[0] + dx, fp.floor[1] + GRATE_Y + dy, fp.floor[2] + dz];
  const fire: HouseBuild['fire'] = {
    logs: firePiece(871),
    floor: fp.floor,
    light: fp.light,
    glow: fp.glow,
    // the flames on the logs: one tall in the middle, two either side, two small (one in front, one at the back)
    flames: [
      { seed: 881, h: 2.1, w: 1.15, at: on(0.05, 0.55, -0.1), phase: 0 },
      { seed: 882, h: 1.7, w: 0.95, at: on(-0.75, 0.45, 0.1), phase: 1.7 },
      { seed: 883, h: 1.5, w: 0.85, at: on(0.8, 0.45, -0.25), phase: 3.1 },
      { seed: 884, h: 1.0, w: 0.7, at: on(-0.15, 0.4, 0.42), phase: 4.6 },
      { seed: 885, h: 1.25, w: 0.6, at: on(0.45, 0.7, -0.62), phase: 5.9 },
    ],
  };

  // ---- the glass: one piece per pane, its material the sky's
  const ps = panes();
  const glass = ps.map((pane) => {
    if (pane.id === 'east-gable') return { pane, piece: gableGlassPiece({ x: HALL.x1, z0: GABLE.z0, z1: GABLE.z1, y0: GABLE.y0, roofY: (z) => roofY(z), id: pane.id }) };
    return { pane, piece: glassPiece(pane.id, pane.centre, pane.normal, pane.along, pane.width, pane.height, pane.kind === 'round' ? 'round' : 'rect') };
  });

  // ---- the things, and the lamps they give
  const things: HouseBuild['things'] = [];
  const lamps: LampSpec[] = [];
  // each thing where its true size puts it (backs to walls, things on their supports' tops)
  const made = PLACEMENTS.map((pl, i) => {
    const thing = thingOf(pl.id);
    return { pl, thing, piece: thing.build(pl.seed ?? i + 1) };
  });
  const where = resolvePlacements(PLACEMENTS, (pl) => made[PLACEMENTS.indexOf(pl)]!.thing.size);
  for (const [i, { pl, thing, piece: p }] of made.entries()) {
    const at = where[i]!;
    const placement: Placement = { ...pl, at };
    things.push({ placement, thing, piece: p });
    if (thing.glow) {
      // the glow is in the thing's own space (front +z): turned by its yaw
      const yaw = (pl.yaw * Math.PI) / 180;
      const g = thing.glow.at;
      const spec = GLOW[pl.id] ?? { intensity: 30, distance: 16 };
      // (lifted where the lamp's own body is too near its bulb, so the light does not burn it out)
      const lat: V3 = [at[0] + g[0] * Math.cos(yaw) + g[2] * Math.sin(yaw), at[1] + g[1] + (spec.lift ?? 0), at[2] - g[0] * Math.sin(yaw) + g[2] * Math.cos(yaw)];
      // its painted pool lies on its area's floor under it, just above the rugs
      const pool = { at: [lat[0], AREA_FLOOR[pl.area] + 0.24, lat[2]] as V3, radius: POOL[pl.id] ?? 3 };
      lamps.push({ id: lampId(pl), at: lat, intensity: spec.intensity, distance: Math.max(spec.distance, thing.glow.reach), colour: 'lamp-warm', light: thing.glow.colour, day: pl.area === 'vibe' ? 0.25 : 0, pool });
    }
  }

  // the long drops the hall's globes hang by, from their cups up to the roof's boarding
  const drops = things.flatMap((t) => (t.placement.hang !== undefined && t.placement.drop !== undefined ? [{ x: t.placement.at[0], z: t.placement.at[2], y0: t.placement.hang, y1: t.placement.drop }] : []));
  if (drops.length) architecture.push(dropCordPiece(drops));

  const triangles = [...architecture, ...glass.map((g) => g.piece), fire.logs, ...things.map((t) => t.piece)].reduce((n, p) => n + p.triangles, 0);
  return { architecture, glass, fire, things, lamps, panes: ps, triangles };
}


/**
 * What the world's sound hears the house by: every glazed opening the sky is given (the skylight and the round window
 * among them), and the fire's place: in the firebox, over the grate, among the flames.
 */
export function soundScene(build: Pick<HouseBuild, 'panes' | 'fire'>): SoundScene {
  const f = build.fire.floor;
  return { panes: build.panes, hearth: [f[0], f[1] + GRATE_Y + 0.8, f[2]] };
}

/** What realises a piece on a stage (a station's `ctx.realize`). */
export type Realize = (p: Piece, o?: { castShadow?: boolean }) => Object3D;

/** How the things are drawn: their own realise (with the things' materials, `thingMaterials`), and their lamps' glow. */
export interface ThingDrawing {
  realize: Realize;
  /** 0 lamps off, 1 on: shades, globes and flames glow by it (`ThingMaterials.setLit`) */
  setLit?(level: number): void;
}

/** A house on a stage: the contract's House, plus what the page drives. */
export interface MountedHouse extends House {
  /** Give every pane the sky's glass. */
  setGlass(outside: Pick<Outside, 'glass'>): void;
  /** How much of the house's own light is wanted (1 in its views, 0 in the bench's), for this frame on. */
  setShare(w: number): void;
  /** Which views' lights are wanted: travelling from `a` to `b` at progress k; at rest a = b. */
  setViews(a: ViewId, b: ViewId, k: number): void;
  /** The house's lights (for the page's look and its tests). */
  readonly lights: HouseLights;
  /** What the world's sound hears the house by (contract.ts SoundScene): every pane, and the fire's place. */
  readonly sound: SoundScene;
  readonly stats: { triangles: number; pieces: number; things: number; lamps: number; standIn: boolean; draws: { before: number; after: number } };
}

/**
 * How the house spends the frame (each on by default; the page's switches turn them off to measure what each buys):
 * the sun's shadow drawn only when the sun moves, a fixed few real lights chosen per view, still geometry merged by
 * material within each area.
 */
export interface HouseSpeed {
  shadow: 'static' | 'live';
  lights: 'views' | 'all';
  merge: boolean;
}

export function mountHouse(build: HouseBuild, realize: Realize, o: { reducedMotion: boolean; standInThings: boolean; things?: ThingDrawing; speed?: Partial<HouseSpeed> }): MountedHouse {
  const speed: HouseSpeed = { shadow: 'static', lights: 'views', merge: true, ...o.speed };
  const drawThing = o.things?.realize ?? realize;
  const object = new Group();
  object.name = 'house';
  // what never moves, by area: the building, and the things of each part of the house (culled each as one)
  const area = (name: string): Group => {
    const g = new Group();
    g.name = `house-static:${name}`;
    object.add(g);
    return g;
  };
  const building = area('building');
  const areas: Record<Placement['area'], Group> = { hall: area('hall'), vibe: area('vibe'), loft: area('loft'), relax: area('relax') };
  for (const p of build.architecture) building.add(realize(p, { castShadow: true }));
  const glassMeshes: Array<{ pane: PaneSpec; meshes: Mesh[] }> = [];
  for (const g of build.glass) {
    const obj = realize(g.piece, { castShadow: false });
    const meshes: Mesh[] = [];
    obj.traverse((x) => {
      if ((x as Mesh).isMesh && !x.userData['shadowProxy']) meshes.push(x as Mesh);
    });
    glassMeshes.push({ pane: g.pane, meshes });
    object.add(obj);
  }
  const logs = realize(build.fire.logs, { castShadow: true });
  logs.position.set(...build.fire.floor);
  areas.relax.add(logs);
  // the flames, one material for all (its gain breathes with the fire), and the glow on the firebox's back
  const flameMat = flameMaterial();
  const flames = build.fire.flames.map((f) => {
    const obj = flameMesh(flameMat, f.seed, f.h, f.w);
    obj.position.set(...f.at);
    object.add(obj);
    return { obj, phase: f.phase };
  });
  const glowMat = lightPoolMaterial();
  const glow = lightPoolMesh(glowMat, 2.6, 7);
  glow.position.set(...build.fire.glow);
  // (the pool stands up against the firebox's back, facing the room)
  glow.rotation.x = Math.PI / 2;
  glow.scale.set(1, 1, 0.75);
  object.add(glow);
  const glowColour = new Color(...houseLinear('fire-light'));
  const moon = moonPatch(build);
  object.add(moon.mesh);
  for (const t of build.things) {
    const obj = drawThing(t.piece, { castShadow: true });
    obj.position.set(...t.placement.at);
    obj.rotation.y = (t.placement.yaw * Math.PI) / 180;
    obj.name = `thing:${t.placement.id}`;
    areas[t.placement.area].add(obj);
  }
  const draws = { before: 0, after: 0 };
  for (const g of [building, ...Object.values(areas)]) {
    if (speed.merge) {
      const r = mergeStatic(g);
      draws.before += r.before;
      draws.after += r.after;
    } else {
      g.traverse((x) => {
        if ((x as Mesh).isMesh) draws.before++;
      });
      draws.after = draws.before;
    }
  }

  const lights = new HouseLights({
    centre: [(HALL.x0 + BAY.x1) / 2, (F + RIDGE) / 2, RIDGE_Z],
    reach: 52,
    lamps: build.lamps,
    fire: { at: build.fire.light, intensity: FIRE.light, distance: FIRE.reach },
    skies: SKIES,
    reducedMotion: o.reducedMotion,
    views: speed.lights === 'views' ? VIEW_LIGHTS : null,
    shadow: speed.shadow,
  });
  object.add(lights.root);

  let t = 0;
  let share = 1;
  // the lamps' level, eased: the light at each glow and the things' lit shades follow the same value
  let lit = -1;
  const views: Record<ViewId, Pose> = { ...POSES };
  return {
    object,
    panes: build.panes,
    sound: soundScene(build),
    views,
    eye: EYE,
    lights,
    stats: { triangles: build.triangles, pieces: build.architecture.length + build.glass.length + build.things.length, things: build.things.length, lamps: build.lamps.length, standIn: o.standInThings, draws },
    setViews(a, b, k) {
      lights.setViews(a, b, k);
    },
    setGlass(outside) {
      for (const g of glassMeshes) {
        const m: Material = outside.glass(g.pane);
        for (const mesh of g.meshes) {
          mesh.material = m;
          mesh.castShadow = false;
          mesh.renderOrder = 2;
        }
      }
    },
    setShare(w) {
      share = Math.min(1, Math.max(0, w));
    },
    light(sky: SkyState, dt: number) {
      t += dt;
      const target = lampLevel(sky.dark);
      lit = lit < 0 ? target : lit + (target - lit) * (1 - Math.exp(-2.5 * Math.min(0.1, dt)));
      lights.apply(sky, t, share, lit, dt);
      // (the shades glow whenever their lights are on, a lamp left on by day included)
      o.things?.setLit?.(lights.shades);
      // the flames: each licks up and falls on its own phase, leans, and turns slowly (so their cards never line up);
      // all of them as bright as the fire's breath. Under reduced motion they stand still and glow steadily.
      const breath = fireFlicker(t, o.reducedMotion);
      flameMat.color.setScalar(FIRE.flame * breath);
      for (const f of flames) {
        const k = o.reducedMotion ? 1 : 0.86 + 0.13 * Math.sin(t * 4.1 + f.phase) + 0.07 * Math.sin(t * 9.3 + f.phase * 2.1) + 0.04 * Math.sin(t * 15.7 + f.phase * 0.7);
        const sway = o.reducedMotion ? 0 : 0.07 * Math.sin(t * 1.9 + f.phase) + 0.03 * Math.sin(t * 4.7 + f.phase * 1.3);
        f.obj.scale.set(1 - (k - 1) * 0.5, k, 1 - (k - 1) * 0.5);
        f.obj.rotation.set(0, o.reducedMotion ? f.phase : f.phase + t * 0.35, sway, 'YXZ');
      }
      glowMat.color.copy(glowColour).multiplyScalar(FIRE.glow * breath);
      moon.update(sky, share);
    },
  };
}

/** How bright the moon's patch is at full (the moon's own strength is at most about 0.35). */
const MOON_PATCH = 0.42;
/** How far the patch leans with the moon (0: straight down). */
const LEAN_TO_MOON = 0.35;

/**
 * The moonlit sky through the skylight (the loft by night: "a bed under a window, not a window in the dark"): a faint
 * cool patch of the glass's square on the daybed and the boards round it, when the moon is up and the sky clear
 * enough to show it (the sky's moon strength says both), brighter when the moon is on the glass's side. It falls
 * mostly straight down from the glass and leans a little away from the moon (the moon itself stands too low here
 * ever to throw the square onto the bed). Painted, like the lamps' pools: it adds to what is under it and writes no
 * depth. Fades with the house's share (none in the bench's view).
 */
function moonPatch(build: HouseBuild): { mesh: Mesh; update(sky: SkyState, share: number): void } {
  const mat = lightPoolMaterial();
  const mesh = lightPoolMesh(mat, 1, 31);
  mesh.name = 'house-moon-patch';
  mesh.visible = false;
  const bed = build.things.find((t) => t.placement.id === 'daybed');
  // the bed's top (its mattress, where the cushion lies) and its footprint, turned with it
  const bedTop = bed ? bed.placement.at[1] + bed.thing.size[1] * 0.6 + 0.04 : 0;
  const turned = bed ? Math.abs(Math.sin((bed.placement.yaw * Math.PI) / 180)) > 0.7 : false;
  const half = bed ? (turned ? [bed.thing.size[2] / 2, bed.thing.size[0] / 2] : [bed.thing.size[0] / 2, bed.thing.size[2] / 2]) : [0, 0];
  const onBed = (x: number, z: number): boolean => !!bed && Math.abs(x - bed.placement.at[0]) < half[0]! && Math.abs(z - bed.placement.at[2]) < half[1]!;
  const corners: V3[] = [];
  for (const x of [SKYLIGHT.x0, SKYLIGHT.x1]) for (const z of [SKYLIGHT.z0, SKYLIGHT.z1]) corners.push([x, roofY(z), z]);
  const mid: V3 = [(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, roofY((SKYLIGHT.z0 + SKYLIGHT.z1) / 2), (SKYLIGHT.z0 + SKYLIGHT.z1) / 2];
  // the slope's outward normal (the skylight is in the south slope: up and south)
  const pitch = (PITCH * Math.PI) / 180;
  const normal: V3 = [0, Math.cos(pitch), Math.sin(pitch)];
  return {
    mesh,
    update(sky, share) {
      const m = sky.moon.dir;
      const day = Math.min(1, Math.max(0, (sky.ambient.strength - 0.06) / 0.94));
      const through = Math.min(1, Math.max(0, m[0] * normal[0] + m[1] * normal[1] + m[2] * normal[2]));
      const k = sky.moon.strength * (1 - day) * share * MOON_PATCH * (0.45 + 0.55 * through) * Math.min(1, Math.max(0, m[1] * 6));
      if (k < 0.002) {
        mesh.visible = false;
        return;
      }
      // the way the light falls: mostly down, leaning a little away from the moon
      const lx = m[0] * LEAN_TO_MOON, lz = m[2] * LEAN_TO_MOON;
      const ll = Math.hypot(lx, 1, lz);
      const d: V3 = [lx / ll, 1 / ll, lz / ll];
      // where the glass's middle falls: on the bed if it lands there, else on the loft's boards
      const land = (p: V3, y: number): [number, number] => {
        const t = (p[1] - y) / d[1];
        return [p[0] - d[0] * t, p[2] - d[2] * t];
      };
      let y = bedTop;
      let [cx, cz] = land(mid, y);
      if (!onBed(cx, cz)) {
        y = LOFT + 0.05;
        [cx, cz] = land(mid, y);
      }
      // only on the loft (not out over the rail into the hall)
      if (cx > LOFT_X - 0.6 || cx < HALL.x0 + 0.3 || cz < HALL.z0 + 0.3 || cz > HALL.z1 - 0.3) {
        mesh.visible = false;
        return;
      }
      // its size: the glass's square thrown onto that height (an ellipse round it; the pool's edge is soft anyway)
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const c of corners) {
        const [x, z] = land(c, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
      mesh.position.set(cx, y, cz);
      mesh.scale.set(Math.max(0.5, (x1 - x0) * 0.55), 1, Math.max(0.5, (z1 - z0) * 0.55));
      mat.color.fromArray(sky.moon.colour).multiplyScalar(k);
      mesh.visible = true;
    },
  };
}

export { BAY_GLASS, OPENINGS, panes, solids, clear, inAir } from './layout.ts';
