// The development-only control for the hour and the weather (Taylor, 2026-12-07: "a time slider and a few weather
// options"). One control for every page that shows the world: the sky's page mounts it, and the house's page mounts
// the same one. Never shipped (src/dev-pages is never in a normal build).
//
//   an hour slider with the hour shown · the six weathers · "run the day" with a speed
//   [ and ] step the hour a quarter (with shift, an hour) · W steps the weather (shift-W back) · works by touch
//   the northern lights: as the night has them, off, or strong (L steps it)
//   ?hour=18.25&weather=storm&aurora=strong open on a state; the address follows every change

import { DEFAULT_PRESENTATION, WEATHERS, type Presentation, type Weather } from '../../workshop/view/world/contract.ts';
import { AURORA_MODES, auroraMode, setAuroraMode, type AuroraMode } from '../../workshop/view/world/sky/aurora.ts';

/** Somewhere a visitor types (the repository's rule, as in ui/controls/list.ts and shell/boot.ts). */
const editable = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export interface SkyControl {
  readonly presentation: Presentation;
  set(p: Partial<Presentation>): void;
  /** stop running the day, take the keys off, remove the panel */
  destroy(): void;
}

/** The presentation an address asks for (?hour=&weather=), the default's where it does not say. */
export function presentationFromUrl(search: string, fallback: Presentation = DEFAULT_PRESENTATION): Presentation {
  const q = new URLSearchParams(search);
  const h = Number(q.get('hour'));
  const w = q.get('weather') as Weather | null;
  return {
    hour: q.has('hour') && Number.isFinite(h) ? ((h % 24) + 24) % 24 : fallback.hour,
    weather: w && (WEATHERS as readonly string[]).includes(w) ? w : fallback.weather,
  };
}

export const hourText = (h: number): string => {
  const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Hours of the world a second of ours, for "run the day". */
const SPEEDS: ReadonlyArray<{ label: string; hps: number }> = [
  { label: '1 h / 20 s', hps: 1 / 20 },
  { label: '1 h / 4 s', hps: 1 / 4 },
  { label: '1 h / s', hps: 1 },
];

const CSS = `
.skyc { position: fixed; left: 50%; bottom: 10px; transform: translateX(-50%); z-index: 20; box-sizing: border-box;
  width: min(760px, calc(100vw - 16px)); padding: 8px 10px; border-radius: 10px; background: rgba(18, 22, 30, 0.78);
  color: #e9e4d8; font: 13px/1.2 ui-sans-serif, system-ui, sans-serif; display: grid; gap: 6px; touch-action: manipulation;
  user-select: none; -webkit-user-select: none; backdrop-filter: blur(4px); }
.skyc-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.skyc-hour { font: 600 20px/1 ui-monospace, monospace; min-width: 4.2ch; }
.skyc input[type=range] { flex: 1; min-width: 160px; height: 32px; accent-color: #f0b46a; touch-action: none; }
.skyc button, .skyc select { font: inherit; color: inherit; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 7px; padding: 0 10px; min-height: 34px; cursor: pointer; }
.skyc button[aria-pressed=true] { background: #f0b46a; color: #1b1b1f; border-color: #f0b46a; }
.skyc-min { position: absolute; right: 6px; top: -30px; min-height: 26px !important; }
.skyc.hidden > :not(.skyc-min) { display: none; }
`;

export function mountSkyControl(host: HTMLElement, outside: { set(p: Presentation): void }, initial: Presentation): SkyControl {
  let p: Presentation = { ...initial };
  const doc = host.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);

  const root = doc.createElement('div');
  root.className = 'skyc';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Hour and weather (development)');
  root.innerHTML = `
    <div class="skyc-row">
      <span class="skyc-hour" aria-live="off"></span>
      <input type="range" min="0" max="24" step="0.01" aria-label="Hour of the day">
    </div>
    <div class="skyc-row skyc-weathers"></div>
    <div class="skyc-row">
      <button type="button" class="skyc-run" aria-pressed="false">Run the day</button>
      <select class="skyc-speed" aria-label="Speed"></select>
      <select class="skyc-aurora" aria-label="Northern lights"></select>
      <span style="opacity:.6">[ ] hour · W weather · L lights</span>
    </div>
    <button type="button" class="skyc-min" aria-label="Hide the control">–</button>`;
  host.appendChild(root);

  const hourEl = root.querySelector('.skyc-hour') as HTMLSpanElement;
  const slider = root.querySelector('input[type=range]') as HTMLInputElement;
  const wBox = root.querySelector('.skyc-weathers') as HTMLDivElement;
  const runBtn = root.querySelector('.skyc-run') as HTMLButtonElement;
  const speedSel = root.querySelector('.skyc-speed') as HTMLSelectElement;
  const minBtn = root.querySelector('.skyc-min') as HTMLButtonElement;
  const auroraSel = root.querySelector('.skyc-aurora') as HTMLSelectElement;
  for (const [i, s] of SPEEDS.entries()) speedSel.add(new Option(s.label, String(i), i === 1, i === 1));
  const AURORA_LABELS: Record<AuroraMode, string> = { night: 'lights: as the night has them', off: 'lights: off', strong: 'lights: strong' };
  for (const m of AURORA_MODES) auroraSel.add(new Option(AURORA_LABELS[m], m));
  const askedAurora = new URLSearchParams(location.search).get('aurora') as AuroraMode | null;
  if (askedAurora) setAuroraMode(askedAurora);
  auroraSel.value = auroraMode();
  const setAurora = (m: AuroraMode): void => {
    setAuroraMode(m);
    auroraSel.value = auroraMode();
    writeUrl();
  };
  auroraSel.addEventListener('change', () => setAurora(auroraSel.value as AuroraMode));
  const wBtns = new Map<Weather, HTMLButtonElement>();
  for (const w of WEATHERS) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = w;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => apply({ weather: w }));
    wBox.appendChild(b);
    wBtns.set(w, b);
  }

  // the address follows, a few times a second at most
  let urlTimer = 0;
  const writeUrl = (): void => {
    if (urlTimer) return;
    urlTimer = window.setTimeout(() => {
      urlTimer = 0;
      const q = new URLSearchParams(location.search);
      q.set('hour', String(Math.round(p.hour * 100) / 100));
      q.set('weather', p.weather);
      if (auroraMode() === 'night') q.delete('aurora');
      else q.set('aurora', auroraMode());
      history.replaceState(history.state, '', `${location.pathname}?${q.toString()}${location.hash}`);
    }, 250);
  };

  function show(): void {
    hourEl.textContent = hourText(p.hour);
    if (doc.activeElement !== slider || !dragging) slider.value = String(p.hour);
    for (const [w, b] of wBtns) b.setAttribute('aria-pressed', String(w === p.weather));
  }

  function apply(c: Partial<Presentation>, url = true): void {
    p = { hour: c.hour !== undefined ? ((c.hour % 24) + 24) % 24 : p.hour, weather: c.weather ?? p.weather };
    outside.set(p);
    show();
    if (url) writeUrl();
  }

  let dragging = false;
  slider.addEventListener('pointerdown', () => (dragging = true));
  slider.addEventListener('pointerup', () => (dragging = false));
  slider.addEventListener('input', () => apply({ hour: Number(slider.value) }));

  // run the day
  let running = false;
  let raf = 0;
  let last = 0;
  const tick = (t: number): void => {
    if (!running) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    apply({ hour: p.hour + dt * SPEEDS[Number(speedSel.value)]!.hps });
    raf = requestAnimationFrame(tick);
  };
  const setRunning = (on: boolean): void => {
    running = on;
    runBtn.setAttribute('aria-pressed', String(on));
    cancelAnimationFrame(raf);
    last = 0;
    if (on) raf = requestAnimationFrame(tick);
  };
  runBtn.addEventListener('click', () => setRunning(!running));
  minBtn.addEventListener('click', () => {
    root.classList.toggle('hidden');
    minBtn.textContent = root.classList.contains('hidden') ? '+' : '–';
  });

  const onKey = (e: KeyboardEvent): void => {
    // as the bench's own keys (ui/controls/list.ts): not while typing, not a key someone else has taken
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    if (e.key === '[' || e.key === '{') apply({ hour: p.hour - (e.shiftKey ? 1 : 0.25) });
    else if (e.key === ']' || e.key === '}') apply({ hour: p.hour + (e.shiftKey ? 1 : 0.25) });
    else if (e.key === 'w' || e.key === 'W') {
      const i = WEATHERS.indexOf(p.weather);
      apply({ weather: WEATHERS[(i + (e.shiftKey ? WEATHERS.length - 1 : 1)) % WEATHERS.length]! });
    } else if (e.key === 'l' || e.key === 'L') {
      // (a key held down switches once: the lights are never cycled at the key's repeat)
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      const i = AURORA_MODES.indexOf(auroraMode());
      setAurora(AURORA_MODES[(i + (e.shiftKey ? AURORA_MODES.length - 1 : 1)) % AURORA_MODES.length]!);
    } else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  apply(p, false);
  return {
    get presentation() {
      return { ...p };
    },
    set: (c) => apply(c),
    destroy(): void {
      setRunning(false);
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(urlTimer);
      root.remove();
      style.remove();
    },
  };
}
