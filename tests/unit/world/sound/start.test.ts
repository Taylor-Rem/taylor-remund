// The world's sound starting, stopping and failing (plan WD4), with a fake AudioContext and a fake Worker: the switch
// never lies and never throws at the page; and the graph as built, where a test can see it (the low-pass Q in dB, the
// numbers shared with the Node model, a roll from before a silence let go).
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Engine, GRAPH, qDb, type Rendered } from '../../../../src/workshop/view/world/sound/engine.ts';
import { BED_IDS, GRAIN_IDS, VARIANTS } from '../../../../src/workshop/view/world/sound/render.ts';
import { HEARTH, PANES, PLACES, facingOf } from '../../../../src/dev-pages/world-sound/house.ts';
import type { V3 } from '../../../../src/workshop/view/world/contract.ts';
import { WEATHER_SKY } from '../../../../src/dev-pages/world-sound/presets.ts';

const scene = { panes: PANES, hearth: HEARTH };
const BROWSER_CHECK =
  'the graph and its Node model differ: after any change to the graph run the browser check (engine.ts header): ' +
  'node tests/unit/world/sound/spectrograms.ts "http://localhost:4330/dev/world-sound/?measure=1" shots/wd/sound';

class FakeParam {
  value = 0;
  targets: number[] = [];
  setTargetAtTime(v: number): this {
    this.targets.push(v);
    return this;
  }
}
interface FakeNode {
  kind: string;
  type: string;
  gain: FakeParam;
  pan: FakeParam;
  frequency: FakeParam;
  Q: FakeParam;
  playbackRate: FakeParam;
  [k: string]: unknown;
}
class FakeContext {
  static made: FakeContext[] = [];
  state = 'running';
  currentTime = 0;
  sampleRate = 48000;
  closed = false;
  nodes: FakeNode[] = [];
  destination = this.node('destination');
  constructor() {
    FakeContext.made.push(this);
  }
  node(kind: string): FakeNode {
    const n: FakeNode = {
      kind,
      type: '',
      gain: new FakeParam(),
      pan: new FakeParam(),
      frequency: new FakeParam(),
      Q: new FakeParam(),
      playbackRate: new FakeParam(),
      connect: (to: unknown) => to,
      disconnect: () => {},
      start: () => {},
      stop: () => {},
    };
    this.nodes.push(n);
    return n;
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.closed = true;
    this.state = 'closed';
    return Promise.resolve();
  }
  createGain = () => this.node('gain');
  createBiquadFilter = () => this.node('biquad');
  createStereoPanner = () => this.node('pan');
  createWaveShaper = () => this.node('shaper');
  createChannelMerger = () => this.node('merger');
  createBufferSource = () => this.node('source');
  createBuffer = (_ch: number, length: number, sr: number) => ({ length, duration: length / sr, copyToChannel: () => {} });
}

/** A few samples of everything: enough for a graph to be built. */
function tiny(): Rendered {
  const beds = Object.fromEntries(BED_IDS.map((id) => [id, new Float32Array(64)])) as Rendered['beds'];
  const grains = Object.fromEntries(GRAIN_IDS.map((id) => [id, Array.from({ length: VARIANTS[id] }, () => new Float32Array(64))])) as Rendered['grains'];
  return { beds, grains };
}

/** A worker that answers only when told to. */
class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: { data: Rendered }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  asked = false;
  terminated = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage() {
    this.asked = true;
  }
  terminate() {
    this.terminated = true;
  }
  answer() {
    this.onmessage?.({ data: tiny() });
  }
}

const sky = { hour: 0, sun: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 }, moon: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 }, ambient: { sky: [0, 0, 0], ground: [0, 0, 0], strength: 0 }, cloud: 0, fog: 0, flash: 0, ...WEATHER_SKY.storm, dark: 1 } as const;
const relax = PLACES.relax;

async function fresh() {
  FakeContext.made = [];
  FakeWorker.made = [];
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('Worker', FakeWorker);
  vi.resetModules();
  const { createWorldSound } = await import('../../../../src/workshop/view/world/sound/index.ts');
  return createWorldSound(scene);
}
const settle = () => vi.advanceTimersByTimeAsync(0);
/** Every master-like target ever set: a 1 anywhere means something was turned up. */
const turnedUp = (c: FakeContext) => c.nodes.some((n) => n.kind === 'gain' && n.gain.targets.includes(1));

describe('starting, stopping, failing: the switch never lies and never throws', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  test('on twice is one start: one context, one worker; on once the samples are in', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    s.setOn(true);
    expect(FakeContext.made.length).toBe(1);
    expect(FakeWorker.made.length).toBe(1);
    expect(s.status).toBe('starting');
    FakeWorker.made[0]!.answer();
    await settle();
    expect(s.status).toBe('on');
    expect(FakeWorker.made[0]!.terminated).toBe(true);
    expect(turnedUp(FakeContext.made[0]!)).toBe(true);
    s.dispose();
  });

  test('off before the samples are in: once the graph is built nothing is turned up, and the context sleeps', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    s.setOn(false);
    FakeWorker.made[0]!.answer();
    await settle();
    const c = FakeContext.made[0]!;
    expect(s.status).toBe('off');
    expect(turnedUp(c)).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(c.state).toBe('suspended');
    for (let i = 0; i < 30; i++) s.update(1 / 60, sky, relax.pos, facingOf(relax));
    expect(turnedUp(c)).toBe(false);
    s.dispose();
  });

  test('disposed while rendering: no graph is built, the context is closed, the status is off', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    const c = FakeContext.made[0]!;
    const before = c.nodes.length;
    s.dispose();
    FakeWorker.made[0]!.answer();
    await vi.advanceTimersByTimeAsync(500);
    expect(c.nodes.length).toBe(before);
    expect(c.closed).toBe(true);
    expect(s.status).toBe('off');
    expect(s.meter()).toBe(null);
  });

  test('disposed while playing: the status is off, not starting', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    FakeWorker.made[0]!.answer();
    await settle();
    expect(s.status).toBe('on');
    s.dispose();
    expect(s.status).toBe('off');
    await vi.advanceTimersByTimeAsync(500);
    expect(FakeContext.made[0]!.closed).toBe(true);
  });

  test('no Web Audio at all: switching on does not throw, and the switch is off and says it could not start', async () => {
    const s = await fresh();
    vi.stubGlobal('AudioContext', undefined);
    expect(() => s.setOn(true)).not.toThrow();
    expect(s.on).toBe(false);
    expect(s.status).toBe('unavailable');
    s.dispose();
  });

  test('a context refused: the same, and a later try can still start', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('refused');
        }
      },
    );
    expect(() => s.setOn(true)).not.toThrow();
    expect(s.on).toBe(false);
    expect(s.status).toBe('unavailable');
    vi.stubGlobal('AudioContext', FakeContext);
    s.setOn(true);
    expect(s.status).toBe('starting');
    FakeWorker.made[0]!.answer();
    await settle();
    expect(s.status).toBe('on');
    s.dispose();
  });

  test('nothing thrown inside a frame leaves update: the page\'s picture never stops for the sound', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    FakeWorker.made[0]!.answer();
    await settle();
    expect(s.status).toBe('on');
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bad = new Proxy({ ...sky }, {
      get(target, k) {
        if (k === 'rain') throw new Error('a sky that throws');
        return (target as Record<string | symbol, unknown>)[k];
      },
    }) as unknown as typeof sky;
    for (let i = 0; i < 5; i++) expect(() => s.update(1 / 60, bad, relax.pos, facingOf(relax))).not.toThrow();
    expect(errors).toHaveBeenCalledTimes(1);
    // and a good frame after it still plays
    expect(() => s.update(1 / 60, sky, relax.pos, facingOf(relax))).not.toThrow();
    errors.mockRestore();
    s.dispose();
  });
  test('the graph cannot be built from what came back: off again, the context closed, nothing thrown', async () => {
    vi.useFakeTimers();
    const s = await fresh();
    s.setOn(true);
    const w = FakeWorker.made[0]!;
    // an answer with nothing in it: the graph's construction throws inside the start, never at the page
    w.onmessage?.({ data: { beds: {}, grains: {} } as unknown as Rendered });
    await settle();
    expect(s.on).toBe(false);
    expect(s.status).toBe('unavailable');
    expect(FakeContext.made[0]!.closed).toBe(true);
    s.dispose();
  });
});

describe('the graph as built', () => {
  test('a low-pass reads its Q in dB: the hush and the wind\'s low breath are set to the linear Q the model uses', () => {
    const c = new FakeContext();
    new Engine(c as unknown as BaseAudioContext, tiny(), scene);
    const filters = c.nodes.filter((n) => n.kind === 'biquad');
    const low = filters.filter((n) => n.type === 'lowpass');
    const band = filters.filter((n) => n.type === 'bandpass');
    expect(low.length, BROWSER_CHECK).toBe(2);
    expect(qDb(0.5)).toBeCloseTo(-6.02, 2);
    expect(qDb(Math.SQRT1_2)).toBeCloseTo(-3.01, 2);
    const qs = low.map((n) => n.Q.value).sort((a, b) => a - b);
    expect(qs, BROWSER_CHECK).toEqual([qDb(GRAPH.hushQ), qDb(GRAPH.windLowQ)].sort((a, b) => a - b));
    for (const n of low) expect(n.Q.value, `${BROWSER_CHECK} (a low-pass Q in dB is at most 0 for a gentle filter)`).toBeLessThan(0);
    expect(band.map((n) => n.Q.value), BROWSER_CHECK).toEqual([GRAPH.windBand.q]);
  });

  test('the wind\'s band moves between 200 and 800 Hz as the graph says', () => {
    expect(GRAPH.windBandHz(0)).toBe(200);
    expect(GRAPH.windBandHz(1)).toBe(800);
    const c = new FakeContext();
    const e = new Engine(c as unknown as BaseAudioContext, tiny(), scene);
    e.setAudible(true, 0);
    for (let i = 0; i < 600; i++) e.step(1 / 60, { ...sky }, relax.pos, facingOf(relax), i / 60);
    const band = c.nodes.find((n) => n.kind === 'biquad' && n.type === 'bandpass')!;
    expect(band.frequency.targets.length).toBeGreaterThan(5);
    for (const f of band.frequency.targets) expect(f).toBeGreaterThanOrEqual(200), expect(f).toBeLessThanOrEqual(800);
  });

  test('thunder already playing fades and stops when the sound goes silent, and does not carry on when it comes back', () => {
    const c = new FakeContext();
    const e = new Engine(c as unknown as BaseAudioContext, tiny(), scene);
    e.setAudible(true, 0);
    let t = 0;
    const strike = { seq: 1, power: 1, toward: [1, 0, 0] as V3, distance: 400, age: 0 };
    for (let i = 0; i < 120; i++) {
      e.step(1 / 60, { ...sky, strike: { ...strike, age: t } }, relax.pos, facingOf(relax), t);
      t += 1 / 60;
    }
    expect(e.meter().thunders).toBe(1);
    const before = c.nodes.filter((n) => n.kind === 'gain').map((n) => n.gain.targets.length);
    e.setAudible(false, t);
    expect(e.meter().thunders).toBe(0);
    // its own gain was sent toward silence
    const after = c.nodes.filter((n) => n.kind === 'gain');
    expect(after.some((n, i) => n.gain.targets.length > (before[i] ?? 0) && n.gain.targets.at(-1) === 0 && n !== after[0])).toBe(true);
    e.setAudible(true, t + 5);
    for (let i = 0; i < 60; i++) e.step(1 / 60, { ...sky, strike: { ...strike, age: t } }, relax.pos, facingOf(relax), t + 5 + i / 60);
    expect(e.meter().thunders).toBe(0);
  });
  test('a gust from the sky is taken once, shown on the meter, and swells the wind and the rain on the glass', () => {
    const c = new FakeContext();
    const e = new Engine(c as unknown as BaseAudioContext, tiny(), scene);
    e.setAudible(true, 0);
    const storm = { ...sky, rain: 1, wind: 0.85, wet: 1 };
    let t = 0;
    const tops = { gust: 0, thrown: 0 };
    for (let i = 0; i < 240; i++) {
      e.step(1 / 60, { ...storm, gust: t < 1 ? null : { seq: 1, strength: 1, age: t - 1 } }, relax.pos, facingOf(relax), t);
      const m = e.meter();
      if (t < 1) expect(m.gust).toBeLessThan(0.5);
      tops.gust = Math.max(tops.gust, m.gust);
      tops.thrown = Math.max(tops.thrown, m.thrown);
      t += 1 / 60;
    }
    expect(e.meter().gusts).toBe(1);
    expect(e.meter().gustLog[0]!.seq).toBe(1);
    expect(tops.gust).toBeCloseTo(1, 3);
    expect(tops.thrown).toBeCloseTo(1, 3);
  });
  test('a roll waiting from a strike before a silence is let go when the sound comes back', () => {
    const run = (silence: boolean): number => {
      const c = new FakeContext();
      const e = new Engine(c as unknown as BaseAudioContext, tiny(), scene);
      e.setAudible(true, 0);
      let t = 0;
      const step = (flash: number) => {
        e.step(1 / 60, { ...sky, flash }, relax.pos, facingOf(relax), t);
        t += 1 / 60;
      };
      // a strike, then (perhaps) off, muted or hidden at once: not stepped for a while; then back
      for (let i = 0; i < 20; i++) step(1);
      if (silence) {
        e.setAudible(false, t);
        e.setAudible(true, t + 30);
      }
      for (let i = 0; i < 60 * 10; i++) step(0);
      return e.meter().rolls;
    };
    expect(run(false)).toBe(1);
    expect(run(true)).toBe(0);
  });
});
