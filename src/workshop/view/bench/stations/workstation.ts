/**
 * Plan L2, a prototype behind a development switch (`/dev/bench/?work=1`, shell/bench-stage.ts): the workstation drawn
 * as the wheel and the ledger's fixture on it, alive (view/stations/workstation.ts). Only in development, and only on a
 * scene that has the machine (`withWorkstation`): its code is a chunk of its own that a production build never has (the
 * import below is inside `import.meta.env.DEV`, which the build replaces with false and drops), so the shipped page's
 * transfer does not grow. Its static body is handed to the set's pool (before the set); the parts view draws the
 * tokens with the pieces it registers (bench/part-pieces.ts).
 */
import { ORDER, type BenchStation } from '../station.ts';

/** The workstation's chuck (sim/scenes/bench.ts `WORKSTATION.chuck`): the scene has the machine when it has this mouth. */
const CHUCK = 'ws-chuck';

export const station: BenchStation = {
  name: 'workstation',
  order: ORDER.pool + 3,
  async make(k) {
    if (import.meta.env.DEV && (k.scene.mouths ?? []).some((m) => m.id === CHUCK)) {
      const { workstationViews } = await import('../../stations/workstation.ts');
      return workstationViews(k);
    }
    return null;
  },
};
