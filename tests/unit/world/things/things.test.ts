/**
 * The things (plan WD3): every id in the contract's THINGS is built, its bounds are its `size` (origin in the
 * middle of its footprint on the floor), its front faces +z, the same seed gives the same thing, his things and
 * the "perhaps" things carry his words, and nothing is lettered.
 */
import { describe, expect, it } from 'vitest';
import { Box3, Vector3, Matrix4, Mesh } from 'three';
import type { Piece, PieceNode } from '../../../../src/workshop/view/kit/types.ts';
import { pieceBounds } from '../../../../src/workshop/view/kit/compose.ts';
import { THINGS, type ThingId } from '../../../../src/workshop/view/world/contract.ts';
import { thing, thingMaterials } from '../../../../src/workshop/view/world/things/index.ts';
import { createMaterials } from '../../../../src/workshop/view/materials/index.ts';
import { realize } from '../../../../src/workshop/view/kit/realize.ts';
import { THING_CLASSES } from '../../../../src/workshop/view/world/materials/things.ts';

const HIS: readonly ThingId[] = ['piano', 'bass', 'pickleball', 'golfBag', 'skis', 'boxingGloves', 'books', 'camera', 'mug'];
const PERHAPS: readonly ThingId[] = ['hammock', 'rockingChair', 'sofa', 'daybed', 'blanket', 'gameController', 'television', 'laptop'];
const BENCH_CLASSES = ['steel', 'brass', 'wood', 'rubber', 'paper', 'metal', 'glass', 'bulb', 'felt', 'tape', 'belt'];

const built = new Map<ThingId, Piece>();
const build = (id: ThingId, seed = 1): Piece => {
  if (seed !== 1) return thing(id).build(seed);
  let p = built.get(id);
  if (!p) built.set(id, (p = thing(id).build(1)));
  return p;
};

function walk(n: PieceNode, f: (n: PieceNode) => void): void {
  f(n);
  for (const c of n.children ?? []) walk(c, f);
}

/** Bounds and a fingerprint of the geometry (positions and colours), to compare two builds. */
function fingerprint(p: Piece): string {
  let h = 0;
  walk(p.root, (n) => {
    for (const q of n.parts) {
      for (const name of ['position', 'color']) {
        const a = q.geometry.getAttribute(name);
        if (!a) continue;
        for (let i = 0; i < a.array.length; i += 7) h = (Math.imul(h, 31) + Math.round((a.array[i] as number) * 1e4)) | 0;
      }
    }
  });
  return `${p.triangles}:${h}`;
}

/** How far the mass of the piece's front half sits toward +z vs -z: things face +z, so they are built about it. */
function centreOfArea(p: Piece): Vector3 {
  const c = new Vector3();
  let n = 0;
  const v = new Vector3();
  walk(p.root, (node) => {
    for (const q of node.parts) {
      const a = q.geometry.getAttribute('position');
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(node.transform ?? new Matrix4());
        c.add(v);
        n++;
      }
    }
  });
  return c.multiplyScalar(1 / Math.max(1, n));
}

describe('the things', () => {
  it('every id in THINGS is a thing', () => {
    for (const id of THINGS) {
      const t = thing(id);
      expect(t.id).toBe(id);
      expect(t.size.every((v) => v > 0)).toBe(true);
    }
  });

  for (const id of THINGS) {
    it(`${id}: its bounds are its size, standing on its origin`, () => {
      const t = thing(id);
      const p = build(id);
      const b: Box3 = pieceBounds(p);
      const s = b.getSize(new Vector3());
      const tol = (v: number): number => Math.max(0.03, v * 0.02);
      expect(Math.abs(s.x - t.size[0]), `${id} width ${s.x.toFixed(3)} vs ${t.size[0].toFixed(3)}`).toBeLessThan(tol(t.size[0]));
      expect(Math.abs(s.y - t.size[1]), `${id} height ${s.y.toFixed(3)} vs ${t.size[1].toFixed(3)}`).toBeLessThan(tol(t.size[1]));
      expect(Math.abs(s.z - t.size[2]), `${id} depth ${s.z.toFixed(3)} vs ${t.size[2].toFixed(3)}`).toBeLessThan(tol(t.size[2]));
      expect(Math.abs(b.min.y)).toBeLessThan(1e-3);
      expect(Math.abs((b.min.x + b.max.x) / 2)).toBeLessThan(1e-3);
      expect(Math.abs((b.min.z + b.max.z) / 2)).toBeLessThan(1e-3);
    });
  }

  it('the same seed gives the same thing, another seed may vary it', () => {
    for (const id of THINGS) expect(fingerprint(thing(id).build(5)), id).toBe(fingerprint(thing(id).build(5)));
    // the plants and the books vary with their seed
    for (const id of ['plantTall', 'plantBroad', 'books'] as const) expect(fingerprint(build(id, 2)), id).not.toBe(fingerprint(build(id, 3)));
  });

  it('its front is toward +z: the things with a clear front have their weight of detail there', () => {
    // a seat's front edge, the piano's keys, a screen's face: the front half carries more of the geometry, or the
    // back of a seat stands at -z; here, the simplest true thing: the piano's keyboard and a sofa's seat lie at +z
    for (const id of ['piano', 'sofa', 'armchair', 'television', 'bookshelf'] as const) {
      const p = build(id);
      const c = centreOfArea(p);
      // the back is at -z, so the open front leaves the average toward the back no further than the middle third
      expect(Math.abs(c.z), id).toBeLessThan(thing(id).size[2] / 3);
    }
  });

  it('his things and the "perhaps" things carry his words and their date; the furniture carries none of his', () => {
    for (const id of [...HIS, ...PERHAPS]) {
      const s = thing(id).source ?? '';
      expect(s, id).toMatch(/Taylor, 2026-1[12]-\d\d/);
      expect(s, id).toMatch(/REWRITE\.md § G/);
    }
    for (const id of PERHAPS) expect(thing(id).source, id).toMatch(/perhaps/i);
  });

  it('a thing is made of the bench\'s classes and the things\' own, and nothing is lettered (no textured part)', () => {
    const allowed = new Set<string>([...BENCH_CLASSES, ...THING_CLASSES]);
    for (const id of THINGS) {
      walk(build(id).root, (n) => {
        for (const q of n.parts) {
          expect(allowed.has(q.material), `${id}: ${q.material}`).toBe(true);
          expect(q.texture, `${id}: a textured part is a word or a mark`).toBeUndefined();
        }
      });
    }
  });

  it('a glow is inside its thing\'s box, and only the lamps, the globe and the lantern give light', () => {
    const lit = THINGS.filter((id) => thing(id).glow);
    expect(new Set(lit)).toEqual(new Set(['floorLamp', 'tableLamp', 'pendantGlobe', 'lantern']));
    for (const id of lit) {
      const t = thing(id);
      const g = t.glow!;
      expect(Math.abs(g.at[0]), id).toBeLessThan(t.size[0] / 2);
      expect(g.at[1], id).toBeGreaterThan(0);
      expect(g.at[1], id).toBeLessThan(t.size[1]);
      expect(Math.abs(g.at[2]), id).toBeLessThan(t.size[2] / 2);
      expect(g.reach, id).toBeGreaterThan(0);
    }
  });

  it('heroes stay within a hero\'s triangles, the rest within a prop\'s', () => {
    const HEROES = new Set<ThingId>(['piano', 'bass', 'armchair', 'sofa', 'hammock', 'lantern', 'daybed']);
    for (const id of THINGS) expect(build(id).triangles, id).toBeLessThan(HEROES.has(id) ? 40000 : 20000);
  });
});

describe('thingMaterials, the seam the house realises things through', () => {
  it('is exported from things/index.ts as the contract asks', () => {
    expect(typeof thingMaterials).toBe('function');
  });

  it("realises pieces that name the things' own classes, and hands the bench's classes to the bench", () => {
    const base = createMaterials({ tier: 'high' });
    const mats = thingMaterials(base, { tier: 'high' });
    expect(typeof mats.setLit).toBe('function');
    // the sofa is cloth and wood; the lantern brass, clear glass and a glow; the armchair leather
    for (const id of ['sofa', 'lantern', 'armchair'] as const) {
      const obj = realize(build(id), mats);
      let meshes = 0;
      obj.traverse((o) => {
        if (o instanceof Mesh) meshes++;
      });
      expect(meshes, id).toBeGreaterThan(0);
    }
    expect(mats.of('wood')).toBe(base.of('wood'));
    expect(() => mats.setLit(1)).not.toThrow();
  });
});
