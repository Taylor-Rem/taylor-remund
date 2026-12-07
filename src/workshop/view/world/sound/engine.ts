/**
 * The world's sound: the graph (plan WD4). Web Audio used directly, on any `BaseAudioContext`, so the page's live
 * context and an `OfflineAudioContext` (the measuring) run the very same code:
 *
 *   glass bed   → gain → pan ──────────────┐
 *   wall L+R    → merge → gain ────────────┤
 *   wind bed    → band-pass (moves) → gain ┤
 *               → low-pass → gain ─────────┤→ outside → hush (low-pass) ┐
 *   grains: drop, drip → gain → pan; thunder → low-pass → gain → pan ┘                          ├→ bus → master (on, off, mute) → ceiling → out
 *   fire breath → gain → pan, crackle grains → gain → pan → room ───────┘
 *
 * AFTER ANY CHANGE TO THE GRAPH, run the browser check: nothing in `npm run verify` hears the graph itself. The unit
 * tests measure a model of it in Node (tests/unit/world/sound/mixdown.ts), which takes its numbers from `GRAPH` below;
 * only the browser renders the real nodes. With a development server running (`npm run dev -- --port 4330 --ignore-lock`):
 *
 *   node tests/unit/world/sound/spectrograms.ts "http://localhost:4330/dev/world-sound/?measure=1" shots/wd/sound
 *
 * (on Taylor's machine through shots/p2/lead/browser-run.sh, one browser job at a time). It fails on any line broken.
 *
 * A trap: a low-pass or high-pass BiquadFilterNode reads its `Q` in decibels, not as the linear Q of the usual formulas
 * (a band-pass's is linear). `qDb` turns one into the other; `GRAPH` keeps the linear values the Node model uses.
 *
 * `step` is called once a frame with `now` (the context's time, or the offline render's): it eases every level over
 * `dt` (nothing follows the frame rate), sets the nodes, and starts the grains that fall in this step a little ahead
 * of `now`, so none starts in the past. The wind's band and level follow a gust (0..1): the sky's gusts when its
 * state has `gust` (one swell each, and the rain thrown at the glass swells the glass bed and the drops with it,
 * schedule.ts `Gusts`), or the wind's own wobble for an older sky.
 */
import type { SkyState, SoundScene, V3 } from '../contract.ts';
import { dbToGain, ease, seedOf, seeded, softCeiling, wobble, type Buf } from './dsp.ts';
import { hear, panOf, targets, TUNING, type SkyHeard } from './levels.ts';
import { VARIANTS, GRAIN_IDS, THUNDER_KINDS, grainRate, type GrainId, type Rendered } from './render.ts';
import { Crackle, Gusts, Stream, Thunderer, type Blow, type Grain, type ThunderVoice } from './schedule.ts';
import type { ThunderKind } from './render.ts';

/** Grains start this far ahead of `now` (s): late enough never to be in the past, early enough to be with the frame. */
const AHEAD = 0.06;
/** At most this many grains sound at once (a storm's drops and a fire's crackle together stay well under it). */
const MAX_GRAINS = 64;
/** The ceiling: straight to -10 dBFS, never past -6 (a near strike's crack may reach it; the beds sit far under). */
export const CEILING_DB = -6;
export const KNEE_DB = -10;

/** A low-pass or high-pass node's `Q` for a linear Q (Web Audio reads those two in dB: 0.5 is -6.02, 0.707 is -3.01). */
export const qDb = (linear: number): number => 20 * Math.log10(linear);

/**
 * The graph's fixed numbers, shared with the Node model (tests/unit/world/sound/mixdown.ts) so the two cannot drift
 * apart without a test seeing it. Q values here are linear.
 */
export const GRAPH = {
  /** where in its loop each bed starts (a share of its length), so no two line up */
  offsets: { glass: 0.11, wallL: 0.37, wallR: 0.73, wind: 0.53, breath: 0.29 },
  /** the snow's hush: a low-pass of this linear Q */
  hushQ: 0.5,
  /** the wind's band: its centre slides from `lo` by up to `span` Hz with the gust (0..1) raised to `curve`, at this Q */
  windBand: { lo: 200, span: 600, curve: 1.3, q: 1.6 },
  windBandHz: (gust: number): number => GRAPH.windBand.lo + GRAPH.windBand.span * gust ** GRAPH.windBand.curve,
  /** the band's level with the gust, and its low breath's (as shares of the wind's level) */
  windGain: (gust: number): number => 0.3 + 0.9 * gust,
  windLowGain: (gust: number): number => 0.5 + 0.5 * gust,
  /** the wind's low breath: a low-pass at this frequency and linear Q */
  windLowHz: 200,
  windLowQ: Math.SQRT1_2,
  /** the gusts' wobble: between these rates (Hz) over this many voices; its mean is a gust of 0.5 */
  gusts: { lo: 0.04, hi: 0.22, voices: 4 },
} as const;
/** On, off and the mute fade with this time constant (s): settled in about a second. */
export const FADE_TAU = 0.3;

/** A thunder that gives way fades with this time constant (s) and stops this long after (s); the Node model plays the same. */
export const THUNDER_STOP = { tau: 0.08, after: 0.6 } as const;

const EMPTY = new Float32Array(0);

export const SOURCES = ['glass', 'wall', 'wind', 'breath', 'crackle', 'drop', 'drip', 'thunder'] as const;
export type SourceId = (typeof SOURCES)[number];

export interface EngineOptions {
  /** where the sound goes (the context's destination by default) */
  out?: AudioNode;
  /** the seed of the schedules */
  seed?: number;
  /** only these sources are heard (a measurement of one part of a mix) */
  solo?: readonly SourceId[];
}

/**
 * How one grain of a stream varies, from its three seeded numbers: its level (most of them quiet, a few plain), its
 * place either side of its source, its pitch. Shared with the measuring in Node, so the two spread alike.
 */
export const GRAIN_SPREAD = {
  crackle: (r: readonly number[]) => ({ gain: 0.2 + 0.8 * r[1]! ** 2, pan: (r[2]! - 0.5) * 0.15, rate: 0.85 + 0.35 * r[2]! }),
  drop: (r: readonly number[]) => ({ gain: 0.05 + 0.95 * r[1]! ** 4, pan: (r[2]! - 0.5) * 0.6, rate: 0.72 + 0.6 * ((r[2]! * 7.31) % 1) }),
  drip: (r: readonly number[]) => ({ gain: 0.4 + 0.6 * r[1]!, pan: (r[2]! - 0.5) * 0.6, rate: 0.9 + 0.2 * r[2]! }),
} as const;

export { renderAll, renderAllSoftly, type Rendered } from './render.ts';

const toBuffer = (ctx: BaseAudioContext, b: Buf, rate = ctx.sampleRate): AudioBuffer => {
  const ab = ctx.createBuffer(1, b.length, rate);
  ab.copyToChannel(b as Float32Array<ArrayBuffer>, 0);
  return ab;
};

/** What the page shows: the levels as they are now (eased), in dB, and the counts. */
export interface Meter {
  db: Record<'glass' | 'wall' | 'wind' | 'breath' | 'crackle' | 'drop' | 'drip', number>;
  rate: { crackle: number; drop: number; drip: number };
  hushHz: number;
  strikes: number;
  rolls: number;
  /** thunders sounding now, and the last few scheduled (newest first) */
  thunders: number;
  /** the sky's gusts taken, the newest first; the wind's gust now (0..1) and the rain thrown at the glass (0..1) */
  gusts: number;
  gustLog: readonly { seq: number; strength: number; age: number }[];
  gust: number;
  thrown: number;
  log: readonly ThunderVoice[];
  grains: number;
}

export class Engine {
  private readonly bus: GainNode;
  private readonly hushF: BiquadFilterNode;
  readonly master: GainNode;
  private readonly glass: { g: GainNode; p: StereoPannerNode };
  private readonly wall: GainNode;
  private readonly wind: { g: GainNode; f: BiquadFilterNode; low: GainNode };
  /** what is outside the glass (the snow hushes it) and what is in the room (the fire, which it does not) */
  private readonly outside: GainNode;
  private readonly room: GainNode;
  private readonly solo: ReadonlySet<SourceId> | null;
  private readonly breath: { g: GainNode; p: StereoPannerNode };
  private readonly sources: AudioBufferSourceNode[] = [];
  private readonly grainBufs: Record<GrainId, AudioBuffer[]>;
  /** thunder's samples, made into buffers only when first played (they are long: the graph is built sooner without them) */
  private readonly thunderRaw: Record<ThunderKind, Buf[]>;
  private readonly thunderBufs = new Map<string, AudioBuffer>();
  private readonly cur = { glass: 0, wall: 0, wind: 0, breath: 0, crackle: 0, drop: 0, drip: 0, thunder: 0, hushHz: TUNING.hushHz[0] as number, panGlass: 0, panOverhead: 0, panFire: 0 };
  private readonly set = new Map<AudioParam, number>();
  private readonly crackle: Crackle;
  private readonly drops: Stream;
  private readonly drips: Stream;
  private readonly thunder: Thunderer;
  private readonly thunderNodes = new Map<number, { s: AudioBufferSourceNode; g: GainNode }>();
  private log: ThunderVoice[] = [];
  private readonly gusts: Gusts;
  /** the sky's newest gust taken, for the page to show */
  private gustLog: { seq: number; strength: number; age: number }[] = [];
  private blow: Blow = { gust: 0.5, glass: 0, taken: null };
  private t = 0;
  private now = 0;
  /** when each grain still sounding ends (context time): a cap on how many at once, kept without `onended` so an offline render counts as a live one does */
  private ends: number[] = [];
  private rolls = 0;
  private stopped = false;
  private audible = false;
  private last: { rate: { crackle: number; drop: number; drip: number } } = { rate: { crackle: 0, drop: 0, drip: 0 } };

  readonly ctx: BaseAudioContext;
  private readonly scene: SoundScene;

  constructor(ctx: BaseAudioContext, rendered: Rendered, scene: SoundScene, o: EngineOptions = {}) {
    this.ctx = ctx;
    this.scene = scene;
    const c = ctx;
    const out = o.out ?? ctx.destination;
    const seed = o.seed ?? 1;
    this.solo = o.solo ? new Set(o.solo) : null;
    this.bus = c.createGain();
    this.outside = c.createGain();
    this.room = c.createGain();
    this.hushF = c.createBiquadFilter();
    this.hushF.type = 'lowpass';
    this.hushF.frequency.value = TUNING.hushHz[0];
    this.hushF.Q.value = qDb(GRAPH.hushQ); // in dB for a low-pass: see the header
    this.master = c.createGain();
    this.master.gain.value = 0;
    const ceiling = c.createWaveShaper();
    const n = 2049;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) curve[i] = softCeiling((i / (n - 1)) * 2 - 1, dbToGain(KNEE_DB), dbToGain(CEILING_DB));
    ceiling.curve = curve;
    this.outside.connect(this.hushF).connect(this.bus);
    this.room.connect(this.bus);
    this.bus.connect(this.master).connect(ceiling).connect(out);

    const loop = (b: Buf, offset: number): AudioBufferSourceNode => {
      const s = c.createBufferSource();
      s.buffer = toBuffer(c, b);
      s.loop = true;
      this.sources.push(s);
      s.start(0, offset * s.buffer.duration);
      return s;
    };
    const gain = (): GainNode => {
      const g = c.createGain();
      g.gain.value = 0;
      return g;
    };
    // glass
    this.glass = { g: gain(), p: c.createStereoPanner() };
    loop(rendered.beds.glass, GRAPH.offsets.glass).connect(this.glass.g).connect(this.glass.p).connect(this.outside);
    // the wall: two sides
    const merge = c.createChannelMerger(2);
    loop(rendered.beds.wallL, GRAPH.offsets.wallL).connect(merge, 0, 0);
    loop(rendered.beds.wallR, GRAPH.offsets.wallR).connect(merge, 0, 1);
    this.wall = gain();
    merge.connect(this.wall).connect(this.outside);
    // wind: a band that slides with the gusts (heard on a small speaker), and its low breath (for headphones)
    this.wind = { g: gain(), f: c.createBiquadFilter(), low: gain() };
    this.wind.f.type = 'bandpass';
    this.wind.f.frequency.value = GRAPH.windBandHz(0.5);
    this.wind.f.Q.value = GRAPH.windBand.q; // linear for a band-pass
    const lowF = c.createBiquadFilter();
    lowF.type = 'lowpass';
    lowF.frequency.value = GRAPH.windLowHz;
    lowF.Q.value = qDb(GRAPH.windLowQ); // in dB for a low-pass
    const windSrc = loop(rendered.beds.wind, GRAPH.offsets.wind);
    windSrc.connect(this.wind.f).connect(this.wind.g).connect(this.outside);
    windSrc.connect(lowF).connect(this.wind.low).connect(this.outside);
    // the fire's breath, in the room
    this.breath = { g: gain(), p: c.createStereoPanner() };
    loop(rendered.beds.breath, GRAPH.offsets.breath).connect(this.breath.g).connect(this.breath.p).connect(this.room);

    this.grainBufs = {} as Record<GrainId, AudioBuffer[]>;
    for (const id of GRAIN_IDS) if (!(THUNDER_KINDS as readonly string[]).includes(id)) this.grainBufs[id] = rendered.grains[id].map((b) => toBuffer(c, b));
    this.thunderRaw = { grumble: rendered.grains.grumble.slice(), roll: rendered.grains.roll.slice(), crack: rendered.grains.crack.slice() };
    const thunderSeconds = {} as Record<ThunderKind, number[]>;
    for (const kind of THUNDER_KINDS) thunderSeconds[kind] = this.thunderRaw[kind].map((b) => b.length / grainRate(kind, c.sampleRate));
    this.crackle = new Crackle(seedOf(`crackle.${seed}`));
    this.drops = new Stream(seedOf(`drops.${seed}`));
    this.drips = new Stream(seedOf(`drips.${seed}`));
    const kinds = { grumble: VARIANTS.grumble, roll: VARIANTS.roll, crack: VARIANTS.crack };
    this.thunder = new Thunderer(seedOf(`thunder.${seed}`), kinds, (kind: ThunderKind, v) => thunderSeconds[kind][v]!);
    this.gusts = new Gusts(wobble(seeded(seedOf(`gusts.${seed}`)), GRAPH.gusts.lo, GRAPH.gusts.hi, GRAPH.gusts.voices));
  }

  /** Set a parameter toward `v`, gliding a little (no zipper), and only when it has moved. */
  private glide(p: AudioParam, v: number, now: number, tau = 0.05): void {
    const was = this.set.get(p);
    if (was !== undefined && Math.abs(v - was) <= Math.max(1e-5, Math.abs(was) * 0.004)) return;
    this.set.set(p, v);
    p.setTargetAtTime(v, now, tau);
  }

  /** On or off (with the mute and the tab folded in): the master fades. */
  setAudible(on: boolean, now: number, tau = FADE_TAU): void {
    // back after a silence (off, the mute, a hidden tab: the engine was not stepped, or not heard): a roll still
    // waiting from a strike before it would come with no flash to go with it, so it is let go
    if (on && !this.audible) {
      this.thunder.forget();
      this.gusts.forget();
    }
    // and going silent, thunder already playing fades with the master and stops: it would otherwise carry on mid-roll
    // when the sound comes back, with no flash to go with it
    if (!on && this.audible) {
      for (const [, v] of this.thunderNodes) this.stopThunder(v, now, tau, tau * 5);
      this.thunderNodes.clear();
      this.thunder.silence();
    }
    this.audible = on;
    // one more target, never a cancel: each setTarget starts from wherever the last has got to, so nothing jumps
    this.master.gain.setTargetAtTime(on ? 1 : 0, now, tau);
  }

  /** Jump every level to where the sky and the place put it (a measurement starts settled; the page never needs it). */
  settle(sky: SkyHeard, listener: V3, facing: V3): void {
    const tg = targets(sky, hear(this.scene, listener, facing));
    Object.assign(this.cur, { glass: tg.glass, wall: tg.wall, wind: tg.wind, breath: tg.breath, crackle: tg.crackle, drop: tg.drop, drip: tg.drip, thunder: tg.thunder, hushHz: tg.hushHz, panGlass: tg.pan.glass, panOverhead: tg.pan.overhead, panFire: tg.pan.fire });
  }

  /** One frame: ease toward the sky's and the place's targets, set the nodes, start this step's grains. */
  step(dt: number, sky: SkyHeard & Pick<SkyState, 'flash' | 'strike' | 'gust'>, listener: V3, facing: V3, now: number): void {
    if (this.stopped || !(dt > 0)) return;
    const dtc = Math.min(dt, 0.25);
    this.t += dtc;
    this.now = now;
    const tg = targets(sky, hear(this.scene, listener, facing));
    const k = this.cur;
    const e = (v: number, to: number): number => ease(v, to, dtc, TUNING.tau);
    k.glass = e(k.glass, tg.glass);
    k.wall = e(k.wall, tg.wall);
    k.wind = e(k.wind, tg.wind);
    k.breath = e(k.breath, tg.breath);
    k.crackle = e(k.crackle, tg.crackle);
    k.drop = e(k.drop, tg.drop);
    k.drip = e(k.drip, tg.drip);
    k.thunder = e(k.thunder, tg.thunder);
    k.hushHz = e(k.hushHz, tg.hushHz);
    k.panGlass = e(k.panGlass, tg.pan.glass);
    k.panOverhead = e(k.panOverhead, tg.pan.overhead);
    k.panFire = e(k.panFire, tg.pan.fire);
    // the wind gusts: it rises and falls, never a steady hiss; with the sky's gusts, one swell for each (and the rain
    // thrown at the glass with it swells briefly), over a quieter floor
    const blow = (this.blow = this.gusts.step(dt, sky.gust));
    if (blow.taken) this.gustLog = [blow.taken, ...this.gustLog].slice(0, 6);
    const gust = blow.gust;
    const thrown = dbToGain(TUNING.gust.glassDb * blow.glass);
    const on = this.heard;
    this.glide(this.glass.g.gain, k.glass * thrown * on('glass'), now);
    this.glide(this.glass.p.pan, k.panGlass, now, 0.1);
    this.glide(this.wall.gain, k.wall * on('wall'), now);
    this.glide(this.wind.g.gain, k.wind * GRAPH.windGain(gust) * on('wind'), now, 0.12);
    this.glide(this.wind.low.gain, k.wind * TUNING.windLow * GRAPH.windLowGain(gust) * on('wind'), now, 0.12);
    this.glide(this.wind.f.frequency, GRAPH.windBandHz(gust), now, 0.12);
    this.glide(this.breath.g.gain, k.breath * on('breath'), now);
    this.glide(this.breath.p.pan, k.panFire, now, 0.1);
    this.glide(this.hushF.frequency, k.hushHz, now, 0.1);

    const at = now + AHEAD;
    // the fire's crackle: gain skewed toward quiet, a little pitch either way
    for (const gr of this.crackle.step(dtc, k.crackle > 1e-4 ? tg.rate.crackle : 0)) {
      const s = GRAIN_SPREAD.crackle(gr.r);
      this.grain('crackle', gr, at, k.crackle * s.gain * on('crackle'), k.panFire + s.pan, s.rate, this.room);
    }
    for (const gr of this.drops.step(dtc, k.drop > 1e-4 ? tg.rate.drop * (1 + TUNING.gust.patter * blow.glass) : 0)) {
      const s = GRAIN_SPREAD.drop(gr.r);
      this.grain('drop', gr, at, k.drop * thrown * s.gain * on('drop'), k.panOverhead + s.pan, s.rate, this.outside);
    }
    for (const gr of this.drips.step(dtc, tg.rate.drip)) {
      const s = GRAIN_SPREAD.drip(gr.r);
      this.grain('drip', gr, at, k.drip * s.gain * on('drip'), k.panGlass + s.pan, s.rate, this.outside);
    }
    // thunder: a strike's, when it is due (or the fallback's, from the flash); the quietest give way to the newest
    // Its clock is the wall time (`dt` uncapped), so a long frame does not make waiting thunder late: what fell due
    // before the last `dtc` of a long frame starts at once
    const th = this.thunder.step(dt, sky.flash, sky.strike, (toward) => panOf(listener, facing, [listener[0] + toward[0]! * 100, listener[1], listener[2] + toward[2]! * 100]));
    const late = dt - dtc;
    for (const x of th.stop) {
      const v = this.thunderNodes.get(x.id);
      if (!v) continue;
      this.thunderNodes.delete(x.id);
      this.stopThunder(v, Math.max(at + Math.max(0, x.at - late), this.ctx.currentTime), THUNDER_STOP.tau, THUNDER_STOP.after);
    }
    for (const v of th.start) {
      this.rolls++;
      this.log = [v, ...this.log].slice(0, 8);
      this.playThunder({ ...v, at: Math.max(0, v.at - late) }, at, k.thunder * on('thunder'));
    }
    this.last = { rate: tg.rate };
  }

  /** Fade one thunder from `when` with time constant `tau`, and stop it `after` seconds later. */
  private stopThunder(v: { s: AudioBufferSourceNode; g: GainNode }, when: number, tau: number, after: number): void {
    v.g.gain.setTargetAtTime(0, when, tau);
    try {
      v.s.stop(when + after);
    } catch {
      /* already stopped */
    }
  }

  private playThunder(v: ThunderVoice, at: number, outside: number): void {
    const c = this.ctx;
    // a value that is not a number never reaches a node (the Thunderer screens strikes; this is the second wall)
    const fin = (x: number, d: number): number => (Number.isFinite(x) ? x : d);
    const key = `${v.kind}#${v.variant}`;
    let buf = this.thunderBufs.get(key);
    if (!buf) {
      const raw = this.thunderRaw[v.kind][v.variant];
      if (!raw) return;
      buf = toBuffer(c, raw, grainRate(v.kind, c.sampleRate));
      this.thunderBufs.set(key, buf);
      // the samples are in the buffer now: not held twice
      this.thunderRaw[v.kind][v.variant] = EMPTY;
    }
    const s = c.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = Math.max(0.5, Math.min(2, fin(v.rate, 1)));
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = Math.max(100, Math.min(20000, fin(v.cutoff, 1000)));
    f.Q.value = qDb(Math.SQRT1_2); // in dB for a low-pass: see the header
    const g = c.createGain();
    g.gain.value = Math.max(0, Math.min(1, fin(v.gain * outside, 0)));
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, fin(v.pan, 0)));
    s.connect(f).connect(g).connect(p).connect(this.outside);
    this.thunderNodes.set(v.id, { s, g });
    s.onended = () => {
      this.thunderNodes.delete(v.id);
      s.disconnect();
      f.disconnect();
      g.disconnect();
      p.disconnect();
    };
    s.start(Math.max(fin(at + v.at, 0), c.currentTime));
  }

  private readonly heard = (id: SourceId): number => (!this.solo || this.solo.has(id) ? 1 : 0);

  private grain(id: GrainId, gr: Grain, at: number, gain: number, pan: number, rate: number, dest: AudioNode): void {
    const bufs = this.grainBufs[id];
    this.play(bufs[Math.floor(gr.r[0] * bufs.length) % bufs.length]!, at + gr.at, gain, pan, rate, dest);
  }

  private play(buf: AudioBuffer, when: number, gain: number, pan: number, rate: number, dest: AudioNode): void {
    if (gain < 1e-4) return;
    this.ends = this.ends.filter((e) => e > this.now);
    if (this.ends.length >= MAX_GRAINS) return;
    this.ends.push(when + buf.duration / rate);
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = gain;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(g).connect(p).connect(dest);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      p.disconnect();
    };
    s.start(Math.max(when, c.currentTime));
  }

  meter(): Meter {
    const db = (v: number): number => (v > 0 ? 20 * Math.log10(v) : -Infinity);
    const k = this.cur;
    return {
      db: { glass: db(k.glass), wall: db(k.wall), wind: db(k.wind), breath: db(k.breath), crackle: db(k.crackle), drop: db(k.drop), drip: db(k.drip) },
      rate: this.last.rate,
      hushHz: k.hushHz,
      strikes: this.thunder.strikes,
      rolls: this.rolls,
      thunders: this.thunderNodes.size,
      gusts: this.gusts.taken,
      gustLog: this.gustLog,
      gust: this.blow.gust,
      thrown: this.blow.glass,
      log: this.log,
      grains: this.ends.filter((e) => e > this.now).length,
    };
  }

  /** Stop every source (the context is the caller's to close). */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* never started */
      }
      s.disconnect();
    }
    this.master.disconnect();
  }
}
