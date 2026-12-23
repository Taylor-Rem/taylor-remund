import { T, group, box, ball, brass, paint, ivory, place, cable } from '../hold/stage.ts';
import { idle } from './actor.ts';
import { join } from './room.ts';
import type { View } from './play.ts';

// A removable 5.6 by 3.65 terrain model to test the size and sight lines of a future project.
export function table({ kit, patch, frame }: View, empty: boolean) {
  const { stage, skid, deck } = kit;
  const board = group(stage, -0.67, deck + 0.056, 0.158);
  const pieces = group(board);
  skid.visible =
    kit.wheelShade.visible =
    kit.catcher.visible =
    kit.gate.visible =
    patch.bird.visible =
    patch.tool.visible =
      false;
  kit.hinge.rotation.x = 1.54;
  box(pieces, '#623724', 0, 0.072, 0, 5.6, 0.144, 3.65, 0.045);
  box(pieces, '#949454', 0, 0.151, 0, 5.47, 0.053, 3.523);
  for (const s of [-1, 1]) {
    box(pieces, brass, 2.76 * s, 0.143, 0, 0.052, 0.041, 3.54);
    box(pieces, brass, 0, 0.143, 1.79 * s, 5.537, 0.044, 0.05);
  }
  const spruce = [paint('#274f3d'), paint('#466139')],
    lake = paint('#4d98a9');
  const cone = new T.ConeGeometry(0.109, 0.322, 7);
  const stream: number[][] = [];
  for (let i = 0; i <= 15; i++) {
    const z = (i * 3.24) / 15 - 1.62;
    stream.push([Math.sin(z * 2.5) * 0.47, 0.131, z]);
  }
  cable(pieces, lake, 0.129, stream);
  let seed = 833;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of [-1, 1]) {
    for (const [x, z] of [
      [1.88, -1.03],
      [1.31, -1.22],
      [2.226, 0.754],
    ] as const) {
      const hill = ball(pieces, '#677842', x * s, 0.161, z * s, 1);
      hill.scale.set(0.529, 0.219, 0.514);
      for (let i = 0; i < 10; i++) {
        const a = i * 2.399,
          r = 0.455 * random();
        const tree = place(
          pieces,
          new T.Mesh(cone, spruce[i % 2]),
          s * x + r * Math.cos(a),
          0.49 - 0.25 * r * r,
          s * z + r * Math.sin(a),
        );
        tree.scale.y = 0.65 + 0.69 * random();
        tree.castShadow = true;
      }
    }
    for (let i = 0; i < 2; i++) {
      const x = (2.177 - i * 0.351) * s;
      box(pieces, ivory, x, 0.341, 0.028, 0.283, 0.323, 0.34);
      box(pieces, '#9d452e', x, 0.517, 0.028, 0.223, 0.223, 0.393).rotation.z = Math.PI / 4;
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (1.02 + j * 0.147),
        z = s * (0.33 - j * 0.276);
      box(pieces, s > 0 ? '#aa3d1c' : '#29445d', x, 0.252, z, 0.114, 0.151, 0.198);
      ball(pieces, brass, x, 0.335, z, 0.044);
    }
    box(pieces, ivory, s * 1.014, 0.521, -0.75 * s, 0.027, 0.693, 0.027);
    box(pieces, s > 0 ? '#cb3c1b' : '#203a63', s * 1.116, 0.782, -0.75 * s, 0.217, 0.147, 0.026);
  }
  for (let i = -4; i <= 4; i++) box(pieces, '#794722', i * 0.086, 0.287, 0, 0.08, 0.065, 0.274);
  join(pieces);

  const p = idle();
  p.x = -0.37;
  p.y = 1.06;
  p.z = -2.694;
  p.pitch = 0.159;
  p.mood = 'focus';
  patch.pose(p, 1, 1);
  kit.feet.visible = false;
  const ui = document.getElementById('ui')!;
  ui.innerHTML =
    '<header><div><small>Loft · Worktop study</small><h1>Room to build</h1></div><nav><a href="./">Play</a></nav></header><footer><p id="message"><span></span></p><div class="row"><button id="load"></button><button id="angle">See the loft</button></div></footer>';
  let wide = false;
  const draw = () => {
    pieces.visible = !empty;
    document.getElementById('load')!.textContent = empty ? 'Fit the battlefield' : 'Clear the table';
    document.getElementById('angle')!.textContent = wide ? 'Look down' : 'See the loft';
    document.querySelector('#message span')!.textContent = empty
      ? 'Clear slab · 6.6 × 4.8'
      : 'Terrain model · 5.6 × 3.65';
    if (wide) frame(-0.31, 3.23, 0.16, 13.76, 8.93, 0.249, 0.308);
    else frame(-0.72, 2.14, 0.09, 8.63, 6.433, 0.29, 0.851);
  };
  document.getElementById('load')!.onclick = () => {
    empty = !empty;
    draw();
  };
  document.getElementById('angle')!.onclick = () => {
    wide = !wide;
    draw();
  };
  new ResizeObserver(draw).observe(document.querySelector('canvas')!);
  draw();
}
