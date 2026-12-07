/**
 * The things (plan WD3): `thing(id)` for every id in the contract's THINGS. What stands in the rooms, at the
 * bench's standard: furniture, lamps, plants and Taylor's own things. The house places them; nothing here moves.
 *
 * Each `size` is the thing's true box in house units (a unit test builds every thing and holds its bounds to it):
 * origin in the middle of its footprint on the floor, front toward +z. Each of his things and each "perhaps"
 * thing carries his words and their date (REWRITE.md § G, the direction, parts 3 and 6).
 *
 * Realise a thing with `thingMaterials` (below: the things' materials over the bench's, materials/things.ts): it
 * names classes the bench's materials do not have (cloth, leather, clay, leaf, shade, glow, clear, lacquer).
 */
import type { Piece } from '../../kit/types.ts';
import type { Rgb, Thing, ThingId, ThingMaterialsOf, ThingOf, V3 } from '../contract.ts';
import { createThingMaterials } from '../materials/things.ts';
import { thingLinear } from '../palette/things.ts';
import { m } from './shared.ts';
import { piano } from './piano.ts';
import { bass } from './bass.ts';
import { pickleball, golfBag, skis, boxingGloves } from './sport.ts';
import { books, camera, mug, gameController, television, laptop, tripod } from './small.ts';
import { sofa, armchair, daybed, rockingChair, hammock } from './seating.ts';
import { rug, sideTable, bookshelf, stool, looseCushion, blanket, doormat } from './furniture.ts';
import { floorLamp, tableLamp, pendantGlobe, lantern, GLOW_AT } from './lamps.ts';
import { plantTall, plantBroad, plantTrailing } from './plants.ts';
import { firewood, fireTools } from './hearth.ts';

/** His words, with their date and where they are recorded. */
const NAMED_1119 = 'Taylor, 2026-11-19: named as his a piano, a bass guitar, a pickleball and paddle, golf clubs, skis, a 2019 Mazda3 hatchback and boxing gloves (the list as REWRITE.md § G, the direction, part 3 records it; not his own sentence)';
const NAMED_1125 = 'Taylor, 2026-11-25 (REWRITE.md § G, the direction, part 3): "books and camera gear are confirmed hobbies. I forgot to mention them initially"';
const BOOKS = `${NAMED_1125}; and 2026-11-30 (REWRITE.md § G, part 6): "I love Bernard Cornwell. The Sharpe series, the Saxxon Chronicles, I have read almost all of it" (no title, series name or cover is drawn)`;
const MUG = 'Taylor, 2026-11-30 (REWRITE.md § G, the direction, part 6): "the mug can stay. I love coffee and hot chocolate"';
const PERHAPS = (id: ThingId): string =>
  `Taylor, 2026-11-30 (REWRITE.md § G, the direction, part 6), for the Relaxation Area, with "perhaps": "This could contain a hammock, rocking chair, comfortable sofa or even a little bed. Perhaps there are some books, a game controller, a television, a laptop, a blanket or other personal belongings." (this thing: ${id})`;

const metres = (p: readonly [number, number, number]): V3 => [m(p[0]), m(p[1]), m(p[2])];
const glowOf = (at: V3, token: Parameters<typeof thingLinear>[0], reach: number): { at: V3; colour: Rgb; reach: number } => ({ at, colour: thingLinear(token), reach });

interface Entry {
  size: V3;
  build: (seed: number) => Piece;
  glow?: { at: V3; colour: Rgb; reach: number };
  source?: string;
}

const TABLE: Record<ThingId, Entry> = {
  piano: { size: [m(1.5), m(1.225), m(0.6)], build: piano, source: NAMED_1119 },
  bass: { size: [1.439, 4.480, 1.368], build: bass, source: NAMED_1119 },
  pickleball: { size: [1.189, 0.282, 0.797], build: pickleball, source: NAMED_1119 },
  golfBag: { size: [1.127, 4.028, 1.529], build: golfBag, source: NAMED_1119 },
  skis: { size: [0.603, 5.592, 0.912], build: skis, source: NAMED_1119 },
  boxingGloves: { size: [1.153, 1.445, 0.586], build: boxingGloves, source: NAMED_1119 },
  books: { size: [2.697, 0.692, 0.511], build: books, source: BOOKS },
  camera: { size: [0.742, 0.301, 0.485], build: camera, source: NAMED_1125 },
  mug: { size: [0.428, 0.313, 0.296], build: mug, source: MUG },
  hammock: { size: [10.140, 4.015, 3.400], build: hammock, source: PERHAPS('hammock') },
  rockingChair: { size: [2.033, 3.687, 2.882], build: rockingChair, source: PERHAPS('rockingChair') },
  sofa: { size: [7.050, 2.800, 3.067], build: sofa, source: PERHAPS('sofa') },
  daybed: { size: [6.607, 3.241, 3.113], build: daybed, source: PERHAPS('daybed') },
  blanket: { size: [1.990, 0.279, 1.504], build: blanket, source: PERHAPS('blanket') },
  gameController: { size: [0.599, 0.210, 0.364], build: gameController, source: PERHAPS('gameController') },
  television: { size: [4.100, 2.642, 1.275], build: television, source: PERHAPS('television') },
  laptop: { size: [1.067, 0.725, 0.991], build: laptop, source: PERHAPS('laptop') },
  armchair: { size: [2.859, 3.002, 2.988], build: armchair },
  rug: { size: [8.378, 0.193, 5.333], build: rug },
  sideTable: { size: [1.667, 1.880, 1.725], build: sideTable },
  bookshelf: { size: [3.067, 6.000, 1.133], build: bookshelf },
  stool: { size: [1.287, 2.033, 1.281], build: stool },
  floorLamp: { size: [1.543, 5.440, 1.549], build: floorLamp, glow: glowOf(metres(GLOW_AT.floorLamp), 'bulb-warm', 5.0) },
  tableLamp: { size: [1.160, 1.813, 1.160], build: tableLamp, glow: glowOf(metres(GLOW_AT.tableLamp), 'bulb-warm', 3.5) },
  // The pendant hangs: its origin is on the floor under the globe and its top (the ceiling cup) is at size[1], so
  // whoever hangs it places its origin at the ceiling height minus size[1] (the cup then meets the ceiling).
  pendantGlobe: { size: [1.086, 3.633, 1.086], build: pendantGlobe, glow: glowOf(metres(GLOW_AT.pendantGlobe), 'bulb-warm', 5.0) },
  lantern: { size: [0.521, 1.330, 0.515], build: lantern, glow: glowOf(metres(GLOW_AT.lantern), 'flame', 3.0) },
  plantTall: { size: [2.206, 4.523, 2.175], build: plantTall },
  plantBroad: { size: [3.972, 2.990, 4.523], build: plantBroad },
  plantTrailing: { size: [1.959, 2.596, 1.967], build: plantTrailing },
  firewood: { size: [1.651, 1.400, 1.253], build: firewood },
  fireTools: { size: [0.850, 2.783, 0.850], build: fireTools },
  cushion: { size: [1.440, 0.447, 1.440], build: looseCushion },
  // nobody's in particular: a plain coir mat for inside a door (the lead, 2026-12-07)
  doormat: { size: [2.500, 0.068, 1.500], build: doormat },
  tripod: { size: [2.257, 4.973, 1.835], build: tripod, source: `${NAMED_1125} (tripod: part of his camera gear; REWRITE.md § G says nothing more of it)` },
};

const made = new Map<ThingId, Thing>();

export const thing: ThingOf = (id) => {
  let t = made.get(id);
  if (!t) {
    const e = TABLE[id];
    if (!e) throw new Error(`things: no thing ${String(id)}`);
    t = { id, size: e.size, build: (seed = 1) => e.build(seed) };
    if (e.glow) t.glow = e.glow;
    if (e.source) t.source = e.source;
    made.set(id, t);
  }
  return t;
};

/**
 * The materials to realise any thing with (the contract's `ThingMaterialsOf`): the things' own classes over the
 * bench's materials. The house finds it here, beside `thing`.
 */
export const thingMaterials: ThingMaterialsOf = (base, opts) => createThingMaterials(base, opts);

export { glowOf };
