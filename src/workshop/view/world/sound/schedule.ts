/**
 * The world's sound: when the grains fall (plan WD4). Pure and seeded: the same seed and the same steps give the same
 * events, at any frame rate's worth of steps to within the step (a stream's events depend on time, not on frames).
 */
import { seeded, wobble } from './dsp.ts';

/** One event of a stream: when, as seconds into this step, and three seeded numbers in 0..1 for what it is. */
export interface Grain {
  at: number;
  r: readonly [number, number, number];
}

/**
 * Events at a rate that may change every step (a Poisson process in the stream's own time): each step adds
 * `rate × dt` to a count, and an event falls each time the count passes the next seeded exponential threshold, placed
 * inside the step where it passed.
 */
export class Stream {
  private readonly rnd: () => number;
  private acc = 0;
  private next: number;
  constructor(seed: number) {
    this.rnd = seeded(seed);
    this.next = this.expo();
  }
  private expo(): number {
    return -Math.log(1 - this.rnd() * 0.999999);
  }
  step(dt: number, rate: number): Grain[] {
    const out: Grain[] = [];
    if (!(dt > 0) || !(rate > 0)) return out;
    const add = rate * dt;
    const from = this.acc;
    this.acc += add;
    while (this.acc >= this.next) {
      out.push({ at: ((this.next - from) / add) * dt, r: [this.rnd(), this.rnd(), this.rnd()] });
      this.next += this.expo();
    }
    // keep the numbers small over hours
    if (this.acc > 1e6) {
      this.next -= this.acc;
      this.acc = 0;
    }
    return out;
  }
}

/** A fire's crackle is bursty: a stream whose rate swells and falls on a slow seeded wobble. */
export class Crackle {
  private readonly stream: Stream;
  private readonly swell: (t: number) => number;
  private t = 0;
  constructor(seed: number) {
    this.stream = new Stream(seed);
    this.swell = wobble(seeded(seed ^ 0x5bd1e995), 0.08, 0.6, 4);
  }
  step(dt: number, rate: number): Grain[] {
    this.t += Math.max(0, dt);
    const k = Math.max(0, 0.15 + 1.4 * (0.5 + 0.5 * this.swell(this.t)) ** 2);
    return this.stream.step(dt, rate * k);
  }
}

/** Thunder: what a strike is, and how long after it the roll comes. */
export const THUNDER = {
  /** a rise of `flash` above this starts a strike */
  on: 0.12,
  /** the next strike is possible only once `flash` has stayed below this for `rearm` seconds (a strike's beats are about a second apart) */
  off: 0.04,
  rearm: 2.5,
  /** the roll comes this many seconds after the strike began */
  delay: [3, 8] as const,
} as const;

/** A roll to play: when (seconds into this step), which variant, how strong (0..1, from the strike's brightness). */
export interface Roll {
  at: number;
  variant: number;
  strength: number;
  pan: number;
}

/**
 * Hears `flash` and answers each strike with one roll, three to eight seconds later. One strike gives one roll
 * however many beats it has; the roll's strength is the brightest the strike was.
 */
export class Thunder {
  private readonly rnd: () => number;
  private armed = true;
  private quiet = 0;
  private pending: { left: number; peak: number; variant: number; pan: number }[] = [];
  /** strikes heard so far (the page shows it) */
  strikes = 0;
  private readonly variants: number;
  constructor(seed: number, variants: number) {
    this.rnd = seeded(seed);
    this.variants = variants;
  }
  /** Let go of every roll still waiting (after a silence, when the strike that made it was long ago). */
  forget(): void {
    this.pending = [];
  }
  /** rolls waiting */
  get waiting(): number {
    return this.pending.length;
  }
  step(dt: number, flash: number): Roll[] {
    const out: Roll[] = [];
    if (!(dt > 0)) return out;
    // the strike that is still flashing keeps its brightest
    const last = this.pending[this.pending.length - 1];
    if (last && !this.armed) last.peak = Math.max(last.peak, flash);
    if (this.armed && flash > THUNDER.on) {
      this.armed = false;
      this.quiet = 0;
      this.strikes++;
      const [a, b] = THUNDER.delay;
      // at most two rolls waiting: a storm of strikes does not pile thunder up
      if (this.pending.length < 2) this.pending.push({ left: a + (b - a) * this.rnd(), peak: flash, variant: Math.floor(this.rnd() * this.variants), pan: (this.rnd() * 2 - 1) * 0.35 });
    } else if (!this.armed) {
      this.quiet = flash < THUNDER.off ? this.quiet + dt : 0;
      if (this.quiet >= THUNDER.rearm) this.armed = true;
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      p.left -= dt;
      if (p.left <= 0) {
        out.push({ at: Math.max(0, dt + p.left), variant: p.variant, strength: Math.min(1, 0.45 + 0.55 * p.peak), pan: p.pan });
        this.pending.splice(i, 1);
      }
    }
    return out;
  }
}
