/**
 * The world's sound: the arithmetic (plan WD4). Pure functions over `Float32Array`s: no Web Audio, no DOM, no clock,
 * so every bed and grain is rendered the same in the browser and in Node and is measured in tests
 * (tests/unit/world/sound/). Randomness is seeded.
 *
 * The habits and several functions are the bench's (src/workshop/audio/dsp.ts at 5dd42d73: `seeded`, `seedOf`, the
 * RBJ biquad, `seamless`), copied rather than imported: the layer check forbids view/ importing audio/, and the
 * world's tree is self-contained on purpose. Keep the copies plain; do not grow a second synthesiser here.
 */

export type Buf = Float32Array;

/** mulberry32, as the bench has it: the imperfection of a sound is chosen, not rolled. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A string to a seed (FNV-1a). */
export function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => (g > 0 ? 20 * Math.log10(g) : -Infinity);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** White noise in -1..1, seeded. */
export function noise(n: number, rnd: () => number): Buf {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rnd() * 2 - 1;
  return out;
}

/** Pink noise (Paul Kellett's economy filter over white): the wash of rain, which white noise makes a hiss of. */
export function pink(n: number, rnd: () => number): Buf {
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
  }
  return out;
}

/** Brown noise (leaky integrated white): wind, a fire's breath, thunder. */
export function brown(n: number, rnd: () => number): Buf {
  const out = new Float32Array(n);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y = 0.997 * y + (rnd() * 2 - 1) * 0.06;
    out[i] = y;
  }
  return out;
}

/**
 * A slow seeded wobble in about -1..1: a sum of a few sines at seeded rates in [lo, hi] Hz with seeded phases. Smooth
 * and never periodic over a bed's length: the gusts of the wind, a fire's flicker, a crackle's bursts.
 */
export function wobble(rnd: () => number, lo: number, hi: number, voices = 4): (t: number) => number {
  const parts: { f: number; p: number; a: number }[] = [];
  for (let i = 0; i < voices; i++) parts.push({ f: lo + (hi - lo) * rnd(), p: rnd() * Math.PI * 2, a: 0.5 + rnd() * 0.5 });
  const norm = parts.reduce((s, q) => s + q.a, 0);
  return (t) => {
    let s = 0;
    for (const q of parts) s += q.a * Math.sin(2 * Math.PI * q.f * t + q.p);
    return s / norm;
  };
}

// ───────────────────────── filters (RBJ biquads, as the bench's) ─────────────────────────

export type BiquadKind = 'lowpass' | 'highpass' | 'bandpass';

export interface Coeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

export function biquadCoeffs(kind: BiquadKind, f: number, q: number, sr: number): Coeffs {
  const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr;
  const cw = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  let b0: number, b1: number, b2: number;
  switch (kind) {
    case 'lowpass':
      b0 = (1 - cw) / 2;
      b1 = 1 - cw;
      b2 = (1 - cw) / 2;
      break;
    case 'highpass':
      b0 = (1 + cw) / 2;
      b1 = -(1 + cw);
      b2 = (1 + cw) / 2;
      break;
    case 'bandpass':
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      break;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cw) / a0, a2: (1 - alpha) / a0 };
}

/** A biquad over `buf` in place (direct form I); `f` may move with time (recomputed every 64 samples). */
export function biquad(buf: Buf, sr: number, kind: BiquadKind, f: number | ((t: number) => number), q = Math.SQRT1_2): Buf {
  const fixed = typeof f === 'number';
  let c = biquadCoeffs(kind, fixed ? f : f(0), q, sr);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    if (!fixed && (i & 63) === 0) c = biquadCoeffs(kind, f(i / sr), q, sr);
    const x = buf[i]!;
    const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

// ───────────────────────── finishing ─────────────────────────

export function rmsOf(b: Buf): number {
  let s = 0;
  for (let i = 0; i < b.length; i++) s += b[i]! * b[i]!;
  return Math.sqrt(s / Math.max(1, b.length));
}

export function scale(b: Buf, g: number): Buf {
  for (let i = 0; i < b.length; i++) b[i]! *= g;
  return b;
}

export function removeMean(b: Buf): Buf {
  let m = 0;
  for (let i = 0; i < b.length; i++) m += b[i]!;
  m /= Math.max(1, b.length);
  for (let i = 0; i < b.length; i++) b[i]! -= m;
  return b;
}

/**
 * A loop that joins itself (the bench's `seamless`): the last `fade` seconds cross-faded into the first, equal power,
 * then the mean taken out, so a looped bed has no seam and no DC.
 */
export function seamless(buf: Buf, sr: number, fade: number): Buf {
  const n = Math.round(fade * sr);
  const len = buf.length - n;
  const out = buf.slice(0, len);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = buf[i]! * Math.sin((k * Math.PI) / 2) + buf[len + i]! * Math.cos((k * Math.PI) / 2);
  }
  return removeMean(out);
}

/**
 * A one-shot made safe to play: a 30 Hz high-pass (no DC, no thump), the mean out, and raised-cosine edges `fadeIn`
 * and `fadeOut` seconds long, so its first and last samples are silence.
 */
export function finish(buf: Buf, sr: number, fadeIn = 0.001, fadeOut = 0.004): Buf {
  biquad(buf, sr, 'highpass', 30);
  removeMean(buf);
  const nIn = Math.min(buf.length, Math.max(2, Math.round(fadeIn * sr)));
  for (let i = 0; i < nIn; i++) buf[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nIn);
  const nOut = Math.min(buf.length, Math.max(2, Math.round(fadeOut * sr)));
  for (let i = 0; i < nOut; i++) buf[buf.length - 1 - i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nOut);
  return buf;
}

/** Ease `v` toward `target` with time constant `tau` seconds over `dt`: the same path at any frame rate. */
export function ease(v: number, target: number, dt: number, tau: number): number {
  if (!(dt > 0)) return v;
  if (!(tau > 0)) return target;
  return target + (v - target) * Math.exp(-dt / tau);
}

/** The ceiling: straight to `knee`, then a tanh that never passes `ceiling` (both as gains). */
export function softCeiling(x: number, knee: number, ceiling: number): number {
  const a = Math.abs(x);
  if (a <= knee) return x;
  const room = ceiling - knee;
  return Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
}
