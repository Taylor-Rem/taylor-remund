import { describe, it, expect } from 'vitest';
import { Run } from '../../src/dev-pages/rival/run.ts';
import { acting, loftPose } from '../../src/dev-pages/rival/acting.ts';

describe('Spring Loaded', () => {
  it('does not count a brake as a rescue until Patch has checked on it', () => {
    const run = new Run();
    run.advance(4.8);
    run.stop();
    expect(run.result).toBeNull();
    run.advance(7);
    expect(run.result).toBe('saved');
    run.advance(10.2);
    expect([run.turn, run.helps, run.losses]).toEqual([2, 1, 0]);
  });
  it('waits indefinitely for the visitor and respects cancellation', () => {
    const run = new Run();
    run.advance(4.3);
    const x = run.x;
    run.grab();
    run.move(3.1);
    run.advance(15);
    expect(run.result).toBeNull();
    expect(run.back).toBe(0);
    run.release(true);
    expect(run.x).toBe(x);
    expect(run.bird).toBe('rolling');
    run.grab();
    run.move(3.1);
    run.release();
    run.advance(0.6);
    expect(run.result).toBe('lost');
  });
  it('distinguishes an unattended loss from a push', () => {
    const run = new Run();
    run.advance(13);
    expect(run.result).toBe('alone');
    run.pull();
    expect(run.cocked).toBe(true);
  });
  it('requires a second intervention to defeat the stop', () => {
    const run = new Run();
    run.losses = 1;
    run.pull();
    run.advance(1);
    expect(run.bird).toBe('gate');
    run.pull();
    run.advance(1.2);
    expect(run.result).toBe('lost');
    expect(run.guard).toBe(false);
  });
  it('allows a visitor to bypass the stop by carrying the bird over it', () => {
    const run = new Run();
    run.losses = 1;
    run.grab();
    run.move(3.4);
    run.release();
    run.advance(0.6);
    expect(run.bird).toBe('tray');
  });
  it.each([false, true])('checks whether the return actually succeeded, release=%s', (release) => {
    const run = new Run();
    run.losses = 2;
    run.pull();
    run.advance(2.2);
    expect(run.bird).toBe('caught');
    if (release) run.pull();
    run.advance(4.8);
    expect(run.result).toBe(release ? 'sprung' : 'foiled');
    expect(run.bird).toBe(release ? 'tray' : 'bench');
  });
  it('keeps working when left alone across a mix of frame times', () => {
    const run = new Run();
    for (let frame = 0; run.time < 120; frame++) {
      run.advance(frame % 7 === 0 ? 0.15 : 1 / 30);
      const pose = loftPose(acting(run), run);
      if (
        !Object.values(pose)
          .flat(2)
          .every((value) => typeof value !== 'number' || Number.isFinite(value))
      )
        throw new Error('Invalid pose at ' + run.time);
    }
    expect(run.rig).toBe(true);
    expect(run.catches).toBeGreaterThan(1);
  });
});
