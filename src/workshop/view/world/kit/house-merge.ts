/**
 * Fewer draws for what never moves (WD1 speed): the meshes under a root that share a material (and everything else a
 * draw depends on: shadow flags, layers, draw order, the geometry's attributes) become one mesh, their transforms
 * baked in. Called once per area of the house, so an area's merged meshes are still culled as one when it is out of
 * the picture. Everything under the root must stand still for good (its matrices are made once, then frozen): what
 * moves or swaps its material lives elsewhere.
 */
import { BufferGeometry, Matrix4, Mesh, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const signature = (g: BufferGeometry): string =>
  Object.keys(g.attributes)
    .sort()
    .map((k) => {
      const a = g.getAttribute(k);
      return `${k}:${a.itemSize}:${a.normalized ? 1 : 0}:${(a.array as { constructor: { name: string } }).constructor.name}`;
    })
    .join(',') + (g.index ? ':i' : ':n');

/** Merge the static meshes under `root` by material. Returns the draws before and after. */
export function mergeStatic(root: Object3D): { before: number; after: number } {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<string, Mesh[]>();
  let before = 0;
  root.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh) return;
    before++;
    if ((m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || (m as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
    if (Array.isArray(m.material) || !m.visible) return;
    const g = m.geometry;
    if (Object.keys(g.morphAttributes).length || g.groups.length > 1) return;
    if (m.customDepthMaterial || m.customDistanceMaterial) return;
    const mat = m.material as Material;
    const key = [mat.uuid, m.castShadow ? 1 : 0, m.receiveShadow ? 1 : 0, m.layers.mask, m.renderOrder, m.frustumCulled ? 1 : 0, signature(g)].join('|');
    const list = groups.get(key);
    if (list) list.push(m);
    else groups.set(key, [m]);
  });
  let removed = 0, added = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geoms = list.map((m) => {
      const g = m.geometry.clone();
      g.applyMatrix4(new Matrix4().multiplyMatrices(toRoot, m.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(geoms, false);
    for (const g of geoms) g.dispose();
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const first = list[0]!;
    const out = new Mesh(merged, first.material);
    out.name = `merged:${list.length}:${first.name}`;
    out.castShadow = first.castShadow;
    out.receiveShadow = first.receiveShadow;
    out.layers.mask = first.layers.mask;
    out.renderOrder = first.renderOrder;
    out.frustumCulled = first.frustumCulled;
    out.userData = { ...first.userData, merged: list.length };
    for (const m of list) m.removeFromParent();
    root.add(out);
    removed += list.length;
    added++;
  }
  // what is left stands still: its matrix is made once
  root.traverse((x) => {
    x.updateMatrix();
    x.matrixAutoUpdate = false;
  });
  return { before, after: before - removed + added };
}
