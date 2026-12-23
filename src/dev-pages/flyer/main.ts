import './style.css';
import { controls } from './controls.ts';
import { scene } from './scene.ts';
import { Flyer } from './life.ts';
const q = new URLSearchParams(location.search);
async function launch() {
  const s = new Flyer();
  s.at = [...s.seat];
  const v = await scene(s, q);
  if (q.has('fault')) s.loosen();
  if (q.has('go')) s.request(1);
  if (q.has('bin')) {
    s.grab();
    s.release(true, 'bin');
  }
  if (q.has('low')) {
    s.grab();
    s.drag(-1, 4, 3, 0.3);
    s.release(true);
  }
  if (q.has('cue')) s.advance(Math.min(60, Math.max(0, Number(q.get('cue')) || 0)));
  v.draw(1);
  document.body.dataset.ready = '1';
  if (q.has('cue')) return;
  const ui = controls(v, s);
  let last = 0,
    count = 0,
    since = 0,
    dirty = true;
  for (const event of ['resize', 'wheel', 'change', 'pointermove'])
    window.addEventListener(event, () => {
      dirty = true;
    });
  document.addEventListener('visibilitychange', () => {
    last = 0;
  });
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (last && now - last < (s.occupied ? 13 : 30)) return;
    const dt = last ? Math.min(0.129, (now - last) / 1000) : 0;
    last = now;
    if (!ui.paused) s.advance(dt);
    ui.update();
    if (ui.paused && !dirty && !ui.dragging) return;
    v.draw(dt);
    dirty = false;
    if (!count) since = now;
    if (++count === 45) {
      count = 0;
      v.canvas.dataset.fps = String(Math.round(44000 / (now - since)));
      v.canvas.dataset.calls = String(v.renderer.info.render.calls);
    }
  }
  requestAnimationFrame(frame);
}
launch().catch((e) => {
  console.error(e);
  const msg = document.getElementById('load');
  if (msg) msg.textContent = 'This workshop needs WebGL 2. The film plays without it.';
});
