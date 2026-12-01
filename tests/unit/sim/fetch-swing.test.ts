// Plan L5: the geometry the carried crate's swing is judged by (crew/fetch-swing.ts): a box's footing on the bench,
// upright, turned and tipped, and whether two footings meet.
import { describe, expect, test } from 'vitest';
import { footingOf, gapAcross, meet } from '../../../src/workshop/sim/crew/fetch-swing.ts';
import { qaxis, qyaw } from '../../../src/workshop/sim/math.ts';
import type { Vec3 } from '../../../src/workshop/sim/types.ts';

const H: Vec3 = [0.4, 0.4, 0.4];

describe('the swing\'s footings', () => {
  test('an upright box: its own rectangle, turned by its yaw, and the heights it spans', () => {
    const f = footingOf({ p: [2, 0.4, 1], q: qyaw(0.3) }, [0.4, 0.4, 0.3]);
    expect(f.x).toBe(2);
    expect(f.z).toBe(1);
    expect(f.yaw).toBeCloseTo(0.3, 9);
    expect([f.hx, f.hz]).toEqual([0.4, 0.3]);
    expect(f.lo).toBeCloseTo(0, 9);
    expect(f.hi).toBeCloseTo(0.8, 9);
  });

  test('a box on its side: the square round it on the bench\'s axes, and its height as it lies', () => {
    const f = footingOf({ p: [0, 0.3, 0], q: qaxis([1, 0, 0], Math.PI / 2) }, [0.4, 0.3, 0.2]);
    expect(f.yaw).toBe(0);
    expect(f.hx).toBeCloseTo(0.4, 9);
    expect(f.hz).toBeCloseTo(0.3, 9);
    expect(f.hi - f.lo).toBeCloseTo(0.4, 9);
  });

  test('two footings: apart, touching across but not in height, and meeting', () => {
    const a = footingOf({ p: [0, 0.4, 0], q: qyaw(0) }, H);
    expect(gapAcross(a, footingOf({ p: [1, 0.4, 0], q: qyaw(0) }, H))).toBeCloseTo(0.2, 9);
    // turned 45 degrees, its corner reaches 0.566 toward the other: 0.966 between middles is 0.0 apart
    expect(gapAcross(a, footingOf({ p: [0.4 + 0.4 * Math.SQRT2, 0.4, 0], q: qyaw(Math.PI / 4) }, H))).toBeCloseTo(0, 9);
    // over it, not in it: across they overlap, in height they do not
    const over = footingOf({ p: [0.2, 1.21, 0], q: qyaw(0.5) }, H);
    expect(gapAcross(a, over)).toBeLessThan(0);
    expect(meet(a, over)).toBe(false);
    expect(meet(a, footingOf({ p: [0.2, 1.1, 0], q: qyaw(0.5) }, H))).toBe(true);
  });
});
