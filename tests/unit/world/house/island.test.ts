import { describe, expect, it } from 'vitest';
import { STAND_IN_SIZES } from '../../../../src/workshop/view/world/house/stand-in.ts';
import { PLACEMENTS, VIEW_LIGHTS, hangingBoxes, lampId } from '../../../../src/workshop/view/world/house/furnish.ts';
import { F, HALL, roofY } from '../../../../src/workshop/view/world/house/layout.ts';

describe("the island in the hall's middle", () => {
  const island = PLACEMENTS.filter((p) => p.area === 'hall' && p.at[0] > 0 && p.at[0] < 20 && p.at[2] > 8 && p.at[2] < 24);

  it('is a rug with seating round it, under two globes on drops from the roof', () => {
    const ids = island.map((p) => p.id);
    expect(ids).toContain('rug');
    expect(ids).toContain('sofa');
    expect(ids.filter((i) => i === 'armchair').length).toBe(2);
    const globes = island.filter((p) => p.id === 'pendantGlobe');
    expect(globes.length).toBe(2);
    for (const g of globes) {
      expect(g.drop).toBeCloseTo(roofY(g.at[2]), 6);
      expect(g.hang!).toBeGreaterThan(F + 9);
      expect(g.drop!).toBeGreaterThan(g.hang!);
    }
  });

  it("lights the room's view with its globes, and the travel keeps clear of the whole drop", () => {
    for (const g of island.filter((p) => p.id === 'pendantGlobe')) {
      expect(VIEW_LIGHTS.room).toContain(lampId(g));
      const box = hangingBoxes((p) => STAND_IN_SIZES[p.id].size).find((b) => b.min[0] < g.at[0] && b.max[0] > g.at[0] && b.min[2] < g.at[2] && b.max[2] > g.at[2]);
      expect(box?.max[1]).toBeCloseTo(roofY(g.at[2]), 6);
    }
    // inside the hall
    for (const p of island) expect(p.at[0] > HALL.x0 && p.at[0] < HALL.x1 && p.at[2] > HALL.z0 && p.at[2] < HALL.z1).toBe(true);
  });
});
