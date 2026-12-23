import { controls } from './controls.ts';
import { T } from './metal.ts';
import { actor } from '../rival/actor.ts';
import { Works, type Layout } from './motion.ts';
import { carousel } from './wheel.ts';
import { library, crane } from './archive.ts';
import { booth } from './booth.ts';
import { projects } from './projects.ts';
import { cabin } from './cabin.ts';

const query = new URLSearchParams(location.search);
async function start() {
  const r = new Works(),
    l: Layout = query.get('layout') === '1' ? 1 : query.get('layout') === '2' ? 2 : 0;
  r.layout = l;
  const canvas = document.querySelector('canvas')!;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-12, 12, 8, -8, 0.12, 90);
  const puppet = await actor();
  const posts = cabin(scene, l);
  const perch = new T.Group();
  scene.add(perch);
  const spin = carousel(scene),
    store = library(scene, l),
    raise = crane(scene, l),
    patch = booth(perch, puppet),
    trays = projects(scene, puppet);
  const cameras = [
    l === 0
      ? [1.41, 6.41, -0.52, 24.37, 16.21, -0.367, 0.274]
      : l === 1
        ? [4.08, 6.12, -0.99, 31, 17.78, -0.36, 0.372]
        : [0, 6.23, -3.472, 23, 20, 0.595, 0.771],
    [0, 4.71, 0, 14.15, 11.03, -1.284, 0.114],
    [0, 7.48, 0, 11.6, 7.41, -0.143, 0.492],
    [-6.414, 8.734, 0.24, 5.825, 4.892, 0.125, 0.095],
    l === 2
      ? [0, 7, -4, 19, 17, 0.147, 1.05]
      : [l === 1 ? 7 : 4, 7.941, -1, l === 1 ? 24 : 18, 12.264, -0.259, 0.593],
    null, // Director selects another camera at each cue.
    l === 2
      ? [0, 7.3, -7.84, 16.5, 11, 0.34, 0.507]
      : [l === 1 ? 11.93 : 8.34, 7.439, -0.38, 13.68, 10.364, -0.287, 0.125],
  ];
  let camera = query.has('show')
    ? 5
    : [1, 2, 3, 4, 5, 6].includes(Number(query.get('view')))
      ? Number(query.get('view'))
      : 0;
  let yawOffset = 0,
    pitchOffset = 0,
    scale = 1,
    dirty = true;
  const frozen = query.has('cue') || query.has('crane');
  const zoom = (s: number) => {
    scale = Math.max(0.38, Math.min(1.67, scale * s));
    dirty = true;
  };
  const ui = frozen
    ? null
    : controls(
        r,
        camera,
        (i) => {
          camera = i;
          yawOffset = pitchOffset = 0;
          scale = 1;
          dirty = true;
        },
        zoom,
      );
  const ray = new T.Raycaster();
  let drag: { x: number; y: number; a: number; e: number; moved: boolean } | null = null;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, a: yawOffset, e: pitchOffset, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) {
      yawOffset = drag.a - dx * 0.006;
      pitchOffset = drag.e + dy * 0.005;
      dirty = true;
    }
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    const tap = !drag.moved;
    drag = null;
    if (!tap) return;
    ray.setFromCamera(
      new T.Vector2((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY * 2) / canvas.clientHeight),
      cam,
    );
    for (const hit of ray.intersectObjects(scene.children)) {
      let id = '';
      for (let o: T.Object3D | null = hit.object; o; o = o.parent) {
        if (!o.visible) {
          id = '';
          break;
        }
        id ||= o.userData.action;
      }
      if (id) {
        ui?.go(id);
        dirty = true;
        return;
      }
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY > 0 ? 1.104 : 0.906);
  };
  new ResizeObserver(() => {
    dirty = true;
  }).observe(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  canvas.style.cursor = 'grab';

  function render(dt: number) {
    const f = r.frame();
    spin(f, r);
    store(f);
    raise(f);
    patch(f, r, dt);
    trays(f, r);
    let shot = camera;
    if (camera === 5) {
      shot = f.w
        ? f.w < 2.07
          ? 3
          : f.w < 3.76
            ? 0
            : f.w < 6.73
              ? 1
              : f.w < 7.96
                ? 2
                : 3
        : f.c
          ? f.c < 1.36
            ? 3
            : f.c < 3.87
              ? 2
              : f.c < 6.39
                ? 0
                : f.c < 15.37
                  ? 6
                  : f.c < 17.34
                    ? 0
                    : 2
          : r.clock - r.lastSwitch < 2.59
            ? 3
            : 0;
    }
    posts.visible = perch.visible = shot !== 1;
    ui?.update(f);
    const [x, y, z, width, height, baseYaw, basePitch] = cameras[shot]! as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const yaw = baseYaw + yawOffset,
      pitch = Math.max(0.028, Math.min(1.526, basePitch + pitchOffset));
    const overlay = ui && !document.getElementById('controls')!.hidden;
    const reserved = overlay ? (w <= 900 ? 235 : 168) : 0,
      available = Math.max(0.61 * h, h - reserved);
    const half = Math.max(width, (height * w) / available) * 0.5 * scale;
    cam.setViewOffset(w, h, 0, overlay ? (w < 900 ? 28 : 16) : 0, w, h);

    cam.left = -half;
    cam.right = half;
    cam.top = (half * h) / w;
    cam.bottom = -cam.top;
    cam.position.set(
      x + 35 * Math.sin(yaw) * Math.cos(pitch),
      y + 35 * Math.sin(pitch),
      z + 35 * Math.cos(yaw) * Math.cos(pitch),
    );
    cam.lookAt(x, y, z);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  if (query.has('cue')) {
    r.exchange();
    r.advance(Math.min(28, Math.max(0, Number(query.get('cue')) || 0)));
  } else if (query.has('crane')) {
    r.request(2);
    r.advance(Math.min(19, Math.max(0, Number(query.get('crane')) || 0)));
  }
  if (!frozen && query.has('show') && !ui?.paused) r.exchange();
  render(1);
  let last = 0,
    frames = 0,
    since = 0;
  function loop(now: number) {
    requestAnimationFrame(loop);
    if (!dirty && now - last < 31) return;
    const dt = last ? Math.min(0.16, (now - last) / 1000) : 0;
    last = now;
    if (!ui!.paused) r.advance(dt * ui!.rate);
    if (ui!.paused && !dirty) {
      ui!.update(r.frame());
      return;
    }
    render(dt);
    dirty = false;
    canvas.dataset.phase = r.status;
    canvas.dataset.leg = r.leg || 'idle';
    canvas.dataset.active = String(r.active);
    canvas.dataset.current = String(r.current);
    canvas.dataset.time = r.elapsed.toFixed(2);
    if (!frames) since = now;
    if (++frames === 50) {
      canvas.dataset.fps = String(Math.round(49000 / (now - since)));
      canvas.dataset.draws = String(renderer.info.render.calls);
      canvas.dataset.triangles = String(renderer.info.render.triangles);
      frames = 0;
    }
  }
  document.addEventListener('visibilitychange', () => {
    last = 0;
  });
  if (ui) requestAnimationFrame(loop);
  document.getElementById('load')!.hidden = true;
  document.body.dataset.ready = '1';
}
start().catch(console.error);
