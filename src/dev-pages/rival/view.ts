import * as T from 'three';
import { actor, idle } from './actor.ts';
import { room, type SetName } from './room.ts';
export async function view(variant: SetName) {
  const canvas = document.querySelector('canvas')!;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6, 6, 3, -3, 0.1, 60);
  const kit = room(scene, variant),
    patch = await actor();
  kit.stage.add(patch.body, patch.bird, patch.hatch, patch.tool);
  patch.hatch.position.set(3.44, kit.deck + 0.07, -0.103);
  patch.hatch.scale.setScalar(0.745);
  patch.hatch.rotation.x = -0.335;
  const a = variant === 'steps',
    b = variant === 'elbow';
  const portrait = new T.OrthographicCamera(-2, 2, 2, -2, 0.05, 54);
  renderer.info.autoReset = false;
  renderer.shadowMap.autoUpdate = false;
  function frame(
    cx = 0,
    cy = a ? 2.22 : b ? 2.07 : 3.132,
    cz = b ? 1.32 : 0,
    width = a ? 12.54 : b ? 14.48 : 12.54,
    height = a ? 6.56 : b ? 8.7 : 8.08,
    az = a ? 0.131 : b ? -0.627 : 0.43,
    pitch = a ? 0.235 : b ? 0.54 : 0.269,
    inset?: T.Vector3,
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const viewHeight = inset ? Math.floor(h * 0.472) : h;
    const half = Math.max(width * 0.5, (height * w) / (2 * viewHeight));
    cam.left = -half;
    cam.right = half;
    cam.top = (half * viewHeight) / w;
    cam.bottom = -cam.top;
    cam.position.set(
      cx + 18 * Math.sin(az) * Math.cos(pitch),
      cy + 18 * Math.sin(pitch),
      cz + 18 * Math.cos(az) * Math.cos(pitch),
    );
    cam.lookAt(cx, cy, cz);
    cam.updateProjectionMatrix();
    kit.wheelShade.position.x = patch.bird.position.x;
    kit.wheelShade.position.z = patch.bird.position.z;
    kit.feet.position.copy(patch.body.position);
    kit.feet.position.y += 0.018;
    renderer.info.reset();
    renderer.shadowMap.needsUpdate = true;
    renderer.setScissorTest(Boolean(inset));
    renderer.setViewport(0, 0, w, viewHeight);
    renderer.setScissor(0, 0, w, viewHeight);
    renderer.render(scene, cam);
    if (inset) {
      const height = h - viewHeight;
      const radius = Math.max(1.65, (1.96 * w) / height);
      portrait.left = -radius;
      portrait.right = radius;
      portrait.top = (radius * height) / w;
      portrait.bottom = -portrait.top;
      portrait.position.copy(inset).add(new T.Vector3(0, 2.8, 16));
      portrait.lookAt(inset);
      portrait.updateProjectionMatrix();
      renderer.setViewport(0, viewHeight, w, height);
      renderer.setScissor(0, viewHeight, w, height);
      renderer.render(scene, portrait);
    }
    canvas.dataset.split = String(viewHeight);
  }
  return { canvas, scene, cam, renderer, frame, kit, patch, variant };
}
export function sample(v: Awaited<ReturnType<typeof view>>) {
  const { kit, patch, frame } = v,
    p = idle();
  p.x = -1.85;
  p.z = 1.76;
  p.turn = 0.27;
  p.yaw = 0.03;
  p.tail = 0.24;
  p.pitch = -0.32;
  p.mood = 'curious';
  if (v.variant === 'elbow') {
    p.x = 1.21;
    p.y = 0;
    p.z = 2.67;
    p.turn = -0.31;
    p.yaw = -0.27;
    p.pitch = -0.44;
    p.tail = 0.49;
  }
  if (v.variant === 'tower') {
    p.x = -0.811;
    p.y = 2.87;
    p.z = 0.1;
    p.yaw = 0.12;
    p.pitch = -0.21;
  }
  kit.gate.visible = false;
  kit.catcher.visible = false;
  patch.bird.position.set(0.38, kit.deck + 0.458, 0.65);
  patch.flutter(0.6, -0.24);
  patch.tool.visible = false;
  patch.pose(p, 1.04, 1);
  frame();
}
