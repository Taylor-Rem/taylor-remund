import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VIEWS, type Pose } from '../../../../src/workshop/view/world/contract.ts';
import { APPROACH, HUB, POSES, fovFor, poseFor } from '../../../../src/workshop/view/world/house/views.ts';
import { travel, waypoints } from '../../../../src/workshop/view/world/house/travel.ts';
import { clear, panes, solids } from '../../../../src/workshop/view/world/house/layout.ts';
import { PLACEMENTS, hangingBoxes, resolvePlacements, type Placement } from '../../../../src/workshop/view/world/house/furnish.ts';
import { STAND_IN_SIZES } from '../../../../src/workshop/view/world/house/stand-in.ts';
import { thing } from '../../../../src/workshop/view/world/things/index.ts';
import type { V3 } from '../../../../src/workshop/view/world/contract.ts';

/**
 * The things' sizes both ways: the stand-in's (what the page draws without the things) and the things' own (their
 * table in things/index.ts, read without building a mesh): the travel keeps clear of either.
 */
const SIZES: ReadonlyArray<[string, (p: Placement) => V3]> = [
  ['stand-in sizes', (p) => STAND_IN_SIZES[p.id].size],
  ['the things\' own sizes', (p) => thing(p.id).size],
];
type Box = { min: V3; max: V3; id: string };
/** Every placed thing's box: the hung ones from where they hang to their foot, the standing ones from the floor up. */
function thingBoxes(sizeOf: (p: Placement) => V3): Box[] {
  const at = resolvePlacements(PLACEMENTS, sizeOf);
  const out: Box[] = [];
  PLACEMENTS.forEach((p, i) => {
    if (p.hang !== undefined) return;
    const s = sizeOf(p), c = at[i]!, r = Math.max(s[0], s[2]) / 2;
    out.push({ id: p.key ?? p.id, min: [c[0] - r, c[1], c[2] - r], max: [c[0] + r, c[1] + s[1], c[2] + r] });
  });
  for (const h of hangingBoxes(sizeOf)) out.push({ id: 'hung', ...h });
  return out;
}
const NEAR = 0.5;
const inside = (boxes: readonly Box[], p: readonly number[]): Box | undefined => boxes.find((b) => [0, 1, 2].every((i) => p[i]! > b.min[i]! - NEAR && p[i]! < b.max[i]! + NEAR));
const distance = (b: Box, p: readonly number[]): number => Math.hypot(...[0, 1, 2].map((i) => Math.max(b.min[i]! - p[i]!, 0, p[i]! - b.max[i]!)));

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

  it('on a screen held upright and a tablet\'s too: every pose in the open air, and the travel between them clear of everything placed', () => {
    for (const [name, sizeOf] of SIZES) {
      const boxes = thingBoxes(sizeOf);
      for (const aspect of [390 / 844, 820 / 1180]) {
        for (const a of VIEWS) {
          if (a !== 'bench') expect(clear(poseFor(a, aspect).pos, 0.4), `${a} at ${aspect.toFixed(2)}`).toBe(true);
          for (const b of VIEWS) {
            if (a === b) continue;
            const pts = travel(poseFor(a, aspect), a, poseFor(b, aspect), b).samples(400);
            const blocked = pts.filter((p) => !clear(p, NEAR) || inside(boxes, p));
            expect(blocked.length, `${name}: ${a} -> ${b} at ${aspect.toFixed(2)}: ${JSON.stringify(blocked.slice(0, 3))} ${inside(boxes, blocked[0] ?? [])?.id ?? ''}`).toBe(0);
          }
        }
      }
    }
  });

  it('stands no view more than an arm\'s reach from anything that hangs, nor inside anything placed (with either size)', () => {
    // (an arm's reach: a metre; the hung things are nearer the eye than anything standing, and the head turns but
    // does not move, so the pose is the whole of it)
    const ARM = 1 / 0.3;
    for (const [name, sizeOf] of SIZES) {
      const boxes = thingBoxes(sizeOf);
      for (const v of VIEWS) {
        for (const aspect of [1.6, 390 / 844, 820 / 1180]) {
          const at = poseFor(v, aspect).pos;
          for (const b of boxes) if (b.id === 'hung') expect(distance(b, at), `${name}: ${v} at ${aspect.toFixed(2)}`).toBeGreaterThan(ARM);
          expect(inside(boxes, at)?.id, `${name}: ${v} at ${aspect.toFixed(2)}`).toBeUndefined();
        }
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

  it('goes through no wall, floor, beam, rail, hanging lamp or anything standing between any two views, by at least the near plane', () => {
    // every placed thing (the globes, cord and cup included), at the stand-in's sizes and at the things' own
    for (const [name, sizeOf] of SIZES) {
      const boxes = thingBoxes(sizeOf);
      expect(boxes.filter((b) => b.id === 'hung').length).toBeGreaterThan(0);
      for (const a of VIEWS) {
        for (const b of VIEWS) {
          if (a === b) continue;
          const tr = travel(pose(a), a, pose(b), b);
          const pts = tr.samples(400);
          const blocked = pts.filter((p) => !clear(p, NEAR) || inside(boxes, p));
          expect(blocked.length, `${name}: ${a} -> ${b}: ${JSON.stringify(blocked.slice(0, 3))} ${inside(boxes, blocked[0] ?? [])?.id ?? ''}`).toBe(0);
        }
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
