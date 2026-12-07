/**
 * /dev/things/: the things' catalogue (plan WD3). Development only; throwaway lights and a floor live here.
 */
import { Box3, Color, Group, Mesh, PointLight, Vector3, type Object3D } from 'three';
import { mountShowcase } from '../../workshop/view/catalogue/mount.ts';
import { benchStandIn } from '../../workshop/view/catalogue/ground.ts';
import { RIG } from '../../workshop/view/stage/light.ts';
import { fitDistance } from '../../workshop/view/stage/camera.ts';
import { realize } from '../../workshop/view/kit/realize.ts';
import { roundedBox } from '../../workshop/view/kit/solids.ts';
import { part, piece } from '../../workshop/view/kit/compose.ts';
import { THINGS, UNIT_M, type ThingId, type Thing } from '../../workshop/view/world/contract.ts';
import { thing, thingMaterials } from '../../workshop/view/world/things/index.ts';

/** The rows the catalogue lays the things out in, front to back. */
const ROWS: ReadonlyArray<readonly ThingId[]> = [
  ['piano', 'bass', 'golfBag', 'skis', 'boxingGloves', 'pickleball', 'books', 'camera', 'mug'],
  ['hammock', 'daybed', 'tripod'],
  ['sofa', 'armchair', 'rockingChair', 'blanket', 'cushion'],
  ['television', 'laptop', 'gameController', 'bookshelf', 'rug'],
  ['floorLamp', 'tableLamp', 'pendantGlobe', 'lantern', 'sideTable', 'stool', 'fireTools', 'firewood'],
  ['plantTall', 'plantBroad', 'plantTrailing'],
];

interface Placed {
  id: ThingId;
  def: Thing;
  obj: Object3D;
  home: Vector3;
  /** its true box, measured from what was built */
  size: [number, number, number];
}

export async function mountThings(canvas: HTMLCanvasElement, hud: HTMLElement, panel: HTMLElement): Promise<void> {
  const q = new URLSearchParams(location.search);
  const one = q.get('thing') as ThingId | null;
  const seed = q.get('seed') === null ? 1 : Number(q.get('seed'));
  let dark = q.get('dark') === '1';
  let yaw = Number(q.get('yaw') ?? 0);
  const spin = q.get('spin') === '1';
  const view = q.get('view') === 'clay' ? 'clay' : 'beauty';

  // the stage's lamp is moved over what is shown, and made stronger as it goes higher, so the light on the things
  // is what it is on the bench
  const show = await mountShowcase(canvas, {
    tier: q.get('tier') === 'low' ? 'low' : 'high',
    post: q.get('post') !== '0',
    ground: 'none',
    onFrame(info) {
      if (spin) yaw += info.dt * 12;
      for (const p of placed) p.obj.rotation.y = (yaw * Math.PI) / 180;
    },
  });
  const base = show.materialsFor(view);
  // through the seam the house uses: `thingMaterials` from things/index.ts (the contract's ThingMaterialsOf)
  const mats = thingMaterials(base, { tier: show.stage.tier });

  const world = new Group();
  world.name = 'things';
  show.world.add(world);
  const placed: Placed[] = [];
  const status: string[] = [];
  const build = (id: ThingId): Placed | null => {
    try {
      const def = thing(id);
      const p = def.build(seed);
      const obj = realize(p, mats);
      obj.name = id;
      world.add(obj);
      status.push(`${id.padEnd(15)} ${String(p.triangles).padStart(6)} tris  ${def.size.map((v) => (v * UNIT_M).toFixed(2)).join(' x ')} m`);
      const s = new Box3().setFromObject(obj).getSize(new Vector3());
      return { id, def, obj, home: new Vector3(), size: [s.x, s.y, s.z] };
    } catch (e) {
      status.push(`${id.padEnd(15)} FAILED ${String(e)}`);
      console.error(id, e);
      return null;
    }
  };

  // ---- lay them out
  const gap = 1.2;
  let floorW = 0, floorD = 0;
  if (one) {
    const p = build(one);
    if (p) placed.push(p);
    floorW = Math.max(14, (p?.size[0] ?? 4) + 10);
    floorD = Math.max(10, (p?.size[2] ?? 4) + 8);
  } else {
    const rows: Placed[][] = [];
    let z = 0;
    const rowZ: number[] = [];
    for (const r of ROWS) {
      const row = r.map(build).filter((x): x is Placed => !!x);
      const depth = Math.max(...row.map((p) => Math.max(p.size[2], p.size[0] * 0.5)), 1);
      const width = row.reduce((s, p) => s + Math.max(p.size[0], 1.2), 0) + gap * (row.length - 1);
      let x = -width / 2;
      for (const p of row) {
        const w = Math.max(p.size[0], 1.2);
        p.home.set(x + w / 2, 0, z - depth / 2);
        x += w + gap;
      }
      rowZ.push(z);
      z -= depth + gap * 1.6;
      rows.push(row);
      placed.push(...row);
      floorW = Math.max(floorW, width + 6);
    }
    floorD = -z + 6;
    // centre the rows on z = 0
    for (const p of placed) p.home.z += -z / 2;
  }
  for (const p of placed) p.obj.position.copy(p.home);

  // ---- the floor and the 1.8 m post
  const floor = realize(benchStandIn({ width: floorW, depth: floorD, seed: 7 }), base);
  floor.traverse((o) => ((o as Mesh).castShadow = false));
  world.add(floor);
  const post = piece('post', { ao: false });
  post.add(part('steel', roundedBox({ w: 0.12, h: 1.8 / UNIT_M, d: 0.12, r: 0.02 }), 'tape-yellow'));
  const postObj = realize(post.build(), base);
  const all = new Box3();
  for (const p of placed) all.union(new Box3().setFromCenterAndSize(p.home.clone().setY(p.size[1] / 2), new Vector3(...p.size)));
  if (all.isEmpty()) all.set(new Vector3(-2, 0, -2), new Vector3(2, 2, 2));
  const things = all.clone();
  postObj.position.set(one ? all.min.x - 0.6 : all.max.x - 1, 0, one ? all.min.z : all.min.z + 1);
  world.add(postObj);
  all.expandByObject(postObj);

  // ---- the lamp over them: as high above the middle as the bench's is above the bench, scaled to what is shown
  const centre = all.getCenter(new Vector3());
  const size = all.getSize(new Vector3());
  const reach = Math.max(size.x, size.z) * 0.6 + 4;
  const bulb: [number, number, number] = [centre.x - reach * 0.3, size.y + reach * 1.1, centre.z + reach * 0.3];
  const aim: [number, number, number] = [centre.x + reach * 0.05, 0, centre.z - reach * 0.05];
  const dist = new Vector3(...bulb).distanceTo(new Vector3(...aim));
  RIG.key.intensity = 230 * Math.pow(dist / 5.6, 2) * 0.35;
  RIG.key.angle = Math.min(1.35, Math.atan((Math.hypot(size.x, size.z) * 0.55) / dist) + 0.3);
  // the bounce (a point light over the pool) goes above the tallest thing, or it makes a hot spot on whatever is near it
  RIG.bounce.height = size.y + 3;
  RIG.bounce.intensity = 10 * Math.pow(RIG.bounce.height / 3, 2) * 0.4;
  RIG.wash.night = 0;
  RIG.key.penumbra = 0.55;
  RIG.wash.intensity = 0;
  show.stage.lights.refresh();
  show.stage.lights.setBulb(bulb, aim);
  show.stage.lights.fitShadow(all.clone().expandByScalar(1));

  // ---- each glow's light, put where the thing says its light comes from (the house does this in the rooms)
  const glows: Array<{ light: PointLight; strength: number }> = [];
  for (const p of placed) {
    const g = p.def.glow;
    if (!g) continue;
    const light = new PointLight(new Color(g.colour[0], g.colour[1], g.colour[2]), 0, g.reach, 2);
    light.position.set(...g.at);
    p.obj.add(light);
    glows.push({ light, strength: 6 * g.reach });
  }

  const setDark = (on: boolean): void => {
    dark = on;
    show.stage.lights.setLamp({ level: on ? 0 : 1 });
    mats.setLit(on ? 1 : 0);
    for (const g of glows) g.light.intensity = on ? g.strength : 0;
  };
  setDark(dark);

  // ---- the camera: the stage's lens and pitch
  // the stage's camera frames its subject whole at zoom 0: the subject is what is shown (the catalogue's own `look`
  // keeps the bench's box as its subject, which cannot go wider than the bench)
  const frame = (): void => {
    const subject = one ? things.clone() : all.clone();
    const cam = show.stage.camera;
    // a thing alone may be looked at as close as its own size (a station is the bench's closest; a mug is far smaller)
    const s = subject.getSize(new Vector3());
    cam.stationSize = Math.min(3.6, Math.max(s.x, s.y, s.z) * 0.6);
    cam.lookSize = cam.stationSize;
    cam.setSubject(subject.clone().expandByScalar(one ? 0.5 : 4), { bounds: subject.clone().expandByScalar(40) });
    const c = subject.getCenter(new Vector3());
    if (!one) c.y *= 0.5;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const d = fitDistance(subject, c, cam.fov, aspect, cam.pitch, one ? 0.12 : 0.04);
    cam.cutTo({ focus: [c.x, c.y, c.z], zoom: cam.zoomForDistance(d) });
    cam.focusOn(c);
  };
  frame();
  addEventListener('resize', frame);

  // ---- turn by dragging
  let drag: number | null = null;
  canvas.addEventListener('pointerdown', (e) => (drag = e.clientX));
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', (e) => {
    if (drag === null) return;
    yaw += (e.clientX - drag) * 0.4;
    drag = e.clientX;
  });

  // ---- the panel
  const sw = document.createElement('label');
  sw.innerHTML = `<input type="checkbox" ${dark ? 'checked' : ''}> dark: the lamps' own glow`;
  sw.querySelector('input')!.addEventListener('change', (e) => setDark((e.target as HTMLInputElement).checked));
  panel.append(sw);
  const links = document.createElement('div');
  const keep = (extra: Record<string, string | null>): string => {
    const u = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(extra)) if (v === null) u.delete(k);
    else u.set(k, v);
    return `?${u.toString()}`;
  };
  links.innerHTML = `<a href="${keep({ thing: null })}">all</a><br>` + THINGS.map((id) => `<a href="${keep({ thing: id })}">${id}</a>`).join('<br>');
  panel.append(links);

  if (q.get('hud') === '0') panel.style.display = 'none';
  else {
    let n = 0;
    const tick = (): void => {
      if (++n % 20 === 0) {
        const st = show.stage.stats();
        hud.textContent = `things · seed ${seed}${dark ? ' · dark' : ''}\n${status.join('\n')}\ndraw calls ${st.scene.calls}  tris ${st.scene.triangles}`;
      }
      requestAnimationFrame(tick);
    };
    tick();
  }
  (window as unknown as { __things: unknown }).__things = { show, placed, mats, setDark };
  show.start();
}
