// @ts-nocheck  (experimental study: runtime-checked by playing it)
// The cabin as it is, without the old bench: house, sky, things and their light, and what a body can bump into.
import * as T from 'three';
import { createStage, LOOK } from '../../workshop/view/stage/index.ts';
import { createMaterials } from '../../workshop/view/materials/index.ts';
import { realize } from '../../workshop/view/kit/realize.ts';
import { buildHouse, mountHouse } from '../../workshop/view/world/house/index.ts';
import { createOutside } from '../../workshop/view/world/sky/index.ts';
import { thing, thingMaterials } from '../../workshop/view/world/things/index.ts';
import { listPieces } from '../../workshop/view/catalogue/registry.ts';
import { F, FB, LOFT, LOFT_X, HALL, BAY, HEARTH, ROCK_Z, STAIR, STAIR_X0, RAIL_H, RAIL_Z1, SERVICE, roofY, loftPosts } from '../../workshop/view/world/house/layout.ts';
import { roomWall } from '../../workshop/view/kit/pieces/room/index.ts';
import { createLook } from '../world/look.ts';
export { F, FB, LOFT, LOFT_X, HALL, BAY, HEARTH, ROCK_Z, STAIR, STAIR_X0, roofY };

/** What leaves its place when a raccoon hits it: these come out of the still house and are given to the physics. */
const LOOSE = new Set(['mug', 'cushion', 'books', 'pickleball', 'boxingGloves', 'stool', 'gameController', 'pendantGlobe', 'blanket', 'laptop']);

export async function cabin(canvas, { low = false, reduced = false, hour = 17.75, weather = 'snow' } = {}) {
  const tier = 'high';
  const stage = createStage(canvas, { tier, reducedMotion: reduced, passes: { fog: false, shadowTint: false, ...(low ? { gtao: false, focus: false } : {}) } });
  const scene = stage.scene, base = createMaterials({ tier }), mats = thingMaterials(base, { tier });
  const build = buildHouse(thing);
  const loose = build.things.filter((t) => LOOSE.has(t.placement.id));
  build.things = build.things.filter((t) => !LOOSE.has(t.placement.id));
  const draw = (p, o) => realize(p, mats, o ?? {});
  const house = mountHouse(build, (p, o) => realize(p, base, o ?? {}), { reducedMotion: reduced, standInThings: false, things: { realize: draw, setLit: (l) => mats.setLit(l) } });
  scene.add(house.object);
  // the wall the bench stands against, and its window, as the old bench had them
  const { entries } = await listPieces();
  const wall = entries.find((e) => e.name === 'back-wall'), win = entries.find((e) => e.name === 'window');
  const wallObj = realize(wall.build({ ...roomWall(), width: SERVICE.x1 - SERVICE.x0, fade: { from: 100, to: 101, amount: 1 } }), base, { castShadow: false });
  wallObj.position.set(0, 0, -5);
  scene.add(wallObj);
  // (a dark backing: the planks have gaps, and the snow is bright)
  { const back = new T.Mesh(new T.BoxGeometry(27, 14, 0.1), new T.MeshBasicMaterial({ color: 0x0b1614 })); back.position.set(0, 2.2, -5.62); scene.add(back); const hole = [[-4.3, 27 - 8.6 + 0.0]]; back.geometry.dispose(); const g = new T.Shape(); g.moveTo(-13.4, -4); g.lineTo(13.4, -4); g.lineTo(13.4, 10); g.lineTo(-13.4, 10); g.lineTo(-13.4, -4); const w = new T.Path(); w.moveTo(5.5, 1.9); w.lineTo(8.5, 1.9); w.lineTo(8.5, 4.75); w.lineTo(5.5, 4.75); w.lineTo(5.5, 1.9); g.holes.push(w); back.geometry = new T.ShapeGeometry(g); back.material.side = T.DoubleSide; back.position.set(0, 0, -5.42); }
  // (and under every floor, and a little way out past the walls: the snow shone up between the boards)
  for (const [r, y] of [[HALL, F], [BAY, FB]]) { const u = new T.Mesh(new T.BoxGeometry(r.x1 - r.x0 + 2.2, 0.1, r.z1 - r.z0 + 2.2), new T.MeshBasicMaterial({ color: 0x2b2119 })); u.position.set((r.x0 + r.x1) / 2, y - 0.75, (r.z0 + r.z1) / 2); scene.add(u); }
  for (const [x, z, w, d] of [[HALL.x0 - 0.7, (HALL.z0 + HALL.z1) / 2, 0.1, HALL.z1 - HALL.z0 + 2], [(HALL.x0 + HALL.x1) / 2, HALL.z0 - 0.7, HALL.x1 - HALL.x0 + 2, 0.1], [(HALL.x0 + HALL.x1) / 2, HALL.z1 + 0.7, HALL.x1 - HALL.x0 + 2, 0.1]]) { const u = new T.Mesh(new T.BoxGeometry(w, 1.5, d), new T.MeshBasicMaterial({ color: 0x2b2119 })); u.position.set(x, F - 0.05, z); scene.add(u); }
  { const g = new T.Mesh(new T.BoxGeometry(8, 1.4, 0.1), new T.MeshBasicMaterial({ color: 0x2b2119 })); g.position.set(33.6, FB + 0.2, ROCK_Z - 0.35); scene.add(g); }
  const FOOT = [new T.Color(0x7a7064), new T.Color(0x35302b)]; const foot = new T.Mesh(new T.BoxGeometry(0.2, 5.2, 8.4), new T.MeshBasicMaterial()); foot.position.set(30.5, F - 0.7, HALL.z1 - 3.4); scene.add(foot); // (the foot of the hall's end wall, seen from the bay)
  try { const w = realize(win.build(), base, { castShadow: false }); w.position.set(7, 2, -5); scene.add(w); } catch (e) { console.warn('window', e); }
  const outside = createOutside({ renderer: stage.renderer, panes: house.panes, eye: house.eye, reducedMotion: reduced });
  scene.add(outside.object);
  house.setGlass(outside);
  const gondola = outside.object.getObjectByName('sky:cabin');
  const sky = { hour, weather };
  outside.set(sky);
  const look = createLook(stage), cam = stage.camera.camera;
  const hemiA = new T.Color(), hemiB = new T.Color(), facing = new T.Vector3();

  // ---- the solids, from the house's own numbers
  const boxes = [];
  const box = (name, min, max, extra = {}) => boxes.push({ name, min, max, ...extra });
  const t = 1.5;
  box('hall-floor', [HALL.x0 - t, F - 2, HALL.z0 - t], [HALL.x1, F, HALL.z1 + t], { floor: 'hall' });
  box('step1', [30, F - 2, BAY.z0], [31, F - 0.5, BAY.z1], { floor: 'step' });
  box('step2', [31, F - 2, BAY.z0], [32, F - 1, BAY.z1], { floor: 'step' });
  box('bay-floor', [30, FB - 2, BAY.z0 - t], [BAY.x1 + t, FB, BAY.z1 + t], { floor: 'bay' });
  box('loft-floor', [HALL.x0 - t, LOFT - 1.1, HALL.z0 - t], [LOFT_X, LOFT, HALL.z1 + t], { floor: 'loft' });
  box('north', [HALL.x0 - t, F - 2, HALL.z0 - 2], [HALL.x1 + t, 40, HALL.z0 + 0.1]);
  box('south', [HALL.x0 - t, F - 2, HALL.z1 - 0.1], [HALL.x1 + t, 40, HALL.z1 + 2]);
  box('west', [HALL.x0 - 2, F - 2, HALL.z0 - 2], [HALL.x0 + 0.1, 40, HALL.z1 + 2]);
  box('east-n', [30, F - 2, HALL.z0 - 2], [31.2, 40, BAY.z0 + 0.1]);
  box('east-s', [30, F - 2, BAY.z1 - 0.1], [31.2, 40, HALL.z1 + 2]);
  box('east-top', [30, 7.6, BAY.z0], [31.2, 40, BAY.z1]);
  box('bay-n', [30, FB - 2, ROCK_Z - 3], [BAY.x1 + t, 12, ROCK_Z + 0.25]);
  box('bay-s', [30, FB - 2, BAY.z1 - 0.1], [BAY.x1 + t, 12, BAY.z1 + 2]);
  box('bay-e', [BAY.x1 - 0.1, FB - 2, ROCK_Z - 3], [BAY.x1 + 2, 12, BAY.z1 + 2]);
  box('bay-roof', [30, 6.0, ROCK_Z - 3], [BAY.x1 + 2, 9, BAY.z1 + 2]);
  const hx = HEARTH.x, hw = HEARTH.w / 2, hb = HEARTH.breast / 2, front = ROCK_Z + HEARTH.proud + 0.2;
  box('breast-l', [hx - hb, FB, ROCK_Z - 2], [hx - hw, 8, front]);
  box('breast-r', [hx + hw, FB, ROCK_Z - 2], [hx + hb, 8, front]);
  box('breast-t', [hx - hb, FB + 0.5 + HEARTH.h, ROCK_Z - 2], [hx + hb, 8, front]);
  box('hearth-slab', [hx - hb - 0.2, FB, ROCK_Z], [hx + hb + 0.2, FB + 0.52, front + HEARTH.slab], { perch: 'hearth' });
  box('mantel', [hx - hb - 0.1, FB + 5.0, front - 0.1], [hx + hb + 0.1, FB + 5.6, front + 0.8], { perch: 'mantel' });
  box('rail', [LOFT_X - 0.2, LOFT, HALL.z0], [LOFT_X + 0.2, LOFT + RAIL_H, RAIL_Z1]);
  for (const z of loftPosts()) box('post', [LOFT_X - 0.3, F, z - 0.3], [LOFT_X + 0.3, LOFT, z + 0.3]);
  for (const x of [-13.45, 13.45]) box('bent', [x - 0.45, F, HALL.z0], [x + 0.45, 18, HALL.z0 + 0.9]);
  for (let i = 0; i < STAIR.risers - 1; i++) {
    const x1 = STAIR_X0 - i * STAIR.tread + STAIR.tread, y = F + ((LOFT - F) * (i + 1)) / STAIR.risers;
    box('stair', [x1 - STAIR.tread, y - 1.1, STAIR.z0], [x1, y, STAIR.z1], { floor: 'stair' });
  }
  // furniture: a seat and a back where there is one, else its true box
  const SEAT = { sofa: [0.44, 0.3], armchair: [0.44, 0.32], daybed: [0.5, 0], rockingChair: [0.42, 0.25], hammock: [0.42, 0] };
  const seats = {};
  for (const { placement: p, thing: th } of build.things) {
    if (['rug', 'doormat', 'plantTrailing'].includes(p.id)) continue;
    const [w, h, d] = th.size, yaw = (p.yaw * Math.PI) / 180, at = p.at;
    const part = (dx, y0, y1, dz, sx, sz, extra = {}) => boxes.push({ name: p.id, yaw, c: [at[0] + dx * Math.cos(yaw) + dz * Math.sin(yaw), at[1] + (y0 + y1) / 2, at[2] - dx * Math.sin(yaw) + dz * Math.cos(yaw)], half: [sx / 2, (y1 - y0) / 2, sz / 2], area: p.area, ...extra });
    const s = SEAT[p.id];
    if (s) {
      part(0, 0, h * s[0], 0, w * 0.96, d * 0.92, { perch: p.id });
      if (s[1]) part(0, h * s[0], h, -d * (0.5 - s[1] / 2), w * 0.96, d * s[1]);
      if (p.id === 'sofa' || p.id === 'armchair') for (const q of [-1, 1]) part(q * (w / 2 - 0.35), h * s[0], h * 0.74, 0, 0.6, d * 0.9);
      (seats[p.id] ??= []).push({ at: [at[0], at[1] + h * s[0], at[2]], yaw, area: p.area });
    } else if (p.id === 'piano') {
      part(0, 0, h, -d * 0.24, w, d * 0.5, { perch: 'piano-top' });
      part(0, 0, 2.42, d * 0.24, w * 0.98, d * 0.5, { perch: 'keys', bouncy: 0.45 });
    } else if (/Lamp|plant|tripod|golf|skis|bass|fireTools/.test(p.id)) part(0, 0, h * 0.92, 0, Math.min(w, 0.8), Math.min(d, 0.8));
    else part(0, 0, h, 0, w * 0.98, d * 0.98, /Table|television|bookshelf/.test(p.id) ? { perch: p.id } : {});
  }

  function light(dt, share, a, b, k) {
    const now = outside.update(dt, cam);
    foot.material.color.copy(FOOT[0]).lerp(FOOT[1], now.dark);
    house.setShare(share);
    house.setViews(a, b, k);
    house.light(now, dt);
    mats.update(performance.now() / 1000);
    look.apply(a, b, k, 1, house.lights.ambient(now, hemiA, hemiB));
    cam.getWorldDirection(facing);
    return now;
  }
  return { stage, scene, cam, house, outside, sky, gondola, mats, base, draw, loose, boxes, seats, light, facing, LOOK, build, lamps: house.lights.byId };
}
