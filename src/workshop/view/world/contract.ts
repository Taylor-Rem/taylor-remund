// The world round the bench: the contract between its makers (REWRITE.md § G, the direction, part 18).
//
//   the house    view/world/house/    the building, its areas, the fixed views and the travel between them, the room's
//                                     own lights; it mounts the live bench and asks the sky for its glass
//   the sky      view/world/sky/      the hour and the weather: the canyon outside under any of them, what falls and
//                                     runs on the glass, and the one value (SkyState) the house lights itself from
//   the things   view/world/things/   what stands in the rooms: furniture, lamps, plants and Taylor's own things
//   the sound    view/world/sound/    what the house sounds like from where one stands, following the sky's state
//                                     (the tree holds the world's whole presentation, so its sound lives here too)
//
// Each maker owns its folder and imports the others only through this file. Types and names only: no code here
// decides how anything looks.
//
// HOUSE SPACE is the bench stage's own space, unchanged: the bench top at y = 0 where /dev/bench/ has it, +x east,
// -z north, +y up. One unit is UNIT_M metres, so the hall's floor is about 3.5 units below the bench top. Everything
// in this file is in house space unless it says otherwise.

import type { Camera, Material, Object3D, WebGLRenderer } from 'three';
import type { Piece } from '../kit/types.ts';
import type { Materials, Tier } from '../types.ts';

export const UNIT_M = 0.3;
export type V3 = readonly [number, number, number];
/** Linear RGB, each 0..1 before strength is applied. */
export type Rgb = readonly [number, number, number];

// ---------------------------------------------------------------- the presentation: what a person may choose

export const WEATHERS = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];

/** The hour and the weather. It is how the world is shown, never what the world is: nothing of the simulation
 *  reads it, it is in no history and no saved state (Lifecycle: none), and the geography does not change with it. */
export interface Presentation {
  /** Local solar time, 0 ≤ hour < 24; 12 is the sun at its highest. A fraction is minutes (17.5 is half past five). */
  hour: number;
  weather: Weather;
}

/** The hour the world opens on (Taylor, 2026-12-01: an earlier dusk, sun still on the upper mountains). */
export const DEFAULT_PRESENTATION: Presentation = { hour: 18.25, weather: 'clear' };

// ---------------------------------------------------------------- the sky's answer: what the house lights itself from

/** A light in the sky as the rooms feel it. `strength` is 0 when it is down, or hidden by cloud. */
export interface SkyLight {
  /** unit vector from the house toward the light */
  dir: V3;
  colour: Rgb;
  strength: number;
}

/** Everything indoors that depends on the hour and the weather, already eased: the sky moves it a little each frame
 *  toward where the presentation says it should be, so a change of weather comes in and never snaps. */
export interface SkyState {
  hour: number;
  sun: SkyLight;
  moon: SkyLight;
  /** the light of the whole sky through the glass: from above, and what comes back up from the land */
  ambient: { sky: Rgb; ground: Rgb; strength: number };
  /** 0..1, how dark it is for someone indoors: lamps come on as it rises (dusk, night, a storm at noon) */
  dark: number;
  /** 0..1 each */
  cloud: number;
  rain: number;
  snow: number;
  fog: number;
  wind: number;
  /** 0..1, water on the glass; it lags the rain and outlasts it */
  wet: number;
  /** 0..1 this frame: lightning. Light the rooms cold and briefly with it; never strobe (a slow rise, one or two
   *  beats, a slow fall; never more than three brightenings in any one second), and not at all under reduced
   *  motion. It is the light of the strikes below, already summed by how big and how near each is. */
  flash: number;
  /** The newest lightning strike of a storm, or null when there has been none lately. Strikes are small and big,
   *  far and near, and in a storm they come often enough that thunder is nearly always somewhere (Taylor,
   *  2026-12-07). The sound rolls once for each `seq`. It is given under reduced motion too: the flash and the bolt
   *  are not shown then, the thunder is still heard. Optional only until the sky fills it; without it the sound
   *  falls back on rises in `flash`. */
  strike?: Strike | null;
  /** The newest gust of wind in rain or a storm, or null when there has been none lately. The sky throws water at
   *  the glass with it; the sound takes the wind's swell from it, so what is heard and what is seen are one gust
   *  (Taylor, 2026-12-07, of the gust on the glass: "awesome"). It is given under reduced motion too: the water on
   *  the glass is not shown then, the wind is still heard. Optional only until the sky fills it; without it the
   *  sound makes gusts of its own. */
  gust?: Gust | null;
  /** The northern lights as the rooms feel them, or null when there are none: a faint light of their own colour
   *  from where they stand in the sky, for a wash on what faces the glass (Taylor, 2026-12-07: "don't be afraid of
   *  making the night sky magnificent"). `strength` is 0..1 and already slow: the sky lets it change by no more than
   *  a tenth of its range in a second whatever moves it, so nothing lit from it can flicker, and a reader adds no
   *  quicker movement of its own. It is 0 under cloud that hides them and by day. Given under reduced motion too,
   *  where it only fades. Optional only until the sky fills it; without it the rooms take no light from them. */
  aurora?: SkyLight | null;
}

/** One gust, as the sky made it. */
export interface Gust {
  /** rises by one with every gust, as a strike's does */
  seq: number;
  /** 0..1: how hard it blows */
  strength: number;
  /** seconds since it began, wall time; a gust is over within a few seconds of its start */
  age: number;
}

/** One lightning strike, as the sky made it. */
export interface Strike {
  /** rises by one with every strike, so a listener can tell a new strike from the same one seen again */
  seq: number;
  /** 0..1: a flicker inside a far cloud, up to a great bolt to the ground */
  power: number;
  /** unit vector from the house's eye toward it, level (y is 0), and how far off it is, in metres: thunder
   *  follows by that distance at the speed of sound, and comes from that side */
  toward: V3;
  distance: number;
  /** seconds since it struck, wall time, so a listener that first sees it late still times the thunder right */
  age: number;
}

// ---------------------------------------------------------------- the glass

/** One glazed opening, given by the house so the sky can put the right weather on it. */
export interface PaneSpec {
  id: string;
  /** the middle of the glass */
  centre: V3;
  /** unit vector pointing out of the house */
  normal: V3;
  /** unit vector along the glass's width. For every pane `normal × along` points up the glass: straight up for a
   *  wall's pane and a round one, up the roof's slope for a skylight, so water runs toward `-(normal × along)` and
   *  pools at that edge. */
  along: V3;
  /** The box the opening fills, along `along` and along `normal × along`. The glass itself may be any shape in that
   *  plane and inside that box (a gable's glazing follows the roof; a round pane is the disc of diameter `width`). */
  width: number;
  height: number;
  /** a skylight lies in the roof: water pools and runs down its slope; a round pane is the Vibe Corner's window */
  kind: 'wall' | 'skylight' | 'round';
}

// ---------------------------------------------------------------- the sky

export interface OutsideOptions {
  renderer: WebGLRenderer;
  /** every glazed opening of the house */
  panes: readonly PaneSpec[];
  /** where the pictures of the land are taken from: the middle of the house, about eye height in the hall */
  eye: V3;
  /** honour the visitor's reduced-motion setting: no lightning flash, slower rain, no drifting */
  reducedMotion: boolean;
}

export interface Outside {
  /** Added to the scene once by the house. It draws everything beyond the glass: sky, sun, moon, stars, cloud, the
   *  canyon and its lights, the fall beside the building, rain and snow in the air. */
  readonly object: Object3D;
  /** Resolves when the first picture of the land is up. The page may show before it does and never waits on it.
   *  It always settles: it resolves on `dispose`, and if the land cannot be made it resolves with the sky alone
   *  (and says so on the console), so nothing that awaits it can hang. */
  readonly ready: Promise<void>;
  /** What to show. May be called every frame (a slider being dragged). */
  set(p: Presentation): void;
  /** Once a frame, after `set`. Returns the state the house lights itself from this frame. `dt` is wall time in
   *  seconds (capped by the caller); the camera may hang from a rig, so its place is read in world space. */
  update(dt: number, camera: Camera): SkyState;
  /** The material for one pane, seen from indoors: clear when dry; drops and running water in rain; mist at the
   *  edges in the cold; by night a faint reflection of the lit room. One material a pane, made once. */
  glass(pane: PaneSpec): Material;
  /** Frees everything it made (targets, textures, materials, the worker, listeners). After it, `set`, `update` and
   *  `glass` do nothing and make nothing. */
  dispose(): void;
}

/** Implemented in view/world/sky/index.ts as `createOutside`. */
export type CreateOutside = (o: OutsideOptions) => Outside;

// ---------------------------------------------------------------- the house

export const VIEWS = ['room', 'bench', 'vibe', 'relax', 'loft'] as const;
export type ViewId = (typeof VIEWS)[number];

/** A fixed view: where the camera rests, and how far a pointer may lean it. */
export interface Pose {
  pos: V3;
  target: V3;
  /** vertical field of view, degrees, at a 16:10 window; the house widens it for a tall phone */
  fov: number;
}

export interface House {
  readonly object: Object3D;
  readonly panes: readonly PaneSpec[];
  readonly views: Readonly<Record<ViewId, Pose>>;
  readonly eye: V3;
  /** Light the rooms for this frame from the sky's state: daylight through the glass, lamps by `dark`, the fire. */
  light(sky: SkyState, dt: number): void;
}

// ---------------------------------------------------------------- the things

/** What may stand in the rooms. The first nine are Taylor's own, each on his word (the memory of what he has named
 *  is in REWRITE.md § G part 3 and part 6): nothing is known about them beyond the noun, so they are drawn generic
 *  (no maker's mark, no title on a spine, nothing on a screen). The next eight he offered for the Relaxation Area
 *  with "perhaps". The rest is furniture and is nobody's in particular (the tripod goes with his camera gear).
 *  Nothing is added to this list that would say something new about him: no music stand, no amplifier, no easel. */
export const THINGS = [
  // his, named 2026-11-19 and 2026-11-25 and 2026-11-30
  'piano', 'bass', 'pickleball', 'golfBag', 'skis', 'boxingGloves', 'books', 'camera', 'mug',
  // "perhaps", for the Relaxation Area, 2026-11-30
  'hammock', 'rockingChair', 'sofa', 'daybed', 'blanket', 'gameController', 'television', 'laptop',
  // furniture
  'armchair', 'rug', 'sideTable', 'bookshelf', 'stool', 'floorLamp', 'tableLamp', 'pendantGlobe', 'lantern',
  'plantTall', 'plantBroad', 'plantTrailing', 'firewood', 'fireTools', 'cushion', 'tripod', 'doormat',
] as const;
export type ThingId = (typeof THINGS)[number];

export interface Thing {
  id: ThingId;
  /** the box it fills, in house units: width (x), height (y), depth (z); its origin is the middle of its footprint
   *  on the floor, and its front faces +z */
  size: V3;
  /** Builds it. `seed` varies what may vary (a plant's leaves, a book row's heights); the same seed, the same thing. */
  build(seed?: number): Piece;
  /** Where its light comes from, if it gives any (a lamp's bulb, a lantern's flame), in its own space: the house
   *  puts the light there, so every light in a view has a source one can see. */
  glow?: { at: V3; colour: Rgb; reach: number };
  /** His words that allow it, for his own and the "perhaps" things; absent for furniture. */
  source?: string;
}

/** Implemented in view/world/things/index.ts as `thing`. */
export type ThingOf = (id: ThingId) => Thing;

/**
 * The materials a thing's piece is realised with. The things name classes the bench's materials do not have (cloth,
 * leather, clay, leaf, a lamp's shade, clear glass, lacquer, a glow), so a thing is never realised with the bench's
 * materials alone:
 *
 *   const mats = thingMaterials(benchMaterials, { tier });   // once for a scene, shared by every thing in it
 *   realize(thing('sofa').build(3), mats);
 *
 * Every class the bench has is handed on to `base`, so a thing's steel, brass and wood are the bench's very own.
 * `setLit` says how far the lamps are on (0 off, 1 on): shades, globes and flames glow by it. The house drives it
 * (from `SkyState.dark`, eased) and puts the real light at each thing's `glow`, so the two never disagree.
 */
export interface ThingMaterials extends Materials {
  setLit(level: number): void;
}

/** Implemented in view/world/things/index.ts as `thingMaterials`. */
export type ThingMaterialsOf = (base: Materials, opts: { tier: Tier }) => ThingMaterials;

// ---------------------------------------------------------------- the sound

/** What makes sound near the listener, in house space. */
export interface SoundScene {
  /** every glazed opening: rain is heard on glass, nearest loudest, and overhead under a skylight */
  panes: readonly PaneSpec[];
  /** the fire's place in the hearth */
  hearth: V3;
}

export interface WorldSound {
  /** Silent until switched on, and only from a click, a tap or a key (a browser allows sound only then). On and off
   *  fade; nothing cuts or clicks. */
  setOn(on: boolean): void;
  readonly on: boolean;
  /** Once a frame: the sky's state, where the listener stands and which way they face. Presentation only: it follows
   *  `SkyState` (rain, snow, wind, wet, dark, and thunder some seconds after a rise in `flash`) and decides nothing.
   *  `dt` is wall time in seconds. */
  update(dt: number, sky: SkyState, listener: V3, facing: V3): void;
  /** Stops and frees everything. After it, `setOn` and `update` do nothing. */
  dispose(): void;
}

/** Implemented in view/world/sound/index.ts as `createWorldSound`. */
export type CreateWorldSound = (scene: SoundScene) => WorldSound;
