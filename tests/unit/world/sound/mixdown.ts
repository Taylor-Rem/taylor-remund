// The world's sound mixed in Node, for measuring (plan WD4): the beds at the levels `targets` gives a state, panned as
// a StereoPannerNode pans a mono source, the grains where the streams put them and spread as the engine spreads them,
// the snow's hush as a low-pass on what is outside. It is a close model of the graph (engine.ts), not the graph itself:
// the wind's moving band is held at its middle and its gusts at their mean. Every fixed number of the graph comes from
// engine.ts's `GRAPH` (and its ceiling), never copied here. The browser's offline render of the real graph is the
// page's `?measure=1` (tests/unit/world/sound/spectrograms.ts): run it after any change to the graph.
import { biquad, dbToGain, seedOf, softCeiling, type Buf } from '../../../../src/workshop/view/world/sound/dsp.ts';
import { hear, panOf, targets, TUNING } from '../../../../src/workshop/view/world/sound/levels.ts';
import { CEILING_DB, GRAIN_SPREAD, GRAPH, KNEE_DB, THUNDER_STOP, type Rendered, type SourceId } from '../../../../src/workshop/view/world/sound/engine.ts';
import { Crackle, Stream, Thunderer, type ThunderVoice } from '../../../../src/workshop/view/world/sound/schedule.ts';
import { VARIANTS, grainRate } from '../../../../src/workshop/view/world/sound/render.ts';
import { loudnessOf } from '../../../../src/workshop/audio/measure.ts';
import type { SoundScene, Strike, V3 } from '../../../../src/workshop/view/world/contract.ts';
import type { SoundSky } from '../../../../src/dev-pages/world-sound/presets.ts';

export interface Mix {
  L: Buf;
  R: Buf;
  /** both channels' mean, for one-channel measures */
  mono: Buf;
  rolls: number;
  /** every thunder started, as scheduled */
  voices: ThunderVoice[];
}

const panLR = (pan: number): [number, number] => {
  const x = (Math.max(-1, Math.min(1, pan)) + 1) / 2;
  return [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
};

function addLoop(L: Buf, R: Buf | null, bed: Buf, gain: number, pan: number, offset: number): void {
  if (gain <= 0) return;
  const [gl, gr] = R ? panLR(pan) : [1, 0];
  const n = bed.length;
  const o = Math.floor(offset * n);
  for (let i = 0; i < L.length; i++) {
    const s = bed[(o + i) % n]! * gain;
    L[i]! += s * gl;
    if (R) R[i]! += s * gr;
  }
}

function addOne(L: Buf, R: Buf, g: Buf, at: number, gain: number, pan: number, rate = 1): void {
  if (gain <= 0) return;
  const [gl, gr] = panLR(pan);
  const len = Math.floor(g.length / rate);
  for (let i = 0; i < len && at + i < L.length; i++) {
    if (at + i < 0) continue;
    // playback at `rate`, linearly interpolated
    const x = i * rate;
    const k = Math.floor(x);
    const s = (g[k]! + ((g[k + 1] ?? 0) - g[k]!) * (x - k)) * gain;
    L[at + i]! += s * gl;
    R[at + i]! += s * gr;
  }
}

/** A thunder as the graph plays it: at `rate`, through a low-pass at its cutoff, at `gain`, panned; faded from `stopAt` if given. */
function addThunder(L: Buf, R: Buf, g: Buf, sr: number, at: number, v: ThunderVoice, gain: number, stopAt: number | null): void {
  if (gain <= 0) return;
  // rendered at its own rate (render.ts `grainRate`), played at `v.rate` on the context's
  const step = (v.rate * grainRate(v.kind, sr)) / sr;
  const len = Math.floor((g.length - 1) / step);
  const x = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const p = i * step;
    const k = Math.floor(p);
    x[i] = g[k]! + ((g[k + 1] ?? 0) - g[k]!) * (p - k);
  }
  biquad(x, sr, 'lowpass', v.cutoff, Math.SQRT1_2);
  const [gl, gr] = panLR(v.pan);
  const fade = Math.exp(-1 / (THUNDER_STOP.tau * sr));
  let f = 1;
  for (let i = 0; i < len && at + i < L.length; i++) {
    if (at + i < 0) continue;
    if (stopAt !== null && at + i >= stopAt) {
      f *= fade;
      if (at + i >= stopAt + THUNDER_STOP.after * sr) break;
    }
    const s = x[i]! * gain * f;
    L[at + i]! += s * gl;
    R[at + i]! += s * gr;
  }
}

/**
 * `seconds` of one state at one place, settled from the start. `flash(t)` drives the fallback thunder; `o.strike(t)`,
 * if given, is the sky's newest strike at `t` (the thunder by strike); `solo` keeps only those sources.
 */
export function mixdown(r: Rendered, sr: number, scene: SoundScene, sky: SoundSky, listener: V3, facing: V3, seconds: number, flash: (t: number) => number = () => 0, o: { seed?: number; solo?: readonly SourceId[]; strike?: (t: number) => Strike | null } = {}): Mix {
  const seed = o.seed ?? 1;
  const on = (id: SourceId): number => (!o.solo || o.solo.includes(id) ? 1 : 0);
  const n = Math.round(seconds * sr);
  // outside the glass (hushed by snow) and in the room (the fire)
  const oL = new Float32Array(n), oR = new Float32Array(n);
  const L = new Float32Array(n), R = new Float32Array(n);
  const tg = targets(sky, hear(scene, listener, facing));
  const at = GRAPH.offsets;
  addLoop(oL, oR, r.beds.glass, tg.glass * on('glass'), tg.pan.glass, at.glass);
  addLoop(oL, null, r.beds.wallL, tg.wall * on('wall'), 0, at.wallL);
  addLoop(oR, null, r.beds.wallR, tg.wall * on('wall'), 0, at.wallR);
  if (tg.wind > 0 && on('wind')) {
    const band = new Float32Array(n), low = new Float32Array(n);
    addLoop(band, null, r.beds.wind, 1, 0, at.wind);
    low.set(band);
    // the gusts at their mean
    biquad(band, sr, 'bandpass', GRAPH.windBandHz(0.5), GRAPH.windBand.q);
    biquad(low, sr, 'lowpass', GRAPH.windLowHz, GRAPH.windLowQ);
    const gBand = tg.wind * GRAPH.windGain(0.5), gLow = tg.wind * TUNING.windLow * GRAPH.windLowGain(0.5);
    const [gl, gr] = panLR(0);
    for (let i = 0; i < n; i++) {
      const s = band[i]! * gBand + low[i]! * gLow;
      oL[i]! += s * gl;
      oR[i]! += s * gr;
    }
  }
  addLoop(L, R, r.beds.breath, tg.breath * on('breath'), tg.pan.fire, at.breath);
  // the grains, in 60 steps a second as a page would step
  const crackle = new Crackle(seedOf(`crackle.${seed}`));
  const drops = new Stream(seedOf(`drops.${seed}`));
  const drips = new Stream(seedOf(`drips.${seed}`));
  const thunder = new Thunderer(seedOf(`thunder.${seed}`), { grumble: VARIANTS.grumble, roll: VARIANTS.roll, crack: VARIANTS.crack }, (kind, v) => r.grains[kind][v]!.length / grainRate(kind, sr));
  const voices: { v: ThunderVoice; at: number }[] = [];
  const stops = new Map<number, number>();
  const panFor = (toward: readonly number[]): number => panOf(listener, facing, [listener[0] + toward[0]! * 100, listener[1], listener[2] + toward[2]! * 100]);
  const dt = 1 / 60;
  let rolls = 0;
  const pick = (bufs: Buf[], u: number): Buf => bufs[Math.floor(u * bufs.length) % bufs.length]!;
  for (let i = 0; i * dt < seconds; i++) {
    const t = i * dt;
    const s0 = Math.round(t * sr);
    for (const g of crackle.step(dt, tg.crackle > 1e-4 ? tg.rate.crackle : 0)) {
      const s = GRAIN_SPREAD.crackle(g.r);
      addOne(L, R, pick(r.grains.crackle, g.r[0]), s0 + Math.round(g.at * sr), tg.crackle * s.gain * on('crackle'), tg.pan.fire + s.pan, s.rate);
    }
    for (const g of drops.step(dt, tg.drop > 1e-4 ? tg.rate.drop : 0)) {
      const s = GRAIN_SPREAD.drop(g.r);
      addOne(oL, oR, pick(r.grains.drop, g.r[0]), s0 + Math.round(g.at * sr), tg.drop * s.gain * on('drop'), tg.pan.overhead + s.pan, s.rate);
    }
    for (const g of drips.step(dt, tg.rate.drip)) {
      const s = GRAIN_SPREAD.drip(g.r);
      addOne(oL, oR, pick(r.grains.drip, g.r[0]), s0 + Math.round(g.at * sr), tg.drip * s.gain * on('drip'), tg.pan.glass + s.pan, s.rate);
    }
    const th = thunder.step(dt, flash(t), o.strike ? o.strike(t) : undefined, panFor);
    for (const x of th.stop) stops.set(x.id, s0 + Math.round(x.at * sr));
    for (const v of th.start) {
      rolls++;
      voices.push({ v, at: s0 + Math.round(v.at * sr) });
    }
  }
  for (const { v, at } of voices) addThunder(oL, oR, r.grains[v.kind][v.variant]!, sr, at, v, v.gain * tg.thunder * on('thunder'), stops.get(v.id) ?? null);
  biquad(oL, sr, 'lowpass', tg.hushHz, GRAPH.hushQ);
  biquad(oR, sr, 'lowpass', tg.hushHz, GRAPH.hushQ);
  const knee = dbToGain(KNEE_DB), ceil = dbToGain(CEILING_DB);
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = softCeiling(L[i]! + oL[i]!, knee, ceil);
    R[i] = softCeiling(R[i]! + oR[i]!, knee, ceil);
    mono[i] = (L[i]! + R[i]!) / 2;
  }
  return { L, R, mono, rolls, voices: voices.map((x) => x.v) };
}

/** The bench's loudness (K-weighted, loudest 100 ms), the two channels' powers summed. */
export function loudness2(L: Buf, R: Buf, sr: number): number {
  const a = loudnessOf(L, sr), b = loudnessOf(R, sr);
  return 10 * Math.log10(10 ** (a / 10) + 10 ** (b / 10));
}

/** The same after a 200 Hz high-pass, 24 dB an octave: what a laptop's speakers can play of it. */
export function loudnessSmall(L: Buf, R: Buf, sr: number): number {
  const hp = (b: Buf): Buf => {
    const c = b.slice();
    biquad(c, sr, 'highpass', 200);
    return biquad(c, sr, 'highpass', 200);
  };
  return loudness2(hp(L), hp(R), sr);
}

/** The loudness in a band (two biquads each side), for comparing one source with another where both sound. */
export function loudnessBand(L: Buf, R: Buf, sr: number, lo: number, hi: number): number {
  const bp = (b: Buf): Buf => {
    const c = b.slice();
    biquad(c, sr, 'highpass', lo);
    biquad(c, sr, 'highpass', lo);
    biquad(c, sr, 'lowpass', hi);
    return biquad(c, sr, 'lowpass', hi);
  };
  return loudness2(bp(L), bp(R), sr);
}

/** The share of half-second windows in which `thunder` is within 10 dB of `bed` (power): how much of the time thunder sounds. */
export function soundingShare(thunder: { L: Buf; R: Buf }, bed: { L: Buf; R: Buf }, sr: number): number {
  const w = Math.round(sr / 2);
  let on = 0, all = 0;
  for (let i = 0; i + w <= thunder.L.length; i += w) {
    let a = 0, c = 0;
    for (let k = i; k < i + w; k++) {
      a += thunder.L[k]! ** 2 + thunder.R[k]! ** 2;
      c += bed.L[k]! ** 2 + bed.R[k]! ** 2;
    }
    all++;
    if (a >= c * 0.1) on++;
  }
  return all ? on / all : 0;
}
