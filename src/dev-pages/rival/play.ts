import { T, ball, box, group, brass, teal, ink, gold, red, cyl, cable, ring, label } from '../hold/stage.ts';
import { smooth, mix, clamp, Run } from './run.ts';
import { helix, shade, join } from './room.ts';
import { acting, loftPose } from './acting.ts';
import type { view } from './view.ts';
import type { Acting } from './actor.ts';
export type View = Awaited<ReturnType<typeof view>>;
const { sin, PI, cos } = Math;
function fixture(v: View) {
  const { kit: k, patch } = v;
  const h = k.deck,
    rail = group(k.stage, 0, h, 0);
  // A spring-powered thrower bolted on from below, plus a trip line to the lever.
  const base = group(rail, 3.44, -0.18, 1.499);
  box(base, teal, 0, 0, 0, 1.623, 0.351, 0.165);
  label(base, 'MK  III', 0, 0.004, 0.091, 0.711, 0.191, '#18362f', '#ffc66d', false);
  for (const s of [-1, 1]) {
    cyl(base, brass, s * 0.751, -0.441, 0, 0.044, 0.949);
    ball(base, gold, s * 0.696, 0, 0.121, 0.058);
    cable(base, brass, 0.037, [
      [s * 0.751, -0.865, 0],
      [s * 0.631, -1.012, 0],
      [s * 0.2, -1.012, 0],
      [0, -0.915, 0],
    ]);
  }
  const piston = helix(base, 0.171, 0.767, 5);
  piston.position.set(0, -0.54, -0.231);
  const clampArm = group(k.stage, 0.1, h, 0.65);
  for (const s of [-1, 1]) {
    box(clampArm, brass, 0, 0, s * 0.355, 0.49, 0.112, 0.107);
    ball(clampArm, teal, 0.169, 0.088, s * 0.355, 0.104);
    ball(clampArm, teal, -0.169, 0.088, s * 0.355, 0.104);
  }
  const handle = group(clampArm, 0, 0.019, 0.608);
  box(handle, brass, 0, 0, 0, 0.061, 0.067, 0.511);
  cyl(handle, teal, 0, 0.047, 0.275, 0.124, 0.102);
  ring(handle, gold, 0, 0.103, 0.275, 0.113, 0.017);
  const cart = group(k.stage);
  box(cart, teal, 0, 0, 0, 1.42, 0.129, 0.851);
  for (const x of [-0.52, 0.52])
    for (const z of [-0.38, 0.38]) {
      ball(cart, ink, x, -0.116, z, 0.146);
      ball(cart, brass, x, -0.116, z + 0.081, 0.082);
    }
  const card = group(k.stage, 1.53, 0.635, v.variant === 'loft' ? 2.49 : 1.46);
  box(card, ink, 0, 0, 0, 1.48, 0.683, 0.077);
  label(card, 'RETURNS', 0, 0.19, 0.041, 0.974, 0.216, '#102325', '#f5bb68', false);
  const coil = helix(k.stage, 0.124, 0.412, 4);
  const pointer = group(k.stage);
  box(pointer, gold, 0, 0, 0, 0.415, 0.059, 0.181);
  cyl(pointer, brass, 0, 0.061, 0, 0.072, 0.109);
  ball(pointer, red, 0.198, 0.065, 0, 0.077);
  // A second, pocket-size wren is his half of the duet.
  const chick = patch.bird.clone(true);
  k.stage.add(chick);
  chick.scale.setScalar(0.562);
  for (const a of chick.children[0]!.children)
    if (a instanceof T.Mesh && a.material.roughness === 0.24) {
      a.material = a.material.clone();
      a.material.vertexColors = false;
      a.material.color.set('#dc6c29');
    }
  const shadow = shade(k.stage, -1, h + 0.006, 0.69, 1.21, 0.53);
  const cartShadow = shade(k.stage, 0, 0, 0, 2.45, 1.58);
  for (const g of [cart, clampArm, card, pointer]) join(g);
  return { base, piston, clampArm, cart, card, coil, pointer, chick, shadow, cartShadow };
}
export function play(v: View) {
  const { kit: k, patch, frame } = v,
    h = k.deck;
  const loft = v.variant === 'loft';
  const { base, piston, clampArm, cart, card, coil, pointer, chick, shadow, cartShadow } = fixture(v);
  const { bird, body, tool } = patch;
  const hip = v.patch.body;
  // The film head is wider than the prop. Mask the submerged half at the inside of the rim.
  v.renderer.localClippingEnabled = true;
  const rim = new T.Plane(new T.Vector3(0, 1, 0), 10);
  const clipped = new Map<T.Material, T.Material>();
  body.traverse((m) => {
    if (!(m instanceof T.Mesh || m instanceof T.LineSegments)) return;
    const mat = m.material;
    if (!clipped.has(mat)) {
      const copy = mat.clone();
      copy.onBeforeCompile = mat.onBeforeCompile;
      copy.customProgramCacheKey = mat.customProgramCacheKey;
      copy.clippingPlanes = [rim];
      copy.clipShadows = true;
      clipped.set(mat, copy);
    }
    m.material = clipped.get(mat)!;
  });
  const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const paw = (p: Acting, id: number) => hip.localToWorld(new T.Vector3(...p.paws[id]!));
  let zoom = 0,
    focus = point(0, 2.19, 0);
  function show(r: Run, dt: number, close: boolean, reduce: boolean) {
    const t = r.time,
      f = r.tripTime,
      b = r.back,
      age = r.since,
      p = acting(r);
    if (loft) {
      loftPose(p, r);
      const climbing = smooth((f - 1.86) / 0.9) * (1 - smooth((f - 5.33) / 0.76));
      k.hinge.rotation.x = mix(1.54, -0.194, climbing);
    }
    const d = t - r.lever;
    const start = r.bird === 'bench' && f < 1.47;
    const beginBuild = r.building ? smooth((b - 5.5) / 1.75) : 0;
    const ready = r.rig || r.building;
    const listening = f >= 8.25 && b === 0;
    const lost = r.bird === 'tray' || r.bird === 'carried';
    const saved = r.result === 'saved';
    patch.pose(p, t, dt);
    // A headfirst plunge about the hips, then a turn hidden just inside the tin.
    if (f >= 5.37 && f < 7.26) {
      const flip = smooth((f - 5.37) / 0.51);
      body.rotation.x = PI * flip;
      body.position.y -= 0.66 * flip * smooth((f - 6.95) / 0.31);
    }
    if (b > 0) body.rotation.x = 0;
    const inCan = f >= 5.716 && b < 0.62;
    rim.constant = inCan ? -(k.tinY + 1.41) : 10;
    if (inCan && f >= 7.26) body.position.y = Math.max(body.position.y, -1.62);
    body.updateMatrixWorld();
    k.feet.visible = !inCan && (p.y <= 0.08 || (loft && Math.abs(p.y - 1.86) < 0.012));
    const wing =
      r.bird === 'held' ||
      r.bird === 'fall' ||
      r.bird === 'return' ||
      r.bird === 'rolling' ||
      r.bird === 'caught' ||
      b > 5.38;
    const chirp = clamp(1 - Math.abs(f - 1.48) * 2.7);
    patch.flutter(
      0.075 + Math.max(chirp, Number(wing)) * (0.44 - 0.44 * cos(t * 24)),
      0.1 - 0.31 * chirp - 0.107 * sin(t * 4),
    );
    bird.position.set(r.x, h + 0.462, 0.65);
    bird.rotation.set(0, 0, 0);
    bird.scale.setScalar(1);
    if (r.bird === 'rolling') {
      bird.position.y += 0.034 * Math.abs(sin(10 * t));
      bird.rotation.z = 0.062 * sin(10 * t);
    } else if (r.bird === 'held') {
      bird.position.y += 0.437 + 0.098 * sin(6 * t);
      bird.rotation.z = 0.137 * sin(6 * t);
    } else if (r.bird === 'gate' || r.bird === 'braked') {
      bird.rotation.z = -0.314 * Math.exp(-5 * age) * sin(21 * age);
      if (b > 0) bird.position.x = mix(r.x, 0.04, smooth((b - 2.46) / 1.82));
    } else if (r.bird === 'fall') {
      const u = clamp(age / 0.42);
      bird.position.set(mix(r.bypass ? 3.43 : 2.99, 3.43, u), h + 0.462 - u * u * 1.092, 0.65);
      bird.rotation.z = -u * PI * 0.51;
    } else if (r.bird === 'caught') {
      const u = smooth(age / 0.39);
      bird.position.set(3.43, h - 0.621 + u * 1.158 + 0.07 * sin(age * 16) * Math.exp(-age), 0.65);
      bird.rotation.z = -(1 - u) * PI * 0.51 + 0.074 * sin(age * 8);
    } else if (r.bird === 'return') {
      // Patch has aimed the return at the visitor. The orthographic lens needs
      // explicit foreshortening as the wren approaches the glass.
      const u = clamp(age / 1.63),
        kick = sin(PI * u) ** 4;
      bird.position.set(mix(3.43, 0.04, u) - 0.514 * kick, h + 0.466 + 2.34 * 4 * u * (1 - u), 0.65);
      bird.rotation.z = 2 * PI * smooth(u);
      if (!reduce) {
        bird.position.z += 3.19 * kick;
        bird.scale.setScalar(1 + 2.39 * kick);
        bird.rotation.y = -1.27 * kick;
        bird.rotation.z = 2 * PI * smooth(u) * (1 - kick);
        bird.rotation.x = -0.22 * kick;
      }
    }
    if (lost) {
      const u = smooth((r.after - 0.39) / 0.691);
      cart.position.set(1.48, 0.254, mix(loft ? 1.09 : 0.474, loft ? 3.94 : 2.66, u));
      cartShadow.position.set(1.48, 0.021, cart.position.z);
      bird.position.copy(cart.position).add(point(0, 0.499, 0));
      if (r.bird === 'carried') {
        const caught = point(0, 1.09, 1.064);
        body.localToWorld(caught);
        const lift = r.cocked ? smooth((b - 2.12) / 1.14) : smooth(age / 0.368);
        bird.position.lerp(caught, lift);
        if (r.cocked) {
          bird.position.y += 2.46 * sin(lift * PI);
          bird.rotation.z = lift * PI * 2;
        }

        bird.position.lerp(point(0.04, h + 0.46, 0.65), smooth((b - 4.41) / 0.45));
      }
    }
    if (r.bird === 'concert' && saved) {
      bird.position.y += Math.max(0, sin((b - 5.47) * 8)) * 0.212;
      bird.rotation.z = 0.134 * sin(b * 8);
    }
    const gift = r.helps > 0 || (saved && b > 5.31);
    chick.visible = gift;
    shadow.visible = gift;
    const reveal = r.helps > 0 ? 1 : smooth((b - 5.31) / 0.571);
    chick.position.set(-1.091, h + 0.279 + (1 - reveal) * 0.15 + Math.max(0, sin(8 * t)) * 0.139, 0.719);
    chick.scale.setScalar(reveal * 0.56);
    chick.rotation.y = 0.26 + 0.27 * sin(4 * t);
    chick.rotation.z = 0.13 * sin(8 * t);
    if (gift && r.bird === 'held') chick.rotation.z = 0.72;
    if (gift && r.helps > 0) {
      const follow = smooth((f - 1.4) / 0.6) * (1 - smooth((f - 3.4) / 0.9));
      chick.position.x += 0.25 * follow;
      if (r.bird === 'rolling' || r.bird === 'held') chick.position.x += 0.68 * smooth(r.x / 1.6);
      shadow.position.x = chick.position.x;
    }
    k.wheelShade.visible = !lost && r.bird !== 'fall' && r.bird !== 'caught';
    k.wheelShade.material.opacity = Math.max(0.16, 0.9 - (bird.position.y - h - 0.46) * 0.91);
    cart.visible = cartShadow.visible = lost;
    card.position.y = 0.635 + (lost ? 1.04 * smooth(r.after / 0.43) : 0);
    card.scale.y = lost ? 1 - 0.63 * smooth(r.after / 0.43) : 1;
    k.lever.rotation.z =
      0.19 + 0.11 * Math.max(0, sin(t * 2.3)) ** 8 - 0.967 * Math.exp(-3.84 * d) * sin(d * 12.36);
    k.wheel.rotation.y = t * 0.36 + r.spin * 0.157;
    k.pinion.rotation.y = -k.wheel.rotation.y * 2.52;
    base.visible = ready;
    base.scale.y = Math.max(0.008, r.rig ? 1 : beginBuild);
    const engaged = r.bird === 'caught' || r.bird === 'return';
    piston.scale.y = engaged ? 0.38 : 1;
    cart.rotation.x = r.cocked ? -0.29 * Math.exp(-2.41 * age) * sin(age * 18) : 0;
    k.catcher.visible = ready;
    k.catcher.position.y =
      h - 0.795 + (r.rig ? 1 : beginBuild) * 0.218 + (engaged ? 0.561 * smooth(age / 0.35) : 0);
    k.catcher.position.z = 0.65;
    if (r.bypass) k.catcher.position.y -= 0.35;
    k.gate.visible = r.guard || (r.lost && r.losses === 0 && b > 5);
    k.gate.scale.y = r.guard ? 1 : smooth((b - 5) / 0.5);
    k.gate.rotation.z = r.bird === 'gate' ? -0.38 * Math.exp(-age * 4) * sin(age * 21) : 0;
    clampArm.visible = r.bird === 'braked' || r.bird === 'gate';
    clampArm.position.x = bird.position.x;
    clampArm.scale.y = 1 + 0.86 * Math.exp(-8 * age);
    if (loft && bird.position.y > h) bird.position.y += 0.038;
    pointer.visible = !lost && r.bird !== 'fall';
    pointer.position.copy(bird.position).add(point(-0.221, 0.36, 0));
    pointer.rotation.y = start ? f * 10 : r.spin;
    coil.visible = (f > 7.26 && b < 5.48) || r.building;
    coil.position.copy(paw(p, 1)).add(point(0.039, 0.111, 0.045));
    if (f > 7.7 && b === 0) coil.position.y = Math.max(1.655 + k.tinY, coil.position.y);
    if (b > 4.56) coil.position.lerp(point(0.04, h + 0.695, 0.65), smooth((b - 4.56) / 0.87));
    if (r.lost && b > 0 && b < 4.45)
      coil.position.copy(patch.head.getWorldPosition(point(0, 0, 0))).add(point(0.31, 0.568, 0));
    coil.rotation.set(0.27 + sin(t * 7) * 0.16, 0.25, 0.58 * sin(t * 3.4));
    tool.visible = start || r.building;
    if (tool.visible) {
      tool.position.copy(paw(p, 0));
      const goal = r.building ? point(1.12, 1.96, 0.55) : pointer.position;
      const line = tool.position.clone().sub(goal);
      tool.scale.set(0.564, 0.564, Math.max(0.386, line.length() / 1.023));
      tool.quaternion.setFromUnitVectors(point(0, 0, 1), line.normalize());
      tool.rotateZ(sin(t * 11));
    }
    // Wider for parallel action. A short push toward the tin only after the landing.
    const narrow = v.canvas.clientWidth / v.canvas.clientHeight < 0.88;
    const reaction = listening && r.result !== null && r.after > 0.37 && !r.cocked;
    const want = close ? 1 : reaction && !reduce && !narrow ? 0.55 : 0;
    const response = reduce ? 1 : 1 - Math.exp(-dt * 5.7);
    zoom = mix(zoom, want, response);
    const face = patch.head.getWorldPosition(new T.Vector3());
    if (inCan && f < 8) face.set(k.tinX, k.tinY + 1.72, k.tinZ);
    if (loft && f > 5.15 && f < 6.21) face.y = Math.min(face.y, 6.47);
    const aim = point(loft ? -0.31 : 0, loft ? 3.275 : 2.24, 0.16).lerp(face, zoom);
    if (loft && !reduce && !close) aim.y += 0.74 * smooth((f - 4.05) / 1.08) * (1 - smooth((b - 0.32) / 1.11));
    focus.lerp(aim, reduce ? 1 : 1 - Math.exp(-dt * 8.2));
    const size = mix(loft ? 13.76 : narrow ? 11.89 : 12.39, 3.98, zoom);
    frame(
      focus.x,
      focus.y,
      focus.z,
      size,
      mix(loft ? 8.93 : 6.68, 3.18, zoom),
      mix(loft ? 0.249 : 0.108, 0.038, zoom),
      mix(loft ? 0.308 : 0.226, 0.088, zoom),
      narrow && !close ? face : undefined,
    );
  }
  return { show, targets: [bird, k.lever, k.gate, k.catcher, cart, chick, patch.head, coil] };
}
