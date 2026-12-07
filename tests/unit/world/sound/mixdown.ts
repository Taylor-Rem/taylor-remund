// The world's sound mixed in Node, for measuring (plan WD4): the beds at the levels `targets` gives a state, panned as
// a StereoPannerNode pans a mono source, the grains where the streams put them, the snow's hush as a low-pass. It is a
// close model of the graph (engine.ts), not the graph itself: the wind's gusting filter is held at its mean, and the
// gusts' gain at their mean. The browser's offline render of the real graph is the page's `?measure=1`.
import { biquad, dbToGain, softCeiling, type Buf } from '../../../../src/workshop/view/world/sound/dsp.ts';
import { hear, targets } from '../../../../src/workshop/view/world/sound/levels.ts';
import type { Rendered } from '../../../../src/workshop/view/world/sound/engine.ts';
import { Crackle, Stream, Thunder } from '../../../../src/workshop/view/world/sound/schedule.ts';
import { VARIANTS } from '../../../../src/workshop/view/world/sound/render.ts';
import { seedOf } from '../../../../src/workshop/view/world/sound/dsp.ts';
import type { SoundScene, V3 } from '../../../../src/workshop/view/world/contract.ts';
import type { SoundSky } from '../../../../src/dev-pages/world-sound/presets.ts';

export interface Mix {
  L: Buf;
  R: Buf;
  /** both channels' mean, for one-channel measures */
  mono: Buf;
  rolls: number;
}

const panLR = (pan: number): [number, number] => {
  const x = (Math.max(-1, Math.min(1, pan)) + 1) / 2;
  return [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
};

function addLoop(L: Buf, R: Buf, bed: Buf, gain: number, pan: number | null, offset: number): void {
  if (gain <= 0) return;
  const [gl, gr] = pan === null ? [1, 0] : panLR(pan);
  const n = bed.length;
  const o = Math.floor(offset * n);
  for (let i = 0; i < L.length; i++) {
    const s = bed[(o + i) % n]! * gain;
    if (pan === null) L[i]! += s;
    else {
      L[i]! += s * gl;
      R[i]! += s * gr;
    }
  }
}

function addOne(L: Buf, R: Buf, g: Buf, at: number, gain: number, pan: number): void {
  const [gl, gr] = panLR(pan);
  for (let i = 0; i < g.length && at + i < L.length; i++) {
    if (at + i < 0) continue;
    L[at + i]! += g[i]! * gain * gl;
    R[at + i]! += g[i]! * gain * gr;
  }
}

/** `seconds` of one state at one place, settled from the start; `flash(t)` drives the thunder. */
export function mixdown(r: Rendered, sr: number, scene: SoundScene, sky: SoundSky, listener: V3, facing: V3, seconds: number, flash: (t: number) => number = () => 0, seed = 1): Mix {
  const n = Math.round(seconds * sr);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const tg = targets(sky, hear(scene, listener, facing));
  addLoop(L, R, r.beds.glass, tg.glass, tg.pan.glass, 0.11);
  // the wall: its two sides straight to left and right
  if (tg.wall > 0) {
    const wl = new Float32Array(n), wr = new Float32Array(n);
    addLoop(wl, wr, r.beds.wallL, tg.wall, null, 0.37);
    addLoop(wr, wl, r.beds.wallR, tg.wall, null, 0.73);
    for (let i = 0; i < n; i++) {
      L[i]! += wl[i]!;
      R[i]! += wr[i]!;
    }
  }
  // the wind at its mean gust, through its filter at the mean
  if (tg.wind > 0) {
    const w = new Float32Array(n);
    const z = new Float32Array(n);
    addLoop(w, z, r.beds.wind, tg.wind * 0.75, null, 0.53);
    biquad(w, sr, 'lowpass', 260 + 900 * sky.wind * 0.675, 0.6);
    const [gl, gr] = panLR(0);
    for (let i = 0; i < n; i++) {
      L[i]! += w[i]! * gl;
      R[i]! += w[i]! * gr;
    }
  }
  addLoop(L, R, r.beds.breath, tg.breath, tg.pan.fire, 0.29);
  // the grains, in 60 steps a second as a page would step
  const crackle = new Crackle(seedOf(`crackle.${seed}`));
  const drops = new Stream(seedOf(`drops.${seed}`));
  const drips = new Stream(seedOf(`drips.${seed}`));
  const thunder = new Thunder(seedOf(`thunder.${seed}`), VARIANTS.thunder);
  const dt = 1 / 60;
  let rolls = 0;
  for (let t = 0; t < seconds; t += dt) {
    const s0 = Math.round(t * sr);
    const pick = (bufs: Buf[], u: number): Buf => bufs[Math.floor(u * bufs.length) % bufs.length]!;
    for (const g of crackle.step(dt, tg.rate.crackle)) addOne(L, R, pick(r.grains.crackle, g.r[0]), s0 + Math.round(g.at * sr), tg.crackle * (0.2 + 0.8 * g.r[1] ** 2), tg.pan.fire);
    for (const g of drops.step(dt, tg.rate.drop)) addOne(L, R, pick(r.grains.drop, g.r[0]), s0 + Math.round(g.at * sr), tg.drop * (0.25 + 0.75 * g.r[1]), tg.pan.overhead + (g.r[2] - 0.5) * 0.5);
    for (const g of drips.step(dt, tg.rate.drip)) addOne(L, R, pick(r.grains.drip, g.r[0]), s0 + Math.round(g.at * sr), tg.drip * (0.4 + 0.6 * g.r[1]), tg.pan.glass + (g.r[2] - 0.5) * 0.6);
    for (const roll of thunder.step(dt, flash(t))) {
      rolls++;
      addOne(L, R, r.grains.thunder[roll.variant]!, s0 + Math.round(roll.at * sr), tg.thunder * roll.strength, roll.pan);
    }
  }
  if (tg.hushHz < 8999) {
    biquad(L, sr, 'lowpass', tg.hushHz, 0.5);
    biquad(R, sr, 'lowpass', tg.hushHz, 0.5);
  } else {
    biquad(L, sr, 'lowpass', 9000, 0.5);
    biquad(R, sr, 'lowpass', 9000, 0.5);
  }
  const knee = dbToGain(-15), ceil = dbToGain(-12);
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = softCeiling(L[i]!, knee, ceil);
    R[i] = softCeiling(R[i]!, knee, ceil);
    mono[i] = (L[i]! + R[i]!) / 2;
  }
  return { L, R, mono, rolls };
}
