// The sound page's presets: the six weathers as the sound hears them (the SkyState values it follows), and the six
// states that are measured offline (a weather at a place). Development furniture only.
//
// The weathers' values are this page's guess at what the sky sends for each (builder-12's sky decides the real ones;
// the sound follows whatever it sends). `dark` is the page's own slider and is left alone by a weather.

import type { SkyState, ViewId, Weather } from '../../workshop/view/world/contract.ts';

export type SoundSky = Pick<SkyState, 'rain' | 'snow' | 'wind' | 'wet' | 'dark' | 'flash'>;

export const WEATHER_SKY: Readonly<Record<Weather, Omit<SoundSky, 'dark' | 'flash'>>> = {
  clear: { rain: 0, snow: 0, wind: 0.1, wet: 0 },
  cloudy: { rain: 0, snow: 0, wind: 0.45, wet: 0 },
  rain: { rain: 0.6, snow: 0, wind: 0.3, wet: 0.85 },
  storm: { rain: 1, snow: 0, wind: 0.85, wet: 1 },
  fog: { rain: 0, snow: 0, wind: 0.05, wet: 0.5 },
  snow: { rain: 0, snow: 0.85, wind: 0.3, wet: 0 },
};

/** A state measured offline: a weather, a place, how dark, and whether a strike comes (its flash at 0.5 s). */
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
  { id: 'storm-night-relax', weather: 'storm', place: 'relax', dark: 1, strike: true },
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
