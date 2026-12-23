import './style.css';
import { Works, layouts, machines, titles, type Motion } from './motion.ts';
import { actions } from './projects.ts';
import { sound } from './sound.ts';
const icons = {
  pause: 'M8 5v14 M16 5v14',
  play: 'M6 4l13 8-13 8z',
  bell: 'M3 17h18q-3-2-3-7a6 6 0 0 0-12 0q0 5-3 7M10 20h4M12 2v2',
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 4q8 8 0 16',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  wide: 'M5 12h14',
  close: 'M5 12h14M12 5v14',
};
function icon(key: keyof typeof icons) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[key] + '"/></svg>';
}
const by = (id: string) => document.getElementById(id)! as HTMLButtonElement;
const button = (id: string, key: keyof typeof icons, text: string) =>
  '<button id="' + id + '" title="' + text + '" aria-label="' + text + '">' + icon(key) + '</button>';
const select = (id: string, label: string, items: readonly string[], idx: number) =>
  '<select id="' +
  id +
  '" aria-label="' +
  label +
  '">' +
  items
    .map((x, i) => '<option value="' + i + '" ' + (i === idx ? 'selected' : '') + '>' + x + '</option>')
    .join('') +
  '</select>';
export function controls(
  r: Works,
  initial: number,
  setCamera: (idx: number) => void,
  zoom: (d: number) => void,
) {
  const audio = sound();
  const ui = document.getElementById('controls')!;
  ui.innerHTML = `<header><div><small>Patch’s workshop</small><h1>The Works</h1></div>
 <nav>${select('design', 'Archive design', layouts, r.layout)}${select('angle', 'Camera', ['Workshop', 'Side cutaway', 'Worktop', 'Patch', 'Gantry', 'Director', 'Archive'], initial)}
 ${button('out', 'wide', 'Zoom out')}${button('in', 'close', 'Zoom in')}${button('sound', 'mute', 'Enable sound')}${button('bell', 'bell', 'Ring warning bell')}
 <a href="./studies/">Film &amp; studies ↗</a></nav></header>
 <footer><div class="line"><span id="phase" role="status"></span><button id="action"></button><i id="meter"></i></div>
 <div class="band"><div class="orders">${machines.map((m, i) => '<button id="m' + i + '"><small>0' + (i + 1) + '</small>' + m + '</button>').join('')}</div>
 <div class="orders projects">${titles.map((p, i) => '<button id="p' + i + '"><small id="where' + i + '"></small>' + p + '</button>').join('')}</div>
 <button class="tag" id="demo">Full exchange</button><button id="stop">Brake</button>
 <div class="views">${button('pause', 'pause', 'Pause')}<button id="speed" title="Change speed">1×</button></div></div></footer>`;
  let paused = false,
    rate = 1;
  function pause() {
    paused = !paused;
    const b = by('pause');
    b.innerHTML = icon(paused ? 'play' : 'pause');
    b.title = b.ariaLabel = paused ? 'Resume' : 'Pause';
  }
  const txt = (id: string, value: string) => {
    const e = by(id);
    if (e.textContent !== value) e.textContent = value;
  };
  function go(action: string) {
    if (action === 'bell') r.ring();
    else if (action === 'file') r.request(r.shelves.find((id) => id !== -1)!);
    else if (action === 'wheel') r.request(r.decks[1 - r.active]!);
    else if (action === 'demo') r.exchange();
    else if (action === 'brake') r.brake = !r.brake;
    else if (action === 'pause') {
      pause();
      return;
    } else if (action.startsWith('project')) r.request(Number(action.at(-1)));
    if (paused && action !== 'brake') pause();
  }
  by('angle').onchange = () => setCamera(+by('angle').value);
  by('design').onchange = () => location.assign('./?layout=' + by('design').value);
  by('in').onclick = () => zoom(0.82);
  by('out').onclick = () => zoom(1 / 0.82);
  by('sound').onclick = () => {
    const on = audio.toggle(),
      b = by('sound');
    b.innerHTML = icon(on ? 'sound' : 'mute');
    b.ariaLabel = b.title = on ? 'Mute' : 'Enable sound';
  };
  by('pause').onclick = pause;
  by('speed').onclick = () => {
    rate = rate === 1 ? 2 : rate === 2 ? 0.5 : 1;
    txt('speed', rate + '×');
  };
  by('stop').onclick = () => go('brake');
  by('demo').onclick = () => go('demo');
  by('bell').onclick = () => go('bell');
  by('action').onclick = () => go('project' + r.current);
  for (const [i] of titles.entries()) by('p' + i).onclick = () => go('project' + i);
  for (const [i] of machines.entries()) by('m' + i).onclick = () => go('project' + r.decks[i]);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target instanceof HTMLSelectElement) return;
    if (e.key === 'b') go('brake');
    if (e.key === 'p') go('pause');
    if (e.key === 'm') go('wheel');
    if (e.key === 'r') go('bell');
    if ('1234'.includes(e.key)) go('project' + (+e.key - 1));
  });
  let prev = '';
  function update(f: Motion) {
    audio.play(r);
    by('meter').style.transform = 'scaleX(' + (r.leg ? r.elapsed / r.end : 0) + ')';
    const state = [
      r.status,
      r.next,
      r.current,
      r.active,
      r.requested,
      r.leg,
      r.brake,
      paused,
      ...f.owners,
      ...r.settings,
    ].join('/');
    if (prev === state) return;
    prev = state;
    for (const [i] of machines.entries()) {
      by('m' + i).classList.toggle('selected', r.active === i);
      by('m' + i).disabled = !r.leg && r.active === i;
    }
    for (const [i] of titles.entries()) {
      txt('where' + i, r.next === i ? 'Next' : r.requested === i ? 'Requested' : f.owners[i]!);
      by('p' + i).classList.toggle('selected', r.leg ? r.requested === i : r.current === i);
    }
    by('demo').disabled = !!r.leg || r.brake;
    by('stop').setAttribute('aria-pressed', String(r.brake));
    txt('stop', r.brake ? 'Release' : 'Brake');
    const target = r.leg === 'wheel' ? machines[1 - r.active] : titles[r.requested];
    txt(
      'phase',
      (paused ? 'Paused · ' : '') +
        (r.leg ? target + '  ·  ' : '') +
        r.status +
        (r.next !== -1 ? '  ·  Then ' + titles[r.next] : ''),
    );
    by('action').hidden = !!r.leg || r.brake;
    txt('action', actions[r.current]! + ' ↗');
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause();
  return {
    go,
    update,
    get paused() {
      return paused;
    },
    get rate() {
      return rate;
    },
  };
}
