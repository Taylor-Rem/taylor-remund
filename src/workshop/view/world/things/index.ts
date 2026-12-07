/**
 * The things (plan WD3): `thing(id)` for every id in the contract's THINGS. What stands in the rooms, at the
 * bench's standard: furniture, lamps, plants and Taylor's own things. The house places them; nothing here moves.
 *
 * Each `size` is the thing's true box in house units (a unit test builds every thing and holds its bounds to it):
 * origin in the middle of its footprint on the floor, front toward +z. Each of his things and each "perhaps"
 * thing carries his words and their date (REWRITE.md § G, the direction, parts 3 and 6).
 *
 * Realise a thing with the things' materials over the bench's (`createThingMaterials`, materials/things.ts): it
 * names classes the bench's materials do not have (cloth, leather, clay, leaf, shade, glow, clear, lacquer).
 */
import type { Piece } from '../../kit/types.ts';
import type { Rgb, Thing, ThingId, ThingOf, V3 } from '../contract.ts';
import { thingLinear } from '../palette/things.ts';
import { m } from './shared.ts';
import { piano } from './piano.ts';
import { bass } from './bass.ts';
import { pickleball, golfBag, skis, boxingGloves } from './sport.ts';
import { books, camera, mug, gameController, television, laptop, tripod } from './small.ts';
import { sofa, armchair, daybed, rockingChair, hammock } from './seating.ts';
import { rug, sideTable, bookshelf, stool, looseCushion, blanket } from './furniture.ts';
import { floorLamp, tableLamp, pendantGlobe, lantern, GLOW_AT } from './lamps.ts';
import { plantTall, plantBroad, plantTrailing } from './plants.ts';
import { firewood, fireTools } from './hearth.ts';

/** His words, with their date and where they are recorded. */
const NAMED_1119 = 'Taylor, 2026-11-19 (REWRITE.md § G, the direction, part 3): named as his: "a piano, a bass guitar, a pickleball and paddle, golf clubs, skis, a 2019 Mazda3 hatchback and boxing gloves"';
const NAMED_1125 = 'Taylor, 2026-11-25 (REWRITE.md § G, the direction, part 3): "books and camera gear are confirmed hobbies. I forgot to mention them initially"';
const BOOKS = `${NAMED_1125}; and 2026-11-30 (part 6): "I love Bernard Cornwell. The Sharpe series, the Saxxon Chronicles, I have read almost all of it" (no title, series name or cover is drawn)`;
const MUG = 'Taylor, 2026-11-30 (REWRITE.md § G, the direction, part 6): "the mug can stay. I love coffee and hot chocolate"';
const PERHAPS = (what: string): string =>
  `Taylor, 2026-11-30 (REWRITE.md § G, the direction, part 6), for the Relaxation Area, with "perhaps": "This could contain a hammock, rocking chair, comfortable sofa or even a little bed. Perhaps there are some books, a game controller, a television, a laptop, a blanket or other personal belongings." (${what})`;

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
  bass: { size: [0, 0, 0], build: bass, source: NAMED_1119 },
  pickleball: { size: [0, 0, 0], build: pickleball, source: NAMED_1119 },
  golfBag: { size: [0, 0, 0], build: golfBag, source: NAMED_1119 },
  skis: { size: [0, 0, 0], build: skis, source: NAMED_1119 },
  boxingGloves: { size: [0, 0, 0], build: boxingGloves, source: NAMED_1119 },
  books: { size: [0, 0, 0], build: books, source: BOOKS },
  camera: { size: [0, 0, 0], build: camera, source: NAMED_1125 },
  mug: { size: [0, 0, 0], build: mug, source: MUG },
  hammock: { size: [0, 0, 0], build: hammock, source: PERHAPS('a hammock') },
  rockingChair: { size: [0, 0, 0], build: rockingChair, source: PERHAPS('a rocking chair') },
  sofa: { size: [0, 0, 0], build: sofa, source: PERHAPS('a comfortable sofa') },
  daybed: { size: [0, 0, 0], build: daybed, source: PERHAPS('a little bed') },
  blanket: { size: [0, 0, 0], build: blanket, source: PERHAPS('a blanket') },
  gameController: { size: [0, 0, 0], build: gameController, source: PERHAPS('a game controller') },
  television: { size: [0, 0, 0], build: television, source: PERHAPS('a television') },
  laptop: { size: [0, 0, 0], build: laptop, source: PERHAPS('a laptop') },
  armchair: { size: [0, 0, 0], build: armchair },
  rug: { size: [0, 0, 0], build: rug },
  sideTable: { size: [0, 0, 0], build: sideTable },
  bookshelf: { size: [0, 0, 0], build: bookshelf },
  stool: { size: [0, 0, 0], build: stool },
  floorLamp: { size: [0, 0, 0], build: floorLamp, glow: glowOf(metres(GLOW_AT.floorLamp), 'bulb-warm', 5.0) },
  tableLamp: { size: [0, 0, 0], build: tableLamp, glow: glowOf(metres(GLOW_AT.tableLamp), 'bulb-warm', 3.5) },
  pendantGlobe: { size: [0, 0, 0], build: pendantGlobe, glow: glowOf(metres(GLOW_AT.pendantGlobe), 'bulb-warm', 5.0) },
  lantern: { size: [0, 0, 0], build: lantern, glow: glowOf(metres(GLOW_AT.lantern), 'flame', 3.0) },
  plantTall: { size: [0, 0, 0], build: plantTall },
  plantBroad: { size: [0, 0, 0], build: plantBroad },
  plantTrailing: { size: [0, 0, 0], build: plantTrailing },
  firewood: { size: [0, 0, 0], build: firewood },
  fireTools: { size: [0, 0, 0], build: fireTools },
  cushion: { size: [0, 0, 0], build: looseCushion },
  tripod: { size: [0, 0, 0], build: tripod, source: `${NAMED_1125} (the tripod goes with his camera gear; nothing is known of it beyond that)` },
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

export { glowOf };
