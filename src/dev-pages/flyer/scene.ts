import { T, sin, cos } from '../works/metal.ts';
import { mix, ease, type Point } from '../works/motion.ts';
import { actor, idle } from '../rival/actor.ts';
import { carousel } from '../works/wheel.ts';
import { library, crane } from '../works/archive.ts';
import { cabin } from '../works/cabin.ts';
import { projects } from '../works/projects.ts';
import { booth } from '../works/booth.ts';
import { Flyer, tin } from './life.ts';
import { player } from './acting.ts';
import { extras } from './props.ts';
import { station } from '../elbow/station.ts';
type Shot = [number, number, number, number, number, number];
export async function scene(s: Flyer, q: URLSearchParams) {
  const r = s.works;
  const canvas = document.querySelector('canvas')!,
    g = new T.Scene(),
    renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.46, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const cam = new T.OrthographicCamera(-10, 10, 8, -8, 0.05, 87);
  const model = await actor(),
    office = new T.Group();
  g.add(office);
  // Only the part emerging above the dark inner lip is visible. Clone the
  // materials first. Patch's bird uses some of the same wool and metal.
  const rim = new T.Plane(new T.Vector3(0, 1, 0), 16);
  renderer.localClippingEnabled = true;
  const materials = new Map<T.Material, T.Material>();
  model.body.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.LineSegments)) return;
    const mat = o.material;
    if (!materials.has(mat)) {
      const copy = mat.clone();
      copy.onBeforeCompile = mat.onBeforeCompile;
      copy.customProgramCacheKey = mat.customProgramCacheKey;
      copy.clippingPlanes = [rim];
      copy.clipShadows = true;
      materials.set(mat, copy);
    }
    o.material = materials.get(mat)!;
  });

  const posts = cabin(g, 0),
    wheel = carousel(g),
    store = library(g, 0),
    hoist = crane(g, 0),
    trays = projects(g, model);
  let op = idle();
  const control = booth(office, {
    ...model,
    body: new T.Group(),
    pose: (p) => {
      op = p;
    },
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rig = station(g, s, false),
    play = player(g, model, s, reduced),
    props = extras(g, model, s);
  const aim = new T.Vector3(),
    screen = new T.Vector3();
  const work: Shot = [-0.16, 7.56, 0, 23.74, -0.17, 0.193],
    room: Shot = [0.26, 7.12, 2.64, 28.26, -0.071, 0.147];
  const lens = {
    camera: Number(q.get('view')) || 0,
    yaw: 0,
    pitch: 0,
    zoom: 1,
    fixed: false,
    hold: null as null | { x: number; y: number },
  };
  let actual: Shot = [...work],
    fitted = 0;
  const project = (p: Point) => {
    screen.fromArray(p).project(cam);
    return [((screen.x + 1) * canvas.clientWidth) / 2, ((1 - screen.y) * canvas.clientHeight) / 2] as const;
  };
  function shot(): Shot {
    const [x, y, z] = s.at;

    const table: Shot = [-0.629, 8.513, -1.143, 12.03, 0.708, 0.741];
    const gangway: Shot = [-2.93, 8.706, -1.49, 13.941, -0.209, 0.297];
    const b = s.display;
    if (lens.camera === 1 || (reduced.matches && lens.camera === 0)) return room;
    if (lens.camera === 2 && !lens.hold) return [x, y + 1.58, z, 6.22, 0.054, 0.112];
    if (b === 'swing') return [-8.51, 9.51, 3.98, 10.83, 0.141, 0.096];
    if (b === 'corkscrew' && s.age < 0.77) return [x, y + 1.39, z, 8.8, 0.093, 0.078];
    if (b === 'pilot' && s.age > 0.5) return [x, y + 1.35, z, 10.28, -0.074, 0.119];
    if (s.occupied) return room;
    if (lens.camera === 3) return table;
    if (lens.camera === 4) return gangway;
    if (b === 'nest') return [8.36, 2.03, 4.68, 9.28, -0.09, 0.18];
    if (b === 'build') return [x, y + 1.41, z + 0.54, 7.49, -0.21, 0.21];
    if (b === 'invite') return [x + 0.29 * s.approach, y + 1.47, z, 7.42, 0.034, 0.117];
    if (b === 'bow') return [x, y + 1.54, z, 7.22, 0.061, 0.079];
    if (b === 'salvage' || (b === 'land' && s.destination === 'bin'))
      return [tin[0], tin[1] + 1.65, tin[2], 7.94, 0.121, 0.165];
    if (b === 'slide') return [x, 2, 4, 16.1, -0.131, 0.124];
    if (b === 'land') return [x, y + 1.47, z, 10.42, -0.087, 0.137];
    if (b === 'operator') return r.leg ? room : [-5.8, 8.28, 0.1, 13.48, 0.129, 0.175];
    if (b === 'listen' || b === 'tap' || b === 'check') return [-2.9, 8.51, -2.48, 12.14, -0.13, 0.177];
    if (b === 'work') {
      const near = ease((s.job - 1.6) / 2.82) * (1 - ease((s.job - 5.85) / 2.94));
      return [
        work[0],
        work[1] + near * 1.32,
        -near * 0.39,
        work[3] - near * 8.34,
        -0.17 + near * 0.137,
        0.193 - near * 0.058,
      ];
    }
    if (b === 'run' && y < 2) return [x * 0.7, 2.53, 3.6, 18.81, -0.11, 0.144];
    if (b === 'climb') return [-5.8, 5.53, 3, 15.95, 0.228, 0.177];
    if (b === 'jump' && y < 6) return room;
    if (b === 'perch') return [-5.21, 10.08, -2.8, 12.5, 0.21, 0.136];
    return [x * 0.64, 8.56, -0.22, 18.64, -0.153, 0.219];
  }
  let nudge = 0;
  function draw(dt: number) {
    const f = r.frame();
    rig(f);
    const settle = f.w - 7.05;
    if (settle > 0 && settle < 0.89) {
      const dy = 0.076 * Math.exp(-6.8 * settle) * sin(settle * 25);
      f.beds[1 - r.active]![1] += dy;
      f.pos[r.decks[1 - r.active]!]![1] += dy;
    }
    // Lower the rear instruments while the access shelf is out.
    wheel({ ...f, clear: Math.max(s.out, f.clear) }, r);
    store(f);
    hoist(f);
    trays(f, r);
    control({ ...f, clear: Math.max(s.out, f.clear) }, r, dt);
    if (!r.leg && r.current === 0) {
      const test = Math.max(0, s.job - 4.12);
      const idle = s.job > 8 ? sin((s.job - 8) * 3.34) * 1.245 : 0;
      const offset = s.beat === 'build' ? 1.39 : s.beat === 'invite' ? -1.15 * s.approach : 0;
      nudge = mix(nudge, offset, 1 - Math.exp(-dt * 9));
      model.bird.position.set(
        0.181 + idle + nudge,
        0.761 + Math.max(0, sin(test * 6.81)) * 0.587 * Math.exp(-test * 0.847),
        0.034,
      );
      model.bird.rotation.y = 0.334 + 0.235 * sin(s.time * 3.53);
      const pop = test > 0 && test < 2.67 ? 1 : 0.088;
      model.flutter(0.15 + pop * 0.457 * (1 - cos(s.time * 22)), 0.153 * sin(s.time * 5));
    }

    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const dest = shot(),
      k =
        dt >= 0.5 || reduced.matches
          ? 1
          : 1 - Math.exp(-dt * (s.occupied ? 9.6 : s.kind === 'work' ? 2.9 : 4.7));
    if (!lens.fixed) actual = actual.map((x, i) => mix(x, dest[i]!, k)) as Shot;
    const [x, y, z, width, yaw, pitch] = actual;
    const clear = (s.occupied && lens.camera !== 2) || !!lens.hold;
    const a = yaw + (clear ? 0 : lens.yaw),
      b = Math.min(1.39, Math.max(0.024, pitch + (clear ? 0 : lens.pitch)));
    const tall = h > w * 1.1;
    const fit = tall ? mix(0.69, 0.87, ease((width - 21) / 7)) : 1;
    fitted =
      Math.max(width * fit, (width * (h < 520 ? 0.814 : 0.658) * w) / h) *
      (clear ? Math.max(1, lens.zoom) : lens.zoom);
    cam.left = -fitted / 2;
    cam.right = -cam.left;
    cam.top = (fitted * h) / 2 / w;
    cam.bottom = -cam.top;
    cam.position.set(x + 35 * sin(a) * cos(b), y + 35 * sin(b), z + 35 * cos(a) * cos(b));
    cam.lookAt(aim.set(x, y, z));
    cam.updateProjectionMatrix();
    posts.visible = Math.abs(a) < 0.81;
    cam.updateMatrixWorld(true);
    if (tall) {
      const top = Math.max(0, project([0, 18.7, -7])[1]),
        end = Math.min(h, project([0, 0, 22])[1]);
      canvas.style.maskImage =
        'linear-gradient(transparent ' +
        top +
        'px,black ' +
        (top + 53) +
        'px,black ' +
        (end - 48) +
        'px,transparent ' +
        end +
        'px)';
    } else if (canvas.style.maskImage) canvas.style.maskImage = '';
    if (s.kind === 'held' && lens.hold) {
      const { x: px, y: py } = lens.hold;
      const cursor = new T.Vector3((2 * px) / w - 1, 1 - (2 * py) / h, 0).unproject(cam);
      const dir = cam.getWorldDirection(new T.Vector3());
      cursor.addScaledVector(dir, (4.75 - cursor.z) / dir.z);
      s.at = [
        T.MathUtils.clamp(cursor.x, -10.87, 11.24),
        T.MathUtils.clamp(cursor.y - 1.409, 0.06, 12.55),
        cursor.z,
      ];
    }
    const inside = s.kind === 'salvage' || (s.kind === 'land' && s.destination === 'bin');
    const emerging = s.kind === 'jump' && s.from[0] === tin[0];
    rim.constant =
      s.beat === 'nest' ? -1.19 : inside ? -7.764 : emerging ? mix(-7.764, 16, ease(s.phase * 2.98)) : 16;
    const face = play(s, op, dt, model.bird.getWorldPosition(new T.Vector3()));
    props();
    renderer.render(g, cam);
    const [cx, cy] = project([s.at[0], s.at[1] + 1.545, s.at[2]]);
    canvas.dataset.center = Math.round(cx) + ',' + Math.round(cy);
    canvas.dataset.face = face;
    canvas.dataset.mode = s.display;
    canvas.dataset.jet = String(s.revision);
    canvas.dataset.catches = String(s.catches);
    canvas.dataset.invites = String(s.invites);
    canvas.dataset.flight = s.ready ? 'ready' : 'rest';
    canvas.dataset.job = s.job.toFixed(2);
    canvas.dataset.active = String(r.current);
    canvas.dataset.holds = String(s.grabs);
    canvas.dataset.place = s.destination;
    canvas.dataset.fault = s.fault ? 'yes' : 'no';
    canvas.dataset.task = String(s.done);
  }
  return {
    draw,
    cam,
    canvas,
    lens,
    project,
    model,
    renderer,
    g,
    get ratio() {
      return fitted / canvas.clientWidth;
    },
  };
}
export type View = Awaited<ReturnType<typeof scene>>;
