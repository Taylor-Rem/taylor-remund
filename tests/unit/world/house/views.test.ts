import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VIEWS, type Pose } from '../../../../src/workshop/view/world/contract.ts';
import { APPROACH, HUB, POSES, fovFor, poseFor } from '../../../../src/workshop/view/world/house/views.ts';
import { travel, waypoints } from '../../../../src/workshop/view/world/house/travel.ts';
import { clear, panes, solids } from '../../../../src/workshop/view/world/house/layout.ts';
import { hangingBoxes } from '../../../../src/workshop/view/world/house/furnish.ts';
import { STAND_IN_SIZES } from '../../../../src/workshop/view/world/house/stand-in.ts';

describe('the five views', () => {
  it('each has its painting written beside its pose', () => {
    const src = readFileSync(new URL('../../../../src/workshop/view/world/house/views.ts', import.meta.url), 'utf8');
    for (const v of VIEWS) {
      // a "The painting:" comment, then the pose
      expect(src, v).toMatch(new RegExp(`The painting:[^/]{80,}\\*/\\s*\\n\\s*${v}: P\\(`));
      expect(POSES[v].fov).toBeGreaterThan(10);
    }
  });

  it('every house view stands in the open air, as does its approach and the hub', () => {
    for (const v of VIEWS) {
      if (v !== 'bench') expect(clear(POSES[v].pos, 0.4), `${v} pose`).toBe(true);
      expect(clear(APPROACH[v], 0.4), `${v} approach`).toBe(true);
    }
    expect(clear(HUB, 0.4)).toBe(true);
  });

  it('on a screen held upright too: every pose in the open air, and the travel between them clear', () => {
    const hung = hangingBoxes((p) => STAND_IN_SIZES[p.id].size);
    const NEAR = 0.5;
    const inHung = (p: readonly number[]): boolean => hung.some((b) => [0, 1, 2].every((i) => p[i]! > b.min[i]! - NEAR && p[i]! < b.max[i]! + NEAR));
    const tall = 390 / 844;
    for (const a of VIEWS) {
      if (a !== 'bench') expect(clear(poseFor(a, tall).pos, 0.4), `${a} upright`).toBe(true);
      for (const b of VIEWS) {
        if (a === b) continue;
        const pts = travel(poseFor(a, tall), a, poseFor(b, tall), b).samples(400);
        const blocked = pts.filter((p) => !clear(p, NEAR) || inHung(p));
        expect(blocked.length, `${a} -> ${b} upright: ${JSON.stringify(blocked.slice(0, 3))}`).toBe(0);
      }
    }
  });

  it('a tall screen widens the lens, never past 82 degrees', () => {
    for (const v of VIEWS) {
      const wide = poseFor(v, 1.6), tall = poseFor(v, 390 / 844);
      expect(tall.fov).toBeGreaterThanOrEqual(wide.fov);
      expect(tall.fov).toBeLessThanOrEqual(82);
    }
    expect(fovFor(50, 1.6)).toBe(50);
    expect(fovFor(50, 1)).toBeGreaterThan(50);
  });
});

describe('the travel between views', () => {
  const pose = (v: (typeof VIEWS)[number]): Pose => POSES[v];

  it('goes through no wall, floor, beam, rail or hanging lamp between any two views, by at least the near plane', () => {
    // the hanging things (the globes, cord and cup included) at their measured sizes
    const hung = hangingBoxes((p) => STAND_IN_SIZES[p.id].size);
    expect(hung.length).toBeGreaterThan(0);
    const NEAR = 0.5;
    const inHung = (p: readonly number[]): boolean => hung.some((b) => [0, 1, 2].every((i) => p[i]! > b.min[i]! - NEAR && p[i]! < b.max[i]! + NEAR));
    for (const a of VIEWS) {
      for (const b of VIEWS) {
        if (a === b) continue;
        const tr = travel(pose(a), a, pose(b), b);
        const pts = tr.samples(400);
        const blocked = pts.filter((p) => !clear(p, NEAR) || inHung(p));
        expect(blocked.length, `${a} -> ${b}: ${JSON.stringify(blocked.slice(0, 3))}`).toBe(0);
      }
    }
  });

  it('takes about two seconds, eased at both ends, and arrives exactly', () => {
    for (const a of VIEWS) {
      for (const b of VIEWS) {
        if (a === b) continue;
        const tr = travel(pose(a), a, pose(b), b);
        expect(tr.duration).toBeGreaterThanOrEqual(1.6);
        expect(tr.duration).toBeLessThanOrEqual(2.6);
        const end = tr.at(1), start = tr.at(0);
        for (let i = 0; i < 3; i++) {
          expect(end.pos[i]).toBeCloseTo(pose(b).pos[i]!, 3);
          expect(start.pos[i]).toBeCloseTo(pose(a).pos[i]!, 3);
          expect(end.target[i]).toBeCloseTo(pose(b).target[i]!, 3);
        }
        // eased: the first and last hundredth move far less than the middle one
        const d = (k0: number, k1: number): number => Math.hypot(...[0, 1, 2].map((i) => tr.at(k1).pos[i]! - tr.at(k0).pos[i]!));
        expect(d(0, 0.01)).toBeLessThan(d(0.495, 0.505) * 0.2);
      }
    }
  });

  it('keeps to the loft between the loft views', () => {
    expect(waypoints(pose('room'), 'room', pose('vibe'), 'vibe')).not.toContainEqual(HUB);
    expect(waypoints(pose('room'), 'room', pose('relax'), 'relax')).toContainEqual(HUB);
  });
});

describe('the layout', () => {
  it('gives every pane a unit normal and a unit along at right angles to it', () => {
    const ps = panes();
    expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
    for (const p of ps) {
      expect(Math.hypot(...p.normal)).toBeCloseTo(1, 6);
      expect(Math.hypot(...p.along)).toBeCloseTo(1, 6);
      expect(p.normal[0] * p.along[0] + p.normal[1] * p.along[1] + p.normal[2] * p.along[2]).toBeCloseTo(0, 6);
      // normal × along is up (or up the slope)
      const up = p.normal[1] * p.along[2] - p.normal[2] * p.along[1];
      void up;
      const upY = p.normal[2] * p.along[0] - p.normal[0] * p.along[2];
      expect(upY).toBeGreaterThan(0);
      expect(p.width).toBeGreaterThan(0);
      expect(p.height).toBeGreaterThan(0);
    }
    expect(ps.filter((p) => p.kind === 'round')).toHaveLength(1);
    expect(ps.filter((p) => p.kind === 'skylight')).toHaveLength(1);
  });

  it('has solids with min below max', () => {
    for (const s of solids()) for (let i = 0; i < 3; i++) expect(s.min[i]!, s.name).toBeLessThan(s.max[i]!);
  });
});
