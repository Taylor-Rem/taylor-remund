/**
 * The stand-ins (WD1) the house works on when the sky's or the things' code is absent: a sky state worked out from
 * the hour and the weather with nothing but a little geometry; an Outside that paints a backdrop dome and gives
 * every pane a faint clear glass; a box for every thing, of about its real size. They make the page work and the
 * light testable on their own; they are not the look.
 */
import { Group, type Camera, type Material } from 'three';
import type { CreateOutside, Outside, OutsideOptions, PaneSpec, Presentation, Rgb, SkyState, Thing, ThingId, ThingOf, V3, Weather } from '../contract.ts';
import { paintDome, standInDome, standInThingPiece } from '../kit/house-standin.ts';
import { standInDomeMaterial, standInGlassMaterial } from '../materials/house.ts';
import { houseLinear, type HouseColour, type Rgb3 } from '../palette/house.ts';

const DEG = Math.PI / 180;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The sun's elevation (degrees) at an hour: up at about 6:10, highest at noon, down at about 19:35. */
export function sunElevation(hour: number): number {
  return 52 * Math.sin(((hour - 6.2) / 13.4) * Math.PI);
}

/** A unit vector toward the sun at an hour: east at six, south at noon, west at six in the evening (house space). */
export function sunDir(hour: number): V3 {
  const th = ((hour - 6) / 12) * Math.PI;
  const el = sunElevation(hour) * DEG;
  return [Math.cos(th) * Math.cos(el), Math.sin(el), Math.sin(th) * Math.cos(el)];
}

const WEATHER: Readonly<Record<Weather, { cloud: number; rain: number; snow: number; fog: number; wind: number; wet: number; dark: number }>> = {
  clear: { cloud: 0.1, rain: 0, snow: 0, fog: 0, wind: 0.1, wet: 0, dark: 0 },
  cloudy: { cloud: 0.8, rain: 0, snow: 0, fog: 0.1, wind: 0.3, wet: 0, dark: 0.12 },
  rain: { cloud: 0.92, rain: 0.7, snow: 0, fog: 0.2, wind: 0.4, wet: 0.8, dark: 0.25 },
  storm: { cloud: 1, rain: 1, snow: 0, fog: 0.25, wind: 0.9, wet: 1, dark: 0.45 },
  fog: { cloud: 0.6, rain: 0, snow: 0, fog: 0.85, wind: 0.05, wet: 0.3, dark: 0.15 },
  snow: { cloud: 0.85, rain: 0, snow: 0.8, fog: 0.3, wind: 0.3, wet: 0.2, dark: 0.15 },
};

/** A lightning flash at time t in a storm: a slow rise, a beat, a slow fall, every eleven seconds or so. 0..1. */
export function stormFlash(t: number): number {
  const period = 11.3;
  const u = ((t % period) + period) % period;
  if (u > 2) return 0;
  if (u < 0.3) return smooth(0, 0.3, u);
  if (u < 0.7) return 1 - 0.35 * smooth(0.3, 0.5, u) + 0.35 * smooth(0.5, 0.7, u);
  return 1 - smooth(0.7, 2, u);
}

/** The sky's state from the hour and the weather alone (and the time, for the storm's flashes). */
export function standInSky(p: Presentation, t = 0): SkyState {
  const w = WEATHER[p.weather];
  const el = sunElevation(p.hour);
  // the canyon's walls hide the sun well before it sets: it leaves the house by about six in the evening
  const sunUp = smooth(17, 27, el);
  const clear = 1 - w.cloud * 0.85;
  const dark = Math.min(1, 1 - smooth(-6, 40, el) + w.dark);
  const night = smooth(0.6, 1, dark);
  const sunCol = houseLinear('standin-sun');
  const moonCol = houseLinear('standin-moon');
  const skyDay = houseLinear('standin-sky-light'), skyNight = houseLinear('standin-night-light'), ground = houseLinear('standin-ground-light');
  const mix = (a: Rgb3, b: Rgb3, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // the sun reddens as it goes down
  const low = 1 - smooth(8, 35, el);
  const sun: Rgb = [sunCol[0], sunCol[1] * (1 - 0.25 * low), sunCol[2] * (1 - 0.55 * low)];
  return {
    hour: p.hour,
    sun: { dir: sunDir(p.hour), colour: sun, strength: sunUp * clear },
    moon: { dir: [0.35, 0.72, 0.6], colour: moonCol, strength: night * 0.7 * (1 - w.cloud * 0.9) },
    ambient: { sky: mix(skyDay, skyNight, smooth(0.3, 0.95, dark)), ground: mix(ground, skyNight, smooth(0.2, 0.9, dark)), strength: Math.max(0.06, (1 - dark) * (1 - w.cloud * 0.35)) },
    dark,
    cloud: w.cloud,
    rain: w.rain,
    snow: w.snow,
    fog: w.fog,
    wind: w.wind,
    wet: w.wet,
    flash: p.weather === 'storm' ? stormFlash(t) : 0,
  };
}

/** The backdrop's colours at an hour, in the weather. */
function domeColours(p: Presentation, dark: number): { zenith: Rgb3; horizon: Rgb3; land: Rgb3 } {
  const keys: Array<[number, 'night' | 'morning' | 'noon' | 'dusk']> = [
    [0, 'night'], [5, 'night'], [7, 'morning'], [9.5, 'morning'], [12, 'noon'], [16, 'noon'], [18.3, 'dusk'], [20.3, 'night'], [24, 'night'],
  ];
  const h = ((p.hour % 24) + 24) % 24;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]![0] <= h) i++;
  const [h0, a] = keys[i]!, [h1, b] = keys[i + 1]!;
  const k = h1 > h0 ? (h - h0) / (h1 - h0) : 0;
  const pick = (name: string, part: 'zenith' | 'horizon'): Rgb3 => houseLinear(`standin-${name}-${part}` as HouseColour);
  const lerp = (x: Rgb3, y: Rgb3, t: number): Rgb3 => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  let zenith = lerp(pick(a, 'zenith'), pick(b, 'zenith'), k);
  let horizon = lerp(pick(a, 'horizon'), pick(b, 'horizon'), k);
  const cloud = WEATHER[p.weather].cloud;
  if (cloud > 0.5) {
    const s = (cloud - 0.5) * 2 * 0.85;
    const dim = 1 - dark * 0.85;
    zenith = lerp(zenith, pick('storm', 'zenith').map((v) => v * dim) as Rgb3, s);
    horizon = lerp(horizon, pick('storm', 'horizon').map((v) => v * dim) as Rgb3, s);
  }
  const land = houseLinear('standin-land').map((v) => v * (1 - dark * 0.8)) as Rgb3;
  return { zenith, horizon, land };
}

/** The stand-in Outside: a painted backdrop that follows the camera, a faint glass on every pane. */
export const createStandInOutside: CreateOutside = (o: OutsideOptions): Outside => {
  const object = new Group();
  object.name = 'house-standin-outside';
  const dome = standInDome(standInDomeMaterial());
  object.add(dome);
  let p: Presentation = { hour: 18.25, weather: 'clear' };
  let t = 0;
  const glass = new Map<string, Material>();
  const repaint = (): void => {
    const s = standInSky(p, t);
    const c = domeColours(p, s.dark);
    const sun = s.sun.dir[1] > -0.05 ? { dir: s.sun.dir, colour: houseLinear('standin-sun').map((v) => v * 0.6 * (1 - s.cloud * 0.8)) as Rgb3, size: 0.012 } : undefined;
    paintDome(dome, { ...c, ...(sun ? { sun } : {}) });
  };
  repaint();
  void o;
  return {
    object,
    ready: Promise.resolve(),
    set(next) {
      p = { ...next };
      repaint();
    },
    update(dt: number, camera: Camera) {
      t += dt;
      dome.position.copy(camera.position);
      return standInSky(p, t);
    },
    glass(pane: PaneSpec) {
      let m = glass.get(pane.id);
      if (!m) {
        m = standInGlassMaterial();
        glass.set(pane.id, m);
      }
      return m;
    },
    dispose() {
      dome.geometry.dispose();
      (dome.material as Material).dispose();
      for (const m of glass.values()) m.dispose();
    },
  };
};

/** Each thing's box (house units: width, height, depth), and where a lamp's light comes from. */
export const STAND_IN_SIZES: Readonly<Record<ThingId, { size: V3; glow?: V3 }>> = {
  piano: { size: [5, 4.3, 2] },
  bass: { size: [1.4, 4, 0.9] },
  pickleball: { size: [1.2, 0.3, 0.8] },
  golfBag: { size: [1.1, 3.2, 1.1] },
  skis: { size: [0.6, 5.6, 0.5] },
  boxingGloves: { size: [1, 0.6, 0.6] },
  books: { size: [1.2, 0.8, 0.8] },
  camera: { size: [0.5, 0.35, 0.35] },
  mug: { size: [0.3, 0.33, 0.3] },
  hammock: { size: [9, 3.5, 3] },
  rockingChair: { size: [2.2, 3.4, 3] },
  sofa: { size: [7, 2.8, 3.1] },
  daybed: { size: [3.4, 1.6, 6.6] },
  blanket: { size: [2.4, 0.3, 1.6] },
  gameController: { size: [0.5, 0.2, 0.35] },
  television: { size: [4, 2.6, 0.4] },
  laptop: { size: [1.1, 0.8, 0.8] },
  armchair: { size: [2.8, 3, 2.8] },
  rug: { size: [8, 0.05, 6] },
  sideTable: { size: [1.6, 1.8, 1.6] },
  bookshelf: { size: [3, 6, 1] },
  stool: { size: [1.3, 2.2, 1.3] },
  floorLamp: { size: [1.2, 5.4, 1.2], glow: [0, 5, 0] },
  tableLamp: { size: [0.8, 1.6, 0.8], glow: [0, 1.35, 0] },
  pendantGlobe: { size: [1.4, 1.4, 1.4], glow: [0, 0.7, 0] },
  lantern: { size: [0.7, 1.1, 0.7], glow: [0, 0.55, 0] },
  plantTall: { size: [1.8, 5, 1.8] },
  plantBroad: { size: [2.4, 2.4, 2.4] },
  plantTrailing: { size: [1.4, 1.6, 1.4] },
  firewood: { size: [2.4, 1.6, 1.4] },
  fireTools: { size: [0.8, 2.6, 0.6] },
  cushion: { size: [1.4, 0.5, 1.4] },
  tripod: { size: [1.4, 4.8, 1.4] },
};

/** A box for a thing, of about its size (with a bulb, and a warm light, where it would glow). */
export const standInThing: ThingOf = (id: ThingId): Thing => {
  const s = STAND_IN_SIZES[id];
  const tone = houseLinear('standin-thing');
  const t: Thing = { id, size: s.size, build: (seed = 1) => standInThingPiece(id, s.size, seed, tone, s.glow), source: 'stand-in' };
  if (s.glow) t.glow = { at: s.glow, colour: houseLinear('lamp-warm'), reach: 16 };
  return t;
};
