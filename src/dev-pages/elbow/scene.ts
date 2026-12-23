import { T, sin, cos } from '../works/metal.ts';
import { mix, ease, type Point } from '../works/motion.ts';
import { actor, idle } from '../rival/actor.ts';
import { carousel } from '../works/wheel.ts';
import { library, crane } from '../works/archive.ts';
import { cabin } from '../works/cabin.ts';
import { projects } from '../works/projects.ts';
import { booth } from '../works/booth.ts';
import { Shift, tin } from './life.ts';
import { perform } from './act.ts';
import { station } from './station.ts';
type Shot = [number, number, number, number, number, number];
export async function scene(s: Shift, q: URLSearchParams) {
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
  const rig = station(g, s),
    play = perform(g, model);
  const aim = new T.Vector3(),
    screen = new T.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const work: Shot = [-0.291, 8.824, -0.541, 10.99, -0.193, 0.276],
    room: Shot = [0.746, 6.399, -0.387, 24.11, -0.317, 0.255];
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
    const follow: Shot = [x, y + 1.38, z, 7.06, 0.106, 0.163];
    const table: Shot = [-0.629, 8.513, -1.143, 12.03, 0.708, 0.741];
    const gangway: Shot = [-2.93, 8.706, -1.49, 13.941, -0.209, 0.297];
    if (lens.camera === 1) return room;
    if (s.kind === 'held' && lens.camera === 2) return [x, y + 1.41, z, 6.264, 0.061, 0.035];
    if (s.occupied)
      return s.kind === 'held' && lens.camera === 0
        ? [-0.58, 8.468, 0.077, 18.272, -0.097, 0.194]
        : s.kind === 'flight'
          ? room
          : s.kind === 'spring'
            ? gangway
            : actual;
    if (lens.camera === 2) return follow;
    if (lens.camera === 3) return table;
    if (lens.camera === 4) return gangway;
    if (s.kind === 'operator') {
      if (r.leg && r.elapsed > 1.86 && r.elapsed < r.end - 0.66) return room;
      return [-6.126, 8.72, 0.347, 7.14, 0.127, 0.104];
    }
    if (s.kind === 'salvage' || (s.kind === 'land' && s.destination === 'bin'))
      return [tin[0], tin[1] + 1.645, tin[2], 6.603, 0.137, 0.203];
    if (s.kind === 'land' || s.kind === 'perch' || s.kind === 'climb') return follow;
    if (s.kind === 'run' && s.at[1] < 1) return [-2.25, 2.03, 3.387, 13.78, -0.165, 0.135];
    if (s.kind === 'listen' || s.kind === 'tap' || s.kind === 'check')
      return [-2.34, 8.584, -2.313, 8.88, -0.179, 0.154];
    if (s.kind === 'work') {
      if (!reduced.matches && s.job > 3.587 && s.job < 7.767) {
        const v = ease((s.job - 3.587) / 0.632) * (1 - ease((s.job - 6.887) / 0.88));
        return [
          mix(work[0], x, v),
          mix(work[1], 9.407, v),
          z,
          mix(work[3], 5.963, v),
          mix(work[4], 0.017, v),
          mix(work[5], 0.066, v),
        ];
      }
      return work;
    }
    if (s.kind === 'flight' || s.kind === 'held') return actual;
    if (s.at[1] < 5.2 || s.at[0] > 2.65) return room;
    if (s.kind === 'stow' || s.kind === 'deploy') return [-2.956, 8.31, -1.144, 15.84, 0.453, 0.493];
    return gangway;
  }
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
      model.bird.position.set(
        0.181 + idle,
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
      k = dt >= 0.5 || reduced.matches ? 1 : 1 - Math.exp(-dt * (s.kind === 'work' ? 8 : 5.4));
    if (!lens.fixed) actual = actual.map((x, i) => mix(x, dest[i]!, k)) as Shot;
    const [x, y, z, width, yaw, pitch] = actual;
    const a = yaw + lens.yaw,
      b = Math.min(1.402, Math.max(-0.059, pitch + lens.pitch));
    const tall = h > w * 1.1;
    const fit = tall && lens.camera === 0 && s.kind === 'work' ? 0.738 : 1;

    fitted = Math.max(width * fit, (width * (h < 520 ? 0.762 : 0.593) * w) / h) * lens.zoom;
    cam.left = -fitted / 2;
    cam.right = -cam.left;
    cam.top = (fitted * h) / 2 / w;
    cam.bottom = -cam.top;
    cam.position.set(x + 35 * sin(a) * cos(b), y + 35 * sin(b), z + 35 * cos(a) * cos(b));
    cam.lookAt(aim.set(x, y, z));
    cam.updateProjectionMatrix();
    posts.visible = Math.abs(a) < 0.81;
    cam.updateMatrixWorld(true);
    if (s.kind === 'held' && lens.hold) {
      const { x: px, y: py } = lens.hold;
      const cursor = new T.Vector3((2 * px) / w - 1, 1 - (2 * py) / h, 0).unproject(cam);
      const dir = cam.getWorldDirection(new T.Vector3());
      cursor.addScaledVector(dir, (4.75 - cursor.z) / dir.z);
      s.at = [
        T.MathUtils.clamp(cursor.x, -8.33, 9),
        T.MathUtils.clamp(cursor.y - 1.409, 0.165, 12.45),
        cursor.z,
      ];
    }
    const inside = s.kind === 'salvage' || (s.kind === 'land' && s.destination === 'bin');
    const emerging = s.kind === 'jump' && s.from[0] === tin[0];
    rim.constant = inside ? -7.764 : emerging ? mix(-7.764, 16, ease(s.phase * 2.98)) : 16;
    const face = play(s, op, dt, model.bird.getWorldPosition(new T.Vector3()));
    renderer.render(g, cam);
    const [cx, cy] = project([s.at[0], s.at[1] + 1.545, s.at[2]]);
    canvas.dataset.center = Math.round(cx) + ',' + Math.round(cy);
    canvas.dataset.face = face;
    canvas.dataset.mode = s.kind;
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
