// The world's sound page (plan WD4): the live page and, with ?measure=1, the offline measuring. Development only.

import { WEATHERS, VIEWS, type SkyState, type V3, type ViewId, type Weather } from '../../workshop/view/world/contract.ts';
import { createWorldSound } from '../../workshop/view/world/sound/index.ts';
import { mountSoundSwitch } from '../world/sound-switch.ts';
import { HEARTH, OUTLINE, PANES, PLACES, facingOf } from './house.ts';
import { STRIKE_SIZES, WEATHER_SKY, gustAt, skyGusts, stormStrikes, strikeAt, strikeFlash, type GustAt, type SoundSky, type StrikeAt, type StrikeSize } from './presets.ts';
import { seedOf, seeded } from '../../workshop/view/world/sound/dsp.ts';
import { measureAll } from './measure.ts';

const scene = { panes: PANES, hearth: HEARTH };

export function start(main: HTMLElement): void {
  if (new URLSearchParams(location.search).has('measure')) {
    void measureAll(main, scene);
    return;
  }
  live(main);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

/** A full SkyState from the values the sound follows (the rest are the sky's and do not enter the sound). */
function skyOf(s: SoundSky): SkyState {
  return {
    hour: 0,
    sun: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 },
    moon: { dir: [0, 1, 0], colour: [1, 1, 1], strength: 0 },
    ambient: { sky: [0, 0, 0], ground: [0, 0, 0], strength: 0 },
    cloud: 0,
    fog: 0,
    ...s,
  };
}

function live(main: HTMLElement): void {
  const sound = createWorldSound(scene);
  (window as unknown as { __sound: typeof sound }).__sound = sound;
  main.append(el('h1', 'The world\'s sound: the house from where one stands'));

  // ── the plan ──
  const left = el('div');
  const plan = el('canvas');
  plan.id = 'plan';
  plan.width = 1280;
  plan.height = 760;
  left.append(plan, el('p', 'Click the plan to stand there (at the height of the place last chosen); shift-click to face that way. Panes: blue, the skylight dashed; the hearth: orange; you: the white dot and its arrow.', 'note'));
  const places = el('div', undefined, 'row');
  left.append(el('div', 'Places (the five views):'), places);
  main.append(left);

  // ── the controls ──
  const right = el('div');
  const switchRow = el('div', undefined, 'row');
  right.append(switchRow);
  mountSoundSwitch(switchRow, sound, { key: 's', fixed: false });
  switchRow.append(el('span', 'S toggles too. The bench\'s mute (M on the bench) is obeyed.', 'note'));
  const weathers = el('div', undefined, 'row');
  right.append(el('div', 'Weather:'), weathers);
  const sliders = el('div');
  right.append(sliders);
  const strikeRow = el('div', undefined, 'row');
  right.append(strikeRow);
  const meter = el('pre');
  meter.id = 'meter';
  right.append(meter, el('p', 'Offline measurements of six states, with spectrograms: ', 'note'));
  const a = el('a', '?measure=1');
  a.href = '?measure=1';
  a.style.color = '#ffd27a';
  right.lastElementChild!.append(a);
  main.append(right);

  // ── state ──
  const sky: SoundSky = { ...WEATHER_SKY.rain, dark: 0.9, flash: 0 };
  let weather: Weather | null = 'rain';
  let place: ViewId | null = 'relax';
  let pos: V3 = PLACES.relax.pos;
  let facing: V3 = facingOf(PLACES.relax);
  /** the strikes so far, in the page's time (the sky's real strikes are not on this page) */
  const strikes: StrikeAt[] = [];
  const gusts: GustAt[] = [];
  /** send no gust at all, as a sky older than the gust did (the wind then gusts on its own, as before) */
  let olderSky = false;
  const sides = seeded(seedOf('page.strike.sides'));
  let storms = 0;
  let t = 0;

  const inputs = new Map<keyof SoundSky, { input: HTMLInputElement; out: HTMLElement }>();
  for (const k of ['rain', 'snow', 'wind', 'wet', 'dark'] as const) {
    const lab = el('label', undefined, 'sl');
    const input = el('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.01';
    const out = el('span');
    input.addEventListener('input', () => {
      sky[k] = Number(input.value);
      weather = null;
      showButtons();
    });
    lab.append(el('span', k), input, out);
    sliders.append(lab);
    inputs.set(k, { input, out });
  }
  const showSliders = (): void => {
    for (const [k, { input, out }] of inputs) {
      input.value = String(sky[k]);
      out.textContent = sky[k].toFixed(2);
    }
  };
  const wButtons = new Map<Weather, HTMLButtonElement>();
  for (const w of WEATHERS) {
    const b = el('button', w);
    b.addEventListener('click', () => {
      Object.assign(sky, WEATHER_SKY[w]);
      weather = w;
      showButtons();
    });
    weathers.append(b);
    wButtons.set(w, b);
  }
  const pButtons = new Map<ViewId, HTMLButtonElement>();
  for (const v of VIEWS) {
    const b = el('button', v);
    b.addEventListener('click', () => {
      place = v;
      pos = PLACES[v].pos;
      facing = facingOf(PLACES[v]);
      showButtons();
    });
    places.append(b);
    pButtons.set(v, b);
  }
  const strikeButtons: [StrikeSize, string][] = [
    ['small', 'small and far'],
    ['middling', 'middling'],
    ['big', 'big and near'],
  ];
  strikeRow.append(el('span', 'Strike:'));
  for (const [size, label] of strikeButtons) {
    const b = el('button', label);
    b.addEventListener('click', () => {
      const a = sides() * 2 * Math.PI;
      strikes.push({ at: t, ...STRIKE_SIZES[size], toward: [Math.cos(a), 0, Math.sin(a)] });
    });
    strikeRow.append(b);
  }
  const stormButton = el('button', 'a storm\'s worth');
  stormButton.addEventListener('click', () => {
    // a seeded minute of strikes from now, after any already waiting
    const from = Math.max(t, strikes.length ? strikes[strikes.length - 1]!.at : 0);
    strikes.push(...stormStrikes(++storms, 60, from));
    // and a minute of gusts at the sky's rate in a storm, after any already given
    const gFrom = Math.max(t, gusts.length ? gusts[gusts.length - 1]!.at : 0);
    gusts.push(...skyGusts(storms, 60, gFrom));
  });
  strikeRow.append(stormButton, el('span', 'thunder follows by the distance (343 m/s)', 'note'));
  const gustRow = el('div', undefined, 'row');
  strikeRow.after(gustRow);
  gustRow.append(el('span', 'Gust:'));
  for (const [label, strength] of [['light', 0.4], ['hard', 1]] as const) {
    const b = el('button', label);
    b.addEventListener('click', () => {
      gusts.push({ at: t, strength });
    });
    gustRow.append(b);
  }
  const older = el('button', 'an older sky (no gust sent)');
  older.setAttribute('aria-pressed', 'false');
  older.addEventListener('click', () => {
    olderSky = !olderSky;
    older.setAttribute('aria-pressed', String(olderSky));
  });
  gustRow.append(older, el('span', 'a storm\'s worth brings gusts too, every 5 to 14 s', 'note'));
  const showButtons = (): void => {
    for (const [w, b] of wButtons) b.setAttribute('aria-pressed', String(w === weather));
    for (const [v, b] of pButtons) b.setAttribute('aria-pressed', String(v === place));
    showSliders();
  };
  showButtons();

  // ── the plan: x across, z down; house units ──
  const X0 = -30, X1 = 52, Z0 = -9, Z1 = 46;
  const sc = Math.min(plan.width / (X1 - X0), plan.height / (Z1 - Z0));
  const px = (x: number): number => (x - X0) * sc;
  const pz = (z: number): number => (z - Z0) * sc;
  const toHouse = (e: PointerEvent): [number, number] => {
    const r = plan.getBoundingClientRect();
    const u = ((e.clientX - r.left) / r.width) * plan.width;
    const v = ((e.clientY - r.top) / r.height) * plan.height;
    return [u / sc + X0, v / sc + Z0];
  };
  plan.addEventListener('pointerdown', (e) => {
    const [x, z] = toHouse(e);
    if (e.shiftKey) {
      const d = [x - pos[0], z - pos[2]];
      const l = Math.hypot(d[0]!, d[1]!) || 1;
      facing = [d[0]! / l, 0, d[1]! / l];
    } else pos = [x, pos[1], z];
    place = null;
    showButtons();
  });
  const g = plan.getContext('2d')!;
  const draw = (): void => {
    g.fillStyle = '#0d1112';
    g.fillRect(0, 0, plan.width, plan.height);
    g.lineWidth = 2;
    g.strokeStyle = '#3c4a4f';
    const H = OUTLINE.hall, B = OUTLINE.bay;
    g.strokeRect(px(H.x0), pz(H.z0), (H.x1 - H.x0) * sc, (H.z1 - H.z0) * sc);
    g.strokeRect(px(B.x0), pz(B.z0), (B.x1 - B.x0) * sc, (B.z1 - B.z0) * sc);
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(px(OUTLINE.loftX), pz(H.z0));
    g.lineTo(px(OUTLINE.loftX), pz(H.z1));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#556';
    g.font = '28px ui-monospace, monospace';
    g.fillText('loft', px(-24), pz(-1));
    g.fillText('hall', px(4), pz(20));
    g.fillText('bay', px(41), pz(30));
    g.fillText('N \u2191', px(X1) - 70, pz(Z0) + 34);
    // panes
    for (const p of PANES) {
      g.strokeStyle = '#6fb3e0';
      g.lineWidth = 5;
      if (p.kind === 'skylight') {
        g.setLineDash([8, 5]);
        g.lineWidth = 2;
        const hw = p.width / 2;
        const hz = (p.height * Math.abs(p.normal[1])) / 2;
        g.strokeRect(px(p.centre[0] - hw), pz(p.centre[2] - hz), p.width * sc, 2 * hz * sc);
        g.setLineDash([]);
        continue;
      }
      const hw = p.width / 2;
      g.beginPath();
      g.moveTo(px(p.centre[0] - p.along[0] * hw), pz(p.centre[2] - p.along[2] * hw));
      g.lineTo(px(p.centre[0] + p.along[0] * hw), pz(p.centre[2] + p.along[2] * hw));
      g.stroke();
    }
    // hearth
    g.fillStyle = '#ff9a3a';
    g.beginPath();
    g.arc(px(HEARTH[0]), pz(HEARTH[2]), 12, 0, Math.PI * 2);
    g.fill();
    // places
    for (const v of VIEWS) {
      const p = PLACES[v];
      g.fillStyle = v === place ? '#f0b46a' : '#8f9a96';
      g.beginPath();
      g.arc(px(p.pos[0]), pz(p.pos[2]), 7, 0, Math.PI * 2);
      g.fill();
      g.fillText(v, px(p.pos[0]) + 10, pz(p.pos[2]) - 8);
    }
    // the listener
    const lx = px(pos[0]), lz = pz(pos[2]);
    const fl = Math.hypot(facing[0], facing[2]) || 1;
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(lx, lz, 11, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(lx, lz);
    g.lineTo(lx + (facing[0] / fl) * 80, lz + (facing[2] / fl) * 80);
    g.stroke();
  };

  // ── the frame ──
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    let flash = 0;
    for (let i = strikes.length - 1; i >= 0 && t - strikes[i]!.at < 3; i--) if (strikes[i]!.at <= t) flash = Math.max(flash, strikeFlash(t - strikes[i]!.at) * strikes[i]!.power);
    sky.flash = flash;
    const strike = strikeAt(strikes, t);
    const state: SkyState = { ...skyOf(sky), strike };
    if (!olderSky) state.gust = gustAt(gusts, t);
    sound.update(dt, state, pos, facing);
    draw();
    const m = sound.meter();
    const f = (v: number): string => (Number.isFinite(v) ? v.toFixed(1).padStart(6) : '  -inf');
    meter.textContent =
      `status ${sound.status}   flash ${sky.flash.toFixed(2)}\n` +
      `at ${pos.map((v) => v.toFixed(1)).join(', ')}   facing ${facing.map((v) => v.toFixed(2)).join(', ')}\n` +
      (m
        ? `\nlevels (dB of gain, eased)\n` +
          Object.entries(m.db)
            .map(([k, v]) => `  ${k.padEnd(8)} ${f(v)}`)
            .join('\n') +
          `\nrates /s   crackle ${m.rate.crackle.toFixed(1)}  drop ${m.rate.drop.toFixed(1)}  drip ${m.rate.drip.toFixed(1)}` +
          `\nhush ${Math.round(m.hushHz)} Hz   strikes ${m.strikes}   thunders ${m.rolls}, sounding ${m.thunders}   grains sounding ${m.grains}` +
          `\nthunder as scheduled (newest first): kind, power, distance, delay, level` +
          m.log.map((v) => `\n  ${v.kind.padEnd(8)} ${v.power.toFixed(2)}  ${String(Math.round(v.distance)).padStart(5)} m  ${v.delay.toFixed(1).padStart(4)} s  ${v.db.toFixed(1).padStart(6)} dB`).join('') +
          `\nwind's gust ${m.gust.toFixed(2)}   rain thrown at the glass ${m.thrown.toFixed(2)}   gusts taken ${m.gusts}${olderSky ? '   (an older sky: the wind gusts on its own)' : ''}` +
          m.gustLog.map((g) => `\n  gust ${String(g.seq).padStart(3)}  strength ${g.strength.toFixed(2)}  first seen at ${g.age.toFixed(2)} s`).join('') +
          `\nstart: ${sound.startup.gesture.toFixed(1)} ms in the click, samples by the ${sound.startup.rendered} in ${Math.round(sound.startup.render)} ms, graph ${sound.startup.engine.toFixed(1)} ms`
        : '\n(switch it on: nothing is made before)');
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  addEventListener('pagehide', () => sound.dispose());
}
