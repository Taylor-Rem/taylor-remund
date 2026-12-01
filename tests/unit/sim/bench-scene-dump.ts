// Plan L4, stage 2: the default bench scene as plain data (every value; a unit factory as a marker), for
// `bench-scene-unchanged.test.ts`. Run by hand to record the snapshot from `main`:
//   node tests/unit/sim/bench-scene-dump.ts > tests/unit/sim/bench-scene-main.json
import { bench } from '../../../src/workshop/sim/scenes/bench.ts';
import type { SceneDesc } from '../../../src/workshop/sim/scene.ts';

/** The scene as JSON: every number, string and list as it is; a function (a unit factory, a feed) as its arity. */
export function sceneData(s: SceneDesc): string {
  return JSON.stringify(s, (_k, v: unknown) => (typeof v === 'function' ? `[function/${(v as (...a: unknown[]) => unknown).length}]` : v), 1);
}

if (import.meta.url === `file://${process.argv[1]}`) process.stdout.write(sceneData(bench));
