import { describe, expect, it } from 'vitest';
import { buildHouse, standInThing } from '../../../../src/workshop/view/world/house/index.ts';
import { THINGS } from '../../../../src/workshop/view/world/contract.ts';
import { PLACEMENTS } from '../../../../src/workshop/view/world/house/furnish.ts';

describe('the house builds in Node', () => {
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

  it('is the same house every time (its imperfection is seeded)', () => {
    const a = buildHouse(standInThing), c = buildHouse(standInThing);
    expect(a.triangles).toBe(c.triangles);
    const pa = a.architecture[0]!.root.parts[0]!.geometry.getAttribute('position').array;
    const pc = c.architecture[0]!.root.parts[0]!.geometry.getAttribute('position').array;
    expect(Array.from(pa.slice(0, 300))).toEqual(Array.from(pc.slice(0, 300)));
  });
});
