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
 * low rumble, and its crackle; thunder a body between 150 and 600 Hz, rough in its first second, over a deep roll.
 * Nothing is brighter than about 6 kHz.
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
export const VARIANTS: Readonly<Record<GrainId, number>> = { crackle: 12, drop: 12, drip: 3, thunder: 4 };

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
    case 'thunder': {
      // thunder some way off: a body between 150 and 600 Hz, rough in its first second, fading into a deep roll; its
      // attack is slow and its top cut, so it is never a crack
      const seconds = 8.5 + rnd() * 1.5;
      const n = Math.round(seconds * sr);
      const deep = brown(n, rnd);
      band(deep, sr, 30, 150);
      const body = brown(n, rnd);
      for (let i = 0; i < n; i++) body[i]! += (rnd() * 2 - 1) * 0.004; // some air in it
      band(body, sr, 150, 600);
      const rough = pink(n, rnd);
      band(rough, sr, 180, 900);
      toRms(deep, -24);
      toRms(body, -22);
      toRms(rough, -24);
      const humps: { at: number; rise: number; tau: number; a: number }[] = [];
      const count = 3 + Math.floor(rnd() * 3);
      let at = 0.15 + 0.3 * rnd();
      const first = at;
      for (let h = 0; h < count; h++) {
        humps.push({ at, rise: 0.35 + 0.55 * rnd(), tau: 0.7 + 1.6 * rnd(), a: (h === 0 ? 0.8 : 0.45 + 0.55 * rnd()) * Math.pow(0.85, h) });
        at += 0.6 + 1.4 * rnd();
      }
      const grumble = wobble(rnd, 1.5, 5, 4);
      // the roughness: a fast seeded flutter of the rough band, over the first second or so, then gone
      const flutter = wobble(rnd, 9, 23, 6);
      b = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let env = 0;
        for (const h of humps) {
          const u = t - h.at;
          if (u < 0) continue;
          env += h.a * (u < h.rise ? 0.5 - 0.5 * Math.cos((Math.PI * u) / h.rise) : Math.exp(-(u - h.rise) / h.tau));
        }
        const u = t - first;
        const roughEnv = u < 0 ? 0 : u < 1.1 ? 1 : Math.exp(-(u - 1.1) / 0.4);
        const fl = Math.max(0, 0.5 + 0.9 * flutter(t));
        // the body leads and the deep roll grows as it goes on, so it ends further away than it began
        const deepness = Math.min(1, 0.35 + t / 5);
        b[i] = (body[i]! * (0.75 + 0.25 * grumble(t)) + deep[i]! * deepness + rough[i]! * roughEnv * fl) * env;
      }
      finish(b, sr, 0.25, 1.2);
      break;
    }
  }
  return toPeak(b, GRAIN_PEAK_DB);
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
  for (const id of GRAIN_IDS) grains[id] = Array.from({ length: VARIANTS[id] }, (_, v) => renderGrain(id, v, sr));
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
    grains[id] = Array.from({ length: VARIANTS[id] }, (_, v) => renderGrain(id, v, sr));
    await yieldFn();
  }
  return { beds, grains };
}
