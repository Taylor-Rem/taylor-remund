/**
 * The things' colours (plan WD3): the one file under the world where the things' colour literals may be
 * (scripts/check-look.ts). Warm, worn, a person's belongings in a mountain house: timber, wool, leather, brass,
 * canvas, glazed clay, leaf. They sit beside the bench's teal enamel and brass and are of the same family:
 * a little dusty, never saturated, never pure.
 *
 * Everything else derives colour from these in code (shade, mix), never by typing a new literal.
 */

export const thingPalette = {
  // timber
  walnut: '#654431', // dark furniture (2026-12-07: a step lighter, so a walnut chair keeps its shape by lamp and fire): the piano, the rocking chair, the side table
  oak: '#9a7048', // pale furniture: the daybed, the bookshelf, the hammock's stand
  ash: '#b89466', // the lightest wood: the stool's seat, tool handles, the bass's neck
  birch: '#cdb48c', // split firewood's faces, raw ends
  bark: '#2f251d', // firewood's bark
  // cloth
  wool: '#7f6a4e', // the oatmeal of a sofa (two steps darker: in a sun patch and at dusk it read as a pale block)
  'wool-rust': '#9a5236', // a blanket, the rug's ground
  'wool-moss': '#5e6b45', // a cushion, the rug's border
  'wool-cream': '#d6c6a4', // a blanket's stripe, the rug's field
  'wool-blue': '#3e5469', // the daybed's cover, the rug's figure
  linen: '#b5a283', // lamp shades
  ticking: '#9a8a70', // the daybed's mattress: a woven ticking, a step under linen so it does not blow out in a sun patch
  canvas: '#9c8862', // the hammock, the golf bag
  'canvas-green': '#4f5a3c', // the golf bag's body
  coir: '#8c6b40', // the doormat's pile
  // leather
  leather: '#6e3f24', // the armchair, a strap
  'leather-dark': '#3b2519', // the boxing gloves' trim, the bass strap, the camera's grip
  'leather-red': '#7c2a22', // the boxing gloves
  // clay and glaze
  terracotta: '#a65d3d', // plant pots
  'glaze-cream': '#e6dcc4', // the mug, a lamp base
  'glaze-teal': '#3b6c68', // a glazed pot: kin of the bench's enamel
  // leaf
  leaf: '#4c6b34',
  'leaf-dark': '#2f4a26',
  'leaf-light': '#7a9149',
  soil: '#3a2a1f',
  // iron and dark things
  iron: '#2b2d2e', // fire tools, the hammock's chain
  'piano-black': '#17181a', // the piano's keys and the camera's body
  ivory: '#ece4d0', // the piano's white keys
  // the bass
  'bass-sunburst': '#8a3d1f', // the body's edge; its middle is shaded lighter from it
  // sport
  ski: '#3b5a73', // the skis' tops
  'ski-edge': '#c9cdd0', // their steel edges
  paddle: '#2e5d6e', // the pickleball paddle's face
  ball: '#d9c94a', // the pickleball
  // light: what a lamp, a globe and a flame give
  'bulb-warm': '#ffcf8a',
  flame: '#ffb24a',
  'globe-glass': '#d9cbb0',
  // glass and screens
  'screen-dark': '#0d1113',
} as const;

export type ThingToken = keyof typeof thingPalette;

/** Linear-space RGB triple (0..1) of a token, for vertex colours and uniforms. */
export function thingLinear(token: ThingToken): [number, number, number] {
  const n = parseInt(thingPalette[token].slice(1), 16);
  const toLinear = (c: number): number => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [toLinear((n >> 16) & 255), toLinear((n >> 8) & 255), toLinear(n & 255)];
}
