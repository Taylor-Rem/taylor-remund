/**
 * Plan L2, a prototype behind a development switch (`/dev/bench/?work=1`, shell/bench-stage.ts): the workstation drawn
 * as the wheel and the ledger's fixture on it, alive (view/workstation/views.ts). Only in development, and only on a
 * scene that has the machine (`withWorkstation`). Its views are fetched by a dynamic import whose address the bundler
 * does not follow (`@vite-ignore`), inside `import.meta.env.DEV`: a production build has neither the call nor the
 * modules (a followed import, even a dead one, would have put their top-level code in the shipped chunks: measured),
 * so the shipped page's transfer does not grow; the development server serves them as any module. Its static body is
 * handed to the set's pool (before the set); the parts view draws the tokens with the pieces it registers
 * (bench/part-pieces.ts).
 */
import type { StationViewFactory } from '../../types.ts';
import { ORDER, type BenchKit, type BenchStation } from '../station.ts';

/** The workstation's chuck (sim/scenes/bench.ts `WORKSTATION.chuck`): the scene has the machine when it has this mouth. */
const CHUCK = 'ws-chuck';
/** The views' module, from here (development only: never followed by the bundler). */
const VIEWS = '../../workstation/views.ts';

export const station: BenchStation = {
  name: 'workstation',
  order: ORDER.pool + 3,
  async make(k) {
    if (import.meta.env.DEV && (k.scene.mouths ?? []).some((m) => m.id === CHUCK)) {
      const m = (await import(/* @vite-ignore */ VIEWS)) as { workstationViews(k: BenchKit): StationViewFactory[] };
      return m.workstationViews(k);
    }
    return null;
  },
};
