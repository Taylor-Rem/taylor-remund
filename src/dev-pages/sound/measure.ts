// The world's sound, measured (plan WD4 acceptance 4): six states rendered offline through the real graph (engine.ts in
// an OfflineAudioContext, ten seconds each, stepped at 60 steps a second as a page steps it), then measured with the
// bench's own meter (src/workshop/audio/measure.ts) and drawn as spectrograms. Development only.
//
// window.__measure holds the numbers; window.__ready is set when every state is drawn.

import type { SoundScene } from '../../workshop/view/world/contract.ts';
import { Engine, renderAll } from '../../workshop/view/world/sound/index.ts';
import { dcOf, loudnessOf, peakOf, spectrogram, spectrum } from '../../workshop/audio/measure.ts';
import { REF_LOUDNESS } from '../../workshop/audio/render.ts';
import { PLACES, facingOf } from './house.ts';
import { MEASURED, WEATHER_SKY, strikeFlash } from './presets.ts';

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
  /** the same over the quietest and loudest of its 2.5 s quarters: what it sits at, and its event */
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
  table.innerHTML = '<tr><th>state</th><th>peak dBFS</th><th>loudness (loudest 100 ms)</th><th>quarters</th><th>vs ref</th><th>DC</th><th>above 8 kHz %</th><th>median Hz</th></tr>';
  main.append(table);
  const grid = document.createElement('div');
  grid.className = 'm-grid';
  main.append(grid);
  const out: StateNumbers[] = [];
  for (const m of MEASURED) {
    status.textContent = `rendering ${m.id}…`;
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: SR * SECONDS, sampleRate: SR });
    const engine = new Engine(ctx, rendered, scene, ctx.destination, 1);
    const p = PLACES[m.place];
    const facing = facingOf(p);
    const base = { ...WEATHER_SKY[m.weather], dark: m.dark };
    engine.settle(base, p.pos, facing);
    engine.setAudible(true, 0, 0.001);
    const dt = 1 / 60;
    for (let i = 0; i * dt < SECONDS; i++) {
      const t = i * dt;
      engine.step(dt, { ...base, flash: m.strike ? strikeFlash(t - 0.5) : 0 }, p.pos, facing, t);
    }
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const n = numbersOf(m.id, L, R);
    out.push(n);
    const tr = document.createElement('tr');
    const cells = [m.id, n.peak.toFixed(1), n.loudness.toFixed(1), n.quarters.map((q) => q.toFixed(1)).join(' '), (n.loudness - REF_LOUDNESS).toFixed(1), n.dc.toExponential(1), n.above8k.toFixed(3), Math.round(n.median).toString()];
    for (const c of cells) {
      const td = document.createElement('td');
      td.textContent = c;
      tr.append(td);
    }
    if (n.peak > -12) tr.children[1]!.className = 'bad';
    if (n.loudness > REF_LOUDNESS - 6) tr.children[2]!.className = 'bad';
    table.append(tr);
    // the picture
    const cell = document.createElement('div');
    cell.className = 'm-cell';
    cell.dataset.id = m.id;
    const title = document.createElement('div');
    title.className = 'id';
    title.textContent = `${m.id}  (${m.weather} at ${m.place}, dark ${m.dark}${m.strike ? ', a strike at 0.5 s' : ''})`;
    const wave = document.createElement('canvas');
    wave.width = 600;
    wave.height = 60;
    drawWave(wave, L, R);
    const spec = document.createElement('canvas');
    spec.width = 600;
    spec.height = 200;
    drawSpec(spec, L, R);
    const nums = document.createElement('div');
    nums.className = 'nums';
    nums.textContent = `peak ${n.peak.toFixed(1)} dBFS · loudness ${n.loudness.toFixed(1)} (quarters ${n.quarters.map((q) => q.toFixed(1)).join(', ')}) · above 8 kHz ${n.above8k.toFixed(3)} % · median ${Math.round(n.median)} Hz`;
    cell.append(title, wave, spec, nums);
    grid.append(cell);
    await new Promise((r) => setTimeout(r, 0));
  }
  status.textContent = 'Waveform: full height is ±0.25 (-12 dBFS, the ceiling). Spectrogram: 40 Hz to 16 kHz on a log scale; absolute, the same scale in every picture (dark at -125, cream at -35 dB per bin re full scale); the faint line is 8 kHz.';
  (window as unknown as { __measure: StateNumbers[] }).__measure = out;
  (window as unknown as { __ready: boolean }).__ready = true;
}

function drawWave(c: HTMLCanvasElement, L: Float32Array, R: Float32Array): void {
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  g.fillStyle = '#0d1112';
  g.fillRect(0, 0, w, h);
  const full = 0.25;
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
      const k = Math.max(0, Math.min(1, (dbAbs + 125) / 90));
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
