/**
 * Light that is painted rather than cast (WD1 speed): the warm pool a lamp throws on the floor or the table under it,
 * as a flat disc whose brightness falls from its middle to nothing at its rim (vertex colours; the material adds it to
 * what is under it). A lamp without a real light in the current view reads as lit by its glowing shade and this.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import { SHADOW_LAYER } from '../../kit/realize.ts';

/** A pool of light, `radius` across each way, lying flat (y up) at its origin; its rim fades to black. */
export function lightPoolMesh(material: Material, radius: number, seed = 1): Mesh {
  const segs = 40, rings = 7;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  pos.push(0, 0, 0);
  col.push(1, 1, 1);
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    // a soft fall, a little uneven round the rim (a shade is never quite round), seeded
    const k = Math.pow(1 - t * t, 2.2);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wob = 1 + 0.05 * Math.sin(a * 3 + seed * 1.7) + 0.03 * Math.sin(a * 5 + seed * 0.9);
      pos.push(Math.cos(a) * radius * t * wob, 0, Math.sin(a) * radius * t * wob);
      col.push(k, k, k);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * segs, a1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      idx.push(a0 + s, a0 + s1, a1 + s1, a0 + s, a1 + s1, a1 + s);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new Mesh(g, material);
  m.name = 'house-light-pool';
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 1;
  return m;
}

/**
 * A screen against one light (WD1c, the moon's): a box from `min` to `max` that only the shadow's camera sees
 * (SHADOW_LAYER), so it casts and is never drawn. What lies inside it, or behind it from the light, is in its shadow.
 */
export function shadowScreen(material: Material, min: readonly [number, number, number], max: readonly [number, number, number]): Mesh {
  const g = new BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const m = new Mesh(g, material);
  m.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  m.name = 'house-moon-screen';
  m.castShadow = true;
  m.receiveShadow = false;
  m.layers.set(SHADOW_LAYER);
  return m;
}
