import {
  T,
  stage,
  group,
  patch,
  fetchToy,
  mug,
  room,
  bench,
  box,
  ball,
  cyl,
  ring,
  cog,
  label,
  cable,
  ink,
  brass,
  teal,
  nickel,
  red,
  gold,
  ivory,
  glow,
  mesh,
} from './stage.ts';
import { performer } from './performance.ts';
import { busy, installed, ready, rail, months, running, type Shop } from './shop.ts';
export function workshop() {
  const view = stage(),
    { scene: o, cam, reduced } = view;
  room(o);
  bench(o, 11, 5.1, -0.43, 9);
  for (const x of [-3.17, 3.17]) {
    const a = group(o, x, 0, -1.9);
    bench(a, 3.8, 1.47, 0, 3);
  }
  const model = patch(o, 3, 0, -0.64, -0.93);
  model.userData.action = 'patch';
  const perch = box(o, teal, 1.29, 0.183, -0.82, 0.75, 0.52, 0.72);
  const fetch = fetchToy(o, 2.02, 0.015, 0.35);
  fetch.userData.action = 'fetch';
  const animate = performer(model, fetch);
  mug(o, -1.72, 0.28);
  const button = group(o, -1.87, 0.02, 1.12);
  button.userData.action = 'button';
  box(button, teal, 0, 0.06, 0, 0.56, 0.16, 0.55, 0.045);
  cyl(button, brass, 0, 0.158, 0, 0.24, 0.088);
  cyl(button, ink, 0, 0.21, 0, 0.204, 0.053);
  const cap = cyl(button, red, 0, 0.278, 0, 0.176, 0.125, 0.16);
  label(button, 'DO NOT', 0, 0.087, 0.279, 0.41, 0.104, '#f5c465', '#431c0e', false);
  const driver = group(o, -1.04, 0.066, 0.14);
  driver.userData.action = 'driver';
  cyl(driver, nickel, 0, 0.16, 0, 0.026, 0.37).rotation.x = 0;
  cyl(driver, red, 0, -0.12, 0, 0.066, 0.29, 0.05);
  cyl(driver, brass, 0, 0.02, 0, 0.057, 0.043);
  driver.rotation.set(1.57, 0, 0.67);
  const plate = group(o, -0.68, 0, 0.65);
  plate.userData.action = 'dish';
  cyl(plate, ink, 0, 0.05, 0, 0.432, 0.1);
  cyl(plate, brass, 0, 0.108, 0, 0.407, 0.073, 0.43);
  for (let i = 0; i < 36; i++) {
    const a = group(plate);
    a.rotation.y = (i * Math.PI) / 18;
    box(a, ink, 0, 0.146, 0.38, 0.009, 0.004, i % 3 ? 0.035 : 0.069, 0);
  }
  const swivel = group(plate);
  box(swivel, gold, 0, 0.164, 0, 0.132, 0.046, 0.76);
  cyl(swivel, ink, 0, 0.2, 0, 0.082, 0.048);
  cyl(swivel, brass, 0, 0.226, 0, 0.045, 0.016);
  const dish = group(swivel, 0, 0.215, 0.345);
  cyl(dish, brass, 0, 0, 0, 0.228, 0.062, 0.269);
  cyl(dish, teal, 0, 0.034, 0, 0.246, 0.016);
  ring(dish, gold, 0, 0.052, 0, 0.255, 0.018);
  const clip = group(o);
  clip.userData.action = 'dish';
  cable(clip, gold, 0.023, [
    [-0.07, 0, 0.13],
    [-0.07, 0, -0.09],
    [0, 0, -0.145],
    [0.07, 0, -0.09],
    [0.05, 0, 0.12],
  ]);
  box(clip, '#ff6541', 0, 0.012, 0.085, 0.185, 0.069, 0.089, 0.03);
  const machine = group(o, 1.03, 0, 0.38);
  machine.userData.action = 'bell';
  box(machine, ink, 0, 0.051, 0, 1.27, 0.1, 0.81, 0.04);
  box(machine, teal, 0, 0.134, 0, 1.23, 0.126, 0.77, 0.04);
  label(machine, 'FETCH  /  01', 0, 0.132, 0.392, 0.71, 0.102, '#ddaa57', '#312416', false);
  const shell = group(machine, 0.13, 0.19, 0);
  cyl(shell, ink, 0, 0.028, 0, 0.387, 0.065);
  ring(shell, brass, 0, 0.068, 0, 0.375, 0.021);
  mesh(shell, new T.SphereGeometry(0.352, 56, 32, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 0.117, 0);
  ring(shell, brass, 0, 0.124, 0, 0.351, 0.022);
  cyl(shell, brass, 0, 0.48, 0, 0.078, 0.048);
  ball(shell, ink, 0, 0.51, 0, 0.05);
  const mallet = group(machine, -0.47, 0.203, -0.16);
  cyl(mallet, brass, 0, 0.144, 0, 0.026, 0.29);
  ball(mallet, nickel, 0, 0.31, 0, 0.088);
  const pad = box(mallet, '#b64b35', 0.082, 0.305, 0, 0.085, 0.171, 0.15, 0.04);
  const spring = group(machine, -0.48, 0.2, 0.137);
  spring.userData.action = 'hold';
  cable(
    spring,
    nickel,
    0.016,
    Array.from({ length: 122 }, (_, i) => [Math.sin(i * 0.325) * 0.083, i * 0.0029, Math.cos(i * 0.325) * 0.083]),
  );
  cyl(spring, teal, 0, 0.373, 0, 0.121, 0.057);
  ring(spring, gold, 0, 0.395, 0, 0.105, 0.013);
  const flag = group(machine, 0.477, 0.19, -0.26);
  cyl(flag, brass, 0, 0.34, 0, 0.018, 0.65);
  box(flag, red, 0.035, 0.663, 0, 0.22, 0.17, 0.032);
  label(flag, '✓', 0.035, 0.665, 0.018, 0.145, 0.149, '#c32f19', '#fff3c8', false);
  const lamp = ball(machine, ivory, 0.508, 0.133, 0.378, 0.042);
  const rev = label(machine, 'II', -0.515, 0.125, 0.397, 0.109, 0.107, '#7e2918', '#fff1bc', false);
  const gear = cog(machine, -0.28, 0.217, 0.28, 0.107, 10);
  cable(machine, '#8b2014', 0.016, [
    [-0.24, 0.22, 0.3],
    [-0.51, 0.26, 0.37],
    [-0.67, 0.08, 0.31],
    [-0.68, 0.044, -0.15],
    [-0.48, 0.22, -0.16],
  ]);
  const spare = cable(machine, nickel, 0.014, [
    [-0.53, 0.298, 0.04],
    [-0.55, 0.33, 0.16],
    [-0.5, 0.32, 0.27],
    [-0.41, 0.318, 0.186],
    [-0.47, 0.285, 0.028],
  ]);
  const mat = group(o, 0, 0, 1.82);
  box(mat, '#154742', 0, 0.018, 0, 2.98, 0.036, 1.06, 0.018);
  for (const s of [-1, 1]) box(mat, brass, 0, 0.039, 0.48 * s, 2.88, 0.006, 0.009, 0);
  label(mat, 'P A T C H    /    B E L L    N º  2', 0, 0.042, -0.18, 1.88, 0.17, '#123e39', '#c3ae7a');
  const ledger = group(o, 0, 0, 1.83);
  box(ledger, ink, 0, 0.104, 0, 2.92, 0.153, 1.04, 0.05);
  box(ledger, teal, 0, 0.176, 0, 2.88, 0.099, 1.01, 0.043);
  const cx = (m: number) => (m - 1.5) * 0.362;
  const cz = (rank: number) => (rank - 1) * 0.259 - 0.067;
  const lights = months.map((i) => {
    for (const r of [0, 1, 2]) {
      const c = cyl(ledger, ink, cx(i), 0.228, cz(r), 0.122, 0.025);
      c.userData.action = i === 0 && r === 1 ? 'guard' : 'pull';
      ring(ledger, brass, cx(i), 0.244, cz(r), 0.117, 0.011);
    }
    label(ledger, ['JAN', 'FEB', 'MAR', 'APR'][i]!, cx(i), 0.23, 0.386, 0.253, 0.115);
    return ball(ledger, ivory, cx(i) + 0.135, 0.23, 0.382, 0.035);
  });
  const cover = group(ledger, cx(0), 0.286, cz(1) - 0.119);
  box(cover, red, 0, 0.03, 0.119, 0.272, 0.05, 0.232);
  box(cover, gold, 0, 0.067, 0.183, 0.145, 0.045, 0.044);
  cover.userData.action = 'guard';
  const intake = group(ledger, -1.02, 0.22, 0.04);
  intake.userData.action = 'feed';
  cyl(intake, brass, 0, 0.045, 0, 0.212, 0.09, 0.25);
  cyl(intake, ink, 0, 0.091, 0, 0.205, 0.015);
  label(ledger, 'IN', -1.02, 0.231, 0.392, 0.24, 0.12);
  const guide = ring(ledger, glow, 0, 0.36, 0, 0.255, 0.016);
  const handle = group(ledger, 1.03, 0.26, 0.043);
  handle.userData.action = 'pull';
  cyl(handle, brass, 0, 0.037, 0, 0.218, 0.106);
  cyl(handle, ink, 0, 0.102, 0, 0.184, 0.05);
  box(handle, brass, 0, 0.166, 0.134, 0.076, 0.092, 0.34);
  cyl(handle, red, 0, 0.243, 0.289, 0.076, 0.18, 0.085);
  const lever = group(o, -0.45, 0.2, 0.15);
  lever.userData.action = 'guard';
  box(lever, teal, 0, 0, 0, 0.18, 0.14, 0.23);
  cyl(lever, brass, 0, 0.105, 0, 0.071, 0.095);
  const pin = ball(lever, red, 0, 0.194, 0, 0.073);
  cable(lever, '#78190c', 0.016, [
    [0, -0.09, 0.12],
    [0.36, -0.14, 0.42],
    [0.34, -0.14, 1],
    [-0.09, 0.02, 1.4],
  ]);
  const auto = group(ledger, 1.15, 0.37, -0.32);
  auto.userData.action = 'wind';
  box(auto, '#c45928', 0, 0, 0, 0.49, 0.238, 0.23);
  const camGear = cog(auto, 0, 0.158, 0, 0.169);
  cable(auto, ink, 0.025, [
    [0.21, 0, 0.06],
    [0.39, -0.02, 0.34],
    [0.16, -0.17, 0.53],
    [-0.09, -0.135, 0.47],
  ]);
  label(auto, 'REV C', 0, 0.022, 0.117, 0.397, 0.112, '#ffe3b6', '#3d2a1b', false);
  const coins = rail.map((p) => {
    const a = group(o);
    a.userData.action = p.index === 1 ? 'feed' : 'pull';
    cyl(a, [brass, '#76d1c2', ivory][p.tier]!, 0, 0, 0, 0.098, 0.051);
    ring(a, gold, 0, 0.026, 0, 0.076, 0.007);
    label(a, String(p.index + 1), 0, 0.028, 0, 0.097, 0.095, 'transparent', '#2b2018');
    return a;
  });
  let angle = 0,
    z = 3.9;
  const dst = new T.Vector3();
  // Pointer work is a preview until release. No motion can spend a token or start a run.
  const gesture = { turn: 0, slide: 0 };
  function crankAngle(x: number, y: number) {
    const b = view.canvas.getBoundingClientRect();
    const center = handle.localToWorld(new T.Vector3(0, 0.17, 0)).project(cam);
    return Math.atan2(
      x - b.left - ((1 + center.x) * b.width) / 2,
      (y - b.top - ((1 - center.y) * b.height) / 2) * 1.55,
    );
  }
  function render(s: Shop, dt: number) {
    const r = reduced.matches,
      k = r ? 1 : 1 - Math.exp(-dt * 11),
      t = s.frame / 30;
    const palm = animate(s, dt, r);
    const ledgerUp = s.ledger;
    const distance = Math.max(ledgerUp ? 7.55 : 6.14, (ledgerUp ? 6.55 : 5.92) / cam.aspect);
    const aim = ledgerUp ? 0.39 : 0.84,
      pitch = ledgerUp ? 0.527 : 0.326;
    const target = new T.Vector3(0, aim, ledgerUp ? 0.87 : 0.32);
    const pos = new T.Vector3(0, aim + Math.sin(pitch) * distance, target.z + distance * Math.cos(pitch));
    if (!cam.userData.init) {
      cam.userData.init = true;
      cam.position.copy(pos);
      cam.userData.focus = target.clone();
    }
    cam.position.lerp(pos, r ? 1 : k * 0.75);
    cam.lookAt(cam.userData.focus.lerp(target, r ? 1 : k * 0.75));
    angle +=
      (((installed(s) ? s.payment === 'tray' || s.payment === 'patch' : s.clip === 'offered' || s.clip === 'paw')
        ? Math.PI
        : 0) -
        angle) *
      (r ? 1 : 1 - Math.exp(-dt * 6));
    swivel.rotation.y = angle + (r ? 0 : gesture.slide);
    const narrow = cam.aspect < 0.93;
    fetch.position.set(s.asleep ? (narrow ? 1.26 : 2.03) : 8, narrow ? 0.45 : 0.015, narrow ? -0.82 : 0.35);
    perch.visible = narrow;
    fetch.scale.setScalar(narrow ? 0.54 : 0.72);
    const toolSide = s.driver === 'left' ? -1 : 1;
    const tuning = s.act === 'tune' && s.age > 13 && s.age < 79 && !busy(s);
    const tx = tuning ? (toolSide > 0 ? 0.87 : -0.75) : toolSide * 1.062;
    driver.position.x += (tx - driver.position.x) * k;
    driver.position.z += ((toolSide < 0 ? 0.069 : -0.15) - driver.position.z) * k;
    driver.position.y += ((tuning ? 0.26 : 0.066) - driver.position.y) * k;
    driver.rotation.x += ((tuning ? 3.02 : 1.57) - driver.rotation.x) * k;
    driver.rotation.z += ((tuning ? (r ? 0.1 : 0.13 * Math.sin(t * 9)) : 0.67) - driver.rotation.z) * k;
    const hit = s.frame - s.strikeAt;
    spring.scale.y = s.held ? 0.55 : installed(s) ? 0.74 : 0.88 + (r ? 0 : 0.12 * Math.sin(t * 5));
    rev.visible = s.revision > 1;
    pad.visible = s.mute;
    spare.visible = s.wire;
    mallet.rotation.z = -0.14 - 0.47 * (hit < 10 ? Math.sin((Math.PI * hit) / 10) : 0);
    lamp.material = s.flag ? glow : ink;
    flag.scale.y += ((s.flag ? 1 : 0.29) - flag.scale.y) * k;
    gear.rotation.y = r ? 0 : -s.strikes * 1.4 - 0.15 * Math.sin(4 * t);
    cap.position.y = s.frame - s.buttonAt < 10 ? 0.212 : 0.278;
    const p = dish.localToWorld(new T.Vector3(0, 0.084, 0));
    if (s.clip === 'paw') p.copy(palm).add(new T.Vector3(0, 0, 0.112));
    if (s.clip === 'fitted') p.set(0.55, 0.512, 0.518);
    if (installed(s) && s.wire) p.set(-1.32, 0.05, 0.79);
    clip.visible = true;
    if (clip.visible) clip.position.lerp(p, k);
    clip.userData.action = ready(s) ? (s.wire ? '' : 'clip') : 'dish';
    z += ((ledgerUp ? 1.83 : 4.85) - z) * k;
    ledger.position.z = z;
    ledger.visible = ledgerUp || z < 4.68;
    mat.visible = !ledgerUp;
    lever.visible = ledgerUp;
    pin.position.y = s.open ? 0.14 : 0.21;
    guide.visible = s.mode === 'lesson' && !running(s) && s.phase !== 'inspect';
    guide.position.x = s.payment !== 'rail' ? -1.02 : !s.open ? cx(0) : 1.03;
    guide.position.y = 0.396 + (r ? 0 : 0.027 * Math.sin(t * 5));
    cover.rotation.x += ((s.open ? 1.54 : 0) - cover.rotation.x) * k;
    const crank = running(s) ? Math.min((s.frame - s.leverAt) / 140, 1) : 0;
    handle.position.x = 1.03;
    const favor = s.helped > 0 && s.payment !== 'rail';
    handle.rotation.y += ((favor ? -0.66 : 0) + (r ? 0 : gesture.turn) - handle.rotation.y) * k;
    if (running(s)) handle.rotation.y = r ? 0 : (crank > 0.5 ? crank - 1 : crank) * 2 * Math.PI;
    camGear.rotation.y = -handle.rotation.y * 3;
    auto.visible = s.clamp;
    auto.userData.action = busy(s) ? 'clamp' : 'wind';
    lights.forEach((l, i) => (l.material = s.belief.checked === null ? ink : s.wrong.includes(i) ? red : glow));
    coins.forEach((coin, i) => {
      const c = s.cups[i]!.place;
      coin.visible =
        ledger.visible || (i === 1 && (s.act === 'return' || s.payment === 'visitor' || s.payment === 'tray'));
      if (!coin.visible) {
        coin.position.copy(palm);
        return;
      }
      if (i === 1 && s.act === 'return' && s.age < 13) dst.copy(palm);
      else if (c?.at === 'cup') dst.set(cx(c.month), 0.275, z + cz(c.rank));
      else if (!c) dst.copy(dish.localToWorld(new T.Vector3(0, 0.087, 0)));
      else dst.set(-1.02, 0.36 + i * 0.029, z + 0.04);
      coin.position.lerp(dst, k);
    });
    view.renderer.render(o, cam);
  }
  return { ...view, render, gesture, crankAngle };
}
