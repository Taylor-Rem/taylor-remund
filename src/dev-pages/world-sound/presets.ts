// The sound page's presets: the six weathers as the sound hears them (the SkyState values it follows), and the six
// states that are measured offline (a weather at a place). Development furniture only.
//
// The weathers' values are this page's guess at what the sky sends for each (builder-12's sky decides the real ones;
// the sound follows whatever it sends). `dark` is the page's own slider and is left alone by a weather.

import type { Gust, SkyState, Strike, V3, ViewId, Weather } from '../../workshop/view/world/contract.ts';
import { seedOf, seeded } from '../../workshop/view/world/sound/dsp.ts';

export type SoundSky = Pick<SkyState, 'rain' | 'snow' | 'wind' | 'wet' | 'dark' | 'flash'>;

export const WEATHER_SKY: Readonly<Record<Weather, Omit<SoundSky, 'dark' | 'flash'>>> = {
  clear: { rain: 0, snow: 0, wind: 0.1, wet: 0 },
  cloudy: { rain: 0, snow: 0, wind: 0.45, wet: 0 },
  rain: { rain: 0.6, snow: 0, wind: 0.3, wet: 0.85 },
  storm: { rain: 1, snow: 0, wind: 0.85, wet: 1 },
  fog: { rain: 0, snow: 0, wind: 0.05, wet: 0.5 },
  snow: { rain: 0, snow: 0.85, wind: 0.3, wet: 0 },
};

/** A state measured offline: a weather, a place, how dark, and whether a strike comes (its flash at 0.5 s, heard by
 *  the fallback that listens to `flash`). The beds' lines are measured on these; thunder has lines of its own. */
export interface Measured {
  id: string;
  weather: Weather;
  place: ViewId;
  dark: number;
  strike: boolean;
}

export const MEASURED: readonly Measured[] = [
  { id: 'clear-night-room', weather: 'clear', place: 'room', dark: 1, strike: false },
  { id: 'cloudy-day-bench', weather: 'cloudy', place: 'bench', dark: 0.2, strike: false },
  { id: 'rain-night-loft', weather: 'rain', place: 'loft', dark: 0.9, strike: false },
  { id: 'storm-night-relax', weather: 'storm', place: 'relax', dark: 1, strike: false },
  { id: 'after-rain-vibe', weather: 'fog', place: 'vibe', dark: 0.6, strike: false },
  { id: 'snow-dusk-relax', weather: 'snow', place: 'relax', dark: 0.7, strike: false },
];

/**
 * A strike's flash over time (s since it began): one or two slow beats about a second apart, each about 0.6 s,
 * as the contract describes the sky's (`SkyState.flash`).
 */
export function strikeFlash(t: number): number {
  const beat = (u: number, a: number): number => (u < 0 || u > 0.6 ? 0 : a * Math.sin((Math.PI * u) / 0.6) ** 2);
  return Math.max(beat(t, 1), beat(t - 1.0, 0.7));
}

/** A strike in a timeline: when (s), how big, how far (m), toward which side (level unit vector). */
export interface StrikeAt {
  at: number;
  power: number;
  distance: number;
  toward: V3;
}

/** The page's three strikes, and the thunder each should make. */
export const STRIKE_SIZES = {
  small: { power: 0.15, distance: 8000 },
  middling: { power: 0.55, distance: 2500 },
  big: { power: 1, distance: 450 },
} as const;
export type StrikeSize = keyof typeof STRIKE_SIZES;

/**
 * A seeded storm's worth of strikes over `seconds`, as the sky's builder describes the sky's: one every two to six
 * seconds, most small and far, some middling, now and then a great bolt close by.
 */
export function stormStrikes(seed: number, seconds: number, from = 0): StrikeAt[] {
  const rnd = seeded(seedOf(`storm.strikes.${seed}`));
  const out: StrikeAt[] = [];
  for (let t = from + 0.5 + 2 * rnd(); t < from + seconds; t += 2 + 4 * rnd()) {
    const r = rnd();
    const [power, distance] = r < 0.62 ? [0.05 + 0.25 * rnd(), 5000 + 7000 * rnd()] : r < 0.92 ? [0.3 + 0.4 * rnd(), 1800 + 3200 * rnd()] : [0.8 + 0.2 * rnd(), 300 + 900 * rnd()];
    const a = rnd() * 2 * Math.PI;
    out.push({ at: t, power, distance, toward: [Math.cos(a), 0, Math.sin(a)] });
  }
  return out;
}

/** The sky's `strike` at time `t` for a timeline: the newest that has struck, its `seq` its place in the list. */
export function strikeAt(list: readonly StrikeAt[], t: number): Strike | null {
  let i = -1;
  for (let k = 0; k < list.length && list[k]!.at <= t; k++) i = k;
  if (i < 0) return null;
  const s = list[i]!;
  return { seq: i + 1, power: s.power, toward: s.toward, distance: s.distance, age: t - s.at };
}

/** A gust on the page's timeline: when (page seconds) and how hard (0..1). */
export interface GustAt {
  at: number;
  strength: number;
}

/** How often the sky gusts (s between gusts), in a storm and in rain (the sky's builder, 2026-12-07). */
export const GUST_EVERY: Readonly<Record<'storm' | 'rain', readonly [number, number]>> = { storm: [5, 14], rain: [14, 40] };

/** A run of gusts at the sky's rate, seeded: `seconds` of them from `from`. */
export function skyGusts(seed: number, seconds: number, from = 0, every: readonly [number, number] = GUST_EVERY.storm): GustAt[] {
  const rnd = seeded(seedOf(`sky.gusts.${seed}`));
  const out: GustAt[] = [];
  const [a, b] = every;
  for (let t = from + 1 + (b - a) * 0.5 * rnd(); t < from + seconds; t += a + (b - a) * rnd()) out.push({ at: t, strength: 0.35 + 0.65 * rnd() });
  return out;
}

/** The sky's `gust` at time `t` for a timeline: the newest that has begun, its `seq` its place in the list; null when
 *  there has been none lately (as the sky sends it). */
export function gustAt(list: readonly GustAt[], t: number): Gust | null {
  let i = -1;
  for (let k = 0; k < list.length && list[k]!.at <= t; k++) i = k;
  if (i < 0 || t - list[i]!.at > 8) return null;
  return { seq: i + 1, strength: list[i]!.strength, age: t - list[i]!.at };
}
