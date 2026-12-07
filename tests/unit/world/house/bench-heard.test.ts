import { describe, expect, it } from 'vitest';
import { VIEWS } from '../../../../src/workshop/view/world/contract.ts';
import { benchHeard } from '../../../../src/workshop/view/world/house/views.ts';

const db = (g: number): number => 20 * Math.log10(g);

describe('the bench heard from where one stands', () => {
  it('is full at the bench, about 24 dB down from the rail, and silent in the rooms beyond', () => {
    expect(benchHeard('bench', 'bench', 0)).toBe(1);
    expect(db(benchHeard('room', 'room', 0))).toBeCloseTo(-24, 6);
    for (const v of ['vibe', 'relax', 'loft'] as const) expect(benchHeard(v, v, 0)).toBe(0);
  });

  it('eases along the travel without a step, in decibels, and arrives exactly', () => {
    for (const a of VIEWS) {
      for (const b of VIEWS) {
        if (a === b) continue;
        expect(benchHeard(a, b, 0)).toBeCloseTo(benchHeard(a, a, 0), 9);
        expect(benchHeard(a, b, 1)).toBeCloseTo(benchHeard(b, b, 0), 9);
        let prev = benchHeard(a, b, 0);
        const rising = benchHeard(b, b, 0) > prev;
        for (let i = 1; i <= 200; i++) {
          const g = benchHeard(a, b, i / 200);
          // monotonic, and no jump bigger than a couple of decibels between neighbouring steps while it is audible
          if (rising) expect(g).toBeGreaterThanOrEqual(prev - 1e-12);
          else expect(g).toBeLessThanOrEqual(prev + 1e-12);
          if (g > 1e-3 && prev > 1e-3) expect(Math.abs(db(g) - db(prev))).toBeLessThan(2);
          prev = g;
        }
      }
    }
  });
});
