/**
 * A tool, not a check: with THINGS_PRINT=1 it prints every thing's true box (house units and metres), its
 * triangles and how long it took to build, for writing the table's sizes.
 *   THINGS_PRINT=1 VITEST_MAX_WORKERS=8 npx vitest run tests/unit/world/things/measure.test.ts
 */
import { describe, it } from 'vitest';
import { Vector3 } from 'three';
import { pieceBounds } from '../../../../src/workshop/view/kit/compose.ts';
import { THINGS, UNIT_M } from '../../../../src/workshop/view/world/contract.ts';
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
});
