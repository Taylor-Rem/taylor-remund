/**
 * The UNDO lever (§ B2 X3, § D 8), alive: view/stations/undo.ts. Beside the Button, in the lamp's pool.
 * After the parts: the undo's hops are drawn over the parts view.
 */
import { LAYOUT, origin, undoAt } from '../../bench.ts';
import { createUndoView } from '../../stations/undo.ts';
import { timed } from '../../stations/timing.ts';
import { ORDER, type BenchStation } from '../station.ts';

export const station: BenchStation = {
  name: 'undo',
  order: ORDER.crew + 4,
  make(k) {
    // (plan L4, development only: a scene that moves the lever's body, the workstation's, moves its drawing with it)
    return timed('undo', createUndoView({ at: import.meta.env.DEV ? undoAt(k.scene) : origin(LAYOUT.stations.undo), seed: k.seed }));
  },
};
