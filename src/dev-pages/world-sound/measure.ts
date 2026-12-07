// The world's sound, measured (plan WD4 acceptance 4): six states rendered offline through the real graph (engine.ts in
// an OfflineAudioContext, ten seconds each, stepped at 60 steps a second as a page steps it), then measured with the
// bench's own meter (src/workshop/audio/measure.ts) and drawn as spectrograms. Development only.
//
// Each state's loudness is given twice: whole, and after a 200 Hz high-pass (24 dB an octave), which is about what a
// laptop's speakers can play of it. Two lines are measured from parts of a mix (the graph with only some sources heard):
// by the hearth in a storm, the crackle against the rain between 1.5 and 5 kHz; under the skylight in rain, the
// glass's wash against the drops on it.
//
// window.__measure holds the numbers ({ states, lines }); window.__ready is set when every state is drawn.

import type { SoundScene } from '../../workshop/view/world/contract.ts';
import { Engine, renderAll, type Rendered } from '../../workshop/view/world/sound/index.ts';
import { biquad } from '../../workshop/view/world/sound/dsp.ts';
import type { SourceId } from '../../workshop/view/world/sound/engine.ts';
import { dcOf, loudnessOf, peakOf, spectrogram, spectrum } from '../../workshop/audio/measure.ts';
import { REF_LOUDNESS } from '../../workshop/audio/render.ts';
import { PLACES, facingOf } from './house.ts';
import { MEASURED, STRIKE_SIZES, WEATHER_SKY, gustAt, skyGusts, stormStrikes, strikeAt, strikeFlash, type GustAt, type Measured, type StrikeAt } from './presets.ts';
import { swellDb } from './swell.ts';

const SR = 48000;
const SECONDS = 10;

export interface StateNumbers {
  id: string;
  /** dBFS, either channel */
  peak: number;
  /** each channel's mean */
  dc: number;
  /** K-weighted, loudest 100 ms (the bench's yardstick), the two channels' powers summed */
  loudness: number;
  /** the same after a 200 Hz high-pass, 24 dB an octave: what a laptop's speakers can play of it */
  small: number;
  /** the same over each of its 2.5 s quarters: what it sits at, and its event */
  quarters: number[];
  /** share of the energy above 8 kHz, % */
  above8k: number;
  /** the frequency under which half the energy lies (Hz) */
  median: number;
}

const db = (g: number): number => (g > 0 ? 20 * Math.log10(g) : -Infinity);
const both = (L: Float32Array, R: Float32Array): number => {
  const a = loudnessOf(L, SR), b = loudnessOf(R, SR);
  return 10 * Math.log10(10 ** (a / 10) + 10 ** (b / 10));
};
/** Two biquads each side of a band (24 dB an octave); `hi` 0 for none. */
const banded = (b: Float32Array, lo: number, hi: number): Float32Array => {
  const c = b.slice();
  biquad(c, SR, 'highpass', lo);
  biquad(c, SR, 'highpass', lo);
  if (hi > 0) {
    biquad(c, SR, 'lowpass', hi);
    biquad(c, SR, 'lowpass', hi);
  }
  return c;
};
const bandLoud = (L: Float32Array, R: Float32Array, lo: number, hi: number): number => both(banded(L, lo, hi), banded(R, lo, hi));

/** A measured line: a name, the value, and the least or the most it may be. */
export interface Line {
  id: string;
  value: number;
  atLeast?: number;
  atMost?: number;
}
export const lineHolds = (l: Line): boolean => (l.atLeast === undefined || l.value >= l.atLeast) && (l.atMost === undefined || l.value <= l.atMost);

/** The storm by the hearth is measured again on these seeds over this long: its loudest 100 ms grows with listening. */
const STORM_SEEDS = [1, 2, 3];
const STORM_SECONDS = 20;

/**
 * One state through the real graph, offline, stepped as a page steps it: `solo` keeps only those sources; `strikes`
 * is a timeline of the sky's strikes (none given: no strike at all, or the flash's fallback if the state has one).
 */
async function renderState(rendered: Rendered, scene: SoundScene, m: Measured, solo?: readonly SourceId[], seed = 1, seconds = SECONDS, strikes?: readonly StrikeAt[], gusts?: readonly GustAt[]): Promise<[Float32Array, Float32Array, number]> {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: SR * seconds, sampleRate: SR });
  const engine = new Engine(ctx, rendered, scene, solo ? { seed, solo } : { seed });
  const p = PLACES[m.place];
  const facing = facingOf(p);
  const base = { ...WEATHER_SKY[m.weather], dark: m.dark };
  engine.settle(base, p.pos, facing);
  engine.setAudible(true, 0, 0.001);
  const dt = 1 / 60;
  for (let i = 0; i * dt < seconds; i++) {
    const t = i * dt;
    const strike = strikes ? strikeAt(strikes, t) : m.strike ? undefined : null;
    engine.step(dt, { ...base, flash: m.strike ? strikeFlash(t - 0.5) : 0, strike, ...(gusts ? { gust: gustAt(gusts, t) } : {}) }, p.pos, facing, t);
  }
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1), engine.meter().rolls];
}

export function numbersOf(id: string, L: Float32Array, R: Float32Array): StateNumbers {
  const mono = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) mono[i] = (L[i]! + R[i]!) / 2;
  const quarters: number[] = [];
  for (let q = 0; q < 4; q++) {
    const a = Math.round((q * L.length) / 4), b = Math.round(((q + 1) * L.length) / 4);
    quarters.push(both(L.slice(a, b), R.slice(a, b)));
  }
  // the spectrum over the whole render in pieces of 2^16, summed
  let all = 0, hi = 0;
  const bins = new Float64Array(1 << 15);
  for (let s = 0; s + (1 << 16) <= mono.length; s += 1 << 16) {
    const mag = spectrum(mono, SR, { from: s / SR, seconds: (1 << 16) / SR, size: 1 << 16 });
    for (let i = 1; i < mag.length; i++) bins[i]! += mag[i]! ** 2;
  }
  for (let i = 1; i < bins.length; i++) {
    all += bins[i]!;
    if ((i * SR) / (bins.length * 2) > 8000) hi += bins[i]!;
  }
  let acc = 0, median = 0;
  for (let i = 1; i < bins.length; i++) {
    acc += bins[i]!;
    if (acc >= all / 2) {
      median = (i * SR) / (bins.length * 2);
      break;
    }
  }
  return {
    id,
    peak: db(Math.max(peakOf(L), peakOf(R))),
    dc: (dcOf(L) + dcOf(R)) / 2,
    loudness: both(L, R),
    small: bandLoud(L, R, 200, 0),
    quarters,
    above8k: all > 0 ? (100 * hi) / all : 0,
    median,
  };
}

export async function measureAll(main: HTMLElement, scene: SoundScene): Promise<void> {
  const head = document.createElement('h1');
  head.textContent = `The world's sound, measured offline: ${SECONDS} s of each state at ${SR} Hz through the page's own graph; the bench's reference loudness is ${REF_LOUDNESS}`;
  main.append(head);
  const status = document.createElement('p');
  status.className = 'note';
  status.textContent = 'rendering…';
  main.append(status);
  await new Promise((r) => setTimeout(r, 0));
  const rendered = renderAll(SR);
  const table = document.createElement('table');
  table.className = 'm';
  table.innerHTML = '<tr><th>state</th><th>peak dBFS</th><th>loudness (loudest 100 ms)</th><th>after 200 Hz high-pass</th><th>difference</th><th>quarters</th><th>vs ref</th><th>DC</th><th>above 8 kHz %</th><th>median Hz</th></tr>';
  main.append(table);
  const grid = document.createElement('div');
  grid.className = 'm-grid';
  main.append(grid);
  const out: StateNumbers[] = [];
  for (const m of MEASURED) {
    status.textContent = `rendering ${m.id}…`;
    const [L, R] = await renderState(rendered, scene, m);
    const n = numbersOf(m.id, L, R);
    out.push(n);
    const tr = document.createElement('tr');
    const cells = [m.id, n.peak.toFixed(1), n.loudness.toFixed(1), n.small.toFixed(1), (n.loudness - n.small).toFixed(1), n.quarters.map((q) => q.toFixed(1)).join(' '), (n.loudness - REF_LOUDNESS).toFixed(1), n.dc.toExponential(1), n.above8k.toFixed(3), Math.round(n.median).toString()];
    for (const c of cells) {
      const td = document.createElement('td');
      td.textContent = c;
      tr.append(td);
    }
    if (n.peak > -12) tr.children[1]!.className = 'bad';
    if (n.loudness > REF_LOUDNESS - 6) tr.children[2]!.className = 'bad';
    if (n.loudness - n.small > 4) tr.children[4]!.className = 'bad';
    table.append(tr);
    // the picture
    const cell = document.createElement('div');
    cell.className = 'm-cell';
    cell.dataset.id = m.id;
    const title = document.createElement('div');
    title.className = 'id';
    title.textContent = `${m.id}  (${m.weather} at ${m.place}, dark ${m.dark}${m.strike ? ', a strike at 0.5 s' : ''})`;
    grid.append(picture(cell, title, L, R, `peak ${n.peak.toFixed(1)} dBFS · loudness ${n.loudness.toFixed(1)}, high-passed ${n.small.toFixed(1)} (quarters ${n.quarters.map((q) => q.toFixed(1)).join(', ')}) · above 8 kHz ${n.above8k.toFixed(3)} % · median ${Math.round(n.median)} Hz`, 0.25));
    await new Promise((r) => setTimeout(r, 0));
  }
  // the lines measured from parts of a mix
  status.textContent = 'measuring the parts…';
  const lines: Line[] = [];
  const storm = MEASURED.find((x) => x.id === 'storm-night-relax')!;
  const [cL, cR] = await renderState(rendered, scene, storm, ['crackle']);
  const [rL, rR] = await renderState(rendered, scene, storm, ['glass', 'wall', 'drop']);
  lines.push({ id: 'storm by the hearth: crackle less rain, 1.5 to 5 kHz (dB)', value: bandLoud(cL, cR, 1500, 5000) - bandLoud(rL, rR, 1500, 5000), atLeast: 6 });
  const loft = MEASURED.find((x) => x.id === 'rain-night-loft')!;
  const [wL, wR] = await renderState(rendered, scene, loft, ['glass']);
  const [dL, dR] = await renderState(rendered, scene, loft, ['drop']);
  lines.push({ id: 'rain under the skylight: wash less drops (dB)', value: both(wL, wR) - both(dL, dR), atLeast: 0 });
  for (const seed of STORM_SEEDS) {
    status.textContent = `measuring the storm, seed ${seed}…`;
    const [sL, sR] = await renderState(rendered, scene, storm, undefined, seed, STORM_SECONDS);
    lines.push({ id: `storm by the hearth, seed ${seed}, ${STORM_SECONDS} s: loudness`, value: both(sL, sR), atMost: REF_LOUDNESS - 6 });
    lines.push({ id: `storm by the hearth, seed ${seed}, ${STORM_SECONDS} s: peak dBFS`, value: db(Math.max(peakOf(sL), peakOf(sR))), atMost: -12 });
  }
  // thunder (Taylor, 2026-12-07): its own ceilings. The big near strike alone over the heaviest storm, on three seeds;
  // a middling one and a small far one alone; a storm's minute of seeded strikes by the hearth, on three seeds, and how
  // much of that minute has thunder sounding (within 10 dB of the storm's own level, half-second windows)
  const thunderCell = (id: string, text: string, L: Float32Array, R: Float32Array, nums: string): void => {
    const cell = document.createElement('div');
    cell.className = 'm-cell';
    cell.dataset.id = id;
    const title = document.createElement('div');
    title.className = 'id';
    title.textContent = text;
    grid.append(picture(cell, title, L, R, nums, 0.5));
  };
  // the wind's gusts from the sky (Taylor, 2026-12-07): the storm by the hearth with the sky's gusts on three seeds, its
  // beds' lines unchanged; one gust's swell in the wind's band over its floor (the wind alone), light and hard; and the
  // rain thrown at the glass under the skylight (the glass and the drops alone)
  for (const seed of STORM_SEEDS) {
    status.textContent = `measuring the storm with the sky's gusts, seed ${seed}…`;
    const list = skyGusts(seed, STORM_SECONDS);
    const [L, R] = await renderState(rendered, scene, storm, undefined, seed, STORM_SECONDS, undefined, list);
    const pk = db(Math.max(peakOf(L), peakOf(R))), l = both(L, R);
    lines.push({ id: `storm by the hearth with the sky's gusts (${list.length}), seed ${seed}: loudness`, value: l, atMost: REF_LOUDNESS - 6 });
    lines.push({ id: `storm by the hearth with the sky's gusts, seed ${seed}: peak dBFS`, value: pk, atMost: -12 });
    if (seed === 1) thunderCell('storm-gusts', `the storm by the hearth with the sky's gusts (at ${list.map((g) => g.at.toFixed(1)).join(', ')} s), no thunder`, L, R, `peak ${pk.toFixed(1)} dBFS · loudness ${l.toFixed(1)}`);
  }
  for (const strength of [0.35, 1]) {
    status.textContent = `measuring a gust's swell, strength ${strength}…`;
    const one: GustAt[] = [{ at: 8, strength }];
    const [L, R] = await renderState(rendered, scene, storm, ['wind'], 1, 14, undefined, one);
    lines.push({ id: `a gust of strength ${strength}: the wind's swell in its band over its floor (dB)`, value: swellDb(L, R, SR, 8), atLeast: 4 });
    lines.push({ id: `a gust of strength ${strength}: the wind's swell, at most (dB)`, value: swellDb(L, R, SR, 8), atMost: 8 });
  }
  {
    const loftStorm: Measured = { ...loft, weather: 'storm' };
    const [L, R] = await renderState(rendered, scene, loftStorm, ['glass', 'drop'], 1, 14, undefined, [{ at: 8, strength: 1 }]);
    lines.push({ id: 'a hard gust under the skylight: the rain on the glass swells (dB)', value: swellDb(L, R, SR, 8), atLeast: 2 });
    lines.push({ id: 'a hard gust under the skylight: the rain on the glass swells, at most (dB)', value: swellDb(L, R, SR, 8), atMost: 8 });
  }
  const east: StrikeAt['toward'] = [1, 0, 0];
  const alone = (size: keyof typeof STRIKE_SIZES): StrikeAt[] => [{ at: 0.2, ...STRIKE_SIZES[size], toward: east }];
  for (const seed of STORM_SEEDS) {
    status.textContent = `measuring the big near strike, seed ${seed}…`;
    const [L, R] = await renderState(rendered, scene, storm, undefined, seed, STORM_SECONDS, alone('big'));
    const pk = db(Math.max(peakOf(L), peakOf(R))), l = both(L, R), sm = bandLoud(L, R, 200, 0);
    lines.push({ id: `big near strike over the storm, seed ${seed}: peak dBFS`, value: pk, atMost: -6 });
    lines.push({ id: `big near strike over the storm, seed ${seed}: loudness`, value: l, atMost: -19.5 });
    lines.push({ id: `big near strike over the storm, seed ${seed}: lost to a 200 Hz high-pass`, value: l - sm, atMost: 4 });
    if (seed === 1) thunderCell('thunder-big', `a big near strike (power ${STRIKE_SIZES.big.power}, ${STRIKE_SIZES.big.distance} m) over the storm by the hearth`, L, R, `peak ${pk.toFixed(1)} dBFS · loudness ${l.toFixed(1)}, high-passed ${sm.toFixed(1)}`);
  }
  {
    // hard to the side (pan at its widest), where one channel carries most of it
    const f = facingOf(PLACES[storm.place]);
    const l = Math.hypot(f[0], f[2]);
    const side: StrikeAt[] = [{ at: 0.2, ...STRIKE_SIZES.big, toward: [-f[2] / l, 0, f[0] / l] }];
    const [L, R] = await renderState(rendered, scene, storm, undefined, 1, STORM_SECONDS, side);
    lines.push({ id: 'big near strike hard to the side: peak dBFS', value: db(Math.max(peakOf(L), peakOf(R))), atMost: -6 });
    lines.push({ id: 'big near strike hard to the side: loudness', value: both(L, R), atMost: -19.5 });
  }
  {
    // a burst: a new big near strike every frame for four seconds (the sky that sends them is still being built)
    status.textContent = 'measuring a burst of strikes…';
    const every: StrikeAt[] = Array.from({ length: 240 }, (_, i) => ({ at: 0.2 + i / 60, ...STRIKE_SIZES.big, toward: east }));
    const [L, R, n] = await renderState(rendered, scene, storm, undefined, 1, STORM_SECONDS, every);
    const pk = db(Math.max(peakOf(L), peakOf(R))), l = both(L, R);
    lines.push({ id: `a new big near strike every frame for 4 s (${n} thunders played): peak dBFS`, value: pk, atMost: -6 });
    lines.push({ id: 'a new big near strike every frame for 4 s: loudness', value: l, atMost: -19.5 });
    thunderCell('thunder-burst', 'a new big near strike every frame for four seconds, over the storm by the hearth', L, R, `peak ${pk.toFixed(1)} dBFS · loudness ${l.toFixed(1)} · ${n} thunders played`);
  }
  {
    // the fallback for a sky that sends no strike: one full flash, heard through the real graph
    status.textContent = 'measuring the flash\'s fallback…';
    const flashState: Measured = { ...storm, id: 'storm-flash', strike: true };
    const [L, R, n] = await renderState(rendered, scene, flashState, undefined, 1, STORM_SECONDS);
    lines.push({ id: 'a sky with no strike, one flash: thunders heard', value: n, atLeast: 1 });
    lines.push({ id: 'a sky with no strike, one flash: thunders heard, at most', value: n, atMost: 1 });
    lines.push({ id: 'a sky with no strike, one flash: peak dBFS', value: db(Math.max(peakOf(L), peakOf(R))), atMost: -6 });
    lines.push({ id: 'a sky with no strike, one flash: loudness', value: both(L, R), atMost: -19.5 });
  }
  {
    status.textContent = 'measuring a middling and a small far strike…';
    const [mL, mR] = await renderState(rendered, scene, storm, ['thunder'], 1, STORM_SECONDS, alone('middling'));
    lines.push({ id: 'a middling strike alone: loudness (about -30)', value: both(mL, mR), atMost: -26 });
    lines.push({ id: 'a middling strike alone: loudness, at least', value: both(mL, mR), atLeast: -34 });
    const [fL, fR] = await renderState(rendered, scene, storm, ['thunder'], 1, STORM_SECONDS, alone('small'));
    const [bL, bR] = await renderState(rendered, scene, storm, undefined, 1, STORM_SECONDS, []);
    lines.push({ id: 'a small far strike alone, less the storm without thunder (dB, near the storm\'s level)', value: Math.abs(both(fL, fR) - both(bL, bR)), atMost: 6 });
  }
  const MINUTE = 60;
  for (const seed of STORM_SEEDS) {
    status.textContent = `measuring a storm's minute, seed ${seed}…`;
    const list = stormStrikes(seed, MINUTE);
    const [L, R] = await renderState(rendered, scene, storm, undefined, seed, MINUTE, list);
    const pk = db(Math.max(peakOf(L), peakOf(R))), l = both(L, R);
    lines.push({ id: `a storm's minute by the hearth, seed ${seed} (${list.length} strikes): peak dBFS`, value: pk, atMost: -6 });
    lines.push({ id: `a storm's minute by the hearth, seed ${seed}: loudness`, value: l, atMost: -18.5 });
    if (seed === 1) {
      const [tL, tR] = await renderState(rendered, scene, storm, ['thunder'], seed, MINUTE, list);
      const [bL, bR] = await renderState(rendered, scene, storm, undefined, seed, MINUTE, []);
      const w = SR / 2;
      let on = 0, all = 0;
      for (let i = 0; i + w <= tL.length; i += w) {
        let a = 0, c = 0;
        for (let k = i; k < i + w; k++) {
          a += tL[k]! ** 2 + tR[k]! ** 2;
          c += bL[k]! ** 2 + bR[k]! ** 2;
        }
        all++;
        if (a >= c * 0.1) on++;
      }
      const share = (100 * on) / all;
      lines.push({ id: `a storm's minute by the hearth, seed ${seed}: thunder sounding (% of the minute)`, value: share, atLeast: 60 });
      thunderCell('thunder-minute', `a storm's minute of strikes by the hearth (seed ${seed}: ${list.map((s) => (s.power > 0.75 ? 'B' : s.power > 0.3 ? 'm' : 's')).join('')})`, L, R, `peak ${pk.toFixed(1)} dBFS · loudness ${l.toFixed(1)} · thunder sounding ${share.toFixed(0)} % of the minute`);
    }
  }
  const lt = document.createElement('table');
  lt.className = 'm';
  lt.innerHTML = '<tr><th>line</th><th>measured</th><th>the line</th></tr>';
  for (const l of lines) {
    const tr = document.createElement('tr');
    for (const c of [l.id, l.value.toFixed(1), l.atLeast !== undefined ? `at least ${l.atLeast.toFixed(1)}` : `at most ${l.atMost!.toFixed(1)}`]) {
      const td = document.createElement('td');
      td.textContent = c;
      tr.append(td);
    }
    if (!lineHolds(l)) tr.children[1]!.className = 'bad';
    lt.append(tr);
  }
  table.after(lt);
  status.textContent = 'Waveform: full height is ±0.25 (-12 dBFS, the beds\' ceiling), and for thunder ±0.5 (-6 dBFS, the ceiling at the end of the graph). Spectrogram: 40 Hz to 16 kHz on a log scale; absolute, the same scale in every picture (dark at -115, cream at -25 dB per bin re full scale); the faint line is 8 kHz.';
  (window as unknown as { __measure: { states: StateNumbers[]; lines: Line[] } }).__measure = { states: out, lines };
  (window as unknown as { __ready: boolean }).__ready = true;
}

/** A state's picture: its title, its waveform (full height ±`full`), its spectrogram, its numbers. */
function picture(cell: HTMLElement, title: HTMLElement, L: Float32Array, R: Float32Array, numbers: string, full: number): HTMLElement {
  const wave = document.createElement('canvas');
  wave.width = 600;
  wave.height = 60;
  drawWave(wave, L, R, full);
  const spec = document.createElement('canvas');
  spec.width = 600;
  spec.height = 200;
  drawSpec(spec, L, R);
  const nums = document.createElement('div');
  nums.className = 'nums';
  nums.textContent = numbers;
  cell.append(title, wave, spec, nums);
  return cell;
}

function drawWave(c: HTMLCanvasElement, L: Float32Array, R: Float32Array, full: number): void {
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  g.fillStyle = '#0d1112';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e8b04a';
  const per = Math.max(1, Math.floor(L.length / w));
  for (let x = 0; x < w; x++) {
    let lo = 0, hi = 0;
    for (let i = x * per; i < Math.min(L.length, (x + 1) * per); i++) {
      const s = (L[i]! + R[i]!) / 2;
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
    const y0 = h / 2 - (hi / full) * (h / 2);
    const y1 = h / 2 - (lo / full) * (h / 2);
    g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
  }
}

/** The bench's spectrogram is relative to its loudest cell; this one is absolute, so the six compare. */
function drawSpec(c: HTMLCanvasElement, L: Float32Array, R: Float32Array): void {
  const mono = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) mono[i] = (L[i]! + R[i]!) / 2;
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  // the bench's function is relative to its loudest cell: put that cell's own level back, and take off a full-scale
  // sine's (a 2048-point Hann window's peak bin is 512, 54.2 dB), so every picture is in dB per bin re full scale
  const s = spectrogram(mono, SR, w, h, 2048);
  const absMax = peakPower(mono, w) - 54.2;
  const img = g.createImageData(w, h);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const dbAbs = s[x * h + y]! + absMax;
      const k = Math.max(0, Math.min(1, (dbAbs + 115) / 90));
      const o = ((h - 1 - y) * w + x) * 4;
      img.data[o] = Math.round(13 + k * k * 230);
      img.data[o + 1] = Math.round(17 + k * 190 - k * k * 20);
      img.data[o + 2] = Math.round(18 + 60 * k * (1 - k) + k * k * 100);
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // 8 kHz
  const lo = Math.log(40), hi = Math.log(16000);
  const y8 = h - 1 - Math.round(((Math.log(8000) - lo) / (hi - lo)) * h);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, y8, w, 1);
}

/** The largest cell's power in dB, as `spectrogram` measures it (the same frames, the same 2048-point Hann FFT). */
function peakPower(b: Float32Array, frames: number): number {
  let max = 0;
  for (let c = 0; c < frames; c++) {
    const s = Math.round((c / frames) * Math.max(0, b.length - 2048));
    const mag = spectrum(b, SR, { from: s / SR, seconds: 2048 / SR, size: 2048 });
    for (let i = 1; i < mag.length; i++) max = Math.max(max, mag[i]! * mag[i]!);
  }
  return 10 * Math.log10(max + 1e-20);
}
