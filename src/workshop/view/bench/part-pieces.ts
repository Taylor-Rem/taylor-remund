/**
 * (Plan L2, development only.) Pieces for loose parts that a development switch adds to the scene (the workstation's
 * tokens, `?work=1`): a station of that switch fills this while the bench loads (`BenchStation.make` runs before any
 * view is made), and the parts station (bench/stations/parts.ts) draws a part named here with its piece. Read only
 * under `import.meta.env.DEV`: a production build has none of it.
 */
import type { Piece } from '../kit/types.ts';

export const DEV_PART_PIECES = new Map<string, () => Piece>();
