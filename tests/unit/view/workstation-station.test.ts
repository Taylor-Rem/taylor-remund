// Review 3 item 2: the `workstation` station file sits in the eagerly globbed station folder, so its registration (a
// 126-byte stub whose `make` answers null without the machine) is in the shipped home chunk. The shipped bench is
// indifferent to it: on a scene without the workstation it makes nothing, and `loadBench` passes a station that makes
// nothing by (view/bench.ts `loadBench`: `if (!v) continue;`): no view, no name, nothing in the set.
import { describe, expect, test } from 'vitest';
import { station } from '../../../src/workshop/view/bench/stations/workstation.ts';
import { bench } from '../../../src/workshop/sim/scenes/bench.ts';
import { benchStations } from '../../../src/workshop/view/bench.ts';
import type { BenchKit } from '../../../src/workshop/view/bench/station.ts';

describe('the workstation station on the shipped bench (review 3 item 2)', () => {
  test('on the shipped scene it makes nothing; it is found, and its nothing is passed by', async () => {
    const all = await benchStations();
    expect(all.some((s) => s.name === 'workstation')).toBe(true);
    expect(bench.mouths?.some((m) => m.id === 'ws-chuck')).toBe(false);
    const kit = { scene: bench } as unknown as BenchKit;
    expect(await station.make(kit)).toBeNull();
  });
});
