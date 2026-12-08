/**
 * The house's own colours (WD1): the timber of a mountain hall, its stone and the living rock it stands on, the
 * glazing bars, the light of its lamps and its fire, and the colours of the stand-in that shows when the sky's own
 * code is absent. Colour literals for the house live here and nowhere else (scripts/check-look.ts).
 *
 * The timber is oiled fir and pine gone honey with age, the frame a step darker; the bench's own teal and brass
 * stay the bench's (view/palette.ts). Stone is cool grey fieldstone with a little iron in it, the rock a warmer
 * grey-brown granite; mortar a dark warm grey. Hex is sRGB; `houseLinear` gives linear RGB for vertex colours.
 */

export const housePalette = {
  // timber
  'fir-frame': '#5a3d26', // posts, beams, rafters: oiled and darkened
  'fir-board': '#8a6440', // wall boarding, warm honey
  'fir-board-pale': '#a5804f', // the lighter boards, catching the light
  'pine-floor': '#6e4b2e', // floorboards, worn
  'pine-floor-dark': '#4f3520', // the joints and the darker boards
  'oak-tread': '#7a5636', // stair treads, the mantel, the rail's cap
  'loft-deck': '#76522f', // the loft's boards
  // iron and stone
  'iron-bar': '#26292b', // glazing bars, the round window's ring, the stair's balusters
  'stone-cool': '#7c7f80', // fieldstone, cool
  'stone-warm': '#8d8072', // fieldstone with iron in it
  'stone-dark': '#55585a', // the darker courses
  'stone-pale': '#a19d95', // the quoins and the hearth slab
  mortar: '#3b3a37',
  'rock-face': '#6f6a62', // the living rock: grey-brown granite
  'rock-dark': '#4a4641',
  'rock-lichen': '#7a7a5c', // lichen on the rock's ledges
  soot: '#1d1b19', // the back of the firebox
  // the fire, the lamps
  ember: '#ff6a1f',
  flame: '#ffb347',
  'flame-core': '#fff0c8',
  'lamp-warm': '#ffcf8a', // a lamp's light in the room (tungsten, warm)
  'fire-light': '#ff9a4a', // the fire's light on the stone and the floor
  'night-pool': '#86b8e8', // the night sky's light painted on warm boards before a window: blue toward cyan, so added to amber wood it reads cool, not violet (WD1c)
  // the stand-in outside (only when the sky's code is absent): a plain backdrop and its glass
  'standin-noon-zenith': '#5e8fc4',
  'standin-noon-horizon': '#c9dbe6',
  'standin-morning-zenith': '#6f9cc8',
  'standin-morning-horizon': '#f1d9b8',
  'standin-dusk-zenith': '#3e4f86',
  'standin-dusk-horizon': '#f0a27a',
  'standin-night-zenith': '#0b1428',
  'standin-night-horizon': '#1f2b45',
  'standin-storm-zenith': '#2c3339',
  'standin-storm-horizon': '#5a656c',
  'standin-land': '#2d3a3a', // the land below the horizon, one flat value
  'standin-glass': '#cfe3ea', // the glass's faint tint
  'standin-sun': '#ffe2b0',
  'standin-moon': '#9fb4d8',
  'standin-sky-light': '#a9c2dc', // the light of the sky through the glass, by day
  'standin-ground-light': '#6d5a44', // what comes back up from the land, by day
  'standin-night-light': '#33466e',
  'standin-flash': '#dfe8ff',
  // a thing that is not drawn yet (the stand-in box for a thing)
  'standin-thing': '#b7ab98',
} as const;

export type HouseColour = keyof typeof housePalette;
export type Rgb3 = [number, number, number];

const toLinear = (c: number): number => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

/** Linear-space RGB (0..1) of a house colour, for vertex colours, light colours and uniforms. */
export function houseLinear(c: HouseColour): Rgb3 {
  const n = parseInt(housePalette[c].slice(1), 16);
  return [toLinear((n >> 16) & 255), toLinear((n >> 8) & 255), toLinear(n & 255)];
}

/** A mix of two house colours in linear light (t = 0: a, 1: b). */
export function houseMix(a: HouseColour, b: HouseColour, t: number): Rgb3 {
  const p = houseLinear(a), q = houseLinear(b);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
}
