import { it, describe, expect } from 'vitest';
import { Flyer, bench, type Aim } from '../../src/dev-pages/flyer/life.ts';
const until = (s: Flyer, k: string, max = 35) => {
  const stop = s.time + max;
  while (s.display !== k && s.time < stop) s.advance(1 / 120);
  expect(s.display).toBe(k);
};
const lift = (s: Flyer) => {
  s.grab();
  s.at[1] = Math.min(12.35, s.at[1] + 0.81);
  s.at[2] = 3.741;
};
function train(s: Flyer) {
  s.advance(1.71);
  lift(s);
  s.toss(true);
  until(s, 'swing');
  until(s, 'run');
  lift(s);
  s.release(true, 'bin');
  until(s, 'build');
  until(s, 'work');
}
describe('Frequent Flyer', () => {
  it('integrates independently of display rate, with decay and a floor slide', () => {
    function shoot(fps: number) {
      const s = new Flyer();
      s.grab();
      s.at = [-1, 4, 4.7];
      s.vx = 4;
      s.vy = 1;
      s.release();
      const heights: number[] = [];
      let contacts = 0;
      for (let i = 0; i < 2 * fps; i++) {
        s.advance(1 / fps);
        if (s.contacts !== contacts) {
          heights.push(s.impulse);
          contacts = s.contacts;
        }
        expect(s.at[1]).toBeGreaterThanOrEqual(0.017);
      }
      expect(contacts).toBeGreaterThanOrEqual(3);
      expect(heights[1]).toBeLessThan(heights[0]!);
      return [s.at, s.display, s.contacts];
    }
    expect(shoot(24)).toEqual(shoot(144));
  });
  it.each(['bin', 'shelf', 'swing', 'desk', 'panel', 'pillow', 'floor'] as Aim[])(
    'returns to exactly the old job after %s',
    (aim) => {
      const s = new Flyer();
      s.advance(1.39);
      const job = s.job;
      lift(s);
      s.at = [-3, 0.16, 4.7];
      s.release(true, aim);
      expect(s.kind).toBe('flight');
      until(s, aim === 'bin' ? 'salvage' : aim === 'swing' ? 'swing' : aim === 'pillow' ? 'nest' : 'land');
      if (aim !== 'swing' && aim !== 'pillow') expect(s.destination).toBe(aim);
      until(s, 'work');
      expect(s.at).toEqual(bench);
      expect(s.job).toEqual(job);
    },
  );
  it('can catch, redirect, interrupt a climb and still recover', () => {
    const s = new Flyer();
    s.advance(2);
    lift(s);
    s.toss();
    s.advance(0.32);
    const mid = [...s.at];
    s.grab();
    expect(s.at).toEqual(mid);
    expect(s.catches).toBe(1);
    s.release(true, 'floor');
    until(s, 'climb');
    s.grab();
    s.release(true, 'desk');
    until(s, 'work');
    expect(s.job).toBeCloseTo(2);
    expect(s.done).toBe(0);
  });
  it('distinguishes energetic play from repeated gentle set-downs', () => {
    const s = new Flyer();
    for (let i = 0; i < 9; i++) {
      lift(s);
      if (i % 2) s.drag(-0.1, 0.14, 4.75, 0.5);
      s.release(true, 'desk');
      until(s, 'work');
    }
    s.advance(4);
    expect(s.revision).toBe(0);
    expect(s.throws).toBe(0);
    expect(s.research).toBe(0);
    expect(s.invites).toBe(0);
  });
  it('responds to load, fixes the same failure and asks to play without forcing it', () => {
    const s = new Flyer();
    train(s);
    expect(s.revision).toBe(1);
    lift(s);
    s.toss();
    until(s, 'pilot');
    until(s, 'bow');
    until(s, 'work');
    lift(s);
    s.vx = 19;
    s.vy = 5;
    s.release();
    until(s, 'corkscrew');
    until(s, 'nest');
    until(s, 'build');
    until(s, 'invite');
    expect(s.trim).toBe(1);
    expect(s.revision).toBe(2);
    expect(s.done).toBe(1);
    until(s, 'work');
    lift(s);
    s.vx = 19;
    s.vy = 5;
    s.release();
    until(s, 'pilot');
    until(s, 'work');
    expect(s.tests).toBe(3);
  });
  it('can interrupt a jet-assisted return and an unfinished build', () => {
    const s = new Flyer();
    train(s);
    lift(s);
    s.toss(true);
    until(s, 'nest');
    until(s, 'build');
    s.advance(0.89);
    const built = s.built;
    lift(s);
    s.release(true, 'desk');
    until(s, 'build');
    expect(s.built).toBe(built);
    until(s, 'work');
    lift(s);
    s.toss();
    until(s, 'pilot');
    s.grab();
    s.release(true, 'bin');
    until(s, 'salvage');
    until(s, 'work');
    expect(s.plan).toBeNull();
  });
  it('preserves the clutch and repairs while away from the controls', () => {
    const s = new Flyer();
    s.request(1);
    until(s, 'operator');
    s.advance(2);
    const elapsed = s.works.elapsed;
    lift(s);
    s.release(true, 'desk');
    until(s, 'operator');
    expect(s.works.elapsed).toEqual(elapsed);
    until(s, 'work');
    expect(s.works.current).toBe(1);
    s.loosen();
    until(s, 'tap');
    lift(s);
    s.release(true, 'shelf');
    until(s, 'tap');
    until(s, 'work');
    expect(s.fault).toBe(false);
  });
});
