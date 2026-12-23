import {
  T,
  group,
  join,
  box,
  cyl,
  ring,
  ball,
  iron,
  ink,
  nickel,
  brass,
  copper,
  gold,
  teal,
  glow,
  ivory,
  wine,
  oak,
  PI,
  sin,
  cos,
  cable,
  shade,
  paint,
  place,
  glowDot,
} from '../works/metal.ts';
import { ease } from '../works/motion.ts';
import type { Model } from '../elbow/face.ts';
import { Flyer, pillow, pivot, ropeLength, limit } from './life.ts';

// The touchable bits sit on the apron, clear of the carousel.
export function extras(g: T.Scene, model: Model, s: Flyer) {
  const rig = group(g, ...pivot),
    beam = group(g, ...pivot);
  box(beam, oak, 0, 0.11, -2.36, 0.41, 0.42, 5.42);
  for (const side of [-1, 1]) {
    box(beam, brass, 0, 0.13, side * 0.24, 0.48, 0.51, 0.093);
    cyl(rig, brass, side * 0.49, 0, 0, 0.153, 0.16).rotation.z = PI / 2;
    cyl(rig, '#b97d4a', side * 0.49, -ropeLength * 0.5, 0, 0.042, ropeLength);
    cyl(rig, wine, side * 0.49, -ropeLength + 0.28, 0, 0.085, 0.67);
    for (let i = 0; i < 4; i++) cyl(rig, gold, side * 0.49, -ropeLength + 0.14 * i, 0, 0.092, 0.05);
  }
  cyl(rig, oak, 0, -ropeLength, 0, 0.088, 1.49).rotation.z = PI / 2;
  for (const side of [-1, 1]) ball(rig, brass, side * 0.74, -ropeLength, 0, 0.12);
  join(beam);
  join(rig);

  const bed = group(g, pillow[0], 0, pillow[2]),
    cloth = paint('#166767', 0, 1),
    russet = paint('#b94226', 0, 1),
    honey = paint('#db8d37', 0, 1);
  function quilt(x: number, y: number, z: number, w: number, d: number, r: number, color: T.Material) {
    const p = group(bed, x, y, z);
    p.rotation.set(r * 0.26, r * 0.3, r);
    box(p, color, 0, 0, 0, w, 0.61, d, 0.293);
    // Piped seam, cross ties and tuft buttons
    box(p, '#e7b26a', 0, 0.019, 0, w + 0.016, 0.051, d + 0.016, 0.025);
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) ball(p, honey, j * w * 0.283, 0.294, i * d * 0.254, 0.054);
  }
  quilt(0, 0.32, 0, 4.66, 2.94, -0.019, cloth);
  quilt(0.06, 0.86, 0.19, 4.15, 2.42, 0.04, russet);
  quilt(1.55, 1.49, -0.2, 1.74, 1.81, 0.51, honey);
  quilt(-1.45, 1.32, 0.08, 1.64, 1.74, -0.33, honey);
  quilt(-0.14, 1.31, 1.04, 2.46, 1.09, -0.09, cloth);
  join(bed);
  shade(g, pillow[0], 0.038, pillow[2], 5.44, 3.5);
  const bits = Array.from({ length: 14 }, (_, i) => {
    const tuft = ball(g, i % 3 ? ivory : honey, 0, 0, 0, 0.078);
    tuft.scale.set(1.7, 0.61, 0.78);
    const screw = cyl(g, i % 2 ? copper : gold, 0, 0, 0, 0.052, 0.137);
    return { tuft, screw };
  });
  // Flight test no. 1. Sliding copper pushrods, paired burner cans and a repair band.
  const pack = group(model.body),
    tank = group(pack);
  box(tank, iron, 0, 0, 0, 1.12, 1, 0.43, 0.117);
  box(tank, teal, 0, 0.05, -0.208, 1.04, 0.71, 0.17, 0.075);
  for (let i = -1; i <= 1; i++) box(tank, brass, 0, i * 0.17, -0.31, 0.69, 0.064, 0.06);
  join(tank);
  const jets = [-1, 1].map((side) => {
    const boom = group(pack),
      housing = group(boom);
    for (const y of [-0.19, 0.18]) cyl(housing, copper, -side * 0.49, y, 0, 0.068, 1.11).rotation.z = PI / 2;
    cyl(housing, brass, 0, 0, 0, 0.264, 0.81);
    cyl(housing, wine, 0, 0.14, 0, 0.286, 0.26);
    ball(housing, teal, 0, 0.389, 0, 0.246);
    cyl(housing, iron, 0, -0.51, 0, 0.32, 0.36, 0.21);
    for (const y of [-0.66, -0.37, -0.27, 0.01, 0.27, 0.41]) ring(housing, gold, 0, y, 0, 0.27, 0.035);
    cable(housing, copper, 0.041, [
      [0, 0.49, 0],
      [-0.18 * side, 0.63, 0.06],
      [-0.53 * side, 0.52, 0.19],
      [-0.64 * side, 0.17, 0.19],
    ]);
    for (let i = -1; i <= 1; i++) box(housing, ink, i * 0.105, 0.145, 0.27, 0.051, 0.15, 0.048);
    join(housing);
    const patch = group(boom);
    cyl(patch, nickel, 0, -0.138, 0, 0.29, 0.164);
    box(patch, teal, 0, -0.14, 0.27, 0.22, 0.16, 0.083);
    for (let i = -1; i <= 1; i += 2) ball(patch, gold, i * 0.059, -0.136, 0.32, 0.031);
    join(patch);
    const fire = group(boom, 0, -0.68, 0);
    cyl(fire, new T.MeshBasicMaterial({ color: '#ff8a29' }), 0, -0.66, 0, 0.014, 1.32, 0.243);
    cyl(fire, glow, 0, -0.39, 0.059, 0.032, 0.821, 0.224);
    glowDot(fire, 0, -0.39, 0.18, 1.93);
    return { boom, fire, patch, side };
  });
  // The portrait uses Blender axes. Lenses stay above his pupils to let him act.
  const specs = group(model.head);
  const glass = paint('#204759', 0.37, 0.18);
  for (const side of [-1, 1]) {
    const lens = group(specs, side * 0.442, 0, 0);
    lens.rotation.z = side * 0.24;
    cyl(lens, ink, 0, 0, 0, 0.392, 0.181);
    ring(lens, brass, 0, -0.11, 0, 0.344, 0.064);
    cyl(lens, glass, 0, -0.107, 0, 0.324, 0.046);
    box(lens, ivory, -0.093, -0.146, 0.105, 0.171, 0.023, 0.037).rotation.y = -0.64;
    ball(lens, gold, 0.381 * side, 0, 0, 0.075);
    box(lens, '#66331e', side * 0.614, 0.278, 0, 0.61, 0.103, 0.259).rotation.z = side * 0.799;
  }
  box(specs, brass, 0, -0.014, 0, 0.46, 0.105, 0.146);
  join(specs);
  const light = place(g, new T.PointLight(0xffab3e, 0, 4), 0, 0, 0);
  const shadeFloor = shade(g, 0, 0, 0, 2.97, 1.71);
  const follow = place(g, new T.PointLight(0xffe2bd, 3, 5.54), 0, 0, 0);
  // A solid wooden stand-in for the cursor. The real pointer stays free.
  const mouse = group(g),
    shape = new T.Shape();
  shape.moveTo(0, 0);
  for (const [x, y] of [
    [0.21, -0.88],
    [0.39, -0.67],
    [0.61, -1],
    [0.78, -0.89],
    [0.56, -0.56],
    [0.87, -0.52],
    [0, 0],
  ])
    shape.lineTo(x!, y!);
  const arrow = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 0.093, bevelThickness: 0.026, bevelSize: 0.026, bevelSegments: 3 }),
    [ivory, brass],
  );
  mouse.add(arrow);
  const key = ring(mouse, copper, 0.69, -0.99, 0, 0.12, 0.035);
  key.rotation.x = 0;
  const nose = new T.Vector3();
  return () => {
    rig.rotation.z = s.swingAngle;
    const b = s.display,
      t = s.age,
      clock = s.time,
      hit = s.pad;
    const soft = s.impactPlace === 'pillow',
      tin = s.impactPlace === 'bin';
    bed.scale.y = 1 - (soft && hit < 1 ? 0.31 * sin(hit * 16) * Math.exp(-hit * 3) : 0);
    for (const [i, { tuft, screw }] of bits.entries()) {
      const u = hit / (0.57 + (i % 5) * 0.138);
      tuft.visible = soft && u < 1;
      screw.visible = (tin || s.impactPlace === 'desk') && u < 1 && i % 2 === 1;
      if (!screw.visible && !tuft.visible) continue;
      const chip = soft ? tuft : screw;
      const v = (soft ? 2.16 : 1.26) * u;
      chip.position.set(
        s.impactX + v * cos(2.42 * i),
        (soft ? 1.16 : tin ? 7.81 : 7.82) + (soft ? 3.4 : 1.61) * sin(PI * u) * (1 - 0.033 * i),
        s.impactZ + v * sin(2.42 * i),
      );
      chip.rotation.set(i + u * 10, u * 5, u * 17);
      chip.scale.setScalar((1 - ease((u - 0.69) / 0.31)) * (soft ? 1.35 : 1));
      chip.scale.y *= soft ? 0.44 : 1;
    }
    const build = b === 'build',
      jet = b === 'pilot' || b === 'corkscrew',
      show = s.glasses || build;
    pack.visible = show;
    specs.visible = s.glasses;
    specs.position.set(
      0,
      -0.766,
      0.68 +
        (b === 'invite'
          ? 0.51 * (1 - ease((t - 1.78) / 0.34))
          : b === 'held'
            ? 0.35 * (1 - ease(t / 0.34))
            : 0),
    );
    specs.rotation.x = -0.34;
    specs.rotation.y = 0.041 + 0.067 * sin(12 * t) * Number(b === 'nest');
    if (b === 'invite' && t < 1.74) specs.visible = false;
    pack.position.set(0, build ? 0.91 : 1.21, build ? 1.12 : -0.422);
    pack.rotation.y = build ? PI : 0;
    pack.scale.setScalar(build ? 0.8 : 1);
    const spread = jet ? ease(t / 0.29) * (1 - ease((t - (b === 'pilot' ? 1.77 : 2.95)) / 0.33)) : 0;
    jets.forEach(({ side, boom, fire, patch }) => {
      const bad = b === 'corkscrew' && side < 0;
      patch.visible = (s.revision > 1 || (build && !!s.revision && s.built > 1.55)) && side < 0;
      boom.position.x = side * (build ? 0.61 : 0.71 + 0.52 * spread);
      boom.position.y = build ? 0.07 * cos(12 * s.built) : 0;
      boom.rotation.z = side * (0.12 + 0.23 * spread) + (bad ? 0.53 * sin(t * 27) : 0);
      boom.visible = !build || !!s.revision || s.built > (side === 1 ? 0.44 : 1.19);
      fire.visible = jet && spread > 0.13 && (!bad || (t < 0.72 && sin(t * 32) > 0.11));
      fire.scale.y = spread * (1 + 0.21 * sin(clock * 61 + side)) * (b === 'corkscrew' ? 1.57 : 1.02);
    });
    light.intensity = 7 * spread;
    light.position.set(s.at[0], s.at[1] - 0.1, s.at[2] + 0.18);
    shadeFloor.visible = s.at[1] < 4.35 || s.occupied;
    shadeFloor.position.set(s.at[0], 0.032, s.at[2]);
    shadeFloor.scale.setScalar(1 + limit(s.at[1] * 0.14, 0, 1.25));
    follow.position.set(s.at[0] - 1.22, s.at[1] + 2.91, s.at[2] + 2.11);
    mouse.visible = b === 'invite' && t < 2.55;
    if (mouse.visible) {
      model.head.localToWorld(nose.set(0, -1.49, -0.39));
      const u = ease((t - 0.15) / 0.81),
        flick = ease((t - 1.34) / 0.75);
      mouse.position.set(
        nose.x + s.approach * (0.055 + 2.78 * (1 - u) + 2.42 * flick),
        nose.y - 0.04 + 0.54 * (1 - u) + sin(PI * flick) * 1.04 - 0.59 * flick,
        nose.z + 0.085,
      );
      mouse.scale.setScalar(0.81 * u * (1 - ease((t - 1.91) / 0.58)));
      mouse.scale.x *= s.approach;
      mouse.rotation.z = s.approach * (0.17 - 1.73 * flick);
    }
  };
}
