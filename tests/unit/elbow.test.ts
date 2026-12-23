import { describe, it, expect } from 'vitest';
import { Shift, type Mode, type Stop, bench } from '../../src/dev-pages/elbow/life.ts';
function until(s: Shift, kind: Mode, timeout = 38) {
  const end = s.time + timeout;
  while (s.kind !== kind && s.time < end) s.advance(1 / 60);
  expect(s.kind).toBe(kind);
}
describe('Elbow Room', () => {
  it('waits for the same screw, however long the visitor holds him', () => {
    const s = new Shift();
    s.advance(2);
    const before = s.job;
    s.grab();
    expect(s.driver).toBe(true);
    s.advance(21);
    expect(s.driver).toBe(false);
    expect(s.job).toBe(before);
    s.release(true, 'desk');
    until(s, 'work');
    expect(s.job).toBeCloseTo(before, 1);
    expect(s.at).toEqual(bench);
    s.advance(2.2);
    expect(s.done).toBe(1);
  });
  it.each([
    ['shelf', 'perch'],
    ['bin', 'salvage'],
    ['panel', 'land'],
    ['desk', 'land'],
  ] as [Stop, Mode][])('recovers from the %s', (stop, mode) => {
    const s = new Shift();
    s.grab();
    s.release(true, stop);
    until(s, mode);
    expect(s.destination).toBe(stop);
    until(s, 'work');
    expect(s.at).toEqual(bench);
  });
  it('uses gravity, throw velocity and actual contact height', () => {
    const s = new Shift();
    s.grab();
    s.drag(3.69, 8.28, 3, 0.6);
    s.release(false);
    until(s, 'land');
    expect(s.destination).toBe('bin');
    s.grab();
    s.drag(-0.541, 5, 2, 0.25);
    s.release(true);
    until(s, 'climb');
    expect(s.destination).toBe('floor');
    s.grab();
    s.release(true, 'shelf');
    until(s, 'perch');
    until(s, 'work');
  });
  it('interrupts the repair, then restores the saved job', () => {
    const s = new Shift();
    s.advance(2);
    s.loosen();
    until(s, 'check');
    expect(s.noisy).toBe(false);
    expect(s.fault).toBe(true);
    s.advance(1.672);
    expect(s.noisy).toBe(true);
    s.grab();
    s.advance(3);
    s.release(true, 'bin');
    until(s, 'work');
    until(s, 'tap');
    until(s, 'work');
    expect(s.fault).toBe(false);
    expect(s.repairs).toBe(1);
    expect(s.job).toBeCloseTo(2, 1);
  });
  it('accepts help and makes repeated interruptions useful', () => {
    const s = new Shift();
    s.loosen();
    s.advance(0.5);
    s.strike(true);
    expect(s.helped).toBe(true);
    until(s, 'work');
    for (let i = 0; i < 5; i++) {
      s.grab();
      s.advance(0.3);
      s.release(true, 'desk');
      if (i === 4) until(s, 'spring');
      until(s, 'work');
    }
    expect(s.grabs).toBe(5);
    expect(s.armed).toBe(false);
  });
  it.each([1, 2])('keeps travel interlocked, even if grabbed midway through project %i', (id) => {
    const s = new Shift();
    s.request(id);
    until(s, 'operator');
    s.advance(3.33);
    expect(s.out).toBe(0);
    expect(s.works.leg).not.toBeNull();
    const p = s.works.frame();
    s.grab();
    s.advance(4.5);
    s.release(true, 'shelf');
    until(s, 'perch');
    expect(s.works.frame()).toEqual(p);
    until(s, 'work');
    expect(s.works.current).toBe(id);
    expect(s.out).toBe(1);
  });
  it('continues unattended on both access arrangements', () => {
    for (const chair of [true, false]) {
      const s = new Shift();
      s.chair = chair;
      s.at = [...s.seat];
      const modes = new Set<Mode>();
      for (let i = 0; i < 2400; i++) {
        s.advance(0.05);
        if (!s.at.every(Number.isFinite)) throw Error('Invalid location');
        modes.add(s.kind);
      }
      expect(modes.has('ride')).toBe(chair);
      expect(modes.has('perch')).toBe(true);
      expect(s.done).toBeGreaterThan(4);
      expect(s.repairs).toBeGreaterThanOrEqual(2);
    }
  });
});
