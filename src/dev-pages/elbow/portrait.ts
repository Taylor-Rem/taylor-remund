import { T, group, box, teal, brass, ink, timber, place, glowDot, join, ring } from '../works/metal.ts';
import { actor } from '../rival/actor.ts';
import { direction, names, beat, expression, type Face } from './face.ts';
import { mix, ease } from '../works/motion.ts';
export async function portrait(query: URLSearchParams) {
  const m = await actor(),
    paint = expression(m);
  const canvas = document.querySelector('canvas')!,
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-2, 2, 2, -2, 0.01, 50);
  const rend = new T.WebGLRenderer({ canvas, antialias: true });
  rend.setPixelRatio(Math.min(1.7, devicePixelRatio));
  scene.add(m.body);
  scene.background = new T.Color('#1a302f');
  const wall = group(scene),
    dark = timber('#194344');
  for (let j = -8; j <= 8; j++) box(wall, dark, j * 0.62, 2, -2.94, 0.618, 8, 0.235, 0.024);
  for (const h of [1.09, 3.51]) box(wall, '#61331f', 0, h, -2.72, 14, 0.17, 0.49);
  for (const s of [-1, 1]) {
    box(wall, ink, 1.55 * s, 2, -2.4, 0.049, 3.7, 0.05);
    ring(wall, brass, 1.516 * s, 1.422, -2.37, 0.28, 0.034).rotation.x = 0;
    for (const h of [1.84, 2.53, 3.161]) glowDot(scene, s * 1.553, h, -2.281, 0.773, 0.362);
  }
  box(wall, teal, 0, 0.778, 1.278, 9, 0.072, 0.57);
  join(wall);
  scene.add(new T.HemisphereLight(0xffebdc, 0xf4bc86, 1.013));
  place(scene, new T.DirectionalLight(0xffe3b4, 2.44), -3, 5, 4);
  place(scene, new T.DirectionalLight(0xffc578, 3.36), 3, 4, -4);
  place(scene, new T.DirectionalLight(0xb4ddff, 1.51), -1, 3, -3);
  let idx = query.has('pose') ? Number(query.get('pose')) : -1;
  const still = query.has('still');
  const ui = document.getElementById('controls')!;
  ui.innerHTML =
    '<header><h1>Tell me with your eyes</h1><a href="./">Workshop ↗</a></header><footer><div id="caption"></div><div class="choices"><button id="pause">Pause</button><button data-i="-1">It worked!</button>' +
    names.map((x, i) => '<button data-i="' + i + '">' + x + '</button>').join('') +
    '</div></footer>';
  ui.hidden = still;
  let elapsed = Number(query.get('start')) || 0,
    last = 0,
    p = direction('Rest'),
    paused = false;
  const buttons = [...ui.querySelectorAll<HTMLButtonElement>('[data-i]')];
  const select = () =>
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(idx === Number(b.dataset.i))));
  select();
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        idx = Number(b.dataset.i);
        elapsed = 0;
        select();
        paused = false;
        pause.textContent = 'Pause';
      }),
  );
  const pause = document.getElementById('pause')!;
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause.click();
  let prev: Face | null = null,
    since = 0;
  function frame(t: number) {
    if (!still) requestAnimationFrame(frame);
    if (last && t - last < 31) return;
    const dt = last ? Math.min(0.11, (t - last) / 1000) : 1;
    if (last && !paused) elapsed += dt;
    last = t;
    const u = elapsed % 8;
    const f = names[idx] ?? beat(elapsed);
    if (f !== prev) {
      prev = f;
      since = 0;
      document.getElementById('caption')!.textContent = f;
    }
    if (!paused) since += dt;
    const dest = direction(f);
    const k = paused && t > 0 ? 0 : dt;
    for (const key of ['gaze', 'turn', 'roll', 'pitch', 'crouch', 'lean', 'tail'] as const) {
      const follow = key === 'gaze' ? 37 : key === 'turn' ? 7 : 11;
      p[key] = mix(p[key], dest[key], 1 - Math.exp(-follow * k));
    }
    p.paws.forEach((a, i) => a.forEach((v, j) => (a[j] = mix(v, dest.paws[i]![j]!, 1 - Math.exp(-10 * k)))));
    p.blink =
      f === 'Annoyed'
        ? Math.max(0, 1 - Math.abs(since - 1.17) * 2.84)
        : Math.max(0, 1 - Math.abs((elapsed % 5.17) - 4.77) * 11);
    p.ear = 0.144 * Math.sin(elapsed * 14) * Math.exp(-since * 3);
    const pose = { ...p, lean: p.lean + 0.018 * Math.sin(elapsed * 2) };
    if (idx === -1 && u > 3.26 && u < 3.48) pose.gaze = -ease((u - 3.26) / 0.114);
    paint(pose, f, elapsed, dt, f === 'Concentrating' && (still || since % 2.54 < 0.79));
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (
      canvas.width !== Math.floor(w * rend.getPixelRatio()) ||
      canvas.height !== Math.floor(h * rend.getPixelRatio())
    )
      rend.setSize(w, h, false);
    const half = still ? 1.244 : Math.max(1.799, (1.94 * h) / w);
    cam.top = half;
    cam.bottom = -half;
    cam.right = (half * w) / h;
    cam.left = -cam.right;
    const y = still ? 1.934 : 1.655;
    cam.position.set(0, y + 0.392, 12);
    cam.lookAt(0, y, 0);
    cam.updateProjectionMatrix();
    rend.render(scene, cam);
    document.body.dataset.ready = '1';
  }
  frame(0);
}
