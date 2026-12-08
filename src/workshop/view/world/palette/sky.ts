// The sky's colours: the only file of the sky with colour literals in it (CLAUDE.md § The look; check-look.ts).
//
// The hour's colours are keyed by the sun's elevation, one row of keys for the morning and one for the evening (the
// evening warmer and rosier, the morning cleaner): the state (sky/state.ts) mixes the two keys either side of the sun.
// The key at 8 degrees in the evening is the canyon study's approved early dusk (its `early` mood, Taylor 2026-12-01):
// "warm sunlight on the upper mountains while the canyon settles into cooler shadows". The land is painted once as what
// it is (its albedo under a plain white light); the hour lights it.

/** One hour's colours (sRGB hex). */
export interface SkyKey {
  /** the sun's elevation (degrees) this key belongs to */
  el: number;
  /** the sky's gradient, zenith to horizon */
  zenith: string;
  high: string;
  mid: string;
  low: string;
  /** round the sun near the horizon (the afterglow at dusk) and its core */
  glow: string;
  glowCore: string;
  /** the pink band opposite the sun, and the earth's shadow under it */
  belt: string;
  earthShadow: string;
  cloud: string;
  cloudLit: string;
  cloudDark: string;
  /** the colour of the sun's light on the land, and of the sky's */
  sun: string;
  amb: string;
  /** the air between us and the land */
  haze: string;
  /** the canyon below the sun's edge */
  shadowCool: string;
  /** our own near cliff's warmth, and the far wall's coolness */
  nearWarm: string;
  wallCool: string;
  waterDark: string;
}

const NIGHT: SkyKey = {
  el: -18,
  zenith: '#0b1230', high: '#121c44', mid: '#1b2756', low: '#2a3762',
  glow: '#2a3762', glowCore: '#33406c', belt: '#1b2756', earthShadow: '#121c44',
  cloud: '#1f2848', cloudLit: '#3d4a74', cloudDark: '#0f1532',
  sun: '#3d4a74', amb: '#33447a', haze: '#26345e', shadowCool: '#161f46',
  nearWarm: '#2a2440', wallCool: '#34467a', waterDark: '#0c1432',
};

const NOON: SkyKey = {
  el: 60,
  zenith: '#3b74bd', high: '#679dd4', mid: '#a4c6e4', low: '#dbe6ec',
  glow: '#fff4dc', glowCore: '#ffffff', belt: '#cfe0ec', earthShadow: '#a4c6e4',
  cloud: '#f2f2f0', cloudLit: '#ffffff', cloudDark: '#b7c1cf',
  sun: '#fff3e0', amb: '#b6cdea', haze: '#c4d4e2', shadowCool: '#6f86aa',
  nearWarm: '#8a7a6a', wallCool: '#a9bfd6', waterDark: '#2f566c',
};

/** The evening, sun high to night. */
export const KEYS_PM: readonly SkyKey[] = [
  NOON,
  {
    el: 30,
    zenith: '#4479be', high: '#70a2d4', mid: '#adc8e0', low: '#e6e4da',
    glow: '#fff0d2', glowCore: '#fffaf0', belt: '#d6dfe6', earthShadow: '#adc8e0',
    cloud: '#f0eeea', cloudLit: '#fffbf2', cloudDark: '#b4bccb',
    sun: '#ffeccc', amb: '#b0c4e2', haze: '#cad4dc', shadowCool: '#6c80a6',
    nearWarm: '#8a7464', wallCool: '#a6bad4', waterDark: '#335a70',
  },
  {
    el: 14,
    zenith: '#4268a8', high: '#6e90c6', mid: '#c2c2cc', low: '#f2d6ae',
    glow: '#ffe0a6', glowCore: '#fff4d6', belt: '#e8cfc4', earthShadow: '#9aa6c8',
    cloud: '#d4cdd2', cloudLit: '#ffe0b6', cloudDark: '#9a9cba',
    sun: '#ffd49a', amb: '#a2aed6', haze: '#c8c2cc', shadowCool: '#53609a',
    nearWarm: '#6e5050', wallCool: '#8e9fca', waterDark: '#4a6290',
  },
  {
    // the approved early dusk: the sun just behind our own wall, gold going to rose on the upper mountains
    el: 8,
    zenith: '#34508f', high: '#6683bb', mid: '#d6b2ba', low: '#f7c896',
    glow: '#ffd08e', glowCore: '#fff1c6', belt: '#efbcb8', earthShadow: '#8e98c0',
    cloud: '#a7a2c8', cloudLit: '#ffc49a', cloudDark: '#8a86b2',
    sun: '#ffa676', amb: '#8e9ad2', haze: '#aab0d2', shadowCool: '#3e4a86',
    nearWarm: '#4e3542', wallCool: '#7e90c0', waterDark: '#56679a',
  },
  {
    el: 2,
    zenith: '#2a3d7a', high: '#52609e', mid: '#c49aac', low: '#f6b07e',
    glow: '#ffae66', glowCore: '#ffe0a0', belt: '#e6a2a8', earthShadow: '#6e78a8',
    cloud: '#8a7fae', cloudLit: '#ff9e7a', cloudDark: '#5e5a8e',
    sun: '#ff8c5c', amb: '#7680bc', haze: '#9c98c0', shadowCool: '#343e78',
    nearWarm: '#46303e', wallCool: '#6e7eb4', waterDark: '#4a5888',
  },
  {
    el: -2,
    zenith: '#1d2450', high: '#34407a', mid: '#6a6aa0', low: '#c99aa8',
    glow: '#f1b06a', glowCore: '#ffe0a0', belt: '#d79aa6', earthShadow: '#4a5683',
    cloud: '#6e6496', cloudLit: '#f0a487', cloudDark: '#383a68',
    sun: '#ff7a5a', amb: '#5c66a4', haze: '#8f8db8', shadowCool: '#2a2f5a',
    nearWarm: '#3a2a40', wallCool: '#5a6aa0', waterDark: '#2c3766',
  },
  {
    el: -6,
    zenith: '#162050', high: '#273872', mid: '#405294', low: '#7c7aaa',
    glow: '#c48a7a', glowCore: '#e0aa8a', belt: '#6c6a98', earthShadow: '#2e3a6a',
    cloud: '#3e4472', cloudLit: '#8a6c84', cloudDark: '#22284c',
    sun: '#8a6c84', amb: '#45548e', haze: '#5c6696', shadowCool: '#1f2856',
    nearWarm: '#30283e', wallCool: '#46568e', waterDark: '#1a2452',
  },
  {
    el: -11,
    zenith: '#101a3c', high: '#1b2856', mid: '#28376e', low: '#43507e',
    glow: '#5e5c84', glowCore: '#6e6a8e', belt: '#2e3a6c', earthShadow: '#1b2856',
    cloud: '#2a3258', cloudLit: '#4e5680', cloudDark: '#141a3a',
    sun: '#4e5680', amb: '#3a4a80', haze: '#3e4a78', shadowCool: '#182048',
    nearWarm: '#2c2642', wallCool: '#3a4a80', waterDark: '#121a40',
  },
  NIGHT,
];

/** The morning, night to sun high. */
export const KEYS_AM: readonly SkyKey[] = [
  NIGHT,
  {
    el: -11,
    zenith: '#121b40', high: '#1e2b5c', mid: '#2f3e74', low: '#4c5282',
    glow: '#6c5c82', glowCore: '#7e6a8c', belt: '#33406e', earthShadow: '#1e2b5c',
    cloud: '#2c3458', cloudLit: '#56587e', cloudDark: '#161c3c',
    sun: '#56587e', amb: '#3c4c82', haze: '#404c7a', shadowCool: '#1a2248',
    nearWarm: '#2c2642', wallCool: '#3c4c82', waterDark: '#141c42',
  },
  {
    el: -6,
    zenith: '#1e2c5c', high: '#36487e', mid: '#5c6c9e', low: '#a4929e',
    glow: '#e0a088', glowCore: '#f0c0a0', belt: '#8c8ab0', earthShadow: '#3a4672',
    cloud: '#54587e', cloudLit: '#c08c90', cloudDark: '#2c3256',
    sun: '#c08c90', amb: '#56649a', haze: '#7a7ca2', shadowCool: '#262e5c',
    nearWarm: '#3a3048', wallCool: '#56669a', waterDark: '#26305c',
  },
  {
    el: -2,
    zenith: '#2a3c74', high: '#4e64a0', mid: '#a08eb2', low: '#f0b49a',
    glow: '#ffbe8a', glowCore: '#ffe6c0', belt: '#c2aaca', earthShadow: '#5e6a9c',
    cloud: '#8a86ac', cloudLit: '#ffb494', cloudDark: '#56587e',
    sun: '#ff9c78', amb: '#6e7ab6', haze: '#a69cbc', shadowCool: '#303a72',
    nearWarm: '#443446', wallCool: '#6a78b0', waterDark: '#36427a',
  },
  {
    el: 2,
    zenith: '#3a5a98', high: '#6684bc', mid: '#b8b4c8', low: '#fcd2a2',
    glow: '#ffd89a', glowCore: '#fff0c8', belt: '#dcc8cc', earthShadow: '#8a98c0',
    cloud: '#c8c0cc', cloudLit: '#ffd8a8', cloudDark: '#8e90b0',
    sun: '#ffc68c', amb: '#9aa8d2', haze: '#c4c0d0', shadowCool: '#4c5a90',
    nearWarm: '#5a4648', wallCool: '#8e9eca', waterDark: '#46608c',
  },
  {
    // the canyon study's clear morning
    el: 9,
    zenith: '#4f86bf', high: '#78a7d0', mid: '#a9c8dc', low: '#f0e2c4',
    glow: '#fff0c8', glowCore: '#fffbea', belt: '#f2d6b6', earthShadow: '#a9c8dc',
    cloud: '#e9e4d8', cloudLit: '#fff6e2', cloudDark: '#b5bccb',
    sun: '#ffe8c4', amb: '#a9c4e0', haze: '#c3d3df', shadowCool: '#8090b0',
    nearWarm: '#7a6a5a', wallCool: '#a9bfd6', waterDark: '#3f6a86',
  },
  {
    el: 25,
    zenith: '#477fc0', high: '#71a4d4', mid: '#a8c8e2', low: '#e4e8e6',
    glow: '#fff6e0', glowCore: '#ffffff', belt: '#dce4ea', earthShadow: '#a8c8e2',
    cloud: '#f0f0ee', cloudLit: '#ffffff', cloudDark: '#b6c0ce',
    sun: '#fff0d8', amb: '#b2c9e6', haze: '#c6d5e2', shadowCool: '#7088ac',
    nearWarm: '#86766a', wallCool: '#a8bfd8', waterDark: '#33586e',
  },
  NOON,
];

/** What the land is made of, under a plain white light (sRGB). */
export const LAND = {
  rock: '#8f8b98',
  rockDeep: '#6e6874',
  /** our own wall near us: umber and violet */
  nearRock: '#7c6668',
  paleBed: '#bab2b2',
  forest: '#2e4a38',
  forestDeep: '#1f3428',
  forestLight: '#48664a',
  trunk: '#2c2a26',
  meadow: '#7e8c5c',
  meadowDry: '#9c966c',
  snow: '#eef1f6',
  water: '#2e4a60',
  foam: '#e8eef2',
  wall: '#c9b89a',
  roof: '#6a4a3c',
  roofDark: '#3e2e2c',
} as const;

/** The weather's colours, by day and by night (the state mixes them by the daylight). */
export const WEATHER = {
  overcastDay: { zenith: '#9aa6b4', low: '#cdd3d8', cloud: '#c4cad2', cloudDark: '#8e98a6' },
  overcastNight: { zenith: '#141a28', low: '#232a3a', cloud: '#1e2434', cloudDark: '#10141e' },
  stormDay: { zenith: '#3e4654', low: '#6c7482', cloud: '#5a6270', cloudDark: '#2c323e' },
  stormNight: { zenith: '#0c1018', low: '#161c26', cloud: '#141a24', cloudDark: '#080a10' },
  fogDay: '#d2d6d8',
  fogNight: '#2a3040',
  snowSkyDay: '#c9ced6',
  snowSkyNight: '#242a3a',
  /** what a snowfall's distance goes to: a grey a little darker than its sky, so the white land stands in front of it */
  snowVeilDay: '#a8b0ba',
  snowVeilNight: '#1e2432',
  rain: '#c4d0dc',
  snowflake: '#f6f8fc',
  lightning: '#dde6ff',
} as const;

/** The lights out there: the sun's and the moon's discs, stars, the town's windows, the cabin. */
export const LIGHTS = {
  sunDisc: '#fff6e2',
  moon: '#f2eee0',
  moonDark: '#2e3a5c',
  moonLight: '#a8b6dc',
  star: '#fff6dc',
  window: '#ffc56a',
  windowCore: '#fff1c4',
  lamp: '#ffd28a',
} as const;

/** The heavens by night: the stars' warm and cold, the galaxy's band (its core warm, its arms cool), the northern
 *  lights (green at the foot, violet and red at the top), a shooting star. */
export const HEAVENS = {
  starWarm: '#ffcf9a',
  starCold: '#b4caff',
  bandCore: '#f0c88e',
  bandRose: '#eea89e',
  bandArm: '#c0cff4',
  auroraGreen: '#4cf59a',
  auroraViolet: '#8c6cff',
  auroraRed: '#e8405e',
  meteor: '#eefff2',
} as const;

/** The gondola. */
export const GONDOLA = {
  cable: '#cfc8d2',
  cabin: '#a8443a',
  cabinRoof: '#4a2c36',
  cabinWindow: '#2a3040',
} as const;

/** The glass. */
export const GLASS = {
  tint: '#dfe9ee',
  frost: '#eef4f8',
  room: '#ffcf98',
  sheen: '#ffffff',
} as const;

/** The development page's plain frame round the openings. */
export const FRAME = {
  timber: '#6b4a32',
  wall: '#8c7a66',
  floor: '#5a4332',
  lamp: '#ffc98a',
} as const;
