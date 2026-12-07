/**
 * A tool, not a check: with THINGS_PRINT=1 it prints every thing's true box (house units and metres), its
 * triangles and how long it took to build, for writing the table's sizes.
 *   THINGS_PRINT=1 VITEST_MAX_WORKERS=8 npx vitest run tests/unit/world/things/measure.test.ts
 */
import { describe, it } from 'vitest';
import { Vector3 } from 'three';
import { pieceBounds } from '../../../../src/workshop/view/kit/compose.ts';
import { THINGS, UNIT_M, type ThingId } from '../../../../src/workshop/view/world/contract.ts';
import { triangleCount } from '../../../../src/workshop/view/kit/mesh.ts';
import { thing } from '../../../../src/workshop/view/world/things/index.ts';

describe('measure', () => {
  it.skipIf(!process.env['THINGS_PRINT'])('prints every thing\'s box', () => {
    const rows: string[] = [];
    for (const id of THINGS) {
      const t0 = performance.now();
      try {
        const p = thing(id).build(1);
        const s = pieceBounds(p).getSize(new Vector3());
        rows.push(`${id.padEnd(15)} [${s.x.toFixed(3)}, ${s.y.toFixed(3)}, ${s.z.toFixed(3)}]  ${(s.x * UNIT_M).toFixed(2)} x ${(s.y * UNIT_M).toFixed(2)} x ${(s.z * UNIT_M).toFixed(2)} m  ${p.triangles} tris  ${(performance.now() - t0).toFixed(0)} ms`);
      } catch (e) {
        rows.push(`${id.padEnd(15)} ${String(e)}`);
      }
    }
    console.log(rows.join('\n'));
  });

  // THINGS_PARTS=piano,books prints where each one's triangles go: its parts grouped by class and size, largest first
  it.skipIf(!process.env['THINGS_PARTS'])('prints where the triangles go', () => {
    for (const id of (process.env['THINGS_PARTS'] ?? '').split(',') as ThingId[]) {
      const p = thing(id).build(1);
      const groups = new Map<string, { n: number; tris: number }>();
      for (const q of p.root.parts) {
        const tris = triangleCount(q.geometry);
        const key = `${q.material} ${tris}`;
        const g = groups.get(key) ?? { n: 0, tris: 0 };
        g.n++;
        g.tris += tris;
        groups.set(key, g);
      }
      const rows = [...groups.entries()].sort((a, b) => b[1].tris - a[1].tris).slice(0, 14);
      console.log(`${id} ${p.triangles}\n` + rows.map(([k, g]) => `  ${String(g.tris).padStart(6)}  ${g.n} x ${k}`).join('\n'));
    }
  });
});
