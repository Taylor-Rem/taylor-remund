import { describe, expect, it } from 'vitest';
import type { V3 } from '../../../../src/workshop/view/world/contract.ts';
import { EYE, GLASS_SET, HALL, ROUND, panes } from '../../../../src/workshop/view/world/house/layout.ts';
import { POSES, poseFor } from '../../../../src/workshop/view/world/house/views.ts';
import { makeCanyon } from '../../../../src/workshop/view/world/sky/land/canyon.ts';
import { sight, type P3 } from '../../../../src/workshop/view/world/sky/land/geo.ts';
import { houseDir, houseToMap } from '../../../../src/workshop/view/world/sky/space.ts';

// The round window faces the town, and the Vibe Corner's view stands on the line through it, by the map: the sky draws
// the land as seen from the house's EYE, so a thing's direction is its bearing from there; the camera at the vibe
// pose sees that direction through the glass if the ray from the pose crosses the glass's disc.
describe('the round window and the town', () => {
  const world = makeCanyon('a');
  const eye = houseToMap(EYE);
  const dirTo = (q: P3): V3 => {
    const s = sight(eye, q);
    return houseDir(s.az, s.el);
  };
  /** How far from the round glass's middle (as a share of its radius) the ray from p along d crosses the glass. */
  const through = (p: readonly number[], d: V3): number => {
    const zg = HALL.z1 + GLASS_SET;
    const k = (zg - p[2]!) / d[2];
    if (k <= 0) return Infinity;
    return Math.hypot(p[0]! + d[0] * k - ROUND.x, p[1]! + d[1] * k - ROUND.y) / ROUND.r;
  };

  it('faces south, toward the town', () => {
    const round = panes().find((p) => p.kind === 'round')!;
    const toTown = dirTo(world.town.centre);
    const cos = round.normal[0] * toTown[0] + round.normal[1] * toTown[1] + round.normal[2] * toTown[2];
    expect(cos).toBeGreaterThan(Math.cos((10 * Math.PI) / 180));
  });

  it('shows the town and the gondola falling to it from the Vibe Corner, on a wide screen and an upright one', () => {
    const things: Array<[string, P3]> = [['town', world.town.centre], ...world.town.lamps.map((l, i): [string, P3] => [`town lamp ${i}`, l])];
    for (const t of [0.35, 0.5, 0.75, 1]) things.push([`cable ${t}`, world.cable(t)]);
    for (const aspect of [1.6, 390 / 844]) {
      const pose = poseFor('vibe', aspect);
      for (const [name, q] of things) expect(through(pose.pos, dirTo(q)), `${name} at ${aspect.toFixed(2)}`).toBeLessThan(0.9);
    }
    // and the pose looks at the window, not past it
    const v = POSES.vibe;
    const look: V3 = [v.target[0] - v.pos[0], v.target[1] - v.pos[1], v.target[2] - v.pos[2]];
    expect(through(v.pos, look)).toBeLessThan(0.5);
  });
});
