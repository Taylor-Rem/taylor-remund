import { describe, it, expect } from 'vitest';
import { Works, axle, top, fly, port, type Layout } from '../../src/dev-pages/works/motion.ts';

describe('The Works', () => {
  it('checks the swept volumes and interlock throughout the half turn', () => {
    const r = new Works();
    r.request(1);
    let minSeparation = Infinity,
      minShaft = Infinity;
    // Conservative bounds for the fascia, deck and the entire allowed project envelope in Y,Z.
    const bounds = [
      [-0.715, 0.03, 2.735],
      [0.03, 1.61, 2.37],
    ] as const;
    for (let i = 0; i <= 900; i++) {
      const f = r.frame();
      if (f.angle > 1e-5 && f.angle < Math.PI - 1e-5 && (f.pin !== 0 || f.clear !== 1))
        throw Error('Unsafe angle');
      const [[, y1, z1], [, y2, z2]] = [f.beds[0]!, f.beds[1]!] as const;
      for (const [bottom, upper, depth] of bounds) {
        for (const [, y, z] of f.beds) {
          minShaft = Math.min(
            minShaft,
            Math.hypot(Math.max(0, y + bottom - axle, axle - y - upper), Math.max(0, Math.abs(z) - depth)) -
              0.116,
          );
        }
        for (const [low, high, d] of bounds) {
          minSeparation = Math.min(
            minSeparation,
            Math.max(y1 + bottom - y2 - high, y2 + low - y1 - upper, Math.abs(z1 - z2) - depth - d),
          );
        }
      }
      r.advance(0.01);
    }
    expect(minSeparation).toBeGreaterThan(0.2);
    expect(minShaft).toBeGreaterThan(0.1);
    expect(r.frame().pin).toBe(1);
    expect(r.active).toBe(1);
    expect(r.frame().beds[1]![1]).toBeCloseTo(top);
  });
  for (const l of [0, 1, 2] as Layout[]) {
    it('keeps four trays separate and closes the hooks before lifting in layout ' + l, () => {
      const r = new Works();
      r.layout = l;
      for (const id of [2, 3, 0, 2, 0, 3]) {
        r.request(id);
        let last = r.frame();
        for (let i = 1; i <= 1141; i++) {
          r.advance(1 / 60);
          const f = r.frame();
          for (const [k, [x, y, z]] of f.pos.entries()) {
            const p = last.pos[k]!;
            if (Math.hypot(x - p[0], y - p[1], z - p[2]) > 0.51)
              throw Error('Discontinuous move ' + l + ' ' + id + ' ' + r.elapsed);
            if (f.owners[k] === 'Hoist' && (f.jaws < 0.999 || f.pos[k] !== f.hook))
              throw Error('Lost the grip');
            if (
              f.owners[k] === 'Hoist' &&
              Math.hypot(x, z) > 0.001 &&
              Math.abs(Math.hypot(x, z) - Math.hypot(port(l)[0], port(l)[2])) > 0.001 &&
              y < fly - 0.001
            )
              throw Error('Traversed too low');
            for (const [a, b, c] of f.pos.slice(k + 1))
              if (Math.abs(x - a) < 5.46 && Math.abs(y - b) < 1.6 && Math.abs(z - c) < 3.74)
                throw Error('Overlapping trays ' + r.elapsed);
          }
          last = f;
        }
        expect(r.current).toBe(id);
        expect(r.shelves[r.index]).toBe(-1);
        expect([...r.decks, ...r.shelves].sort()).toEqual([-1, 0, 1, 2, 3]);
      }
    });
  }
  it('brakes mid-air and honors only the last pending instruction at a safe handoff', () => {
    const r = new Works();
    r.exchange();
    r.advance(14.5);
    const held = r.frame();
    expect(held.owners[1]).toBe('Hoist');
    r.brake = true;
    r.request(3);
    r.request(0);
    r.advance(20);
    expect(r.frame()).toEqual(held);
    r.brake = false;
    r.advance(13.6);
    expect(r.leg).toBe('wheel');
    expect(r.current).toBe(2);
    r.advance(9);
    expect(r.current).toBe(0);
  });
  it('keeps idle beds running, parks archived clocks, remembers project adjustments', () => {
    const r = new Works();
    r.tune();
    r.request(2);
    for (let i = 0; i < 1200; i++) r.advance(1 / 60);
    expect(r.ticks[1]).toBeGreaterThan(19);
    const time = r.ticks[0];
    r.advance(2);
    expect(r.ticks[0]).toBe(time);
    r.request(0);
    r.advance(20);
    expect(r.current).toBe(0);
    expect(r.settings[0]).toBe(1);
    expect(r.ticks[0]).toBeGreaterThan(time!);
  });
});
