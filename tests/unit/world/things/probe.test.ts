import { it } from 'vitest';
import { thing } from '../../../../src/workshop/view/world/things/index.ts';

it.skipIf(!process.env['THINGS_PROBE'])('probe', () => {
  const p = thing('firewood').build(1);
  for (const q of p.root.parts) {
    const c = q.geometry.getAttribute('color');
    const s = q.geometry.getAttribute('surf');
    const hist = new Map<string, number>();
    for (let i = 0; i < c.count; i++) {
      const k = `${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)},${c.getZ(i).toFixed(2)} f${s.getZ(i).toFixed(1)}`;
      hist.set(k, (hist.get(k) ?? 0) + 1);
    }
    console.log(q.material, [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6));
  }
});
