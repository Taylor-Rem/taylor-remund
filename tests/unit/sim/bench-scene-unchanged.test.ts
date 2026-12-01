// Plan L4, stage 2 (acceptance 4): the default bench scene comes out value for value as it was on `main` at 5692a10,
// before the workstation's belt layout was built. `bench-scene-main.json` was recorded there by
// `node tests/unit/sim/bench-scene-dump.ts` (every static, part, mouth, the runner, the Button, the cord, the stand; a
// unit factory as a marker: the units' own numbers are held by the opening's fingerprint, tests/scenario/opening.test.ts,
// which steps the whole bench with its crew for two minutes against a recording).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bench } from '../../../src/workshop/sim/scenes/bench.ts';
import { sceneData } from './bench-scene-dump.ts';

const MAIN = readFileSync(new URL('./bench-scene-main.json', import.meta.url), 'utf8');

describe('the default bench scene is unchanged (plan L4)', () => {
  test('every value as on main', () => {
    expect(JSON.parse(sceneData(bench))).toEqual(JSON.parse(MAIN));
    // (and byte for byte: key order, every float's last digit)
    expect(sceneData(bench)).toBe(MAIN);
  });
});
