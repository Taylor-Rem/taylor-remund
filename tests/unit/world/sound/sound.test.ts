// The world's sound (plan WD4), the pure part, checked by numbers: nobody building it can hear it. Every bed and grain
// rendered and measured (peak, DC, edges, brightness, loudness with the bench's own meter); each source's level from
// the place and the sky; the schedules seeded; one strike, one roll; and six states mixed and measured against the
// plan's lines (peak under -12 dBFS, loudness at the bench's reference minus 6 or lower, no hiss).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dcOf, lengthOf, loudnessOf, peakOf, spectrum } from '../../../../src/workshop/audio/measure.ts';
import { REF_LOUDNESS } from '../../../../src/workshop/audio/render.ts';
import { ease, gainToDb, type Buf } from '../../../../src/workshop/view/world/sound/dsp.ts';
import { renderAll } from '../../../../src/workshop/view/world/sound/engine.ts';
import { hear, panOf, solidAngle, targets, TUNING } from '../../../../src/workshop/view/world/sound/levels.ts';
import { BED_IDS, BED_RMS_DB, GRAIN_IDS, GRAIN_PEAK_DB, VARIANTS, renderBed, renderGrain } from '../../../../src/workshop/view/world/sound/render.ts';
import { Crackle, Stream, THUNDER, Thunder } from '../../../../src/workshop/view/world/sound/schedule.ts';
import { HEARTH, PANES, PLACES, facingOf } from '../../../../src/dev-pages/world-sound/house.ts';
import type { V3 } from '../../../../src/workshop/view/world/contract.ts';
import { MEASURED, WEATHER_SKY, strikeFlash } from '../../../../src/dev-pages/world-sound/presets.ts';
import { loudness2, loudnessBand, loudnessSmall, mixdown } from './mixdown.ts';

const SR = 48000;
/** the seeds the storm is measured on (as the browser check: tests/unit/world/sound/spectrograms.ts) */
const STORM_SEEDS = [1, 2, 3];
const scene = { panes: PANES, hearth: HEARTH };
const heardAt = (v: keyof typeof PLACES) => hear(scene, PLACES[v].pos, facingOf(PLACES[v]));
const night = { rain: 0, snow: 0, wind: 0, wet: 0, dark: 1 };

/** The share of a buffer's energy above `hz` (%), over its whole length in pieces. */
function above(b: Buf, sr: number, hz: number): number {
  const size = 1 << 14;
  let all = 0, hi = 0;
  for (let s = 0; s < b.length; s += size) {
    const mag = spectrum(b, sr, { from: s / sr, seconds: Math.min(size, b.length - s) / sr, size });
    for (let i = 1; i < mag.length; i++) {
      const e = mag[i]! ** 2;
      all += e;
      if ((i * sr) / size > hz) hi += e;
    }
  }
  return all > 0 ? (100 * hi) / all : 0;
}

/** The share of a buffer's energy between `lo` and `hi` Hz (%). */
function share(b: Buf, sr: number, lo: number, hi: number): number {
  return Math.max(0, above(b, sr, lo) - above(b, sr, hi));
}

/** The strongest frequency of a short piece (Hz). */
function dominant(b: Buf, sr: number): number {
  const mag = spectrum(b, sr, { size: 1 << 14 });
  let k = 1;
  for (let i = 1; i < mag.length; i++) if (mag[i]! > mag[k]!) k = i;
  return (k * sr) / (1 << 14);
}

const rms = (b: Buf): number => Math.sqrt(b.reduce((a, v) => a + v * v, 0) / b.length);

describe('the beds: seamless loops, all at one level, no DC, no hiss', () => {
  for (const sr of [48000, 44100]) {
    for (const id of BED_IDS) {
      test(`${id} @ ${sr}`, () => {
        const b = renderBed(id, sr);
        expect(b.length / sr, 'long enough not to be heard as a loop').toBeGreaterThan(10);
        expect(Math.abs(gainToDb(rms(b)) - BED_RMS_DB)).toBeLessThan(0.05);
        expect(gainToDb(peakOf(b)), 'peak as rendered').toBeLessThan(-1);
        expect(Math.abs(dcOf(b))).toBeLessThan(1e-5);
        expect(above(b, sr, 8000), 'energy above 8 kHz, %').toBeLessThan(0.5);
        // the seam: the step from the last sample to the first is no bigger than the bed's ordinary steps
        let steps = 0;
        for (let i = 1; i < b.length; i++) steps = Math.max(steps, Math.abs(b[i]! - b[i - 1]!));
        expect(Math.abs(b[0]! - b[b.length - 1]!)).toBeLessThan(steps * 0.5);
      });
    }
  }
  test('the beds are different lengths, so no two line up', () => {
    const lens = BED_IDS.map((id) => renderBed(id, 8000).length);
    expect(new Set(lens).size).toBe(lens.length);
  });
});

describe('the grains: safe edges, no DC, each as designed', () => {
  for (const id of GRAIN_IDS) {
    test(`${id}: every variant`, () => {
      for (let v = 0; v < VARIANTS[id]; v++) {
        const b = renderGrain(id, v, SR);
        const tag = `${id}#${v}`;
        expect(Math.abs(gainToDb(peakOf(b)) - GRAIN_PEAK_DB), tag).toBeLessThan(0.01);
        expect(Math.abs(b[0]!), `${tag} first sample`).toBeLessThan(1e-4);
        expect(Math.abs(b[b.length - 1]!), `${tag} last sample`).toBeLessThan(1e-4);
        expect(Math.abs(dcOf(b)), `${tag} DC`).toBeLessThan(2e-3);
        expect(above(b, SR, 8000), `${tag} above 8 kHz, %`).toBeLessThan(2);
        expect(Number.isFinite(loudnessOf(b, SR))).toBe(true);
      }
    });
  }
  test('thunder some way off: slow to start, its body between 150 and 600 Hz (heard on a laptop), nothing bright, long', () => {
    for (let v = 0; v < VARIANTS.thunder; v++) {
      const b = renderGrain('thunder', v, SR);
      const p = peakOf(b);
      expect(peakOf(b.slice(0, Math.round(0.1 * SR))) / p, `thunder#${v}: its first 100 ms`).toBeLessThan(0.15);
      expect(share(b, SR, 150, 600), `thunder#${v}: its body`).toBeGreaterThan(40);
      expect(share(b, SR, 2000, SR / 2), `thunder#${v}: above 2 kHz`).toBeLessThan(1);
      expect(lengthOf(b, SR), `thunder#${v}: heard for`).toBeGreaterThan(6);
    }
  });
  test('a drop from underneath the roof\'s glass is a dull knock: a soft attack, its energy between 300 Hz and 3 kHz, little above 5 kHz', () => {
    for (let v = 0; v < VARIANTS.drop; v++) {
      const b = renderGrain('drop', v, SR);
      expect(lengthOf(b, SR)).toBeLessThan(0.09);
      let at = 0;
      for (let i = 0; i < b.length; i++) if (Math.abs(b[i]!) > Math.abs(b[at]!)) at = i;
      expect(at / SR, `drop#${v}: its peak comes after a soft attack`).toBeGreaterThan(0.0015);
      expect(share(b, SR, 300, 3000), `drop#${v}: 300 Hz to 3 kHz`).toBeGreaterThan(70);
      expect(share(b, SR, 5000, SR / 2), `drop#${v}: above 5 kHz`).toBeLessThan(1);
    }
  });
  test('a crackle is short; a drip is a small dull tap between 200 and 700 Hz, falling a little or not at all', () => {
    for (let v = 0; v < VARIANTS.crackle; v++) expect(lengthOf(renderGrain('crackle', v, SR), SR)).toBeLessThan(0.1);
    for (let v = 0; v < VARIANTS.drip; v++) {
      const b = renderGrain('drip', v, SR);
      expect(lengthOf(b, SR)).toBeLessThan(0.12);
      expect(share(b, SR, 150, 800), `drip#${v}`).toBeGreaterThan(70);
      const early = dominant(b.slice(0, Math.round(0.012 * SR)), SR);
      const late = dominant(b.slice(Math.round(0.012 * SR), Math.round(0.04 * SR)), SR);
      expect(late, `drip#${v}: never rises`).toBeLessThanOrEqual(early * 1.03);
    }
  });
  test('seeded: the same id and variant are the same samples; variants differ', () => {
    expect(renderGrain('crackle', 3, SR)).toEqual(renderGrain('crackle', 3, SR));
    expect(renderGrain('crackle', 3, SR)).not.toEqual(renderGrain('crackle', 4, SR));
    expect(renderBed('glass', 8000)).toEqual(renderBed('glass', 8000));
  });
});

describe('where the listener stands', () => {
  test('the fire: close in relax, faint from everywhere else (the room rail, the bench, the loft, the vibe corner)', () => {
    expect(heardAt('relax').fire.near).toBeCloseTo(1, 5);
    for (const v of ['room', 'bench', 'vibe', 'loft'] as const) {
      const n = heardAt(v).fire.near;
      expect(n, v).toBeLessThan(0.1);
      // at least 20 dB under the relax
      expect(gainToDb(n), v).toBeLessThan(-20);
    }
  });
  test('a broad wall of rain in the glass bay: more glass round the relax than round any other place', () => {
    const relax = heardAt('relax').wall;
    expect(relax).toBeGreaterThan(0.9);
    for (const v of ['room', 'bench', 'vibe', 'loft'] as const) expect(heardAt(v).wall, v).toBeLessThan(relax);
    // and as the mix has it (the wall's cube), the room rail's at least 10 dB under the relax's
    expect(gainToDb(heardAt('room').wall ** 3) - gainToDb(relax ** 3)).toBeLessThan(-10);
  });
  test('drops overhead are heard by being under the skylight: the bed beneath it plainly, the room\'s rail across the hall a little, none in the bay', () => {
    // the house's places at worktree-agent-aa438e1de749c8f63 5b96ba76 (src/dev-pages/world-sound/house.ts)
    const storm = { ...WEATHER_SKY.storm, dark: 1 };
    const drops = (v: keyof typeof PLACES): number => gainToDb(targets(storm, heardAt(v)).drop);
    expect(heardAt('loft').overhead.near).toBeGreaterThan(0.5);
    expect(drops('loft') - drops('room'), 'the bed under the glass over the room\'s rail (dB)').toBeGreaterThanOrEqual(6);
    expect(heardAt('relax').overhead.near).toBeLessThan(0.01);
    expect(heardAt('bench').overhead.near).toBeLessThan(heardAt('loft').overhead.near / 10);
    // the Vibe Corner's pose stands inside the skylight's footprint (x -17.6, z 26 under glass spanning x -23.8 to
    // -15.6, z 20 to 28 on the plan) and nearer the glass than the bed: it hears the drops as the bed does. At its
    // round window, out from under the glass, it hears them 6 dB or more under the bed.
    const atWindow: V3 = [-19.5, 17, 40];
    const window = gainToDb(targets(storm, hear(scene, atWindow, [0, 0, 1])).drop);
    expect(drops('loft') - window, 'the bed over the Vibe Corner\'s window (dB)').toBeGreaterThanOrEqual(6);
    expect(Math.abs(drops('loft') - drops('vibe')), 'the bed and the Vibe Corner\'s pose, both under the glass (dB)').toBeLessThan(3);
  });
  test('a window one is in front of is heard more than one seen edge-on, at the same distance', () => {
    const pane = { id: 'w', centre: [0, 0, 0] as V3, normal: [0, 0, 1] as V3, along: [1, 0, 0] as V3, width: 4, height: 4, kind: 'wall' as const };
    const front = hear({ panes: [pane], hearth: [1000, 0, 0] }, [0, 0, -10], [0, 0, 1]).glass.near;
    const edge = hear({ panes: [pane], hearth: [1000, 0, 0] }, [-12, 0, -0.5], [0, 0, 1]).glass.near;
    expect(front).toBeGreaterThan(edge);
    expect(gainToDb(front) - gainToDb(edge)).toBeLessThan(4); // gently
  });
  test('glass one is outside of is not heard as one\'s own: the gable is behind the bay\'s roof', () => {
    const gable = PANES.find((p) => p.id === 'east-gable')!;
    // in the bay itself (the Relaxation Area's pose now stands at the bay's mouth, still in the hall under the gable)
    const only = hear({ panes: [gable], hearth: HEARTH }, [40, 0, 20], [1, 0, 0]);
    expect(only.wall).toBe(0);
    expect(only.glass.near).toBe(0);
  });
  test('sides: facing east in the bay the hearth (north) is on the left; facing north it is ahead', () => {
    expect(heardAt('relax').fire.pan).toBeLessThan(-0.2);
    expect(panOf([0, 0, 0], [0, 0, -1], [10, 0, 0])).toBeCloseTo(TUNING.panMax, 5);
    expect(panOf([0, 0, 0], [0, 0, -1], [-10, 0, 0])).toBeCloseTo(-TUNING.panMax, 5);
    expect(panOf([0, 0, 0], [0, 0, -1], [0, 0, -10])).toBeCloseTo(0, 5);
  });
  test('a rectangle\'s solid angle: a unit square seen from far is its area over the distance squared; from very close a hemisphere', () => {
    const sq = { id: 'x', centre: [0, 0, 0] as const, normal: [0, 0, 1] as const, along: [1, 0, 0] as const, width: 1, height: 1, kind: 'wall' as const };
    expect(solidAngle(sq, [0, 0, -100])).toBeCloseTo(1e-4, 6);
    const big = { ...sq, width: 1e4, height: 1e4 };
    expect(solidAngle(big, [0, 0, -1])).toBeCloseTo(2 * Math.PI, 2);
  });
});

describe('each source\'s level from the sky', () => {
  const relax = heardAt('relax');
  test('a clear night: no rain on the glass, no drops, no drips; the wind a whisper', () => {
    const t = targets({ ...night, wind: 0.1 }, relax);
    expect(t.glass + t.wall + t.drop * t.rate.drop + t.rate.drip).toBe(0);
    expect(gainToDb(t.wind)).toBeLessThan(-40);
  });
  test('rain grows with rain; the wind with the wind; the fire with the dark', () => {
    const at = (s: Partial<typeof night>) => targets({ ...night, ...s }, relax);
    expect(at({ rain: 0.3 }).glass).toBeLessThan(at({ rain: 0.6 }).glass);
    expect(at({ rain: 0.6 }).wall).toBeLessThan(at({ rain: 1 }).wall);
    expect(at({ wind: 0.3 }).wind).toBeLessThan(at({ wind: 0.8 }).wind);
    expect(at({ dark: 0 }).breath).toBeLessThan(at({ dark: 1 }).breath);
    expect(at({ dark: 0 }).breath).toBeGreaterThan(0); // the fire burns whatever the hour
  });
  test('drips are the after-rain: wet glass and the rain stopped', () => {
    expect(targets({ ...night, wet: 0.8 }, relax).rate.drip).toBeGreaterThan(0.5); // rare
    expect(targets({ ...night, wet: 0.8, rain: 0.8 }, relax).rate.drip).toBeLessThan(0.15); // lost in the rain anyway
    expect(targets({ ...night, wet: 1, rain: 1 }, relax).rate.drip).toBe(0);
    expect(targets({ ...night, wet: 0 }, relax).rate.drip).toBe(0);
  });
  test('snow hushes the outside: quieter and darker; the fire, in the room, stays as it is', () => {
    const clear = targets({ ...night, wind: 0.4 }, relax);
    const snow = targets({ ...night, wind: 0.4, snow: 1 }, relax);
    expect(snow.wind).toBeLessThan(clear.wind / 2);
    expect(snow.hushHz).toBeLessThan(3000);
    expect(clear.hushHz).toBeGreaterThanOrEqual(8000);
    expect(snow.breath).toBe(clear.breath);
    expect(snow.crackle).toBe(clear.crackle);
  });
  test('every level eased over dt: sixty frames of a sixtieth come to the same place as one second, and thirty of a thirtieth', () => {
    let a = 0, b = 0;
    for (let i = 0; i < 60; i++) a = ease(a, 1, 1 / 60, TUNING.tau);
    for (let i = 0; i < 30; i++) b = ease(b, 1, 1 / 30, TUNING.tau);
    const c = ease(0, 1, 1, TUNING.tau);
    expect(a).toBeCloseTo(c, 10);
    expect(b).toBeCloseTo(c, 10);
  });
});

describe('the schedules', () => {
  const run = (s: Stream | Crackle, seconds: number, hz: number, rate: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < seconds * hz; i++) for (const g of s.step(1 / hz, rate)) out.push(i / hz + g.at);
    return out;
  };
  test('seeded: the same seed gives the same drops and the same crackle; another seed others', () => {
    expect(run(new Stream(7), 20, 60, 10)).toEqual(run(new Stream(7), 20, 60, 10));
    expect(run(new Crackle(7), 20, 60, 5)).toEqual(run(new Crackle(7), 20, 60, 5));
    expect(run(new Stream(7), 20, 60, 10)).not.toEqual(run(new Stream(8), 20, 60, 10));
  });
  test('as many events as the rate says, at any frame rate, each inside its step', () => {
    for (const hz of [24, 60, 144]) {
      const ev = run(new Stream(3), 200, hz, 6);
      expect(Math.abs(ev.length / 200 - 6), `${hz} Hz`).toBeLessThan(0.6);
      for (let i = 1; i < ev.length; i++) expect(ev[i]!).toBeGreaterThanOrEqual(ev[i - 1]!);
    }
    // the same seed at two frame rates gives the same events to within a step (the stream counts time, not frames)
    const a = run(new Stream(3), 30, 30, 6);
    const b = run(new Stream(3), 30, 120, 6);
    expect(a.length).toBe(b.length);
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i]! - b[i]!)).toBeLessThan(1 / 30 + 1e-9);
  });
  test('no rate, no events', () => {
    expect(run(new Stream(3), 10, 60, 0)).toEqual([]);
  });
  test('the crackle comes in bursts: its count over half-seconds varies far more than an even stream\'s', () => {
    const counts = (ev: number[]): number[] => {
      const c = new Array<number>(200).fill(0);
      for (const t of ev) c[Math.min(199, Math.floor(t / 0.5))]!++;
      return c;
    };
    const cv = (c: number[]): number => {
      const m = c.reduce((a, v) => a + v, 0) / c.length;
      return Math.sqrt(c.reduce((a, v) => a + (v - m) ** 2, 0) / c.length) / m;
    };
    expect(cv(counts(run(new Crackle(5), 100, 60, 5)))).toBeGreaterThan(cv(counts(run(new Stream(5), 100, 60, 5))) * 1.2);
  });
});

describe('thunder: one strike, one roll, three to eight seconds after', () => {
  const rollsOf = (flash: (t: number) => number, seconds: number, hz: number, seed = 1): number[] => {
    const th = new Thunder(seed, 4);
    const at: number[] = [];
    for (let i = 0; i < seconds * hz; i++) for (const r of th.step(1 / hz, flash(i / hz))) at.push(i / hz + r.at);
    return at;
  };
  test('a strike of two beats a second apart gives one roll, between 3 and 8 s after it began', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const at = rollsOf((t) => strikeFlash(t - 1), 20, 60, seed);
      expect(at.length, `seed ${seed}`).toBe(1);
      const delay = at[0]! - 1;
      expect(delay).toBeGreaterThanOrEqual(THUNDER.delay[0] - 0.05);
      expect(delay).toBeLessThanOrEqual(THUNDER.delay[1] + 0.05);
    }
  });
  test('no flash, no thunder (under reduced motion the sky sends none)', () => {
    expect(rollsOf(() => 0, 60, 60)).toEqual([]);
  });
  test('two strikes ten seconds apart give two rolls; the same at 30 and at 144 frames a second', () => {
    const f = (t: number): number => strikeFlash(t - 1) + strikeFlash(t - 11);
    const a = rollsOf(f, 30, 30);
    const b = rollsOf(f, 30, 144);
    expect(a.length).toBe(2);
    expect(b.length).toBe(2);
    for (let i = 0; i < 2; i++) expect(Math.abs(a[i]! - b[i]!)).toBeLessThan(0.1);
  });
  test('a flicker of strikes does not pile thunder up: at most two rolls waiting', () => {
    const f = (t: number): number => (Math.floor(t / 2.6) % 2 === 0 ? strikeFlash(t % 2.6) : 0);
    const th = new Thunder(1, 4);
    let n = 0;
    for (let i = 0; i < 12 * 60; i++) n += th.step(1 / 60, f(i / 60)).length;
    expect(n).toBeLessThanOrEqual(th.strikes);
  });
});

describe('six states, mixed and measured (the plan\'s lines)', () => {
  const rendered = renderAll(SR);
  const results = new Map<string, number>();
  for (const m of MEASURED) {
    test(m.id, () => {
      const p = PLACES[m.place];
      const sky = { ...WEATHER_SKY[m.weather], dark: m.dark, flash: 0 };
      const mix = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 10, m.strike ? (t) => strikeFlash(t - 0.5) : () => 0);
      const peak = gainToDb(Math.max(peakOf(mix.L), peakOf(mix.R)));
      const loud = loudness2(mix.L, mix.R, SR);
      results.set(m.id, loud);
      // a laptop plays almost nothing under 200 Hz: what it can play is within 4 dB of the whole
      expect(loud - loudnessSmall(mix.L, mix.R, SR), 'full band less high-passed (dB)').toBeLessThanOrEqual(4);
      expect(peak, 'peak dBFS').toBeLessThan(-12);
      expect(loud, 'loudness (loudest 100 ms)').toBeLessThanOrEqual(REF_LOUDNESS - 6);
      expect(Math.abs(dcOf(mix.L)) + Math.abs(dcOf(mix.R))).toBeLessThan(1e-3);
      expect(above(mix.mono, SR, 8000), 'energy above 8 kHz, %').toBeLessThan(1);
      if (m.strike) expect(mix.rolls).toBe(1);
      if (m.weather === 'clear') expect(loud, 'a clear night is nearly silent').toBeLessThan(-58);
    });
  }
  test('by the hearth in a night storm the fire is the nearest thing: its crackle 6 dB or more above the rain between 1.5 and 5 kHz', () => {
    const m = MEASURED.find((x) => x.id === 'storm-night-relax')!;
    const p = PLACES[m.place];
    const sky = { ...WEATHER_SKY[m.weather], dark: m.dark, flash: 0 };
    const crackle = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 10, () => 0, { solo: ['crackle'] });
    const rain = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 10, () => 0, { solo: ['glass', 'wall', 'drop'] });
    expect(loudnessBand(crackle.L, crackle.R, SR, 1500, 5000) - loudnessBand(rain.L, rain.R, SR, 1500, 5000)).toBeGreaterThanOrEqual(6);
  });
  test('the storm by the hearth stays under the line on three seeds over twenty seconds (the loudest 100 ms grows with listening)', () => {
    const m = MEASURED.find((x) => x.id === 'storm-night-relax')!;
    const p = PLACES[m.place];
    const sky = { ...WEATHER_SKY[m.weather], dark: m.dark, flash: 0 };
    for (const seed of STORM_SEEDS) {
      const mix = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 20, (t) => strikeFlash(t - 0.5), { seed });
      expect(loudness2(mix.L, mix.R, SR), `seed ${seed}`).toBeLessThanOrEqual(REF_LOUDNESS - 6);
      expect(gainToDb(Math.max(peakOf(mix.L), peakOf(mix.R))), `seed ${seed}: peak`).toBeLessThan(-12);
    }
  });
  test('under the skylight in rain the glass\'s wash carries the loudness, the drops on it quieter', () => {
    const m = MEASURED.find((x) => x.id === 'rain-night-loft')!;
    const p = PLACES[m.place];
    const sky = { ...WEATHER_SKY[m.weather], dark: m.dark, flash: 0 };
    const wash = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 10, () => 0, { solo: ['glass'] });
    const drops = mixdown(rendered, SR, scene, sky, p.pos, facingOf(p), 10, () => 0, { solo: ['drop'] });
    expect(loudness2(wash.L, wash.R, SR)).toBeGreaterThan(loudness2(drops.L, drops.R, SR));
  });
  test('the storm by the hearth is the loudest; the clear night the quietest', () => {
    const v = [...results.values()];
    expect(results.get('storm-night-relax')).toBe(Math.max(...v));
    expect(results.get('clear-night-room')).toBe(Math.min(...v));
  });
});

describe('the bench\'s mute: read, never written', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  test('the key read here is the key the bench stores its mute under', () => {
    const src = readFileSync(new URL('../../../../src/workshop/audio/mute.ts', import.meta.url), 'utf8');
    const key = /const KEY = '([^']+)'/.exec(src)?.[1];
    return import('../../../../src/workshop/view/world/sound/index.ts').then((m) => expect(m.BENCH_MUTE_KEY).toBe(key));
  });
  test('silent until switched on: nothing is made by updates alone, and the stored mute is never written', async () => {
    const writes: string[] = [];
    const data = new Map<string, string>([['workshop.sound.muted', '1']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string) => void writes.push(k),
      removeItem: (k: string) => void writes.push(k),
    });
    let made = 0;
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          made++;
        }
      },
    );
    const { createWorldSound } = await import('../../../../src/workshop/view/world/sound/index.ts');
    const s = createWorldSound(scene);
    const sky = { hour: 0, sun: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 }, moon: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 }, ambient: { sky: [0, 0, 0], ground: [0, 0, 0], strength: 0 }, cloud: 0, fog: 0, flash: 0, ...WEATHER_SKY.storm, dark: 1 } as const;
    for (let i = 0; i < 120; i++) s.update(1 / 60, sky, PLACES.relax.pos, facingOf(PLACES.relax));
    expect(made).toBe(0);
    expect(s.on).toBe(false);
    expect(s.status).toBe('off');
    s.dispose();
    s.setOn(true); // after dispose: nothing
    expect(made).toBe(0);
    expect(writes).toEqual([]);
  });
});
