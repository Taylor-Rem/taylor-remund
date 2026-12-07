// The sky's geometry (the only place the sky makes a mesh: CLAUDE.md § The look): the dome the outside is drawn on,
// the painter's instanced marks, the copy quad, the lights out in the canyon, the gondola's cable and cabin, and the
// development page's plain frame of three openings. Materials come in from materials/sky.ts.

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Line,
  Mesh,
  Path,
  PlaneGeometry,
  Points,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import type { PaneSpec, V3 } from '../contract.ts';
import { rng } from '../sky/land/noise.ts';

/** The inside of a sphere of radius one; the outside scales it and keeps it on the camera. */
export function domeMesh(material: Material): Mesh {
  const m = new Mesh(new SphereGeometry(1, 96, 48), material);
  m.frustumCulled = false;
  // drawn after the house's opaque things: the depth test then spares the card every pixel a wall or a beam covers,
  // so the outside costs what shows through the openings, not the whole screen (glass, being transparent, still
  // comes after it)
  m.renderOrder = 10;
  m.name = 'sky:dome';
  return m;
}

/** The painter's marks: one quad, instanced, its per-mark data read straight from the bake's array. */
export function marksMesh(data: Float32Array, floats: number, material: Material): Mesh {
  const g = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const buf = new InstancedInterleavedBuffer(data, floats, 1);
  for (let i = 0; i < 5; i++) g.setAttribute(`a${i}`, new InterleavedBufferAttribute(buf, 4, i * 4));
  g.instanceCount = data.length / floats;
  const m = new Mesh(g, material);
  m.frustumCulled = false;
  return m;
}

/** A quad covering a w × h target seen by OrthographicCamera(0, w, 0, -h). */
export function coverQuad(w: number, h: number, material: Material): Mesh {
  const m = new Mesh(new PlaneGeometry(w, h), material);
  m.position.set(w / 2, -h / 2, 0);
  m.frustumCulled = false;
  return m;
}

/** The lights out in the canyon as points: position (house space), the darkness each comes on at, size. */
export function lightPoints(pos: Float32Array, on: Float32Array, size: Float32Array, material: Material): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aOn', new BufferAttribute(on, 1));
  g.setAttribute('aSize', new BufferAttribute(size, 1));
  const p = new Points(g, material);
  p.frustumCulled = false;
  p.renderOrder = 2;
  p.name = 'sky:lights';
  return p;
}

/** One run of the cable (house space). */
export function cableLine(pos: Float32Array, material: Material): Line {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  const l = new Line(g, material);
  l.frustumCulled = false;
  l.renderOrder = 1;
  return l;
}

/** The gondola's cabin, in metres (the outside scales it with its distance): a body, a roof cap, a band of window,
 *  and the hanger up to the cable. */
export function cabinMesh(body: Material, roof: Material, window: Material): Group {
  const g = new Group();
  g.name = 'sky:cabin';
  const b = new Mesh(new BoxGeometry(2.6, 2.1, 2.2, 1, 1, 1), body);
  b.position.y = -3.2;
  const w = new Mesh(new BoxGeometry(2.66, 0.75, 2.26), window);
  w.position.y = -2.85;
  const r = new Mesh(new BoxGeometry(2.8, 0.35, 2.4), roof);
  r.position.y = -2.0;
  const h = new Mesh(new BoxGeometry(0.18, 1.9, 0.18), roof);
  h.position.y = -0.95;
  g.add(b, w, r, h);
  for (const m of [b, w, r, h]) m.frustumCulled = false;
  return g;
}

// ---------------------------------------------------------------- the development page's frame

/** A pane's glass: a plane (a disc for a round one) facing along its normal. */
export function paneMesh(p: PaneSpec, material: Material): Mesh {
  const A = new Vector3(...p.along).normalize();
  const N = new Vector3(...p.normal).normalize();
  const U = new Vector3().crossVectors(N, A).normalize();
  const geo = p.kind === 'round' ? new CircleGeometry(p.width / 2, 72) : new PlaneGeometry(p.width, p.height);
  const m = new Mesh(geo, material);
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(A, U, N).setPosition(...p.centre);
  m.renderOrder = 5;
  m.name = `sky:pane:${p.id}`;
  return m;
}

export interface FrameMats {
  timber: Material;
  wall: Material;
  floor: Material;
  lamp: Material;
}

export interface Frame {
  object: Group;
  panes: PaneSpec[];
  eye: V3;
  lamp: V3;
}

/** A box whose faces are a little out of true (seeded), so nothing reads as a primitive. */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Material, wob: () => number): Mesh {
  const g = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, 2, 2);
  const p = g.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + wob() * 0.04, p.getY(i) + wob() * 0.04, p.getZ(i) + wob() * 0.04);
  g.computeVertexNormals();
  const mesh = new Mesh(g, m);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return mesh;
}

/**
 * The plain frame the development page looks through, in house units: a room 9 m by 7.2 m whose east wall is four
 * tall panes looking down the canyon, a skylight pitched toward the east in its roof, and a round window in its south
 * wall looking across to the town. The house draws the real openings; this is only enough to judge the sky through.
 */
export function skyFrame(mats: FrameMats): Frame {
  const r = rng(29);
  const wob = (): number => r() - 0.5;
  const g = new Group();
  g.name = 'sky:frame';
  const X0 = -6, X1 = 24, Z0 = 0, Z1 = 24, Y0 = -3.5, Y1 = 10.5, T = 0.8;
  // floor and the solid walls
  g.add(slab(X0 - T, X1 + T, Y0 - 0.6, Y0, Z0 - T, Z1 + T, mats.floor, wob));
  g.add(slab(X0 - T, X0, Y0, Y1, Z0 - T, Z1 + T, mats.wall, wob));
  g.add(slab(X0, X1, Y0, Y1, Z0 - T, Z0, mats.wall, wob));
  // the east wall of panes: a sill, a head, posts at the ends and three mullions
  const panes: PaneSpec[] = [];
  const pz = [2, 7, 12, 17, 22];
  g.add(slab(X1, X1 + T, Y0, -2.5, Z0, Z1, mats.timber, wob));
  g.add(slab(X1, X1 + T, 9.5, Y1, Z0, Z1, mats.timber, wob));
  g.add(slab(X1, X1 + T, -2.5, 9.5, Z0, 2, mats.timber, wob));
  g.add(slab(X1, X1 + T, -2.5, 9.5, 22, Z1, mats.timber, wob));
  for (let i = 1; i < 4; i++) g.add(slab(X1, X1 + T, -2.5, 9.5, pz[i]! - 0.25, pz[i]! + 0.25, mats.timber, wob));
  for (let i = 0; i < 4; i++) {
    const a = pz[i]! + (i === 0 ? 0 : 0.25), b = pz[i + 1]! - (i === 3 ? 0 : 0.25);
    panes.push({ id: `east-${i}`, centre: [X1 + T / 2, 3.5, (a + b) / 2], normal: [1, 0, 0], along: [0, 0, -1], width: b - a, height: 12, kind: 'wall' });
  }
  // the south wall with its round window, looking across to the town
  const RW = 4.2, RC: V3 = [2, 4.2, Z1];
  const s = new Shape();
  s.moveTo(X0 - T, Y0);
  s.lineTo(X1 + T, Y0);
  s.lineTo(X1 + T, Y1);
  s.lineTo(X0 - T, Y1);
  s.closePath();
  const hole = new Path();
  hole.absarc(RC[0], RC[1], RW, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const sw = new Mesh(new ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 48 }), mats.wall);
  sw.position.z = Z1;
  g.add(sw);
  const ring = new Mesh(new TorusGeometry(RW, 0.32, 10, 72), mats.timber);
  ring.position.set(RC[0], RC[1], Z1 + T * 0.5);
  g.add(ring);
  panes.push({ id: 'round', centre: [RC[0], RC[1], Z1 + T * 0.5], normal: [0, 0, 1], along: [1, 0, 0], width: RW * 2, height: RW * 2, kind: 'round' });
  // the roof, open round a skylight pitched 20 degrees toward the east
  const HX0 = 5, HX1 = 13, HZ0 = 8, HZ1 = 16;
  g.add(slab(X0 - T, X1 + T, Y1, Y1 + T, Z0 - T, HZ0, mats.wall, wob));
  g.add(slab(X0 - T, X1 + T, Y1, Y1 + T, HZ1, Z1 + T, mats.wall, wob));
  g.add(slab(X0 - T, HX0, Y1, Y1 + T, HZ0, HZ1, mats.wall, wob));
  g.add(slab(HX1, X1 + T, Y1, Y1 + T, HZ0, HZ1, mats.wall, wob));
  const pitch = (20 * Math.PI) / 180;
  const n: V3 = [Math.sin(pitch), Math.cos(pitch), 0];
  const run = (HX1 - HX0) / Math.cos(pitch);
  const rise = (HX1 - HX0) * Math.tan(pitch);
  const sc: V3 = [(HX0 + HX1) / 2, Y1 + T + rise / 2 + 0.05, (HZ0 + HZ1) / 2];
  panes.push({ id: 'skylight', centre: sc, normal: n, along: [0, 0, -1], width: HZ1 - HZ0, height: run, kind: 'skylight' });
  // its curb: the west side stands up to the glass's high edge, the north and south sides are wedges
  g.add(slab(HX0 - 0.4, HX0, Y1, Y1 + T + rise + 0.2, HZ0 - 0.4, HZ1 + 0.4, mats.timber, wob));
  for (const z of [HZ0 - 0.4, HZ1]) {
    const w = new Shape();
    w.moveTo(HX0, 0);
    w.lineTo(HX1, 0);
    w.lineTo(HX1, T + 0.1);
    w.lineTo(HX0, T + rise + 0.2);
    w.closePath();
    const wm = new Mesh(new ExtrudeGeometry(w, { depth: 0.4, bevelEnabled: false }), mats.timber);
    wm.position.set(0, Y1, z);
    g.add(wm);
  }
  // a lamp with its bulb showing, hung from the roof near the west wall
  const lamp: V3 = [-1, 7.2, 4];
  const cord = slab(lamp[0] - 0.05, lamp[0] + 0.05, lamp[1] + 0.4, Y1, lamp[2] - 0.05, lamp[2] + 0.05, mats.timber, () => 0);
  const bulb = new Mesh(new SphereGeometry(0.42, 20, 14), mats.lamp);
  bulb.position.set(...lamp);
  const shade = new Mesh(new CircleGeometry(1.1, 24), mats.timber);
  shade.position.set(lamp[0], lamp[1] + 0.45, lamp[2]);
  shade.rotation.x = Math.PI / 2;
  g.add(cord, bulb, shade);
  return { object: g, panes, eye: [9, 2.2, 12], lamp };
}

