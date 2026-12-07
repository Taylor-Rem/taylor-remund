import { describe, expect, it } from 'vitest';
import { VIEWS } from '../../../../src/workshop/view/world/contract.ts';
import { HeadTurn } from '../../../../src/workshop/view/world/house/turn.ts';
import { POSES, turnLimits } from '../../../../src/workshop/view/world/house/views.ts';

const settle = (h: HeadTurn): void => {
  for (let i = 0; i < 300; i++) h.update(1 / 60);
};

describe('looking round from where one stands', () => {
  it('lets the head turn in every view of the house and not in the bench\'s', () => {
    for (const v of VIEWS) {
      const l = turnLimits(v);
      if (v === 'bench') expect(l).toBeNull();
      else {
        expect(l, v).not.toBeNull();
        for (const s of [l!.left, l!.right]) {
          expect(s).toBeGreaterThan(0);
          expect(s).toBeLessThanOrEqual(60);
        }
        expect(l!.up).toBeLessThanOrEqual(25);
        expect(l!.down).toBeLessThanOrEqual(35);
      }
    }
    const h = new HeadTurn(turnLimits);
    h.enter('bench');
    expect(h.active).toBe(false);
    h.by(30, 10);
    settle(h);
    expect([h.yaw, h.pitch]).toEqual([0, 0]);
  });

  it('holds the turn to the view\'s limits, eased on wall time, and keeps it where it is left', () => {
    const h = new HeadTurn(turnLimits);
    h.enter('relax');
    const l = turnLimits('relax')!;
    h.by(1000, 1000);
    expect(h.goal).toEqual({ yaw: l.left, pitch: l.up });
    // eased: not there in one frame, there in a few seconds
    h.update(1 / 60);
    expect(h.yaw).toBeGreaterThan(0);
    expect(h.yaw).toBeLessThan(l.left);
    settle(h);
    expect(h.yaw).toBeCloseTo(l.left, 3);
    expect(h.pitch).toBeCloseTo(l.up, 3);
    h.by(-5000, -5000);
    settle(h);
    expect(h.yaw).toBeCloseTo(-l.right, 3);
    expect(h.pitch).toBeCloseTo(-l.down, 3);
    // left alone, it stays
    settle(h);
    expect(h.yaw).toBeCloseTo(-l.right, 3);
    // a long pause in the wall clock (a tab come back) does not overshoot
    h.by(20, 0);
    h.update(5);
    expect(h.yaw).toBeLessThanOrEqual(-l.right + 20 + 1e-9);
  });

  it('lets the turn go on leaving, and the next view starts from its own pose', () => {
    const h = new HeadTurn(turnLimits);
    h.enter('room');
    h.by(40, -10);
    settle(h);
    h.leave();
    expect([h.yaw, h.pitch, h.active]).toEqual([0, 0, false]);
    h.by(10, 10);
    expect(h.goal).toEqual({ yaw: 0, pitch: 0 });
    h.enter('vibe');
    expect([h.yaw, h.pitch, h.active]).toEqual([0, 0, true]);
  });

  it('never turns the loft\'s upward look past the top of the sky', () => {
    const p = POSES.loft;
    const d = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]];
    const elevation = (Math.atan2(d[1]!, Math.hypot(d[0]!, d[2]!)) * 180) / Math.PI;
    expect(elevation + turnLimits('loft')!.up).toBeLessThan(89);
  });
});
