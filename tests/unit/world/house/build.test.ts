import { describe, expect, it } from 'vitest';
import { buildHouse, soundScene, standInThing } from '../../../../src/workshop/view/world/house/index.ts';
import { THINGS } from '../../../../src/workshop/view/world/contract.ts';
import { PLACEMENTS, resolvePlacements } from '../../../../src/workshop/view/world/house/furnish.ts';
import { BAY, FB, HALL, HEARTH, ROCK_Z, panes } from '../../../../src/workshop/view/world/house/layout.ts';

describe('the house builds in Node', () => {
  it('gives the sound every pane the sky gets (the skylight and the round window included) and the fire in its firebox', () => {
    const b = buildHouse(standInThing);
    const s = soundScene(b);
    expect(s.panes).toBe(b.panes);
    expect(s.panes.map((p) => p.id).sort()).toEqual(panes().map((p) => p.id).sort());
    expect(s.panes.map((p) => p.kind)).toEqual(expect.arrayContaining(['skylight', 'round', 'wall']));
    expect(Math.abs(s.hearth[0] - HEARTH.x)).toBeLessThan(HEARTH.w / 2);
    // inside the firebox: behind the rock's face, over the bay's floor
    expect(s.hearth[2]).toBeLessThan(ROCK_Z + 0.5);
    expect(s.hearth[2]).toBeGreaterThan(ROCK_Z - 2);
    expect(s.hearth[1]).toBeGreaterThan(FB);
  });

  it('makes its pieces, its glass and its lamps from the stand-in things', () => {
    const b = buildHouse(standInThing);
    expect(b.architecture.length).toBeGreaterThan(10);
    expect(b.glass.length).toBe(b.panes.length);
    // every lamp is a glowing thing the house placed: a light one can see the source of
    expect(b.lamps.length).toBe(PLACEMENTS.filter((p) => standInThing(p.id).glow).length);
    expect(b.lamps.length).toBeGreaterThanOrEqual(4);
    expect(b.triangles).toBeGreaterThan(10000);
    for (const p of [...b.architecture, ...b.glass.map((g) => g.piece)]) expect(p.triangles, p.name).toBeGreaterThan(0);
  });

  it('places only things the contract names', () => {
    for (const p of PLACEMENTS) expect(THINGS).toContain(p.id);
  });

  it('lays things out by their sizes: backs to their walls, things on their supports, all inside the house', () => {
    const big = (): readonly [number, number, number] => [3, 2, 4];
    const where = resolvePlacements(PLACEMENTS, big);
    PLACEMENTS.forEach((p, i) => {
      const at = where[i]!;
      if (p.wall !== undefined) {
        const yaw = (p.yaw * Math.PI) / 180;
        const axis = Math.abs(Math.sin(yaw)) > Math.abs(Math.cos(yaw)) ? 0 : 2;
        expect(Math.abs(at[axis] - p.wall), `${p.id} against its wall`).toBeCloseTo(2.08, 6);
      }
      if (p.on !== undefined) {
        const s = PLACEMENTS.findIndex((q) => q.key === p.on);
        expect(at[1], `${p.id} on ${p.on}`).toBeCloseTo(where[s]![1] + 2 * (p.level ?? 1), 6);
      }
    });
    // with the stand-ins' sizes every footprint middle is inside the hall or the bay
    const b = buildHouse(standInThing);
    for (const t of b.things) {
      const [x, , z] = t.placement.at;
      const inHall = x > HALL.x0 && x < HALL.x1 && z > HALL.z0 && z < HALL.z1;
      const inBay = x > BAY.x0 && x < BAY.x1 && z > BAY.z0 && z < BAY.z1;
      expect(inHall || inBay, `${t.placement.id} at ${t.placement.at.join(', ')}`).toBe(true);
    }
  });

  it('is the same house every time (its imperfection is seeded)', () => {
    const a = buildHouse(standInThing), c = buildHouse(standInThing);
    expect(a.triangles).toBe(c.triangles);
    const pa = a.architecture[0]!.root.parts[0]!.geometry.getAttribute('position').array;
    const pc = c.architecture[0]!.root.parts[0]!.geometry.getAttribute('position').array;
    expect(Array.from(pa.slice(0, 300))).toEqual(Array.from(pc.slice(0, 300)));
  });
});
