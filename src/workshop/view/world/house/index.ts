/**
 * The house (WD1): the building round the bench, built from layout.ts's numbers with the world's kit, furnished by
 * id with whatever `ThingOf` it is given (builder-13's things, or the stand-in boxes), its glass handed to the sky
 * (`setGlass(outside)`), lit from the sky's state (`light`). Two steps, so the building can be made and tested in
 * Node and drawn on any stage: `buildHouse` makes the kit pieces; `mountHouse` realises them on a stage.
 */
import { Group, type BufferGeometry, type Material, type Mesh, type Object3D } from 'three';
import type { House, Outside, PaneSpec, Pose, SkyState, Thing, ThingOf, V3, ViewId } from '../contract.ts';
import type { Piece } from '../../kit/types.ts';
import { floorsPiece, framePiece, gableRoofPiece, leanToPiece, member, coat, wallsPiece, type BoardWallOptions, type FrameOptions } from '../kit/house.ts';
import { gableFramePiece, gableGlassPiece, glassPiece, railPiece, roundSurroundPiece, shelvesPiece, skylightFramePiece, stairPiece, stepsPiece, windowFramesPiece, type FrameSpec } from '../kit/house-parts.ts';
import { fireplace, flamePiece, hearthPiece, logsPiece, rockFacePiece, type HearthOptions } from '../kit/house-hearth.ts';
import { piece, part, mergeGeometries } from '../../kit/compose.ts';
import { box } from '../kit/house.ts';
import { rng } from '../../kit/rng.ts';
import { grain } from '../../kit/space.ts';
import {
  BAY, BENTS, COLLAR_Y, DECK, DOOR, EAST_OPENING, EAVE, EYE, F, FB, GABLE, HALL, HEARTH, LOFT, LOFT_X, OPENINGS, PITCH, POST_W, RAIL_H, RAIL_Z1,
  RIDGE, RIDGE_Z, ROCK_Z, ROUND, SERVICE, SKYLIGHT, STAIR, STEP, loftPosts, panes, roofY, type Opening,
} from './layout.ts';
import { POSES } from './views.ts';
import { AREA_FLOOR, GLOW, PLACEMENTS, POOL, VIEW_LIGHTS, lampId, resolvePlacements, type Placement } from './furnish.ts';
import { HouseLights, lampLevel, type LampSpec } from './light.ts';
import { mergeStatic } from '../kit/house-merge.ts';

export { POSES, poseFor, fovFor, LEAN, APPROACH, HUB } from './views.ts';
export { travel, smoother } from './travel.ts';
export { standInSky, createStandInOutside, standInThing } from './stand-in.ts';

/** What `buildHouse` makes: every piece, where it goes, and what the lights need. */
export interface HouseBuild {
  /** the building: walls, frame, roof, floors, joinery, rock, hearth (placed as built) */
  architecture: Piece[];
  /** one piece per glazed opening, with its pane */
  glass: Array<{ pane: PaneSpec; piece: Piece }>;
  /** the fire: logs (at `floor`), flames (each at its own spot), and where its light is */
  fire: { logs: Piece; floor: V3; flames: Array<{ piece: Piece; at: V3; phase: number }>; light: V3 };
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

const holesOn = (wall: Opening['wall']) => OPENINGS.filter((o) => o.wall === wall).map((o) => ({ u0: o.a0, u1: o.a1, y0: o.y0, y1: o.y1 }));

export function buildHouse(thingOf: ThingOf): HouseBuild {
  const R = rng(701);
  const architecture: Piece[] = [];
  const bayRoof = (x: number): number => BAY.roofIn + ((BAY.roofOut - BAY.roofIn) * (x - BAY.x0)) / (BAY.x1 - BAY.x0);

  // ---- the walls: boarded, cut for their openings
  const walls: BoardWallOptions[] = [
    // north: the service wall (the bench's own) fills the middle low down
    { side: 'north', line: HALL.z0, from: HALL.x0, to: HALL.x1, base: F, top: () => EAVE + 0.4, seed: 801, holes: [{ u0: SERVICE.x0, u1: SERVICE.x1, y0: F - 1, y1: SERVICE.top, lined: false }, ...holesOn('north')] },
    { side: 'south', line: HALL.z1, from: HALL.x0, to: HALL.x1, base: F, top: () => EAVE + 0.4, seed: 802, holes: holesOn('south') },
    // the west gable, up to the roof; the door and the round window's square
    {
      side: 'west', line: HALL.x0, from: HALL.z0, to: HALL.z1, base: F, top: (z) => roofY(z) + 0.3, seed: 803,
      holes: [...holesOn('west'), { u0: DOOR.a0, u1: DOOR.a1, y0: F - 1, y1: DOOR.y1, lined: false }, { u0: ROUND.z - ROUND.r - 0.9, u1: ROUND.z + ROUND.r + 0.9, y0: ROUND.y - ROUND.r - 0.9, y1: ROUND.y + ROUND.r + 0.9, lined: false }],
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
  for (const z of [HALL.z0 + 0.35, HALL.z1 - 0.35]) members.push({ a: [HALL.x0, EAVE - 0.3, z], c: [HALL.x1, EAVE - 0.3, z], w: 0.8, d: 0.7 });
  // the service wall's head over the bench, and its posts are the bents'
  members.push({ a: [SERVICE.x0 - 0.4, SERVICE.top + 0.25, HALL.z0 + 0.3], c: [SERVICE.x1 + 0.4, SERVICE.top + 0.25, HALL.z0 + 0.3], w: 0.7, d: 0.6 });
  // the loft: its edge beam on the bent and the posts, the posts
  members.push({ a: [LOFT_X - 0.45, LOFT - DECK - 0.5, HALL.z0], c: [LOFT_X - 0.45, LOFT - DECK - 0.5, HALL.z1], w: 0.9, d: 1.0 });
  for (const z of loftPosts()) posts.push({ at: [LOFT_X - 0.45, z], y0: F, y1: LOFT - DECK - 1.0, w: 0.7 });
  // the loft's joists, across from the west wall to the edge beam
  for (let z = HALL.z0 + 1.6; z < HALL.z1 - 0.5; z += 2.2) members.push({ a: [HALL.x0, LOFT - DECK - 0.35, z], c: [LOFT_X - 0.9, LOFT - DECK - 0.35, z], w: 0.4, d: 0.7 });
  architecture.push(framePiece('house-frame', { posts, members, seed: 811 }));

  // ---- the roof, and the bay's lean-to
  architecture.push(gableRoofPiece({ x0: HALL.x0 - 0.4, x1: HALL.x1 + 0.4, z0: HALL.z0, z1: HALL.z1, eave: EAVE, pitch: PITCH, every: 4.2, hole: SKYLIGHT, seed: 821 }));
  architecture.push(leanToPiece({ x0: BAY.x0, x1: BAY.x1, z0: BAY.z0, z1: BAY.z1, y0: BAY.roofIn, y1: BAY.roofOut, every: 3.1, seed: 822 }));

  // ---- floors: the hall, the loft's deck (its edge showing), the bay three steps down
  const loftEdge = coat(grain(box([LOFT_X - 0.95, LOFT - DECK, HALL.z0], [LOFT_X + 0.05, LOFT, HALL.z1]), 'z'), 'fir-frame', R, 0.95, 0.04);
  architecture.push(
    floorsPiece('house-floors', [
      { x0: HALL.x0, x1: HALL.x1, z0: HALL.z0, z1: HALL.z1, y: F, seed: 831 },
      { x0: HALL.x0, x1: LOFT_X, z0: HALL.z0, z1: HALL.z1, y: LOFT, seed: 832, thick: 0.16, tones: ['loft-deck', 'pine-floor', 'loft-deck'] },
      { x0: BAY.x0, x1: BAY.x1, z0: BAY.z0, z1: BAY.z1, y: FB, seed: 833, run: 'z' },
    ], [loftEdge]),
  );
  architecture.push(stepsPiece({ x: HALL.x1, z0: EAST_OPENING.z0 + 0.1, z1: EAST_OPENING.z1 - 0.1, y: F, n: 2, rise: STEP, tread: 1.0, seed: 834 }));

  // ---- the joinery: the windows' frames, the gable's glazing, the round window, the skylight, the stair, the rail, the shelves, the door
  architecture.push(windowFramesPiece(OPENINGS.map(frameOf)));
  architecture.push(gableFramePiece({ x: HALL.x1, z0: GABLE.z0, z1: GABLE.z1, y0: GABLE.y0, roofY: (z) => roofY(z), cols: 8, transoms: [GABLE.y0 + 7.5, GABLE.y0 + 15], seed: 841 }));
  architecture.push(roundSurroundPiece({ x: HALL.x0, y: ROUND.y, z: ROUND.z, r: ROUND.r, seed: 842 }));
  architecture.push(skylightFramePiece({ ...SKYLIGHT, roofY: (z) => roofY(z), seed: 843 }));
  architecture.push(stairPiece({ xTop: LOFT_X, z0: STAIR.z0, z1: STAIR.z1, y0: F, y1: LOFT, risers: STAIR.risers, tread: STAIR.tread, seed: 844 }));
  architecture.push(railPiece({ x: LOFT_X - 0.2, z0: HALL.z0 + 0.5, z1: RAIL_Z1, y: LOFT, h: RAIL_H, seed: 845 }));
  architecture.push(
    shelvesPiece('house-shelves', [
      { x0: HALL.x0 + 0.4, x1: -22.4, z: HALL.z0 + 0.05, y0: F, y1: F + 8, depth: 1.3, shelves: 4, seed: 851 },
      { x0: -16.6, x1: LOFT_X - 1.2, z: HALL.z0 + 0.05, y0: F, y1: F + 8, depth: 1.3, shelves: 4, seed: 852 },
    ]),
  );
  architecture.push(doorPiece());

  // ---- the rock and the hearth in it
  architecture.push(rockFacePiece({ x0: BAY.x0 + 0.6, x1: BAY.x1 + 2, face: ROCK_Z, y0: FB, y1: BAY.roofOut - 1.4, bulge: 0.9, seed: 861, gap: [HEARTH.x - HEARTH.breast / 2 - 0.2, HEARTH.x + HEARTH.breast / 2 + 0.2] }));
  const hearth: HearthOptions = { x: HEARTH.x, face: ROCK_Z, floor: FB, w: HEARTH.w, h: HEARTH.h, breast: HEARTH.breast, proud: HEARTH.proud, top: HEARTH.top, slab: HEARTH.slab, seed: 862 };
  architecture.push(hearthPiece(hearth));
  const fp = fireplace(hearth);
  const fire = {
    logs: logsPiece(871),
    floor: fp.floor,
    light: fp.light,
    flames: [
      { piece: flamePiece(881, 1.9, 0.9), at: [fp.floor[0] - 0.55, fp.floor[1] + 0.45, fp.floor[2] + 0.1] as V3, phase: 0 },
      { piece: flamePiece(882, 2.5, 1.1), at: [fp.floor[0] + 0.1, fp.floor[1] + 0.5, fp.floor[2] - 0.05] as V3, phase: 1.7 },
      { piece: flamePiece(883, 1.6, 0.8), at: [fp.floor[0] + 0.75, fp.floor[1] + 0.42, fp.floor[2] + 0.15] as V3, phase: 3.1 },
      { piece: flamePiece(884, 1.1, 0.6), at: [fp.floor[0] - 0.1, fp.floor[1] + 0.35, fp.floor[2] + 0.45] as V3, phase: 4.6 },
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
      const lat: V3 = [at[0] + g[0] * Math.cos(yaw) + g[2] * Math.sin(yaw), at[1] + g[1], at[2] - g[0] * Math.sin(yaw) + g[2] * Math.cos(yaw)];
      const spec = GLOW[pl.id] ?? { intensity: 30, distance: 16 };
      // its painted pool lies on its area's floor under it, just above the rugs
      const pool = { at: [lat[0], AREA_FLOOR[pl.area] + 0.24, lat[2]] as V3, radius: POOL[pl.id] ?? 3 };
      lamps.push({ id: lampId(pl), at: lat, intensity: spec.intensity, distance: Math.max(spec.distance, thing.glow.reach), colour: 'lamp-warm', light: thing.glow.colour, day: pl.area === 'vibe' ? 0.25 : 0, pool });
    }
  }

  const triangles = [...architecture, ...glass.map((g) => g.piece), fire.logs, ...fire.flames.map((f) => f.piece), ...things.map((t) => t.piece)].reduce((n, p) => n + p.triangles, 0);
  return { architecture, glass, fire, things, lamps, panes: ps, triangles };
}

/** The west door: ledged boards in the door's opening, under the loft. */
function doorPiece(): Piece {
  const R = rng(891);
  const b = piece('house-door', { ao: false });
  const g: BufferGeometry[] = [];
  const x = HALL.x0 - 0.3;
  for (let z = DOOR.a0; z < DOOR.a1 - 1e-3; z += 0.67) {
    g.push(coat(grain(box([x - 0.12, F, z + 0.01], [x + 0.06, DOOR.y1, Math.min(DOOR.a1, z + 0.67) - 0.01], { c: 0.02 }), 'y'), 'fir-board', R, R.range(0.7, 0.9), 0.05));
  }
  for (const y of [F + 1.2, DOOR.y1 - 1.2]) g.push(coat(grain(box([x + 0.06, y, DOOR.a0 + 0.2], [x + 0.25, y + 0.6, DOOR.a1 - 0.2], { c: 0.03 }), 'z'), 'fir-frame', R, 0.9, 0.04));
  // the frame round it
  g.push(coat(grain(box([x - 0.1, F, DOOR.a0 - 0.3], [x + 0.4, DOOR.y1 + 0.3, DOOR.a0]), 'y'), 'fir-frame', R, 0.9, 0.04));
  g.push(coat(grain(box([x - 0.1, F, DOOR.a1], [x + 0.4, DOOR.y1 + 0.3, DOOR.a1 + 0.3]), 'y'), 'fir-frame', R, 0.9, 0.04));
  g.push(coat(grain(box([x - 0.1, DOOR.y1, DOOR.a0 - 0.3], [x + 0.4, DOOR.y1 + 0.3, DOOR.a1 + 0.3]), 'z'), 'fir-frame', R, 0.9, 0.04));
  b.add(part('wood', mergeGeometries(g)));
  return b.build();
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
  const flames = build.fire.flames.map((f) => {
    const obj = realize(f.piece, { castShadow: false });
    obj.position.set(...f.at);
    object.add(obj);
    return { obj, phase: f.phase };
  });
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
    fire: { at: build.fire.light, intensity: 140, distance: 30 },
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
      o.things?.setLit?.(lit);
      // the flames: each breathes on its own phase; steady under reduced motion
      for (const f of flames) {
        const k = o.reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 5.3 + f.phase) + 0.08 * Math.sin(t * 11.7 + f.phase * 2.1);
        const sway = o.reducedMotion ? 0 : 0.06 * Math.sin(t * 2.1 + f.phase);
        f.obj.scale.set(1 - (k - 1) * 0.4, k, 1 - (k - 1) * 0.4);
        f.obj.rotation.z = sway;
      }
    },
  };
}

export { BAY_GLASS, OPENINGS, panes, solids, clear, inAir } from './layout.ts';
