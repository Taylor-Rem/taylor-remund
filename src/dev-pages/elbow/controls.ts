import { T } from '../works/metal.ts';
import { sound } from '../works/sound.ts';
import { titles, type Point } from '../works/motion.ts';
import { Shift, ledge, tin, bench, office, type Stop, limit } from './life.ts';
import type { View } from './scene.ts';

export function controls(v: View, s: Shift) {
  const { canvas, lens, cam } = v,
    r = s.works,
    fx = sound();
  const ui = document.getElementById('controls')!;
  ui.innerHTML = `<header><div><small>THE WORKS &nbsp; / &nbsp; II</small><h1>Elbow Room</h1></div>
 <nav><select aria-label="Camera" id="camera">${['Follow', 'Workshop', 'Close', 'Overhead', 'Platform'].map((x, i) => '<option value="' + i + '">' + x + '</option>').join('')}</select>
 <button id="sound">Sound off</button><button id="pause">Pause</button><a href="./?faces">Faces ↗</a><a href="./study/">Studies ↗</a></nav></header>
 <div id="target"></div><footer>
 <div class="caption" role="status" id="state"></div>
 <div class="choices">
 <select id="project" aria-label="Project">${titles.map((t, i) => '<option value="' + i + '">' + t + '</option>').join('')}</select>
 <button id="machine">Swap beds</button><button id="grab" class="hot">Pick up Patch</button>
 <button id="bin" hidden>Bin</button><button id="shelf" hidden>Shelf</button><button id="return" hidden>Set down</button>
 <button id="bell">Ring bell</button><button id="relay">Loose relay</button><button id="brake" hidden>Brake</button>
 <a id="version" href="./${s.chair ? '' : '?seat'}">${s.chair ? 'Try platform' : 'Try seat'}</a>
 </div></footer>`;
  const button = (id: string) => document.getElementById(id)! as HTMLButtonElement;
  const words = (id: string, str: string) => {
    if (button(id).textContent !== str) button(id).textContent = str;
  };
  const audio = effects();
  s.ping = audio.play;
  let paused = false,
    manual = false;
  const pause = () => {
    paused = !paused;
    words('pause', paused ? 'Play' : 'Pause');
  };
  const wake = () => {
    if (paused) pause();
  };
  const click = (id: string, fn: () => void) =>
    (button(id).onclick = () => {
      wake();
      fn();
    });
  click('sound', () => {
    const on = fx.toggle();
    audio.toggle(on);
    words('sound', on ? 'Mute' : 'Sound off');
  });
  button('pause').onclick = pause;
  click('bell', () => s.ring());
  click('relay', () => s.loosen());
  click('brake', () => {
    r.brake = !r.brake;
  });
  click('machine', () => s.request(r.decks[1 - r.active]!));
  click('grab', () => {
    manual = s.kind !== 'held';
    if (manual) {
      s.grab();
      s.at[1] += 0.81;
      s.at[2] = 3.741;
    } else s.release();
  });
  click('bin', () => aimAt('bin'));
  click('shelf', () => aimAt('shelf'));
  click('return', () => aimAt('desk'));
  function aimAt(where: Stop) {
    manual = false;
    s.release(true, where);
  }
  button('project').onchange = () => {
    wake();
    s.request(Number(button('project').value));
  };
  button('camera').value = String(lens.camera);
  button('camera').onchange = () => {
    lens.camera = Number(button('camera').value);
    lens.yaw = lens.pitch = 0;
    lens.zoom = 1;
  };
  const point = new T.Vector2(),
    ray = new T.Raycaster();
  function pick(x: number, y: number) {
    point.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
    ray.setFromCamera(point, cam);
    for (const h of [1.822, 1.066, 0.58]) {
      const p = new T.Vector3(...s.at);
      p.y += h;
      if (ray.ray.distanceToPoint(p) < Math.max(h > 1.5 ? 0.883 : 0.539, v.ratio * 17)) return 'patch';
    }
    for (const o of ray.intersectObjects(v.g.children)) {
      let act = '';
      for (let n: T.Object3D | null = o.object; n; n = n.parent) {
        if (!n.visible) {
          act = '';
          break;
        }
        act ||= n.userData.action;
      }
      if (act) return act;
    }
    return '';
  }
  let drag: {
    id: number;
    held: boolean;
    act: string;
    x: number;
    y: number;
    a: number;
    b: number;
    ox: number;
    oy: number;
    when: number;
    moved: boolean;
    z: number;
  } | null = null;
  let aim: Stop | undefined;
  const targets: [Stop, Point, string][] = [
    ['bin', [tin[0], 7.67, tin[2]], 'Salvage'],
    ['shelf', ledge, 'Shelf'],
    ['panel', office, 'Controls'],
    ['desk', bench, 'Worktop'],
  ];
  const tag = button('target');
  function marker(x: number, y: number) {
    aim = undefined;
    tag.hidden = true;
    for (const [loc, p, name] of targets) {
      const [px, py] = v.project(p);
      if (Math.hypot(x - px, y - py) > limit(1.21 / v.ratio, 29, 108)) continue;
      if (loc === 'desk' && (s.out < 1 || r.leg)) continue;
      aim = loc;
      tag.style.left = px + 'px';
      tag.style.top = py + 'px';
      words('target', name);
      tag.hidden = false;
      break;
    }
  }
  tag.hidden = true;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const x = e.clientX,
      y = e.clientY,
      act = pick(x, y);
    const held = act === 'patch' || manual;
    if (held) {
      wake();
      s.grab();
      manual = false;
    }
    const [ax, ay] = v.project([s.at[0], s.at[1] + 1.409, s.at[2]]);
    drag = {
      id: e.pointerId,
      x,
      y,
      held,
      act,
      a: lens.yaw,
      b: lens.pitch,
      ox: ax - x,
      oy: ay - y,
      when: e.timeStamp,
      moved: false,
      z: 4.75,
    };
    if (held) lens.hold = { x: ax, y: ay };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (!drag) {
      canvas.style.cursor = pick(e.clientX, e.clientY) === 'patch' ? 'grab' : 'pointer';
      return;
    }
    const x = e.clientX,
      y = e.clientY,
      dx = x - drag.x,
      dy = y - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (!drag.held) {
      lens.yaw = limit(drag.a - 0.005 * dx, -0.862, 0.865);
      lens.pitch = limit(drag.b + 0.005 * dy, -0.179, 0.946);
      return;
    }
    lens.hold = { x: x + drag.ox, y: y + drag.oy };
    const p = new T.Vector3(
      ((x + drag.ox) * 2) / canvas.clientWidth - 1,
      1 - ((y + drag.oy) * 2) / canvas.clientHeight,
      0,
    ).unproject(cam);
    const dir = cam.getWorldDirection(new T.Vector3());
    p.addScaledVector(dir, (drag.z - p.z) / dir.z);
    s.drag(p.x, p.y - 1.409, p.z, (e.timeStamp - drag.when) / 1000);
    drag.when = e.timeStamp;
    marker(x, y);
  };
  const cancel = () => {
    lens.hold = null;
    if (drag?.held) s.release(true);
    drag = null;
    tag.hidden = true;
    aim = undefined;
    canvas.style.cursor = 'grab';
  };
  canvas.onpointercancel = canvas.onlostpointercapture = cancel;
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (d.held) {
      if (!d.moved && s.age < 0.362) {
        manual = true;
        s.at[1] += 0.681;
        s.at[2] = 3.741;
      } else {
        const drop = e.timeStamp - d.when > 95 || !d.moved;
        s.release(drop, drop || Math.hypot(s.vx, s.vy) < 8 ? aim : undefined);
      }
    } else if (!d.moved) {
      if (d.act === 'bell') button('bell').click();
      if (d.act === 'tap') button('relay').click();
      if (d.act === 'wheel') button('machine').click();
      if (d.act === 'file') s.request(r.shelves.find((id) => id !== -1)!);
      if (d.act.startsWith('project')) s.request(+d.act.slice(7));
    }
    cancel();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    lens.zoom = limit(lens.zoom * Math.exp(limit(e.deltaY * 0.001, -0.2, 0.2)), 0.55, 1.69);
  };
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.target instanceof HTMLSelectElement) return;
    if (e.key.startsWith('Arrow') && s.kind === 'held') {
      e.preventDefault();
      const step = e.shiftKey ? 1.2 : 0.37;
      const [x, y, z] = s.at;
      s.drag(
        x + step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
        y + step * (Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')),
        z,
        0.084,
      );
    }
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') {
      cancel();
      if (s.kind === 'held') aimAt('desk');
    }
    if (key === 'g') button('grab').click();
    if (key === 'b') button('bell').click();
    if (key === 'p') pause();
    if (key === 'r') button('relay').click();
    if (key === 'm') button('machine').click();
    if (key === 't' && s.kind === 'held') aimAt('bin');
  });
  function update() {
    const picked = s.kind === 'held';
    fx.play(r);
    for (const x of ['bin', 'shelf', 'return']) button(x).hidden = !picked;
    for (const x of ['machine', 'project', 'version']) button(x).hidden = picked;
    words('grab', picked ? 'Let go' : 'Pick up Patch');
    button('brake').hidden = !r.leg;
    words('brake', r.brake ? 'Release' : 'Brake');
    words('relay', s.fault ? 'Tap relay' : 'Loose relay');
    const idx = s.requested >= 0 ? s.requested : r.requested >= 0 ? r.requested : r.current;
    if (button('project').value !== String(idx)) button('project').value = String(idx);
    words(
      'state',
      paused
        ? 'Paused'
        : picked
          ? s.grabs >= 5 && s.grabs % 2
            ? 'Is that a spring?'
            : 'Drag and release.'
          : s.armed
            ? ''
            : r.leg
              ? r.status
              : s.requested >= 0
                ? 'Clearing the bench'
                : s.noisy
                  ? 'Something’s rattling.'
                  : s.time < 3
                    ? 'He’s winding the bird.'
                    : '',
    );
    button('state').hidden = !button('state').textContent;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause();
  return {
    update,
    get paused() {
      return paused;
    },
    get dragging() {
      return !!drag;
    },
  };
}
function effects() {
  let audio: AudioContext | undefined,
    on = false;
  function toggle(enabled: boolean) {
    on = enabled;
    if (on && !audio) audio = new AudioContext();
    if (on) void audio!.resume();
  }
  function play(note: string) {
    if (!audio || !on) return;
    const c = audio;
    const tones: Record<string, number[]> = {
      tick: [721],
      jump: [197],
      boing: [635, 327],
      song: [659, 831, 988, 1318],
      thump: [87],
      click: [382],
      hammer: [226, 776],
      clatter: [182, 335, 162, 397, 96],
      ride: [164, 321],
    };
    (tones[note] ?? []).forEach((hz, i) => {
      const o = c.createOscillator(),
        gain = c.createGain(),
        at = c.currentTime + i * (note === 'song' ? 0.125 : 0.064);
      o.type = note === 'song' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(hz, at);
      o.frequency.exponentialRampToValueAtTime(note === 'song' ? hz : hz * 0.613, at + 0.19);
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.091, at + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.37);
      o.connect(gain);
      gain.connect(c.destination);
      o.start(at);
      o.stop(at + 0.4);
    });
  }
  return { toggle, play };
}
