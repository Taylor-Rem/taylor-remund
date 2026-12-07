// The land's bake off the page's thread: one message in (the eye, the resolution, coarse or full), one out (the
// bake, its arrays handed over without copying).

import { bakeLand } from './bake.ts';
import type { P3 } from './geo.ts';

const scope = self as unknown as Worker;

scope.onmessage = (e: MessageEvent<{ eye: P3; ppd: number; seed?: number; coarse?: boolean }>): void => {
  const b = bakeLand(e.data.eye, e.data.ppd, e.data.seed, e.data.coarse === true);
  scope.postMessage(b, [b.L0.buffer, b.L1.buffer, b.L2.buffer, b.marks.buffer, b.skyline.buffer, b.lights.buffer, b.cable.buffer, b.cableSeen.buffer, b.spray.buffer, b.fall.buffer]);
};
