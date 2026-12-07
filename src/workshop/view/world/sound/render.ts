/**
 * The world's sound: what is rendered (plan WD4). Beds are loops long enough not to be heard as loops (ten seconds and
 * more, each a different length so no two line up); grains are short one-shots in seeded variants. All pure, all
 * seeded: the same id and variant are the same samples in the browser and in Node.
 *
 * Every bed leaves here at the same RMS (`BED_RMS_DB`) and every grain at the same peak (`GRAIN_PEAK_DB`), so the mix's
 * levels (levels.ts `TUNING`) are the only place a level is chosen.
 *
 * Where each sound's weight lies, so that it is heard on a laptop's speakers (which play almost nothing under 200 Hz)
 * and nothing hisses: rain behind glass between about 400 Hz and 3 kHz; the wind a band the live graph slides between
 * 200 and 800 Hz with the gusts, a little low breath under it; the fire a soft mid breath (300 Hz to 1.5 kHz) over a
 * low rumble, and its crackle; thunder a body between 150 and 600 Hz over a deep roll (the sub-bass for headphones),
 * and the near strike's tearing crack between 600 Hz and 5 kHz. Nothing is brighter than about 6 kHz.
 */
import { biquad, brown, dbToGain, finish, noise, pink, removeMean, rmsOf, scale, seamless, seedOf, seeded, wobble, type Buf } from './dsp.ts';

/** Every bed's RMS as rendered (dBFS). */
export const BED_RMS_DB = -20;
/** Every grain's peak as rendered (dBFS). */
export const GRAIN_PEAK_DB = -3;

export const BED_IDS = ['glass', 'wallL', 'wallR', 'wind', 'breath'] as const;
export type BedId = (typeof BED_IDS)[number];

export const GRAIN_IDS = ['crackle', 'drop', 'drip', 'grumble', 'roll', 'crack'] as const;
export type GrainId = (typeof GRAIN_IDS)[number];

/** How many seeded variants of each grain. */
export const VARIANTS: Readonly<Record<GrainId, number>> = { crackle: 12, drop: 12, drip: 3, grumble: 5, roll: 4, crack: 3 };

/** Thunder's three kinds, by how big and how near the strike (levels.ts `thunderOf` chooses). */
export const THUNDER_KINDS = ['grumble', 'roll', 'crack'] as const;
export type ThunderKind = (typeof THUNDER_KINDS)[number];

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
/** A band, steeply: two high-passes and two low-passes (24 dB an octave each side). */
const band = (b: Buf, sr: number, lo: number, hi: number): Buf => {
  if (lo > 0) {
    biquad(b, sr, 'highpass', lo);
    biquad(b, sr, 'highpass', lo);
  }
  biquad(b, sr, 'lowpass', hi);
  return biquad(b, sr, 'lowpass', hi);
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
      // the wash on the nearest glass: a soft mid patter, the glass having taken its top off
      b = band(pink(n, rnd), sr, 400, 3000);
      const t = ticks(n, sr, rnd, 220, 0.0012);
      band(t, sr, 500, 2600);
      toRms(t, -32);
      toRms(b, -24);
      const w = wobble(rnd, 0.04, 0.21);
      for (let i = 0; i < n; i++) b[i] = (b[i]! + t[i]!) * (1 + 0.12 * w(i / sr));
      break;
    }
    case 'wallL':
    case 'wallR': {
      // the broad wall: darker than the wash, two decorrelated sides, breathing slowly
      b = band(pink(n, rnd), sr, 300, 1900);
      const t = ticks(n, sr, rnd, 90, 0.0018);
      band(t, sr, 300, 2000);
      toRms(t, -36);
      toRms(b, -24);
      const w = wobble(rnd, 0.03, 0.13);
      for (let i = 0; i < n; i++) b[i] = (b[i]! + t[i]!) * (1 + 0.16 * w(i / sr));
      break;
    }
    case 'wind': {
      // the stuff of wind: broad noise for the live graph to make a moving band of, and a low breath under it
      b = band(pink(n, rnd), sr, 120, 1600);
      const low = brown(n, rnd);
      band(low, sr, 45, 200);
      toRms(low, -32);
      toRms(b, -24);
      for (let i = 0; i < n; i++) b[i]! += low[i]!;
      break;
    }
    case 'breath': {
      // the fire's breath: a soft mid wavering (the draw of the flames) over a quiet low rumble
      b = band(pink(n, rnd), sr, 300, 1500);
      const rumble = brown(n, rnd);
      band(rumble, sr, 45, 260);
      toRms(rumble, -32);
      toRms(b, -24);
      const fast = wobble(rnd, 1.8, 6.5, 5);
      const slow = wobble(rnd, 0.25, 1.2, 4);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        b[i] = b[i]! * (1 + 0.22 * fast(t)) * (1 + 0.35 * slow(t)) + rumble[i]! * (1 + 0.15 * slow(t));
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
    const a = i - at < att ? 0.5 - 0.5 * Math.cos((Math.PI * (i - at)) / att) : 1;
    out[i]! += Math.sin(ph) * env * a;
    if (i - at >= att) env *= k;
    if (env < amp * 1e-4) break;
  }
}

/** A decaying noise burst added into `out` from sample `at`, band-limited round `f`, with a raised-cosine attack. */
function snap(out: Buf, sr: number, rnd: () => number, at: number, amp: number, tau: number, f: number, q: number, attack = 0): void {
  const att = Math.round(attack * sr);
  const len = att + Math.round(tau * 7 * sr);
  const s = noise(len, rnd);
  const k = Math.exp(-1 / (tau * sr));
  let env = amp;
  for (let i = 0; i < len; i++) {
    if (i < att) s[i]! *= amp * (0.5 - 0.5 * Math.cos((Math.PI * i) / att));
    else {
      s[i]! *= env;
      env *= k;
    }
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
        snap(b, sr, rnd, at, s === 0 ? 1 : 0.3 + 0.6 * rnd(), 0.0006 + 0.0018 * rnd(), 1400 + 2600 * rnd(), 0.9);
        at += Math.round((0.003 + 0.012 * rnd()) * sr);
      }
      if (rnd() < 0.5) ping(b, sr, Math.round(0.002 * sr), 220 + 220 * rnd(), 0.35, 0.007 + 0.006 * rnd());
      biquad(b, sr, 'lowpass', 5500);
      finish(b, sr, 0.0005, 0.01);
      break;
    }
    case 'drop': {
      // a drop on the roof's glass from underneath: a dull knock with a soft attack, no ring, no top
      b = new Float32Array(Math.round(0.09 * sr));
      const at = Math.round(0.001 * sr);
      const attack = 0.002 + 0.003 * rnd();
      snap(b, sr, rnd, at, 0.7, 0.004 + 0.006 * rnd(), 500 + 1300 * rnd(), 1, attack);
      ping(b, sr, at, 340 + 420 * rnd(), 0.5, 0.008 + 0.008 * rnd(), 0.96, 0.03, attack);
      band(b, sr, 0, 3200);
      finish(b, sr, 0.0005, 0.01);
      break;
    }
    case 'drip': {
      // a drop from an eave landing on wood or stone: a small dull tap, falling a little
      b = new Float32Array(Math.round(0.12 * sr));
      const at = Math.round(0.001 * sr);
      ping(b, sr, at, 220 + 460 * rnd(), 1, 0.012 + 0.012 * rnd(), 0.88 + 0.1 * rnd(), 0.04, 0.0015);
      snap(b, sr, rnd, at, 0.3, 0.002, 500 + 300 * rnd(), 1.2, 0.001);
      band(b, sr, 0, 2400);
      finish(b, sr, 0.001, 0.015);
      break;
    }
    case 'grumble':
    case 'roll':
    case 'crack':
      b = renderThunder(id, rnd, sr);
      break;
  }
  return toPeak(b, GRAIN_PEAK_DB);
}

/**
 * Thunder (Taylor, 2026-12-07: "don't be afraid of loud thunder after a lightning strike ... small and big strikes ...
 * almost a continuous noise of thunder outside"), in three kinds:
 *
 *   grumble  far and small: a low grumble swelling slowly and taking five to fifteen seconds to die, many of them
 *            overlapping in a storm so that thunder is nearly always somewhere
 *   roll     middling: a boom, then a long roll
 *   crack    near and big: a tearing crack and a heavy boom, then a roll that runs on and comes back off the canyon's
 *            far wall
 *
 * Each with its body between 150 and 600 Hz (a laptop plays it) over a deep band (headphones). The live graph takes
 * the top off by the strike's distance and sets the level by its size.
 */
function renderThunder(kind: ThunderKind, rnd: () => number, sr: number): Buf {
  const seconds = kind === 'grumble' ? 8 + 4 * rnd() : kind === 'roll' ? 12 + 3 * rnd() : 17 + 3 * rnd();
  const n = Math.round(seconds * sr);
  const deep = brown(n, rnd);
  band(deep, sr, 28, 150);
  const body = brown(n, rnd);
  for (let i = 0; i < n; i++) body[i]! += (rnd() * 2 - 1) * 0.004; // some air in it
  band(body, sr, 150, 600);
  const rough = pink(n, rnd);
  band(rough, sr, 180, kind === 'grumble' ? 700 : 1400);
  toRms(deep, -27);
  toRms(body, -22);
  toRms(rough, -23);
  // the roll: humps of sound, each swelling and dying; a grumble's are slow and many, a near roll's quicker
  const humps: { at: number; rise: number; tau: number; a: number }[] = [];
  const count = kind === 'grumble' ? 4 + Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 3);
  let at = kind === 'grumble' ? 0.3 + 0.8 * rnd() : kind === 'roll' ? 0.5 + 0.4 * rnd() : 0.9 + 0.5 * rnd();
  for (let h = 0; h < count; h++) {
    const slow = kind === 'grumble';
    humps.push({ at, rise: slow ? 0.7 + 1.2 * rnd() : 0.3 + 0.5 * rnd(), tau: slow ? 1.4 + 2 * rnd() : 0.8 + 1.8 * rnd(), a: (0.5 + 0.5 * rnd()) * Math.pow(slow ? 0.92 : 0.82, h) });
    at += slow ? 0.9 + 1.8 * rnd() : 0.6 + 1.5 * rnd();
  }
  const grumble = wobble(rnd, 1.5, 5, 4);
  const flutter = wobble(rnd, 9, 23, 6);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let env = 0;
    for (const h of humps) {
      const u = t - h.at;
      if (u < 0) continue;
      env += h.a * (u < h.rise ? 0.5 - 0.5 * Math.cos((Math.PI * u) / h.rise) : Math.exp(-(u - h.rise) / h.tau));
    }
    // the deep band grows as it goes on: it ends further away than it began
    const deepness = Math.min(1, 0.45 + t / 5);
    const fl = Math.max(0, 0.5 + 0.9 * flutter(t));
    out[i] = (body[i]! * (0.75 + 0.25 * grumble(t)) + deep[i]! * deepness + rough[i]! * 0.5 * fl) * env;
  }
  if (kind === 'roll' || kind === 'crack') {
    // the boom: a heavy low thump at the start, with the body's band in it so a laptop has it too
    const boomAt = kind === 'crack' ? 0.04 + 0.03 * rnd() : 0.05;
    const boomLen = Math.round(3 * sr);
    const lo = brown(boomLen, rnd);
    band(lo, sr, 30, 220);
    const mid = brown(boomLen, rnd);
    band(mid, sr, 160, 700);
    toRms(lo, -30);
    toRms(mid, -17.5);
    const tau = kind === 'crack' ? 0.75 + 0.3 * rnd() : 0.55 + 0.3 * rnd();
    const a = kind === 'crack' ? 2.6 : 1.5;
    const att = Math.round(0.018 * sr);
    const o = Math.round(boomAt * sr);
    for (let i = 0; i < boomLen && o + i < n; i++) {
      const e = i < att ? 0.5 - 0.5 * Math.cos((Math.PI * i) / att) : Math.exp(-(i - att) / sr / tau);
      out[o + i]! += (lo[i]! + mid[i]!) * e * a;
    }
  }
  if (kind === 'crack') {
    // the tear: a ragged run of bright bursts over a few tenths of a second, the first the hardest
    const tearLen = Math.round(0.9 * sr);
    const tear = new Float32Array(tearLen);
    const bursts = 26 + Math.floor(rnd() * 16);
    let tt = 0;
    for (let k = 0; k < bursts && tt < 0.6; k++) {
      const amp = (k === 0 ? 1 : 0.25 + 0.75 * rnd()) * Math.exp(-tt / 0.28);
      snap(tear, sr, rnd, Math.round(tt * sr), amp, 0.004 + 0.016 * rnd(), 700 + 3300 * rnd(), 0.7, 0.0015);
      tt += 0.004 + 0.03 * rnd() * (1 + tt * 3);
    }
    // a broad hiss of the tear under the bursts, in the same band
    const hiss = noise(tearLen, rnd);
    band(hiss, sr, 500, 4500);
    toRms(hiss, -26);
    for (let i = 0; i < tearLen; i++) tear[i]! += hiss[i]! * Math.exp(-i / sr / 0.12) * (i < 0.002 * sr ? i / (0.002 * sr) : 1);
    biquad(tear, sr, 'lowpass', 6000);
    toPeak(tear, -2);
    for (let i = 0; i < tearLen && i < n; i++) out[i]! += tear[i]!;
    // the canyon's far wall gives it back: the first seconds again, later, softer and darker, twice
    const first = out.slice(0, Math.round(3.5 * sr));
    band(first, sr, 90, 1500);
    for (const [delay, gain] of [[1.9 + 1.2 * rnd(), 0.36], [4.6 + 1.6 * rnd(), 0.16]] as const) {
      for (const smear of [0, 0.035, 0.08]) {
        const o = Math.round((delay + smear) * sr);
        for (let i = 0; i < first.length && o + i < n; i++) out[o + i]! += first[i]! * gain * (smear === 0 ? 0.5 : 0.3);
      }
    }
  }
  removeMean(out);
  finish(out, sr, kind === 'crack' ? 0.001 : 0.25, 2.5);
  return out;
}

/**
 * The rate a grain is rendered at for a context at `sr`: thunder at half (nothing in it is above 6 kHz, and it is
 * long: half the samples to make, to hand over and to hold), everything else at the context's own.
 */
export function grainRate(id: GrainId, sr: number): number {
  return (THUNDER_KINDS as readonly string[]).includes(id) ? sr / 2 : sr;
}

/** Everything rendered, ready to be made into buffers. */
export interface Rendered {
  beds: Record<BedId, Buf>;
  grains: Record<GrainId, Buf[]>;
}

/** Render every bed and grain at `sr` (pure; about a tenth of a second of work each for the beds). */
export function renderAll(sr: number): Rendered {
  const beds = {} as Record<BedId, Buf>;
  for (const id of BED_IDS) beds[id] = renderBed(id, sr);
  const grains = {} as Record<GrainId, Buf[]>;
  for (const id of GRAIN_IDS) grains[id] = Array.from({ length: VARIANTS[id] }, (_, v) => renderGrain(id, v, grainRate(id, sr)));
  return { beds, grains };
}

/** The same work in pieces, yielding between them, so a page stays responsive while it renders. */
export async function renderAllSoftly(sr: number, yieldFn: () => Promise<void>): Promise<Rendered> {
  const beds = {} as Record<BedId, Buf>;
  for (const id of BED_IDS) {
    beds[id] = renderBed(id, sr);
    await yieldFn();
  }
  const grains = {} as Record<GrainId, Buf[]>;
  for (const id of GRAIN_IDS) {
    grains[id] = Array.from({ length: VARIANTS[id] }, (_, v) => renderGrain(id, v, grainRate(id, sr)));
    await yieldFn();
  }
  return { beds, grains };
}
