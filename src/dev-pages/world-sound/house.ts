// The house as the sound's page needs it: the glass, the hearth and the five views' places. Copied, not imported: the
// house is another builder's (builder-11), on branch worktree-agent-aa438e1de749c8f63 at commit 5b96ba76, and is not
// in this tree. Where each number came from:
//
//   PANES     src/workshop/view/world/house/layout.ts `panes()`, evaluated at 5b96ba76 (rounded to 0.001)
//   HEARTH    layout.ts `HEARTH.x` (41), `FB` (-5, the bay's floor) + 1 for the fire's height, `ROCK_Z` (9) + 0.6
//             for the firebox's middle, set into the rock
//   PLACES    src/workshop/view/world/house/views.ts `POSES` at 5b96ba76: each view's camera `pos`, and `target`
//             for which way it faces (the bench's is its own camera's nominal home at 1440x900)
//   OUTLINE   layout.ts `HALL`, `BAY`, `LOFT_X`, `EAST_OPENING` (the plan's walls, for drawing only)
//
// When the house moves, these go stale: the house's own page passes its live panes and hearth to createWorldSound.

import type { PaneSpec, V3, ViewId } from '../../workshop/view/world/contract.ts';

export const PANES: readonly PaneSpec[] = [
  { id: 'bench-window', centre: [7, 3.35, -5.45], normal: [0, 0, -1], along: [-1, 0, 0], width: 3.2, height: 2.7, kind: 'wall' },
  { id: 'clerestory', centre: [0, 12.4, -5.45], normal: [0, 0, -1], along: [-1, 0, 0], width: 22, height: 4.4, kind: 'wall' },
  { id: 'north-east', centre: [22, 7.05, -5.45], normal: [0, 0, -1], along: [-1, 0, 0], width: 7, height: 15.1, kind: 'wall' },
  { id: 'loft-north', centre: [-20, 15.1, -5.45], normal: [0, 0, -1], along: [-1, 0, 0], width: 7, height: 3.8, kind: 'wall' },
  { id: 'south-west', centre: [-6.5, 11.3, 42.45], normal: [0, 0, 1], along: [1, 0, 0], width: 6, height: 8.2, kind: 'wall' },
  { id: 'south-mid', centre: [4.5, 8.9, 42.45], normal: [0, 0, 1], along: [1, 0, 0], width: 6, height: 13, kind: 'wall' },
  { id: 'south-east', centre: [19, 7.1, 42.45], normal: [0, 0, 1], along: [1, 0, 0], width: 9, height: 16.6, kind: 'wall' },
  { id: 'west-low', centre: [-26.45, 3.4, 10.5], normal: [-1, 0, 0], along: [0, 0, 1], width: 5, height: 6.8, kind: 'wall' },
  { id: 'bay-east', centre: [48.45, 0.525, 21.5], normal: [1, 0, 0], along: [0, 0, -1], width: 24, height: 10.35, kind: 'wall' },
  { id: 'bay-south', centre: [39.05, 0.525, 34.45], normal: [0, 0, 1], along: [1, 0, 0], width: 16.9, height: 10.35, kind: 'wall' },
  { id: 'east-gable', centre: [30.45, 22.027, 18.5], normal: [1, 0, 0], along: [0, 0, -1], width: 47, height: 24.855, kind: 'wall' },
  { id: 'round', centre: [-19.5, 16.6, 42.45], normal: [0, 0, 1], along: [1, 0, 0], width: 4.8, height: 4.8, kind: 'round' },
  { id: 'skylight', centre: [-19.7, 30.854, 24], normal: [0, 0.819, 0.574], along: [1, 0, 0], width: 8.2, height: 9.766, kind: 'skylight' },
];

export const HEARTH: V3 = [41, -4, 9.6];

export interface Place {
  pos: V3;
  target: V3;
}

export const PLACES: Readonly<Record<ViewId, Place>> = {
  room: { pos: [-14.2, 17.2, 30], target: [16, -1.3, 6.5] },
  bench: { pos: [0, 21.8, 30.4], target: [0, 0.6, 1.2] },
  vibe: { pos: [-17.6, 17, 26], target: [-20, 16.2, 42] },
  relax: { pos: [29.5, 1.2, 25], target: [48, -1.5, 17.5] },
  // lying on the daybed under the skylight, looking up at it
  loft: { pos: [-19.7, 14.2, 21.4], target: [-19.7, 30.8, 25] },
};

export const facingOf = (p: Place): V3 => {
  const d: V3 = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};

/** The plan's outline (x, z): the hall, the bay, the loft's edge, the east wall's opening into the bay. */
export const OUTLINE = {
  hall: { x0: -26, x1: 30, z0: -5, z1: 42 },
  bay: { x0: 30, x1: 48, z0: 9, z1: 34 },
  loftX: -13,
  opening: { z0: 9, z1: 34 },
} as const;
