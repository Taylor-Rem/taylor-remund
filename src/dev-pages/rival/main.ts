import './style.css';
import * as T from 'three';
import { view, sample } from './view.ts';
import { Run } from './run.ts';
import { play } from './play.ts';
import { studies, loops } from './studies.ts';
import { workshopAudio } from './sound.ts';
const params = new URLSearchParams(location.search);
const name = params.get('set');
const el = (id: string) => document.getElementById(id)!;
const glyphs = {
  pause: 'M8 5v14M16 5v14',
  resume: 'M6 4l13 8-13 8z',
  speaker: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  quiet: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  portrait: 'M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm5-2 6 6M7 10h6m-3-3v6',
  studies: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  brake: 'M4 18h16M6 14V6h12v8M9 10h6',
  lever: 'M4 20h16M7 20l9-12M16 8a3 3 0 1 1 .1 0',
  back: 'M20 12H4m7-7-7 7 7 7',
  step: 'M5 5l10 7-10 7zM19 5v14',
};
function icon(key: keyof typeof glyphs) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + glyphs[key] + '"/></svg>';
}
const btn = (id: string, label: string, key: keyof typeof glyphs, words = false) =>
  '<button id="' +
  id +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(key) +
  (words ? '<span class="words">' + label + '</span>' : '') +
  '</button>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const study = params.has('study');
async function launch() {
  const v = await view(
    name === 'tower' || name === 'elbow' || name === 'steps'
      ? name
      : study || params.has('low')
        ? 'steps'
        : 'loft',
  );
  el('loading').hidden = true;
  if (params.has('table')) {
    const { table } = await import('./table.ts');
    table(v, params.get('table') === 'empty');
    document.body.dataset.ready = '1';
    return;
  }
  if (name) {
    sample(v);
    document.body.dataset.ready = '1';
    return;
  }
  const { canvas, cam, renderer } = v;
  const r = new Run(),
    audio = workshopAudio();
  const game = study ? null : play(v);
  const reel = study ? studies(v) : null;
  let idx = Math.max(0, loops.indexOf(params.get('study') as (typeof loops)[number]));
  let paused = false,
    close = false,
    last = 0,
    time = 0;
  const query = params.get('cue');
  const cue = query !== null && Number.isFinite(+query) && +query >= 0 && +query <= 90 ? +query : null;
  const ui = el('ui');
  if (!study) ui.classList.add('game');
  ui.innerHTML = `<header><div><small>Patch's workshop</small><h1>${study ? 'Acting studies' : 'Spring Loaded'}</h1></div>
  <nav>${btn('pause', 'Pause', 'pause')}
  ${study ? btn('next', 'Step forward', 'step') : btn('sound', 'Sound off', 'quiet') + btn('zoom', 'Look closer', 'portrait')}
  <a href="${study ? './' : './studies/'}" aria-label="${study ? 'Play' : 'Studies'}">${icon(study ? 'back' : 'studies')}<span class="words">${study ? 'Play' : 'Studies'}</span></a></nav></header>
  <footer><p id="message" role="status"><span></span></p>
  <div class="row">${study ? loops.map((x, i) => '<button data-loop="' + i + '">' + x + '</button>').join('') : btn('brake', 'Catch bird', 'brake', true) + btn('lever', 'Pull lever', 'lever', true)}</div></footer>`;
  const message = el('message').firstElementChild!;
  const setText = (node: Element, x: string) => {
    if (node.textContent !== x) node.textContent = x;
  };
  let dirty = true;
  function pause() {
    paused = !paused;
    const title = paused ? 'Resume' : 'Pause';
    const b = el('pause');
    b.title = title;
    b.ariaLabel = title;
    b.innerHTML = icon(paused ? 'resume' : 'pause');
    dirty = true;
  }
  el('pause').onclick = pause;
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(canvas);
  function refresh() {
    if (!game) return;
    const b = el('brake') as HTMLButtonElement,
      l = el('lever') as HTMLButtonElement;
    b.hidden = close || !r.loose;
    l.hidden = close || !r.canPull;
    b.disabled = l.disabled = paused;
    const label = r.bird === 'braked' ? 'Let go' : 'Catch bird';
    for (const [button, value] of [
      [b, label],
      [l, r.action],
    ] as const) {
      if (button.title !== value) {
        button.title = button.ariaLabel = value;
        setText(button.lastElementChild!, value);
      }
    }
    const hint = paused
      ? 'Paused'
      : close
        ? 'Tap to return to the bench.'
        : r.bird === 'held'
          ? r.x >= 2.86
            ? 'Let go…'
            : 'Hold on to it.'
          : r.bird === 'caught'
            ? ''
            : r.cocked && r.back < 2.12
              ? 'Cart armed.'
              : r.bird === 'braked' && r.since < 2
                ? 'Safe. For now.'
                : r.bird === 'gate' && r.since < 1.5
                  ? 'He added a stop.'
                  : r.rig && r.age < 2 && r.catches === 0
                    ? 'Revision III.'
                    : r.turn === 1 && r.age < 3
                      ? 'He needs one more spring.'
                      : r.time - r.ping < 1
                        ? '…'
                        : '';
    setText(message, hint);
    canvas.dataset.scene = r.bird;
    canvas.dataset.revision = String(Math.min(3, r.losses + 1));
    canvas.dataset.turn = String(r.turn);
  }
  if (game) {
    const { targets } = game;
    r.emit = audio.emit;
    el('sound').onclick = () => {
      const on = audio.toggle(),
        b = el('sound');
      b.innerHTML = icon(on ? 'speaker' : 'quiet');
      b.title = b.ariaLabel = on ? 'Sound on' : 'Sound off';
    };
    const zoom = () => {
      if (r.bird === 'held') return;
      close = !close;
      dirty = true;
      ui.classList.toggle('zoomed', close);
      const b = el('zoom');
      b.innerHTML = icon(close ? 'back' : 'portrait');
      b.title = b.ariaLabel = close ? 'Back to bench' : 'Look closer';
    };
    el('zoom').onclick = zoom;
    el('brake').onclick = () => {
      r.stop();
      refresh();
    };
    el('lever').onclick = () => {
      r.pull();
      refresh();
    };
    const ray = new T.Raycaster(),
      ndc = new T.Vector2();
    ray.params.Line.threshold = 0.017;
    function point(e: PointerEvent) {
      const height = Number(canvas.dataset.split) || canvas.clientHeight;
      ndc.set((e.clientX / canvas.clientWidth) * 2 - 1, ((canvas.clientHeight - e.clientY) * 2) / height - 1);
      ray.setFromCamera(ndc, cam);
    }
    function hit() {
      if (ndc.y > 1) return 6;
      for (const [i, target] of targets.entries()) {
        if (!target.visible) continue;
        if (i === 0 && !r.loose) continue;
        if (ray.intersectObject(target).length) return i;
      }
      return -1;
    }
    let drag: { id: number; x: number; y: number; start: number; moved: boolean } | null = null;
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      if (close) {
        zoom();
        return;
      }
      if (paused) return;
      point(e);
      const id = hit();
      if (id === 0 && r.loose) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: r.x, moved: false };
        canvas.setPointerCapture(e.pointerId);
        r.grab();
      } else if (id > 0 && id <= 4) r.pull();
      else if (id >= 5) r.call();
      refresh();
    };
    canvas.onpointermove = (e) => {
      if (!e.isPrimary || paused) return;
      point(e);
      if (drag) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
        if (drag.moved)
          r.move(drag.start + ((e.clientX - drag.x) * (cam.right - cam.left)) / canvas.clientWidth);
        canvas.style.cursor = 'grabbing';
      } else {
        const id = hit();
        r.hover = id === 0 || id === 1;
        canvas.style.cursor = close ? 'zoom-out' : id === 0 ? 'grab' : id >= 0 ? 'pointer' : 'default';
      }
    };
    const cancel = () => {
      if (drag) {
        const { id } = drag;
        drag = null;
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        canvas.style.cursor = 'default';
        r.release(true);
        dirty = true;
      }
    };
    canvas.onlostpointercapture = canvas.onpointercancel = cancel;
    canvas.onpointerleave = () => {
      r.hover = false;
    };
    canvas.onpointerup = (e) => {
      if (drag?.id !== e.pointerId) return;
      if (paused) return cancel();
      const tap = !drag.moved;
      drag = null;
      if (tap) {
        r.release(true);
        r.stop();
      } else r.release();
      canvas.style.cursor = 'default';
      refresh();
    };
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (e.key === 'Escape') {
        cancel();
        if (close) zoom();
      }
      if (e.key === 'p') pause();
      if (e.key === 'z') zoom();
      if (!close && !paused) {
        if (e.key === 'c') r.stop();
        if (e.key === 'l') r.pull();
      }
    });
  } else {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-loop]'));
    const choose = (i: number) => {
      idx = i;
      time = 0;
      dirty = true;
      buttons.forEach((b, j) => {
        b.classList.toggle('chosen', i === j);
        b.setAttribute('aria-pressed', String(i === j));
      });
    };
    el('next').onclick = () => {
      if (!paused) pause();
      time += 1 / 12;
      dirty = true;
    };
    buttons.forEach((button, i) => (button.onclick = () => choose(i)));
    choose(idx);
    if (reduced.matches) pause();
  }
  const test = cue !== null;
  if (test) {
    r.losses = Math.min(2, Math.max(0, Number(params.get('level')) || 0));
    if (params.has('stop')) {
      r.advance(5);
      r.stop();
    }
    if (params.has('pull')) {
      r.advance(6.75);
      r.pull();
    }
    r.advance(+cue - r.time);
    time = +cue;
    ui.hidden = true;
  }
  let count = 0,
    since = 0;
  function live(t: number) {
    if (!test && last && !dirty && t - last < 1000 / (reduced.matches ? 12 : 32)) {
      requestAnimationFrame(live);
      return;
    }
    const dt = last ? Math.max(0, Math.min(0.18, (t - last) / 1000)) : 0;
    last = t;
    if (!paused || dirty) {
      if (!test && !paused) {
        r.advance(dt);
        time += dt;
      }
      refresh();
      const step = dirty ? 1 : dt;
      if (game) game.show(r, step, close, reduced.matches);
      if (reel) {
        const mood = reel(idx, time, step);
        setText(message, mood[0]!.toUpperCase() + mood.slice(1));
      }
      if (!count) since = t;
      count++;
      if (count === 45 || test) {
        canvas.dataset.draws = String(renderer.info.render.calls);
        canvas.dataset.triangles = String(renderer.info.render.triangles);
        canvas.dataset.fps = String(Math.round(((count - 1) * 1000) / (t - since || 1)));
        count = 0;
      }
      dirty = false;
    }
    document.body.dataset.ready = '1';
    if (!test) requestAnimationFrame(live);
  }
  document.addEventListener('visibilitychange', () => {
    last = 0;
    dirty = true;
  });
  live(performance.now());
}
launch().catch((e) => {
  console.error(e);
  el('loading').hidden = false;
  el('loading').innerHTML =
    '<p>This workshop needs WebGL 2.</p><a href="/dev/hold/one-more/film/">Watch the film</a>';
});
