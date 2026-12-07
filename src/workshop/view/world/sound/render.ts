/**
 * The world's sound: what is rendered (plan WD4). Beds are loops long enough not to be heard as loops (ten seconds and
 * more, each a different length so no two line up); grains are short one-shots in seeded variants. All pure, all
 * seeded: the same id and variant are the same samples in the browser and in Node.
 *
 * Every bed leaves here at the same RMS (`BED_RMS_DB`) and every grain at the same peak (`GRAIN_PEAK_DB`), so the mix's
 * levels (tuning.ts) are the only place a level is chosen. Nothing here is brighter than about 7 kHz: rain must be a
 * wash, never a hiss.
 */
import { biquad, brown, dbToGain, finish, noise, pink, removeMean, rmsOf, scale, seamless, seedOf, seeded, wobble, type Buf } from './dsp.ts';

/** Every bed's RMS as rendered (dBFS). */
export const BED_RMS_DB = -20;
/** Every grain's peak as rendered (dBFS). */
export const GRAIN_PEAK_DB = -3;

export const BED_IDS = ['glass', 'wallL', 'wallR', 'wind', 'breath'] as const;
export type BedId = (typeof BED_IDS)[number];

export const GRAIN_IDS = ['crackle', 'drop', 'drip', 'thunder'] as const;
export type GrainId = (typeof GRAIN_IDS)[number];

/** How many seeded variants of each grain. */
export const VARIANTS: Readonly<Record<GrainId, number>> = { crackle: 12, drop: 10, drip: 8, thunder: 4 };

/** Each bed's length in seconds (before its seam is folded in): long, and no two alike. */
export const BED_SECONDS: Readonly<Record<BedId, number>> = { glass: 11.3, wallL: 12.7, wallR: 13.3, wind: 13.9, breath: 10.7 };
const SEAM = 0.6;

const toRms = (b: Buf, db: number): Buf => {
  const r = rmsOf(b);
  return r > 0 ? scale(b, dbToGain(db) / r) : b;
};
const toPeak = (b: Buf, db: number): Buf => {
  let p = 0;
  for (let i = 0; i < b.length; i++) p = Math.max(p, Math.abs(b[i]!));
  return p > 0 ? scale(b, dbToGain(db) / p) : b;
};

/** Tiny ticks scattered at `perSecond`, each a decaying noise blip, amplitudes mostly small: the texture of drops in a wash. */
function ticks(n: number, sr: number, rnd: () => number, perSecond: number, tau: number): Buf {
  const out = new Float32Array(n);
  const count = Math.round((n / sr) * perSecond);
  const len = Math.round(tau * 6 * sr);
  const k = Math.exp(-1 / (tau * sr));
  for (let c = 0; c < count; c++) {
    const at = Math.floor(rnd() * n);
    const a = Math.pow(rnd(), 3);
    let env = a;
    for (let i = 0; i < len; i++) {
      out[(at + i) % n]! += (rnd() * 2 - 1) * env; // wraps, so the loop's seam has ticks too
      env *= k;
    }
  }
  return out;
}

/** One bed, rendered at `sr`: a seamless loop at `BED_RMS_DB`. */
export function renderBed(id: BedId, sr: number): Buf {
  const rnd = seeded(seedOf(`world.sound.${id}`));
  const n = Math.round(BED_SECONDS[id] * sr);
  let b: Buf;
  switch (id) {
    case 'glass': {
      // the wash on the nearest glass: pink noise in the middle of the band, and drops too small to tell apart
      b = pink(n, rnd);
      biquad(b, sr, 'highpass', 450);
      biquad(b, sr, 'lowpass', 4200);
      const t = ticks(n, sr, rnd, 260, 0.0009);
      biquad(t, sr, 'bandpass', 2600, 0.7);
      toRms(t, -33);
      toRms(b, -24);
      const w = wobble(rnd, 0.04, 0.21);
      for (let i = 0; i < n; i++) b[i] = (b[i]! + t[i]!) * (1 + 0.12 * w(i / sr));
      biquad(b, sr, 'lowpass', 5200);
      break;
    }
    case 'wallL':
    case 'wallR': {
      // the broad wall: darker and wider than the wash, two decorrelated sides, breathing slowly
      b = pink(n, rnd);
      biquad(b, sr, 'highpass', 110);
      biquad(b, sr, 'lowpass', 2300);
      biquad(b, sr, 'lowpass', 3400);
      const t = ticks(n, sr, rnd, 90, 0.0015);
      biquad(t, sr, 'lowpass', 2600);
      toRms(t, -37);
      toRms(b, -24);
      const w = wobble(rnd, 0.03, 0.13);
      for (let i = 0; i < n; i++) b[i] = (b[i]! + t[i]!) * (1 + 0.16 * w(i / sr));
      break;
    }
    case 'wind': {
      // wind through the house: low, round; the gusts are made live (index), not here, so its level follows `wind`
      b = brown(n, rnd);
      biquad(b, sr, 'highpass', 55);
      biquad(b, sr, 'lowpass', 650);
      // a faint moan, its pitch wandering
      const m = pink(n, rnd);
      const mw = wobble(rnd, 0.02, 0.09, 3);
      biquad(m, sr, 'bandpass', (t) => 430 + 170 * mw(t), 5);
      toRms(m, -36);
      toRms(b, -24);
      for (let i = 0; i < n; i++) b[i]! += m[i]!;
      break;
    }
    case 'breath': {
      // the fire's low breath: a rumble that flutters, with a little flame-hiss well under it
      b = brown(n, rnd);
      biquad(b, sr, 'highpass', 45);
      biquad(b, sr, 'lowpass', 300);
      const h = pink(n, rnd);
      biquad(h, sr, 'bandpass', 750, 0.8);
      toRms(h, -40);
      toRms(b, -24);
      const fast = wobble(rnd, 1.8, 6.5, 5);
      const slow = wobble(rnd, 0.15, 0.55, 3);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        b[i] = (b[i]! + h[i]!) * (1 + 0.3 * fast(t)) * (1 + 0.18 * slow(t));
      }
      break;
    }
  }
  removeMean(b);
  const out = seamless(b, sr, SEAM);
  return toRms(out, BED_RMS_DB);
}

/** A decaying sine added into `out` from sample `at`; `glide` multiplies its frequency to that over `glideTime`. */
function ping(out: Buf, sr: number, at: number, f: number, amp: number, tau: number, glide = 1, glideTime = 0.03, attack = 0.0006): void {
  let ph = 0;
  const k = Math.exp(-1 / (tau * sr));
  const att = Math.max(1, Math.round(attack * sr));
  let env = amp;
  for (let i = at; i < out.length; i++) {
    const t = (i - at) / sr;
    ph += (2 * Math.PI * f * Math.pow(glide, Math.min(1, t / glideTime))) / sr;
    out[i]! += Math.sin(ph) * env * (i - at < att ? (i - at) / att : 1);
    env *= k;
    if (env < amp * 1e-4) break;
  }
}

/** A decaying noise snap added into `out` from sample `at`, band-limited round `f`. */
function snap(out: Buf, sr: number, rnd: () => number, at: number, amp: number, tau: number, f: number, q: number): void {
  const len = Math.round(tau * 7 * sr);
  const s = noise(len, rnd);
  const k = Math.exp(-1 / (tau * sr));
  let env = amp;
  for (let i = 0; i < len; i++) {
    s[i]! *= env;
    env *= k;
  }
  biquad(s, sr, 'bandpass', f, q);
  for (let i = 0; i < len && at + i < out.length; i++) out[at + i]! += s[i]! * 3;
}

/** One grain, variant `v`, at `sr`: safe edges, no DC, its peak at `GRAIN_PEAK_DB`. */
export function renderGrain(id: GrainId, v: number, sr: number): Buf {
  const rnd = seeded(seedOf(`world.sound.${id}#${v % VARIANTS[id]}`));
  let b: Buf;
  switch (id) {
    case 'crackle': {
      // a crackle is a little cluster of snaps, and sometimes the low pop of a pocket of sap
      b = new Float32Array(Math.round(0.09 * sr));
      const snaps = 1 + Math.floor(rnd() * 4);
      let at = Math.round(0.002 * sr);
      for (let s = 0; s < snaps; s++) {
        snap(b, sr, rnd, at, s === 0 ? 1 : 0.3 + 0.6 * rnd(), 0.0006 + 0.0018 * rnd(), 1300 + 3000 * rnd(), 0.9);
        at += Math.round((0.003 + 0.012 * rnd()) * sr);
      }
      if (rnd() < 0.5) ping(b, sr, Math.round(0.002 * sr), 120 + 140 * rnd(), 0.35, 0.007 + 0.006 * rnd());
      biquad(b, sr, 'lowpass', 6000);
      finish(b, sr, 0.0005, 0.01);
      break;
    }
    case 'drop': {
      // a drop on the glass overhead: a soft tap with a short glassy ring
      b = new Float32Array(Math.round(0.07 * sr));
      const at = Math.round(0.001 * sr);
      snap(b, sr, rnd, at, 0.8, 0.001 + 0.0008 * rnd(), 2000 + 1600 * rnd(), 1.1);
      ping(b, sr, at, 2700 + 1700 * rnd(), 0.22, 0.004 + 0.004 * rnd());
      ping(b, sr, at, 420 + 300 * rnd(), 0.4, 0.004 + 0.002 * rnd());
      biquad(b, sr, 'lowpass', 6500);
      finish(b, sr, 0.0005, 0.008);
      break;
    }
    case 'drip': {
      // a drip into water on a sill: the bubble's rising "plip"
      b = new Float32Array(Math.round(0.16 * sr));
      const at = Math.round(0.002 * sr);
      ping(b, sr, at, 620 + 620 * rnd(), 1, 0.016 + 0.018 * rnd(), 1.45 + 0.35 * rnd(), 0.02 + 0.02 * rnd(), 0.001);
      snap(b, sr, rnd, at, 0.25, 0.0008, 2400, 1);
      biquad(b, sr, 'lowpass', 5000);
      finish(b, sr, 0.001, 0.02);
      break;
    }
    case 'thunder': {
      // a long low roll: several rumbles that swell and fade, never a crack (its attack is slow and its top is cut)
      const seconds = 8.5 + rnd() * 1.5;
      const n = Math.round(seconds * sr);
      const deep = brown(n, rnd);
      biquad(deep, sr, 'lowpass', 140);
      biquad(deep, sr, 'lowpass', 160);
      const roll = brown(n, rnd);
      biquad(roll, sr, 'lowpass', 420);
      biquad(roll, sr, 'highpass', 70);
      toRms(deep, -20);
      toRms(roll, -26);
      const humps: { at: number; rise: number; tau: number; a: number }[] = [];
      const count = 3 + Math.floor(rnd() * 3);
      let at = 0.15 + 0.3 * rnd();
      for (let h = 0; h < count; h++) {
        humps.push({ at, rise: 0.35 + 0.55 * rnd(), tau: 0.7 + 1.6 * rnd(), a: (h === 0 ? 0.8 : 0.45 + 0.55 * rnd()) * Math.pow(0.85, h) });
        at += 0.6 + 1.4 * rnd();
      }
      const grumble = wobble(rnd, 1.5, 5, 4);
      b = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let env = 0;
        for (const h of humps) {
          const u = t - h.at;
          if (u < 0) continue;
          env += h.a * (u < h.rise ? 0.5 - 0.5 * Math.cos((Math.PI * u) / h.rise) : Math.exp(-(u - h.rise) / h.tau));
        }
        b[i] = (deep[i]! + roll[i]! * (0.7 + 0.3 * grumble(t))) * env;
      }
      finish(b, sr, 0.25, 1.2);
      break;
    }
  }
  return toPeak(b, GRAIN_PEAK_DB);
}
