import {
  T,
  group,
  stage,
  box,
  cyl,
  ball,
  ring,
  ink,
  teal,
  red,
  brass,
  gold,
  ivory,
  nickel,
  cog,
  label,
  bench,
  mug,
  patch,
  posePatch,
  room,
} from './stage.ts';
import { layouts, position, ease } from './layouts.ts';
const { scene, cam, renderer, sun, canvas, reduced, pick } = stage();
const el = (id: string) => document.getElementById(id)!;
scene.background = new T.Color('#182b30');
const set = group(scene);
set.scale.setScalar(0.33);
const wall = group(set, -2.9, -1, -3.9);
wall.scale.setScalar(3.8);
room(wall);
box(wall, ink, -1.91, -0.4, -0.73, 1.03, 0.8, 1.04);
const floor = group(set, 0, -2.65, 0);
bench(floor, 54, 40, -20, 17);
const base = group(set, 0, -0.57, 0);
bench(base, 18, 10, -5, 11);
for (const x of [-8.6, 8.6]) for (const z of [-4.6, 4.6]) box(set, ink, x, -1.72, z, 0.65, 2, 0.64);
const stands = layouts.map((l, i) => {
  const g = group(set);
  const platform = group(g, i === 1 ? 0 : -7.84, 0, i === 1 ? 0 : 0.7);
  box(platform, teal, 0, -0.22, 0, i === 1 ? 3.3 : 2.23, 0.53, 5.77, 0.11);
  const raccoon = patch(platform, 1.5, 0, 0.28, -0.25);
  cyl(platform, brass, 0, 0.145, -0.25, 0.47, 0.23);
  const coffee = mug(platform, 0.57, 0.47);
  const big = cog(g, 0, -0.282, 0, i === 0 ? 2.67 : 1.14, 28);
  if (i === 0) ring(g, brass, 0, -0.47, 0, 4.88, 0.101);
  const bars: T.Object3D[] = [];
  for (const s of [-1, 1]) {
    if (i === 1) for (const x of [3.42, 6.88]) box(g, nickel, x * s, -0.37, 0, 0.2, 0.36, 9.96);
    if (i === 2) {
      for (const z of [-1.3, 1.3]) {
        box(g, ink, s * 6.67, 1.2, z, 0.39, 3.6, 0.42);
        cyl(g, brass, s * 6.67, 3.05, z, 0.26, 0.28);
      }
      bars.push(box(g, nickel, s * 6.43, 0, 0, 0.26, 0.22, 9.3));
    }
    if (i === 3) box(g, brass, 0, -0.18, 0, 13.2, 0.22, 0.49);
  }
  const decks = [1, -1].map((side) => {
    const a = group(g);
    a.userData.action = side === 1 ? 'a' : 'b';
    const c = side === 1 ? teal : '#963c22',
      w = l.w,
      d = l.d;
    box(a, ink, 0, -0.16, 0, w + 0.45, 0.35, d + 0.4, 0.1);
    box(a, c, 0, 0.022, 0, w + 0.16, 0.12, d + 0.14, 0.07);
    for (const z of [-1, 1]) {
      box(a, brass, 0, 0.1, z * (d / 2 + 0.04), w + 0.28, 0.11, 0.075);
      label(
        a,
        side === 1 ? 'DESKTOP' : 'LAPTOP',
        0,
        -0.13,
        z * (d / 2 + 0.21),
        1.9,
        0.29,
        '#162827',
        '#ffda8e',
        false,
      ).rotation.y = z === 1 ? 0 : Math.PI;
    }
    for (const x of [-1, 1]) box(a, brass, x * (w / 2 + 0.04), 0.116, 0, 0.09, 0.13, d + 0.1);
    const dial = group(a, -w * 0.28, 0.13, 0);
    cyl(dial, ink, 0, 0.12, 0, 1.07, 0.28);
    ring(dial, gold, 0, 0.271, 0, 1.03, 0.031);
    const wheel = cog(dial, 0, 0.46, 0, 0.91, 16);
    box(wheel, ivory, 0, 0.15, 0.44, 0.1, 0.08, 0.67);
    const light = ball(dial, ivory, 0, 0.61, 0, 0.126);
    const toy = group(a, w * 0.17, 0.09, 0);
    box(toy, '#755337', 0, 0.052, 0, w * 0.53, 0.12, d * 0.78);
    for (let j = 0; j < 12; j++) {
      const house = group(toy, ((j % 4) - 1.5) * w * 0.118, 0.14, (Math.floor(j / 4) - 1) * d * 0.236);
      if (side === 1) {
        box(house, ivory, 0, 0.25, 0, 0.54, 0.53, 0.51);
        cyl(house, red, 0, 0.71, 0, 0.47, 0.39, 0.008).rotation.y = 0.78;
        box(house, ink, 0, 0.144, 0.259, 0.14, 0.3, 0.02);
      } else {
        cyl(house, ink, 0, 0.22, 0, 0.063, 0.42);
        cyl(house, teal, 0, 0.59, 0, 0.33, 0.69, 0.03);
        cyl(house, '#0d463d', 0, 0.87, 0, 0.252, 0.61, 0.01);
      }
    }
    return { a, wheel, light, side };
  });
  const locks = [-1, 1].map((s) => box(g, brass, s * 2.2, -0.19, 4.95, 0.68, 0.46, 0.26));
  return { g, raccoon, coffee, big, bars, decks, locks };
});
const active = [true, true],
  elapsed = [0, 0];
let index = 0,
  u = 0,
  goal = 0,
  frozen = false,
  overhead = false;
const buttons = layouts.map((l, i) => {
  const b = document.createElement('button');
  b.textContent = l.name;
  document.querySelector('nav')!.append(b);
  b.onclick = () => {
    index = i;
    u = goal = 0;
    frozen = false;
    update();
  };
  return b;
});
function update() {
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)));
  const l = layouts[index]!;
  el('info').textContent =
    l.w + ' × ' + l.d + ' clear  ·  ' + Math.round((l.w * l.d) / 1.8) + '% of bench  ·  ' + l.note;
  el('freeze').textContent = frozen ? 'Resume' : 'Pause';
  el('over').textContent = overhead ? 'Visitor' : 'Above';
  el('a').textContent = (active[0] ? 'Stop' : 'Start') + ' desktop';
  el('b').textContent = (active[1] ? 'Stop' : 'Start') + ' laptop';
}
el('swap').onclick = () => {
  goal = 1 - goal;
  frozen = false;
  update();
};
el('freeze').onclick = () => {
  frozen = !frozen;
  update();
};
el('over').onclick = () => {
  overhead = !overhead;
  update();
};
for (const [i, id] of ['a', 'b'].entries())
  el(id).onclick = () => {
    active[i] = !active[i];
    update();
  };
canvas.onclick = (e) => {
  const id = pick(e.clientX, e.clientY);
  if (id) el(id).click();
};
update();
let prev = 0;
function frame(time: number) {
  const dt = Math.min(0.15, (time - prev) / 1000);
  prev = time;
  const motion = !reduced.matches;
  if (!frozen) u = motion ? u + Math.sign(goal - u) * Math.min(Math.abs(goal - u), dt / 4.1) : goal;
  const p = ease((u - 0.11) / 0.78),
    lift = ease(Math.min(u, 1 - u) / 0.105);
  stands.forEach(({ g }) => (g.visible = false));
  const { g, raccoon, coffee, big, bars, decks, locks } = stands[index]!;
  g.visible = true;
  wall.visible = index !== 3;
  locks.forEach((lock) => (lock.position.y = -0.18 - 0.63 * lift));
  big.rotation.y = p * Math.PI * 3;
  coffee.position.y = 0.054 + 0.62 * lift;
  posePatch(raccoon, {
    headYaw: 0.41 * Math.cos(p * Math.PI),
    headPitch: 0.28,
    arms: lift > 0.25 ? 'reach' : 'lean',
    lids: [0.39, 0.46],
    mouth: [0.7, 0.05],
  });
  raccoon.rotation.y = index === 3 ? Math.PI * p : 0;
  decks.forEach(({ a, side, wheel, light }, i) => {
    const v = position(index, side, p);
    a.position.set(v.x, v.y, v.z);
    a.rotation.y = v.yaw;
    if (bars[i]) bars[i]!.position.y = v.y - 0.21;
    if (!frozen && active[i]) elapsed[i]! += dt;
    wheel.rotation.y = motion ? elapsed[i]! * (i ? 2 : -1.4) : 0;
    light.material = active[i] ? ivory : red;
  });
  const angle = index === 3 ? p * Math.PI : 0,
    tilt = overhead ? 1.56 : 0.615;
  const dist = Math.max(10.92, 12.96 / cam.aspect);
  cam.position.set(
    dist * Math.cos(tilt) * Math.sin(angle),
    dist * Math.sin(tilt) + 0.12,
    dist * Math.cos(tilt) * Math.cos(angle),
  );
  cam.lookAt(0, 0.12, 0);
  sun.position.set(-3, 6, 3);
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
