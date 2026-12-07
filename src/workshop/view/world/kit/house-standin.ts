/**
 * The house's stand-ins (WD1), for when the sky's and the things' code is absent: a backdrop dome painted with a
 * gradient (the sky, a band of land under the horizon) that follows the camera, and a plain chamfered box for a thing
 * of the right size (with a bulb where a lamp's light would be). Never meant to be looked at for long.
 */
import { BufferAttribute, Mesh, type Material } from 'three';
import type { Piece } from '../../kit/types.ts';
import { noShadow, part, piece } from '../../kit/compose.ts';
import { transform } from '../../kit/deform.ts';
import { finish, MeshData } from '../../kit/mesh.ts';
import { rng } from '../../kit/rng.ts';
import { ellipsoid } from '../../kit/solids.ts';
import { ATTR } from '../../kit/types.ts';
import { Matrix4 } from 'three';
import type { Rgb3 } from '../palette/house.ts';
import { box, coat, colour, type V3 } from './house.ts';

/** A dome round the origin (inside faces), `radius` across, its vertex colours painted by `paintDome`. */
export function standInDome(material: Material, radius = 900): Mesh {
  const md = new MeshData();
  const rings = 72, segs = 128;
  const idx: number[][] = [];
  for (let i = 0; i <= rings; i++) {
    const el = -Math.PI / 2 + (i / rings) * Math.PI;
    const row: number[] = [];
    for (let j = 0; j <= segs; j++) {
      const az = (j / segs) * Math.PI * 2;
      const x = Math.cos(el) * Math.sin(az), y = Math.sin(el), z = -Math.cos(el) * Math.cos(az);
      row.push(md.v(x * radius, y * radius, z * radius, -x, -y, -z));
    }
    idx.push(row);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) md.quad(idx[i]![j]!, idx[i]![j + 1]!, idx[i + 1]![j + 1]!, idx[i + 1]![j]!);
  const g = finish(md);
  const mesh = new Mesh(g, material);
  mesh.name = 'house-standin-dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Paint the dome: zenith to horizon above, the land below the horizon (a dark band with a lighter ridge line that
 * rises and falls round the compass), the sun a soft warm patch where it is.
 */
export function paintDome(mesh: Mesh, o: { zenith: Rgb3; horizon: Rgb3; land: Rgb3; sun?: { dir: V3; colour: Rgb3; size: number } }): void {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  let col = g.getAttribute(ATTR.color) as BufferAttribute | undefined;
  if (!col) {
    col = new BufferAttribute(new Float32Array(pos.count * 3), 3);
    g.setAttribute(ATTR.color, col);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    const el = Math.asin(y / l);
    const az = Math.atan2(x, -z);
    const ridge = 0.05 + 0.06 * Math.sin(az * 3 + 0.6) + 0.04 * Math.sin(az * 7 + 2.1) + 0.02 * Math.sin(az * 13);
    let c: Rgb3;
    if (el < ridge) {
      const d = Math.min(1, (ridge - el) / 0.3);
      c = [o.land[0] * (1 - d * 0.5), o.land[1] * (1 - d * 0.5), o.land[2] * (1 - d * 0.5)];
    } else {
      const t = Math.min(1, Math.max(0, (el - ridge) / 0.9));
      const k = Math.pow(t, 0.6);
      c = [o.horizon[0] + (o.zenith[0] - o.horizon[0]) * k, o.horizon[1] + (o.zenith[1] - o.horizon[1]) * k, o.horizon[2] + (o.zenith[2] - o.horizon[2]) * k];
      if (o.sun) {
        const d = (x / l) * o.sun.dir[0] + (y / l) * o.sun.dir[1] + (z / l) * o.sun.dir[2];
        const s = Math.pow(Math.max(0, d), 1 / Math.max(0.001, o.sun.size));
        c = [c[0] + o.sun.colour[0] * s, c[1] + o.sun.colour[1] * s, c[2] + o.sun.colour[2] * s];
      }
    }
    col.setXYZ(i, c[0], c[1], c[2]);
  }
  col.needsUpdate = true;
}

/** A thing's stand-in: a chamfered box of its size, origin at the middle of its footprint; a bulb where it glows. */
export function standInThingPiece(id: string, size: V3, seed: number, tone: Rgb3, glow?: V3): Piece {
  const R = rng(seed);
  const b = piece(`house-standin:${id}`, { ao: false });
  const [w, h, d] = size;
  const c = Math.min(0.12, Math.min(w, h, d) * 0.12);
  b.add(part('rubber', colour(box([-w / 2, 0, -d / 2], [w / 2, h, d / 2], { c }), tone, R, 0.08)));
  if (glow) {
    const g = ellipsoid({ rx: 0.22, ry: 0.22, rz: 0.22, segs: 10 });
    transform(g, new Matrix4().makeTranslation(glow[0], glow[1] - 0.22, glow[2]));
    b.add(...noShadow(part('bulb', coat(g, 'lamp-warm', R, 0.7, 0))));
  }
  return b.build();
}
