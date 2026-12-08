// The hour and the weather as numbers: where the sun and the moon are, what colour everything is, how far each kind of
// weather has come in. Pure (no Three.js, no DOM), so the tests can hold it. The sky moves its state a little each
// frame toward what the presentation asks (`SkyModel.step`): the hour within a few frames (a slider being dragged is
// followed at once, never snapped), the weather over seconds, the water on the glass slower still.

import type { Gust, Presentation, Rgb, SkyLight, SkyState, V3, Weather } from '../contract.ts';
import { HEAVENS, KEYS_AM, KEYS_PM, LIGHTS, WEATHER, type SkyKey } from '../palette/sky.ts';
import { houseDir } from './space.ts';
import { rng, type Rng } from './land/noise.ts';
import { Lightning, NO_BOLT, type BoltView, type LightningFrame } from './lightning.ts';
import { WORKSHOP_Z } from './land/geo.ts';
import { Aurora, AuroraLight, NO_AURORA, type AuroraNow } from './aurora.ts';
import { Meteors, NO_METEOR, type MeteorView } from './heavens.ts';
import { fogDistance } from './glsl.ts';

const RAD = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- the sun and the moon

/** One summer day at the canyon's latitude: the sun at its highest at 12, rising in the east-north-east a little before
 *  five and setting in the west-north-west a little after seven, so at the default hour (18.25) it stands low in the
 *  west-north-west, behind our own wall, with its light still on the upper mountains. */
export const LATITUDE = 46;
export const DECLINATION = 15;

/** Where a body of a declination is at an hour angle (hours from its highest): bearing clockwise from north, elevation. */
function bodyAt(h: number, dec: number): { az: number; el: number } {
  const H = h * 15 * RAD, phi = LATITUDE * RAD, d = dec * RAD;
  const sinEl = Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(H);
  const el = Math.asin(clamp(sinEl, -1, 1));
  // azimuth from north, clockwise
  const y = -Math.sin(H) * Math.cos(d);
  const x = Math.sin(d) * Math.cos(phi) - Math.cos(d) * Math.sin(phi) * Math.cos(H);
  let az = Math.atan2(y, x) / RAD;
  if (az < 0) az += 360;
  return { az, el: el / RAD };
}

export const sunAt = (hour: number): { az: number; el: number } => bodyAt(hour - 12, DECLINATION);

/** The moon: a waning gibbous rising in the east a little before eight in the evening, over the lake, and riding a
 *  low arc over it (so its path lies long on the water) to its highest, some twenty-two degrees, a little after ten,
 *  then down in the south-south-east by twenty past twelve: the deep of the night is moonless, for the stars and the
 *  band (the coordinator's call, 2026-12-07). It never rises before the default dusk is over. This is a painted arc,
 *  not a body's: a real moon that climbed no higher would stay up eight hours or more, and could not both rise when
 *  this one does and be gone by the deep. */
export const MOON = { rise: 19.9, set: 24.33, riseAz: 88, setAz: 152, top: 22 } as const;
export const moonAt = (hour: number): { az: number; el: number } => {
  // hours from noon to noon, so the night is one stretch
  let h = ((hour % 24) + 24) % 24;
  if (h < 12) h += 24;
  const u = (h - MOON.rise) / (MOON.set - MOON.rise);
  // up between rise and set; below the horizon either side, as deep as the arc is high at most
  const el = u >= 0 && u <= 1 ? MOON.top * Math.sin(Math.PI * u) : -MOON.top * Math.sin(Math.PI * Math.min(0.5, u < 0 ? -u : u - 1));
  // (its bearing: along the arc while it is up, and on round under the horizon from where it set to where it rises, so
  // it turns once a day with no jump at any hour)
  const up = MOON.set - MOON.rise;
  const since = (((hour - MOON.rise) % 24) + 24) % 24;
  const az = since <= up
    ? MOON.riseAz + ((MOON.setAz - MOON.riseAz) * since) / up
    : MOON.setAz + ((MOON.riseAz + 360 - MOON.setAz) * (since - up)) / (24 - up);
  return { az: ((az % 360) + 360) % 360, el };
};

/** A map direction (east, north, up) for a bearing and an elevation. */
export const mapDir = (az: number, el: number): V3 => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)];

/** The skyline round the house's middle every 15 degrees from north (measured from the map, eye 1.7 m above the floor):
 *  the sun is behind our own wall when it is below this. The baked land replaces it with its own. */
export const SKYLINE_15: readonly number[] = [70, 68.4, 63.8, 57.9, 49.3, 25.7, 4.7, 3.3, 5.8, 13.6, 17.5, 13.9, 6.5, 7.4, 15.1, 10.5, 6.5, 5.2, 40.1, 55.7, 63.4, 67.2, 68.8, 69.5];
export const defaultSkyline = (az: number): number => {
  const a = (((az % 360) + 360) % 360) / 15;
  const i = Math.floor(a), f = a - i;
  return SKYLINE_15[i % 24]! * (1 - f) + SKYLINE_15[(i + 1) % 24]! * f;
};

// ---------------------------------------------------------------- colours

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hexCache = new Map<string, Rgb>();
/** sRGB hex to linear RGB. */
export function linHex(hex: string): Rgb {
  let v = hexCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1, 7), 16);
    v = [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)];
    hexCache.set(hex, v);
  }
  return v;
}
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scaleRgb = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

type KeyColours = { [K in Exclude<keyof SkyKey, 'el'>]: Rgb };
const COLOUR_NAMES = Object.keys(KEYS_PM[0]!).filter((k) => k !== 'el') as Array<Exclude<keyof SkyKey, 'el'>>;

function keyMix(keys: readonly SkyKey[], el: number): KeyColours {
  // keys run from high to low elevation (evening) or low to high (morning): find the two either side
  const sorted = [...keys].sort((a, b) => a.el - b.el);
  let lo = sorted[0]!, hi = sorted[sorted.length - 1]!;
  if (el <= lo.el) hi = lo;
  else if (el >= hi.el) lo = hi;
  else
    for (let i = 0; i < sorted.length - 1; i++)
      if (el >= sorted[i]!.el && el <= sorted[i + 1]!.el) {
        lo = sorted[i]!;
        hi = sorted[i + 1]!;
        break;
      }
  const t = hi.el === lo.el ? 0 : smooth(0, 1, (el - lo.el) / (hi.el - lo.el));
  const out = {} as KeyColours;
  for (const k of COLOUR_NAMES) out[k] = mixRgb(linHex(lo[k]), linHex(hi[k]), t);
  return out;
}

/** The hour's colours: the morning's keys before noon, the evening's after, the two the same at noon and midnight. */
export function coloursAt(hour: number): KeyColours {
  const { el } = sunAt(hour);
  const h = ((hour % 24) + 24) % 24;
  const pm = keyMix(KEYS_PM, el), am = keyMix(KEYS_AM, el);
  // blend across noon and midnight so neither is a seam
  const k = h < 12 ? smooth(10.5, 12, h) * 0.5 + (1 - smooth(0, 1.5, h)) * 0.5 : 1 - smooth(22.5, 24, h) * 0.5 - (1 - smooth(12, 13.5, h)) * 0.5;
  const out = {} as KeyColours;
  for (const n of COLOUR_NAMES) out[n] = mixRgb(am[n], pm[n], clamp(k));
  return out;
}

// ---------------------------------------------------------------- the weather

export interface WeatherMix {
  cloud: number;
  rain: number;
  snow: number;
  fog: number;
  wind: number;
  storm: number;
}

export const WEATHER_TARGETS: Record<Weather, WeatherMix> = {
  clear: { cloud: 0.14, rain: 0, snow: 0, fog: 0, wind: 0.2, storm: 0 },
  cloudy: { cloud: 0.78, rain: 0, snow: 0, fog: 0.05, wind: 0.45, storm: 0 },
  rain: { cloud: 0.96, rain: 0.75, snow: 0, fog: 0.18, wind: 0.5, storm: 0 },
  storm: { cloud: 1, rain: 1, snow: 0, fog: 0.12, wind: 0.95, storm: 1 },
  fog: { cloud: 0.55, rain: 0, snow: 0, fog: 1, wind: 0.05, storm: 0 },
  snow: { cloud: 0.95, rain: 0, snow: 1, fog: 0.28, wind: 0.3, storm: 0 },
};

/** Seconds for each kind of weather to come most of the way in (a time constant). */
export const EASE = { hour: 0.07, weather: 5, wetUp: 10, wetDown: 45, snowUp: 25, snowDown: 70 } as const;

// ---------------------------------------------------------------- the look: everything the shaders need

export interface Look extends KeyColours {
  hour: number;
  sunAz: number;
  sunEl: number;
  moonAz: number;
  moonEl: number;
  /** map directions (east, north, up) */
  sunMap: V3;
  moonMap: V3;
  /** the sun's light on the land, 0..1 (cloud takes it), and whether the disc shows */
  sunK: number;
  moonK: number;
  ambK: number;
  /** the height (m) above which the land is in the sun, and how much the edge wanders */
  litLine: number;
  litEdge: number;
  /** 0 a day sky .. 1 a twilight sky (the afterglow, the belt) */
  twilight: number;
  /** the sky's gradient stops (degrees) */
  stops: [number, number];
  stars: number;
  mist: number;
  /** 0..1, the deep of the night outside (about 00:30 to 03:30, deepest at 02:00): the land through the glass goes
   *  nearly black, and only lightning shows the valley (Taylor, 2026-12-07). The rooms' own light is not touched. */
  deep: number;
  /** 0..1, how dark the hour alone makes it (the sun's height, no weather): the outside's lift through a lit room's
   *  grade follows this, so a grey afternoon is not lifted as if it were night */
  night: number;
  overcast: number;
  weather: WeatherMix;
  wet: number;
  snowCover: number;
  dark: number;
  flash: number;
  /** the bolt being drawn and the cloud lit round it */
  bolt: BoltView;
  /** a second bolt, drawn at once with the first (lightning.ts) */
  bolt2: BoltView;
  /** the gust throwing water at the glass now (`Gusts`) */
  gust: GustNow;
  fogCol: Rgb;
  overZenith: Rgb;
  overLow: Rgb;
  overCloud: Rgb;
  overCloudDark: Rgb;
  rainCol: Rgb;
  snowCol: Rgb;
  flashCol: Rgb;
  sunDisc: Rgb;
  moonCol: Rgb;
  moonDark: Rgb;
  starCol: Rgb;
  /** how much of the heavens shows: the brightest stars, the middling, the faint, the band and its dust of stars (the
   *  faint and the band come with the deep of the night, and thin with the moon up before it) */
  heavK: [number, number, number, number];
  /** the northern lights now (aurora.ts), and a shooting star (heavens.ts) */
  aurora: AuroraNow;
  meteor: MeteorView;
  starWarm: Rgb;
  starCold: Rgb;
  /** 0..1 how far a fog lies down in the valley, below the house, as a morning's does (its top under the house's floor,
   *  the ridges and the sky standing out of it); none by day or by night, and in fog weather alone */
  fogLie: number;
  /** the fog as it is seen (FogSeen): how much is in the air and the sky (0..1), and how far one sees (metres) */
  fogSeen: number;
  fogDist: number;
  bandCore: Rgb;
  bandRose: Rgb;
  bandArm: Rgb;
  auroraGreen: Rgb;
  auroraViolet: Rgb;
  auroraRed: Rgb;
  meteorCol: Rgb;
  windowCol: Rgb;
  windowCore: Rgb;
}

/** How dark it is for someone indoors from the sun alone (0 day .. 1 night). */
export const darkOfSun = (el: number): number => 1 - smooth(-8, 16, el);

/** The height of the sun's edge on the land: the shadow of the canyon's walls climbs as the sun goes down, and the
 *  last light lingers on the highest ranges. */
export function litLineAt(el: number): number {
  if (el >= 0) return 3000 - 3000 * Math.tan(Math.min(el, 60) * RAD);
  return 3000 + -el * 520;
}

export interface ModelOptions {
  reducedMotion: boolean;
  /** the skyline's elevation (degrees) at a bearing, seen from the house */
  skyline?: (az: number) => number;
  seed?: number;
  /** the eye's height and the canyon's floor under the storm (map metres): where a bolt's top and foot are seen */
  eyeZ?: number;
  floorZ?: number;
}

/** The sky's running state. `set` says where to go; `step` moves toward it and returns this frame's state and look. */
export class SkyModel {
  private target: Presentation;
  private hour: number;
  private w: WeatherMix;
  private wet = 0;
  private snowCover = 0;
  /** hours a wall second the hour has lately moved, smoothed; and how far the stars' points are dimmed for it (0..1) */
  private hourRate = 0;
  private racing = 0;
  private readonly lightning: Lightning;
  private readonly gusts: Gusts;
  private readonly aurora: Aurora;
  private readonly auroraLight = new AuroraLight();
  private readonly meteors: Meteors;
  private readonly r: Rng;
  private readonly reduced: boolean;
  /** the weather as it is seen (LOOK_WEATHER): the mix the picture is drawn from, the way it is on (from, to, 0..1 how
   *  far along, and how far one saw at its start), and the fog as seen (FogSeen) */
  private wl!: WeatherMix;
  private seenFrom!: WeatherMix;
  private seenTo!: Weather;
  private seenP = 1;
  private seenFromFog!: FogSeen;
  private seen!: FogSeen;
  skyline: (az: number) => number;

  constructor(initial: Presentation, o: ModelOptions) {
    this.target = { ...initial };
    this.hour = initial.hour;
    this.w = { ...WEATHER_TARGETS[initial.weather] };
    this.wet = this.w.rain > 0 ? 0.8 : 0;
    this.snowCover = this.w.snow > 0 ? 0.9 : 0;
    this.restSeen();
    this.reduced = o.reducedMotion;
    this.skyline = o.skyline ?? defaultSkyline;
    this.r = rng(o.seed ?? 9);
    this.lightning = new Lightning(this.r, o.eyeZ ?? WORKSHOP_Z + 1.6, o.floorZ ?? WORKSHOP_Z - 211);
    this.gusts = new Gusts(rng((o.seed ?? 9) * 31 + 101));
    this.aurora = new Aurora(rng((o.seed ?? 9) * 53 + 7));
    this.meteors = new Meteors(rng((o.seed ?? 9) * 71 + 3));
  }

  set(p: Presentation): void {
    this.target = { hour: ((p.hour % 24) + 24) % 24, weather: p.weather };
  }

  /** Jump to the target at once (a page opening on an address). */
  settle(): void {
    this.hour = this.target.hour;
    this.w = { ...WEATHER_TARGETS[this.target.weather] };
    this.wet = this.w.rain > 0 ? 0.8 : 0;
    this.snowCover = this.w.snow > 0 ? 0.9 : 0;
    this.restSeen();
  }

  /** The weather as seen at rest on the target's (the mix's, which is at rest there too). */
  private restSeen(): void {
    this.seenTo = this.target.weather;
    this.wl = { ...WEATHER_TARGETS[this.seenTo] };
    this.seenFrom = { ...this.wl };
    this.seenP = 1;
    this.seen = fogAtRest(this.wl);
    this.seenFromFog = { ...this.seen };
  }

  get presentation(): Presentation {
    return { ...this.target };
  }

  step(dt: number): { state: SkyState; look: Look } {
    // (NaN, a negative or an infinite step is no step: a NaN let in here would stay in every number after it)
    dt = dt >= 0 && Number.isFinite(dt) ? Math.min(dt, 0.5) : 0;
    // the hour: the short way round the clock
    const before = this.hour;
    let dh = this.target.hour - this.hour;
    if (dh > 12) dh -= 24;
    if (dh < -12) dh += 24;
    this.hour = (((this.hour + dh * (1 - Math.exp(-dt / EASE.hour))) % 24) + 24) % 24;
    if (Math.abs(dh) < 1e-4) this.hour = this.target.hour;
    const tw = WEATHER_TARGETS[this.target.weather];
    const kw = 1 - Math.exp(-dt / EASE.weather);
    for (const k of Object.keys(tw) as Array<keyof WeatherMix>) this.w[k] += (tw[k] - this.w[k]) * kw;
    const rainNow = this.w.rain;
    this.wet += (rainNow - this.wet) * (1 - Math.exp(-dt / (rainNow > this.wet ? EASE.wetUp : EASE.wetDown)));
    this.snowCover += (this.w.snow - this.snowCover) * (1 - Math.exp(-dt / (this.w.snow > this.snowCover ? EASE.snowUp : EASE.snowDown)));
    // lightning in a storm (now and then a far one in rain): its strikes for the thunder, its light and its bolt
    const light = this.lightning.step(dt, this.w.storm, this.w.rain, this.reduced);
    // the weather as it is seen (LOOK_WEATHER): on a change, the picture goes from how it was toward how the new weather
    // is, each colour of it along a straight way, so none turns back on the way, and how far one sees evenly in its
    // logarithm. The house is told the mix itself (its timing is the sound's and the rooms'); the picture is the same
    // at rest
    if (this.target.weather !== this.seenTo) {
      // (from the weather as it is seen now: its mix and its fog; a change made while one is on its way starts from
      // that mix, so it may step a little)
      this.seenFrom = { ...this.wl };
      this.seenFromFog = { ...this.seen };
      this.seenTo = this.target.weather;
      this.seenP = 0;
    }
    this.seenP = Math.min(1, this.seenP + dt / LOOK_WEATHER.seconds);
    const told = compose(this.hour, this.w, this.wet, this.snowCover, light, this.skyline);
    const toSeen = fogAtRest(tw);
    const to = compose(this.hour, tw, this.wet, this.snowCover, light, this.skyline, deepAt(this.hour), toSeen).look;
    let look = to;
    if (this.seenP >= 1) {
      this.wl = { ...tw };
      this.seen = toSeen;
    } else {
      const p = this.seenP, e = p * p * (3 - 2 * p);
      const from = compose(this.hour, this.seenFrom, this.wet, this.snowCover, light, this.skyline, deepAt(this.hour), this.seenFromFog).look;
      look = lerpLook(from, to, e);
      look.fogDist = Math.exp(Math.log(from.fogDist) + (Math.log(to.fogDist) - Math.log(from.fogDist)) * p);
      // the air's and the fog's own colours and how much fog they hold: ahead of the fog as it thickens, behind it as it
      // clears, so a thickening fog is never seen in the colours of the air it is leaving (a dusk's bright air over the
      // darker lake swelled the sea by 7 of 255 before it dimmed, in the browser, at 19:00)
      const thickening = to.fogDist < from.fogDist;
      const q = thickening ? Math.min(1, p / LOOK_WEATHER.colours) : Math.max(0, (p - (1 - LOOK_WEATHER.colours)) / LOOK_WEATHER.colours);
      const eq = q;
      look.haze = mixRgb(from.haze, to.haze, eq);
      look.fogCol = mixRgb(from.fogCol, to.fogCol, eq);
      look.fogSeen = from.fogSeen + (to.fogSeen - from.fogSeen) * eq;
      for (const k of Object.keys(tw) as Array<keyof WeatherMix>) this.wl[k] = this.seenFrom[k] + (tw[k] - this.seenFrom[k]) * e;
      this.seen = { fog: look.fogSeen, tint: this.seenFromFog.tint + (toSeen.tint - this.seenFromFog.tint) * eq, dist: look.fogDist };
    }
    const out = { state: told.state, look };
    out.look.gust = this.gusts.step(dt, this.w.storm, this.w.rain);
    out.state.gust = this.gusts.told();
    // the heavens by night: the northern lights where the weather leaves the sky open, a shooting star when the stars are
    // out (both by the wall's time)
    const lk = out.look, w = lk.weather;
    const open = (1 - lk.overcast) * (1 - w.fog) * (1 - w.rain) * (1 - w.snow) * (1 - w.storm);
    lk.aurora = this.aurora.step(dt, lk.deep, lk.night, open, this.reduced);
    // the lights as the rooms feel them: from where they stand, mostly their green, as strong as they are (which is
    // already as open as the sky is: counted once) and as dark as the night is, and slower than the sky (never null:
    // strength 0 when there are none)
    // (none until the dusk is over: the default dusk has none, whatever the faint hint in the sky then)
    const al = this.auroraLight.step(dt, lk.aurora, smooth(0.9, 1, lk.night), this.reduced);
    const g = lk.auroraGreen, v = lk.auroraViolet;
    out.state.aurora = {
      dir: houseDir((((Math.atan2(al.dir[0], al.dir[1]) / RAD) % 360) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, al.dir[2]))) / RAD),
      colour: [0.85 * g[0] + 0.15 * v[0], 0.85 * g[1] + 0.15 * v[1], 0.85 * g[2] + 0.15 * v[2]],
      strength: al.strength,
    };
    lk.meteor = this.meteors.step(dt, lk.stars * (0.35 + 0.65 * lk.deep), this.reduced);
    // (while the hour races, as the development clock can make it, the heavens turn faster than an eye can follow and
    // their points would blink across the window's bars: they dim until it rests, then come back)
    if (dt > 0) {
      const moved = Math.abs(((this.hour - before + 36) % 24) - 12);
      this.hourRate += (moved / dt - this.hourRate) * (1 - Math.exp(-dt / 0.4));
      const want = smooth(0.12, 0.6, this.hourRate);
      this.racing += (want - this.racing) * (1 - Math.exp(-dt / (want > this.racing ? 0.25 : 1.5)));
    }
    const dim = 1 - 0.9 * this.racing;
    lk.heavK = [lk.heavK[0] * dim, lk.heavK[1] * dim, lk.heavK[2] * dim, lk.heavK[3]];
    return out;
  }
}

/** The fog as it is seen (plan WD2: a change of weather comes in over some seconds, never a snap; how far one sees is
 *  steep in the mix's fog near 1, so on the mix's own ease the land cleared in a second on leaving fog): `fog` how much
 *  is in the air and the sky (0..1), `tint` how far the fog has its own colour by the sun (bySun; 1 in fog weather
 *  at rest, 0 in the others, whose share of fog keeps the colour it had), `dist` how far one sees (metres). */
export interface FogSeen {
  fog: number;
  tint: number;
  dist: number;
}

/** The fog as it is seen when the weather is at rest. */
export const fogAtRest = (w: WeatherMix): FogSeen => ({ fog: w.fog, tint: smooth(0.5, 0.95, w.fog), dist: fogDistance(w) });

/** How the picture's weather changes (SkyModel): in `seconds`, every colour of the picture along a straight way from
 *  how it was to how the new weather is (a smoothstep in time), so none turns back on the way, and how far one sees
 *  evenly in its logarithm (240 m to 200 km then moves the fog's thickness at any distance by at most a tenth a
 *  second); the air's and the fog's own colours, and how much fog they hold, over the first `colours` of the way when
 *  the fog thickens and the last when it clears. The house is told the mix itself, on its own ease. */
export const LOOK_WEATHER = { seconds: 30, colours: 0.6 } as const;

/** a look along the straight way from `a` to `b` (every number and colour of it; what is not a number is b's) */
function lerpLook(a: Look, b: Look, e: number): Look {
  const walk = (x: unknown, y: unknown): unknown => {
    if (typeof y === 'number' && typeof x === 'number') return x + (y - x) * e;
    if (Array.isArray(y) && Array.isArray(x)) return y.map((v, i) => walk(x[i], v));
    if (y && typeof y === 'object' && x && typeof x === 'object') {
      const o: Record<string, unknown> = {};
      for (const k of Object.keys(y)) o[k] = walk((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k]);
      return o;
    }
    return y;
  };
  return walk(a, b) as Look;
}

/** How far a fog lies in the valley at an hour (0..1; in fog weather alone, the look's fogLie): a morning's, settling
 *  from first light (after half past three) until it lies whole by a quarter past four, well before sunrise, then
 *  lifting in the middle of the morning into the day's fog again. */
export const fogLieAt = (hour: number): number => {
  const h = ((hour % 24) + 24) % 24;
  return smooth(3.5, 4.25, h) * (1 - smooth(8.5, 10.5, h));
};

/** How high the sun is (degrees) when a colour of the weather by the sun (bySun) is the day's whole: in the morning as
 *  the dawn in fog was looked at and kept; in the evening sooner, so that a fog with the room's lamps coming on goes
 *  down with the sun from about 20 degrees (the Vibe Corner's round window in fog at 18:30, the sun at 6 degrees, was
 *  a bright even disc, 205 of 255 against the day's 237); glsl.ts fogSun follows the same. */
export const SUN_FULL = { morning: 14, evening: 20 } as const;

/** A colour of the weather by the sun, before the picture's lift for a lit room (glsl.ts NIGHT_LIFT, `lift` here): the
 *  night's while the sun is well down, and the day's only as the sun is up, so that lifted it is never brighter before
 *  sunrise than after nor after sunset than before (lifted as it was, a fog given the day's colour while the room has
 *  its lamps on was a bright blank wall from half past four to half past five, and from half past six to half past
 *  seven in the evening; rain's and snow's grey from five to half past). */
export function bySun(night: Rgb, dayCol: Rgb, sunEl: number, lift: number, full: number = SUN_FULL.morning): Rgb {
  const s = smooth(-12, full, sunEl);
  return mixRgb(night, [dayCol[0] / lift, dayCol[1] / lift, dayCol[2] / lift], s * s);
}

/** How much of the heavens shows (the look's `heavK`): the brightest stars whenever the stars are out at all; the
 *  middling, the faint and the band with its dust of stars thinned by the moon while it is up (the more the fainter),
 *  whole once it is down (it sets before the deep), and fuller again as the deep comes in. */
export function heavensShown(stars: number, deep: number, moonK: number): [number, number, number, number] {
  return [stars, stars * (0.8 + 0.2 * deep) * (1 - 0.3 * moonK), stars * (0.5 + 0.5 * deep) * (1 - 0.6 * moonK), stars * (0.55 + 0.45 * deep) * (1 - 0.75 * moonK)];
}

/** The deep of the night: in from about half past midnight, deepest round two, out by about half past three. */
export function deepAt(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  return smooth(0.4, 1.6, h) * (1 - smooth(2.4, 3.5, h));
}

/** No lightning. */
export const CALM: LightningFrame = { flash: 0, strike: null, bolt: NO_BOLT, bolt2: NO_BOLT };

/** A gust: its number (rising by one each), seconds since it came (-1 before the first), how hard (0..1; 0 once the
 *  water it threw has run off, ten seconds on). */
export interface GustNow {
  n: number;
  age: number;
  k: number;
}
export const STILL: GustNow = { n: 0, age: -1, k: 0 };

/** How long after it began a gust is still told to the house (s): its water runs off the glass in ten. */
export const GUST_LATELY = 12;

/** The wind's gusts that throw rain at the glass: in a storm every several seconds, now and then in rain, seeded. The
 *  same gusts are told to the house (`SkyState.gust`), so the wind heard swells with the water seen thrown; under
 *  reduced motion too, where the water is not shown and the wind is still heard. */
export class Gusts {
  private t = 0;
  private next = 3;
  private n = 0;
  private at = 0;
  private k = 0;
  private readonly r: Rng;
  constructor(r: Rng) {
    this.r = r;
  }
  step(dt: number, storm: number, rain: number): GustNow {
    this.t += dt;
    const stormy = storm > 0.3, showery = rain > 0.5;
    if (!stormy && !showery) this.next = Math.max(this.next, this.t + 3);
    else if (this.t >= this.next) {
      const r = this.r;
      this.n += 1;
      this.at = this.t;
      this.k = stormy ? (0.6 + 0.4 * r()) * storm : (0.3 + 0.3 * r()) * rain;
      this.next = this.t + (stormy ? 5 + 9 * r() : 14 + 26 * r());
    }
    if (this.n === 0) return STILL;
    const age = this.t - this.at;
    return { n: this.n, age, k: age < 10 ? this.k : 0 };
  }
  /** The newest gust as the contract has it (wall time, as `step` is given it): null before the first and once it is
   *  GUST_LATELY old. */
  told(): Gust | null {
    const age = this.t - this.at;
    if (this.n === 0 || !(age < GUST_LATELY)) return null;
    return { seq: this.n, strength: clamp(this.k), age };
  }
}

/** The whole state for an hour, a weather mix and the water and snow lying. */
/** The state and the look of one moment. `deep` is the deep of the night outside (deepAt, by the hour, unless given):
 *  only the look takes it, never the state the house lights itself by. */
export function compose(hour: number, w: WeatherMix, wet: number, snowCover: number, lit: LightningFrame, skyline: (az: number) => number, deep = deepAt(hour), seen: FogSeen = fogAtRest(w)): { state: SkyState; look: Look } {
  const flash = lit.flash;
  const sun = sunAt(hour), moon = moonAt(hour);
  const cols = coloursAt(hour);
  const overcast = smooth(0.45, 0.95, w.cloud);
  const day = smooth(-10, 8, sun.el);
  // the sun as the rooms feel it: above our own skyline (a degree of penumbra), through the cloud
  const sky = skyline(sun.az);
  const showing = smooth(sky - 0.6, sky + 0.6, sun.el) * smooth(-0.8, 0.6, sun.el);
  const through = (1 - 0.92 * overcast) * (1 - 0.85 * w.fog) * (1 - 0.6 * w.storm);
  const sunStrength = showing * through * (0.55 + 0.45 * smooth(0, 25, sun.el));
  // the land's own sun: the far land is lit while the house is in our wall's shadow
  const sunK = smooth(-6, 1, sun.el) * through;
  const moonUp = smooth(-1, 4, moon.el);
  const moonK = moonUp * (1 - day) * (1 - 0.9 * overcast) * (1 - 0.8 * w.fog);
  const mSky = skyline(moon.az);
  const moonShowing = smooth(mSky - 0.6, mSky + 0.6, moon.el);

  // (in fog, its own colour comes and goes with the sun, not with the hour's darkness, morning and evening alike: see
  // bySun; by day and in the night it is as it was, and any other weather takes it as far as it has fog in it;
  // while the weather changes, as far as the fog seen has it, FogSeen)
  const lift = 1 + 2 * darkOfSun(sun.el) * (1 - deep);
  // the weather's own palettes, night to day: by the hour's darkness, but in the morning with the sun, as a fog's is,
  // so that under the lift for a lit room a grey sky is never brighter at dawn than by day (it was a blank wall from
  // five to half past in rain and snow, half again the day's); from noon through the evening and the night as they
  // were, and in fog weather's morning too (its dawn was looked at and is right); the house is told them by the hour's
  // darkness still
  const morningK = (((hour % 24) + 24) % 24 < 12 ? 1 : 0) * (1 - smooth(0.5, 0.95, w.fog));
  const ownK = Math.max(seen.fog, seen.tint);
  const fogBase = mixRgb(mixRgb(linHex(WEATHER.fogNight), linHex(WEATHER.fogDay), day), bySun(linHex(WEATHER.fogNight), linHex(WEATHER.fogDay), sun.el, lift, ((hour % 24) + 24) % 24 < 12 ? SUN_FULL.morning : SUN_FULL.morning + (SUN_FULL.evening - SUN_FULL.morning) * smooth(0.5, 0.95, w.fog)), Math.max(ownK, morningK * overcast));
  const byDark = (night: string, dayHex: string): Rgb => mixRgb(linHex(night), linHex(dayHex), day);
  const pal = (night: string, dayHex: string): Rgb => (morningK > 0 ? mixRgb(byDark(night, dayHex), bySun(linHex(night), linHex(dayHex), sun.el, lift), morningK) : byDark(night, dayHex));
  const overLowTold = mixRgb(byDark(WEATHER.overcastNight.low, WEATHER.overcastDay.low), byDark(WEATHER.stormNight.low, WEATHER.stormDay.low), w.storm);
  const overStorm = w.storm;
  const overZenith = mixRgb(pal(WEATHER.overcastNight.zenith, WEATHER.overcastDay.zenith), pal(WEATHER.stormNight.zenith, WEATHER.stormDay.zenith), overStorm);
  const overLow = mixRgb(pal(WEATHER.overcastNight.low, WEATHER.overcastDay.low), pal(WEATHER.stormNight.low, WEATHER.stormDay.low), overStorm);
  const overCloud = mixRgb(pal(WEATHER.overcastNight.cloud, WEATHER.overcastDay.cloud), pal(WEATHER.stormNight.cloud, WEATHER.stormDay.cloud), overStorm);
  const overCloudDark = mixRgb(pal(WEATHER.overcastNight.cloudDark, WEATHER.overcastDay.cloudDark), pal(WEATHER.stormNight.cloudDark, WEATHER.stormDay.cloudDark), overStorm);
  // the veil of rain is the cloud's grey, not the fog's white
  // (and a snowfall's is a grey a little darker than its sky, so the white land stands in front of it)
  const snowVeil = pal(WEATHER.snowVeilNight, WEATHER.snowVeilDay);
  const fogCol = mixRgb(mixRgb(fogBase, overLow, clamp(w.storm * 0.75 + w.rain * 0.35)), snowVeil, w.snow * 0.6);
  // snow's sky is paler than rain's
  const snowSky = pal(WEATHER.snowSkyNight, WEATHER.snowSkyDay);

  const darkSun = darkOfSun(sun.el);
  const dark = clamp(1 - (1 - darkSun) * (1 - 0.62 * w.storm) * (1 - 0.28 * overcast) * (1 - 0.18 * w.rain) * (1 - 0.15 * w.fog) * (1 - 0.18 * w.snow));

  const twilight = smooth(14, 4, sun.el) * (1 - smooth(-10, -16, sun.el)) * (1 - overcast * 0.8);
  const stops: [number, number] = [4 + 2 * smooth(8, -2, sun.el), 13 + 9 * smooth(8, -2, sun.el)];
  const ambK = 0.32 + 0.68 * smooth(-14, 20, sun.el);
  const stars = smooth(-4, -12, sun.el) * (1 - overcast) * (1 - seen.fog);
  const mist = (0.15 + 0.55 * smooth(9, 5, hour) * smooth(3, 5, hour)) * (1 - overcast * 0.4) + seen.fog * 0.6;

  const look: Look = {
    ...cols,
    low: mixRgb(mixRgb(cols.low, overLow, overcast), snowSky, w.snow * overcast * 0.6),
    mid: mixRgb(mixRgb(cols.mid, overLow, overcast), snowSky, w.snow * overcast * 0.6),
    high: mixRgb(mixRgb(cols.high, overZenith, overcast), snowSky, w.snow * overcast * 0.5),
    zenith: mixRgb(mixRgb(cols.zenith, overZenith, overcast), snowSky, w.snow * overcast * 0.4),
    // (in fog while the sun is low the air is the fog's own, not the brighter grey of a cloud lit as by day: from first
    // light until the sun is well up, and from when it is low in the evening until the dusk is over)
    haze: mixRgb(mixRgb(cols.haze, scaleRgb(cols.haze, 1 / lift), morningK * overcast), mixRgb(mixRgb(overLow, fogCol, 0.5), fogCol, ownK * smooth(-12, -8, sun.el) * (1 - smooth(10, 16, sun.el))), Math.max(overcast * 0.7, seen.fog)),
    amb: mixRgb(mixRgb(cols.amb, scaleRgb(cols.amb, 1 / lift), morningK * overcast), mixRgb(overLow, cols.amb, 0.5), overcast * 0.6),
    hour,
    sunAz: sun.az,
    sunEl: sun.el,
    moonAz: moon.az,
    moonEl: moon.el,
    sunMap: mapDir(sun.az, sun.el),
    moonMap: mapDir(moon.az, moon.el),
    sunK,
    moonK,
    ambK: ambK * (1 - 0.3 * w.storm),
    litLine: litLineAt(sun.el),
    litEdge: 150,
    twilight,
    stops,
    stars,
    mist,
    deep,
    night: darkSun,
    overcast,
    weather: { ...w },
    wet,
    snowCover,
    dark,
    flash,
    bolt: lit.bolt,
    bolt2: lit.bolt2,
    gust: STILL,
    fogCol,
    overZenith,
    overLow,
    overCloud,
    overCloudDark,
    rainCol: linHex(WEATHER.rain),
    snowCol: linHex(WEATHER.snowflake),
    flashCol: linHex(WEATHER.lightning),
    sunDisc: linHex(LIGHTS.sunDisc),
    moonCol: linHex(LIGHTS.moon),
    moonDark: linHex(LIGHTS.moonDark),
    starCol: linHex(LIGHTS.star),
    heavK: heavensShown(stars, deep, moonK),
    aurora: NO_AURORA,
    meteor: NO_METEOR,
    starWarm: linHex(HEAVENS.starWarm),
    starCold: linHex(HEAVENS.starCold),
    // (fog weather's alone: none in the other five, whose share of fog stays in the air; coming in as the fog seen does)
    fogLie: fogLieAt(hour) * smooth(0.5, 0.95, seen.fog),
    fogSeen: seen.fog,
    fogDist: seen.dist,
    bandCore: linHex(HEAVENS.bandCore),
    bandRose: linHex(HEAVENS.bandRose),
    bandArm: linHex(HEAVENS.bandArm),
    auroraGreen: linHex(HEAVENS.auroraGreen),
    auroraViolet: linHex(HEAVENS.auroraViolet),
    auroraRed: linHex(HEAVENS.auroraRed),
    meteorCol: linHex(HEAVENS.meteor),
    windowCol: linHex(LIGHTS.window),
    windowCore: linHex(LIGHTS.windowCore),
  };

  const light = (az: number, el: number, colour: Rgb, strength: number): SkyLight => ({ dir: houseDir(az, el), colour, strength });
  const state: SkyState = {
    hour,
    sun: light(sun.az, sun.el, cols.sun, sunStrength),
    moon: light(moon.az, moon.el, linHex(LIGHTS.moonLight), moonK * moonShowing * 0.35),
    ambient: {
      sky: mixRgb(mixRgb(cols.high, cols.amb, 0.5), overLowTold, overcast * 0.7),
      ground: mixRgb(cols.shadowCool, cols.nearWarm, 0.5),
      strength: (0.06 + 0.94 * smooth(-12, 25, sun.el)) * (1 - 0.35 * w.storm) * (1 - 0.15 * overcast),
    },
    dark,
    cloud: w.cloud,
    rain: w.rain,
    snow: w.snow,
    fog: w.fog,
    wind: w.wind,
    wet,
    flash,
    strike: lit.strike,
    gust: null,
  };
  return { state, look };
}
