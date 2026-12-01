/**
 * The whole bench (REWRITE.md § C, § G "P2"; ART-P2 § 3): the scene the
 * playable bench boots from. Data only, like `scenes/vignette.ts`: every
 * number is in ONE table, `AT`, and the scene below is derived from it.
 *
 * This is the blockout's table (L1): where every station stands, with a
 * plain box body for each piece that has arrived and for each stand-in of
 * a piece being built, so loose parts already meet them where they will
 * be. The machines engineer takes it over: a box here is a footprint, not
 * a collider design. The view's `LAYOUT` (`view/bench.ts`) carries the same
 * numbers for drawing and is checked against this table in
 * `tests/unit/view/bench.test.ts`.
 *
 * Conventions (art-direction § 2): 1 unit = Fetch's P1 body height (it is
 * drawn bigger this phase: view/bench.ts CREW_SCALE); bench top y = 0; +X to the visitor's right;
 * +Z toward the visitor; the back wall's face at z = -5. Statics are centre
 * + half extents; a yawed static turns about +Y by `yaw` degrees.
 */
import type { Pose, Vec3 } from '../types.ts';
import type { FetchRounds, MouthSpec, PartSpec, ProjectCrate, SceneDesc, StaticSpec, UnitFactory } from '../scene.ts';
import type { SimContext } from '../context.ts';
import { CRATE_EDGE, defaultHalfExtents } from '../parts.ts';
import { qaxis, qyaw } from '../math.ts';
import { belt, BELT_FIELDS, BELT_TUNING } from '../machines/belt.ts';
import { striker } from '../machines/striker.ts';
import { dock, DOCK_TUNING } from '../machines/dock.ts';
import { chute } from '../machines/chute.ts';
import { crates } from '../machines/crates.ts';
import { ledger } from '../machines/ledger.ts';
import { paintDial } from '../machines/paint-dial.ts';
import { press } from '../machines/press.ts';
import { toolwall } from '../machines/toolwall.ts';
import { openingStand } from '../machines/opening-stand.ts';
import { workstation } from '../machines/workstation.ts';
import { ledgerFixture, ledgerIds, type LedgerFixtureSpec } from '../machines/ledger-fixture.ts';
import type { FixtureFactory } from '../machines/shared/fixture.ts';
import { rampAt, rampDoor, rampLength } from '../ramp.ts';
import type { RampSpec } from '../ramp.ts';
import { undoLever } from '../machines/undo-lever.ts';
import { revert } from '../crew/revert.ts';
import { line } from '../machines/line.ts';
import { platen } from '../machines/platen.ts';
import { storefront } from '../machines/storefront.ts';
import { lamp } from '../machines/lamp.ts';
import { patch } from '../crew/patch.ts';
import type { PatchSpec } from '../crew/patch.ts';
import { FETCH_TUNING } from '../crew/fetch.ts';
import { lanePath } from '../path.ts';

interface Box {
  readonly c: Vec3;
  readonly half: Vec3;
  /** Degrees about +Y (0: good side to +Z). */
  readonly yaw?: number;
}

const DEG = Math.PI / 180;

/**
 * L2 (the owner's layout, 2026-11-24: "I like this one"; and "the button can be a little smaller. I don't think it was ever
 * meant to take center stage"): the Button's console is a find in the back left corner, under the tool wall, at this share
 * of the size it was built at (the whole piece: body, cover, counter, cap, tape). Its middle on the bench (x, z): as near
 * the corner as it stands with no tool or tool label on the wall behind it hidden from the home view (cover raised), and
 * with room behind it for Revert to stand and turn facing the visitor (`REVERT_BEHIND`).
 */
const CONSOLE_SCALE = 0.85;
const CONSOLE_AT = [-7.6, -1.65] as const;
/** L2: the bench's centre at the front, in the lamp's pool, where the Button stood: the opening stand's place (`OPENING_STAND`) and where the tells start from. */
const CENTRE: Vec3 = [-0.6, 0, 0.5];

/** The layout table. Tune here (and in the view's LAYOUT: the test holds them together). */
export const AT = {
  /** 18 × 10 (ART-P2 § 2). */
  bench: { minX: -9, maxX: 9, minZ: -5, maxZ: 5 },
  /**
   * The wall behind the bench: its body stands 9 high, above anything a hand can lift (7.5) or throw (7.2) a thing to,
   * so nothing passes over it (the drawn wall runs on up out of the picture; at 6 high a crate thrown from the top of
   * the lift went through the drawn boards, and Patch thrown up and back sailed over instead of meeting it).
   */
  backWall: { c: [0, 4.5, -5.15], half: [10.5, 4.5, 0.15] } as Box,

  // ── the back row: board, stool (the tool wall, lamp, sign and window hang on the wall: no bodies) ──
  /**
   * The whole switchboard (four live jacks; origin (-0.1, -4.38)) against the wall, in three bodies: the desk up to
   * the keyshelf's top (0.89), out to the shelf's front edge; the jack panel, frame and crest behind it, back from
   * the shelf; the runner's plank in front, low. Its six jack mouths and the stool's stop for each live jack, and a
   * point on the keyshelf (left of the writing ledge, clear of the pad), are measured from the piece.
   */
  board: { c: [-0.1, 0.445, -4.445], half: [2.6, 0.445, 0.545] } as Box,
  boardPanel: { c: [-0.1, 2.05, -4.67], half: [2.6, 1.16, 0.32] } as Box,
  boardRunner: { c: [0.425, 0.026, -3.46], half: [3.025, 0.026, 0.35] } as Box,
  jacks: {
    storefront: [-1.3, 1.46, -4.264] as Vec3, platen: [-0.28, 1.46, -4.264] as Vec3, belt: [0.72, 1.46, -4.264] as Vec3, lamp: [1.62, 1.46, -4.264] as Vec3,
    reserved1: [-2.15, 1.46, -4.264] as Vec3, reserved2: [-1.79, 1.46, -4.264] as Vec3,
  },
  /** Where the stool stands on the runner to work each live jack (x, z), and at rest (`stool` below). */
  stoolAt: { storefront: [-1.15, -3.46] as const, platen: [-0.13, -3.46] as const, belt: [0.87, -3.46] as const, lamp: [1.77, -3.46] as const },
  keyshelf: [1.4, 0.89, -4.1] as Vec3,
  /** The lamp's clamp on the wall rail (x, z): the view's LAYOUT `lamp` (the bench test holds them together). */
  lamp: [-3.1, -5] as const,
  /** Patch's stool, lowered (seat 0.62 over the runner's top 0.052), at rest at the runner's right end. */
  stool: { c: [3.02, 0.369, -3.46], half: [0.316, 0.317, 0.32] } as Box,

  // ── the middle row ──
  /** The UNDO lever (real piece, origin (-2.5, 0.3)): its console, quadrant and lever at home, as one box. */
  undo: { c: [-2.5, 0.983, 0.352], half: [0.79, 0.983, 0.462] } as Box,
  /** The phone on its easel. */
  phone: { c: [0.2, 0.36, 1.9], half: [0.21, 0.36, 0.15] } as Box,
  /** The reshaped platen (real piece, origin (3.14, 0.8)): its console (x 0.4..2.12, z -1.2..0.42 from the origin, the column, tank and PLATEN plate on it); its column; its tank. Its left stand, PLATEN.stand.left, is the end of Fetch's path. */
  platen: { c: [4.4, 0.31, 0.41], half: [0.86, 0.31, 0.81] } as Box,
  /** The platen's turntable on its round plinth, at the piece's front left: its cast foot (radius 0.59 round the seat) as a box. */
  platenPlinth: { c: [3.19, 0.31, 0.7], half: [0.59, 0.31, 0.59] } as Box,
  platenColumn: { c: [4.09, 1.5, 0.7], half: [0.12, 1.5, 0.12] } as Box,
  platenTank: { c: [4.58, 0.75, -0.06], half: [0.26, 0.75, 0.26] } as Box,
  /** The storefront (real piece, origin (7.6, -3.6)): its bounds, jack box and conduit included. */
  storefront: { c: [7.07, 1.415, -3.535], half: [1.74, 1.415, 0.535] } as Box,
  /** Shipped (P4, clay): four 1.0 × 1.0 pallets, 0.15 high. */
  pallets: [
    { c: [7.4, 0.075, -2.05], half: [0.5, 0.075, 0.5] },
    { c: [8.45, 0.075, -2.05], half: [0.5, 0.075, 0.5] },
    { c: [7.48, 0.075, -0.5], half: [0.5, 0.075, 0.5] },
    { c: [8.5, 0.075, -0.5], half: [0.5, 0.075, 0.5] },
  ] as readonly Box[],
  /** Their stacks of crates (fronts flush with the pallets' fronts): the back row 1.2 high, the front row 0.6. */
  stacks: [
    { c: [7.3975, 0.675, -1.85], half: [0.4975, 0.525, 0.3] },
    { c: [8.4525, 0.675, -1.85], half: [0.4975, 0.525, 0.3] },
    { c: [7.48, 0.375, -0.225], half: [0.475, 0.225, 0.225] },
    { c: [8.5, 0.375, -0.225], half: [0.475, 0.225, 0.225] },
  ] as readonly Box[],
  /** The mailbox on its post, the résumé clipboard on it (P4, clay): front right. */
  mailbox: { c: [8.25, 0.65, 4.2], half: [0.21, 0.65, 0.16] } as Box,
  /** Revert risen on its lift (real piece at the crew's 1.5, origin (-4.85, 0.3)). Its hatch's doors stand open either side, low. */
  revert: { c: [-4.832, 0.672, 0.372], half: [1.026, 0.672, 0.768] } as Box,

  // ── the Button's corner (L2: at the back left, under the tool wall) ──
  /** The console's size against the piece as built (the view draws it so: view/bench.ts LAYOUT `button`). */
  consoleScale: CONSOLE_SCALE,
  /** The Button's console (the body only). Deck top at y 1.04 × the scale. */
  console: { c: [CONSOLE_AT[0], 0.52 * CONSOLE_SCALE, CONSOLE_AT[1]], half: [1.05 * CONSOLE_SCALE, 0.52 * CONSOLE_SCALE, 0.76 * CONSOLE_SCALE] } as Box,
  /** The Button's cap on the console deck (the piece's CONSOLE.capX, capZ and the cap's top, 1.25, × the scale). */
  buttonCap: [CONSOLE_AT[0] + 0.32 * CONSOLE_SCALE, 1.25 * CONSOLE_SCALE, CONSOLE_AT[1] - 0.2 * CONSOLE_SCALE] as Vec3,

  // ── the front: the lane, the belt and its ends ──
  /**
   * The crate stack: ground point (x, z) of its bottom crate; L then M (two high, A1 round 7), a little off true. Between Fetch's
   * two runs, IN FRONT of the back run: Fetch takes from it facing the visitor, 0.95 from where it stands.
   */
  stack: [2.21, 1.75] as const,
  /**
   * Fetch's path of yellow tape (x, z), A1 round 7: a FRONT run just behind the belt's far rail from the lever to
   * past the phone (it feeds the belt near its left end, facing the visitor, so a crate rides past the lever and the
   * Button, under the striker and out through the dock), a short jog back beside the console, and a BACK run that
   * ends AT the platen's left stand (taken exactly: side-on, the seat straight ahead, arms out across its low left
   * edge) with the phone and the stack in front of it. Every run is at least Fetch's footprint (0.69) off every fixed
   * body (the belt's bed, the console, the phone), so it can always drive back to it (S5 round 3: a way back to a
   * point of its path closer than that to a body is never clear); but its last 0.3, by the platen's plinth. Every place it
   * handles is within 1.0 of where it stands (`runner.stands`, `reach` 1.10).
   */
  lane: { points: [[-2.9, 2.78], [1.16, 2.78], [1.16, 0.7], [2.2, 0.7]] as const, endInset: [0.6, 0.3] as const },
  /**
   * Where Fetch stands for each thing it handles (x, z on its path): the belt's feed (in front), the phone and the stack (in front), the tray (the path's end, side-on),
   * and (S5 R1) the chute's pad: the tape's left end, the pad's crate in profile, Fetch facing -x.
   */
  stands: { feed: [-2.2, 2.78] as const, phone: [1.16, 1.9] as const, stack: [1.16, 1.75] as const, tray: [2.2, 0.7] as const, pad: [-2.9, 2.78] as const },
  /**
   * S5 R1: the chute's pad: where a fresh crate lands when a plain crate ships (the deflector row's third, last slot; A1 tapes it).
   * One constant: the dock aims the chute's arc at it, Fetch's rounds take from it.
   */
  pad: [-3.91, 2.68] as const,
  /** R2: where a robot the dock refuses is thrown back to (x, z): Fetch's stand at the pad, else the next free place along its tape. */
  home: [[-2.9, 2.78], [-2.35, 2.78], [-1.8, 2.78], [-1.25, 2.78]] as const,
  /** S5 R1: the chute's throw onto the pad: the top of its arc (world y): a crate's bottom is 1.2 or more over the deflector row's slots 1 and 2 (x -5.9..-4.3) at every size; about 1.15 s in the air. */
  padApex: 3.6,
  /** S5 R1 (lead): the chute aims by the crate's near face: every size's face toward the stand lands at x -3.57 (an L centred at -3.97, an S at -3.80), 0.07 from Fetch's body at the stand. */
  padNear: [-3.57, 2.68] as const,
  /** The length of the row at the deflector's foot (three crates side by side), from its end right of the belt's control housing. */
  offBackRow: 2.4,
  /** The belt's feed point (x): where Fetch sets crates on the belt, right in front of where it stands; upstream of the striker. */
  beltFeed: -2.2,
  /** The platen's seat as the reshaped piece will have it (PLATEN.stand.left + 1.0: 0.6 inside its left foot, on the seat's own z). Today's piece is placed with its left foot where the new one's will be. */
  platenSeat: [3.19, 0.62, 0.7] as Vec3,
  /** Where along the lane Fetch starts (0 at a), with the loose crate in its hands: on the front run, left of the phone. */
  /** S5 R1: where on its front run Fetch starts (x): exactly where it started before the tape's left end moved 0.3 left for the pad (0.12 of the old path), so the first frame does not change. */
  fetchStartX: -1.8207539967061512,
  /**
   * A1 round 7: the stack is two high (its top within the arm's reach); today's third crate starts loose on the bench in
   * front of the Button's console, the first thing to pick up (clear of Fetch's front run and below the console's plate).
   */
  firstCrate: [-1.0, 0.225, 1.85] as Vec3,
  /** The loose crate's own starting point (its durable location until it first rests elsewhere). */
  looseCrate: [0.0, 0.225, 2.2] as Vec3,
  /**
   * Where on the lane Fetch fumbles (x, on its front run): in front of the UNDO lever, under the lamp, in profile; the
   * crate tumbles back off the run (A1 round 7: the run goes on past it, so it must land clear of the path) to rest
   * in front of the lever, between the run and the lever.
   */
  fumbleX: -1.6,
  // S5 R1: the slip's throw a little more back and none to the left (was [-0.4, 1.8, -1.3], resting at (-3.10, 2.65): on the
  // tape's new left end and against the pad): it now rests at about (-2.77, 1.85), between the run and the lever, 0.93
  // behind the run (clear of Fetch's footprint), in reach from it (1.10), 1.4 from the pad. Measured stable for x 0.05..0.1, z -2.4..-2.6.
  fumble: { heading: -Math.PI / 2, linvel: [0.08, 1.8, -2.5] as Vec3, angvel: [-5, 0, 0] as Vec3, offerHeading: 0 },
  /** The belt's bed (carrying surface at y 0.5) and its control housing at the left end (the `line` belt: dial, lever, lamp; x -7.34..-5.96). Belt length 10. A part run off the back by the deflector rests at its `off.back`, (-5.4, 2.68): beside the stack, at the lane's left end. */
  belt: { c: [-0.9, 0.25, 4.0], half: [5.0, 0.25, 0.52] } as Box,
  beltMotor: { c: [-6.65, 0.63, 4.1], half: [0.69, 0.63, 0.79] } as Box,
  /**
   * The striker (real piece, origin (2.975, 3.072), its post there): its post, base plate and cam housing (right of the
   * post) as one box, 1.1 high (the arm above, which parts on the belt pass under, is no body). Its hammer, over the
   * belt 0.375 left of the post, is `strikerHammer` (LINE.strikerX reads it): 1.5 from the belt's far end, right of the stack.
   */
  striker: { c: [3.175, 0.55, 3.072], half: [0.4, 0.55, 0.13] } as Box,
  strikerHammer: 2.6,
  /**
   * The dock (real piece, origin the door's middle at (5.92, 3.55), its ramp's straight run 0.5 longer than L1's so the platen's plate stands clear of its portal; its bay turned 40° toward the camera,
   * built in): its portal (2.08 tall; the lamp's cage stands above it) and bay as one box in the door's frame (yaw -50). The ramp from the belt is low and not a body here.
   */
  dock: { c: [6.207, 1.04, 3.309], half: [0.94, 1.04, 0.525], yaw: -50 } as Box,
  /** Where the dock's door (the piece's origin) stands: the ramp below is fitted to bring it here (view/bench.ts DOCK_REACH gives the same). */
  dockDoor: [5.92, 3.55] as const,
  /** The return chute's mouth (real piece at (-7.8, 0, 5), run 2, aim 12: its `mouth` socket), and how parts come out of it: onto the bench at about its `land` (-6.35, 2.79), left of the deflector's foot. */
  chute: { p: [-7.031, 1.23, 2.932] as Vec3, linvel: [1.7, 0.6, -0.36] as Vec3 },
} as const;

/**
 * Plan L4 (2026-12-01): the places a scene's layout may move, as ONE value, and every unit built from them reads it
 * (`benchBase`): the UNDO lever's body, the phone's, the crate stack, Fetch's tape and where he stands on it, the belt's
 * feed, where the dock throws a robot back to, the loose crates' starts, Fetch's start and his fumble, and the stretch of
 * belt Patch may cross. The default bench's places are `AT` itself; the workstation's
 * (`workPlaces()`, below its machine) are the belt layout, which `withWorkstation` puts in the scene it is given.
 */
export interface BenchPlaces {
  readonly undo: Box;
  readonly phone: Box;
  readonly stack: readonly [number, number];
  readonly lane: { readonly points: readonly (readonly [number, number])[]; readonly endInset: readonly [number, number] };
  readonly stands: { readonly feed: readonly [number, number]; readonly phone: readonly [number, number]; readonly stack: readonly [number, number]; readonly tray: readonly [number, number]; readonly pad: readonly [number, number] };
  readonly home: readonly (readonly [number, number])[];
  readonly beltFeed: number;
  /** Where on his tape Fetch starts, and where he fumbles: the point of the path nearest (x, z); z, if not given, his tape's first point's (a mark given as an x on its first run). */
  readonly fetchStartX: number;
  readonly fetchStartZ?: number;
  readonly fumbleX: number;
  readonly fumbleZ?: number;
  readonly fumble: { readonly heading: number; readonly linvel: Vec3; readonly angvel: Vec3; readonly offerHeading: number };
  readonly firstCrate: Vec3;
  readonly looseCrate: Vec3;
  /** The far end (x) of the stretch of belt Patch may cross (its near end is the motor's: `AT.beltMotor`); if not given, 0.75 short of the striker's hammer. */
  readonly crossTo?: number;
}
// (the default bench's places are `AT` itself: no second table, and nothing more in the shipped chunk)

/**
 * P4 S5: the crates are Taylor's projects ("the workshop is literally shipping my work", 2026-11-21), each by the id its
 * words are under in src/content/bench-projects.json (tests/unit/content/bench-projects.test.ts holds the two together).
 * The three with demonstrations to come (DEMO-CONCEPTS.md) are the three that stay where a visitor finds them: the ledger
 * repair in the large crate at the bottom of the stack, the report framework in the middle one on top of it, t-components
 * (the paint dial) in the loose crate in front of the console, the first thing to pick up. The other three take turns
 * on Fetch's rounds (`SPARES` below): Artificer starts in its hands.
 */
export const PROJECT_OF: Readonly<Record<string, string>> = {
  'crate-1': 'ledger',
  'crate-2': 'reports',
  'crate-3': 't-components',
  'crate-4': 'artificer',
  'crate-spare-1': 'support-desk',
  'crate-spare-2': 'clean-green',
};
/**
 * P4 D1: the ledger board, the Ledger Management System's thing (sim/machines/ledger.ts), in its crate (the large one at
 * the bottom of the stack). A loose part with state (the tokens are its own durable field, drawn, not bodies) and two
 * controls that ride on it. Its body: as large as the large crate's tray allows (view/kit/pieces/ledger-board/dims.ts says why), low (the hopper, the flag
 * and the plunger stand above its box). `half` is the view's too (view/kit/pieces/ledger-board/dims.ts holds the same).
 */
export const LEDGER = {
  unit: 'ledger',
  board: 'ledger-board',
  crate: 'crate-1',
  crank: 'ledger-crank',
  plunger: 'ledger-plunger',
  /** What the camera looks at when the board asks for it out on the bench (a pick target the view registers that is never pressed). */
  look: 'ledger-look',
  half: [0.38, 0.04, 0.215] as Vec3,
  mass: 0.1,
} as const;

/**
 * P4 D2b: the paint dial, t-components' thing (sim/machines/paint-dial.ts), in its crate (the small one in front of the
 * console). A loose part with one durable field (the scheme the workshop wears) and a knob that rides on it. Its body:
 * the fan of chips on its plate, the knob above it. `half` is the view's too (view/kit/pieces/paint-dial PAINT_DIAL).
 */
export const PAINT = {
  unit: 'paint',
  dial: 'paint-dial',
  crate: 'crate-3',
  knob: 'paint-dial-knob',
  half: [0.155, 0.036, 0.1] as Vec3,
  mass: 0.02,
} as const;

/**
 * P4 D3: the report press, the Report Generation Framework's thing (sim/machines/press.ts), in its crate (the middle one,
 * on top of the stack). A loose part with state (what its two holders show and the copies in its drawer are its own
 * durable fields, drawn) and one lever that rides on it; and its envelope, the one real loose part it makes, which starts
 * in the press (`stowedIn` the press) and comes home to it after it ships. The press's body is its iron and its wooden
 * base, about a small crate's footprint (its holders, its lever and its arm stand above the box); `bed` is where the
 * envelope sits on the spring arm, from the body's middle. view/kit/pieces/report-press/dims.ts holds the same numbers.
 */
export const PRESS = {
  unit: 'press',
  body: 'report-press',
  envelope: 'report-envelope',
  crate: 'crate-2',
  lever: 'press-lever',
  /** Its own look box (the view registers it, never pressed): what it asks the camera to frame off its tray. */
  look: 'report-press-look',
  half: [0.2625, 0.0875, 0.2] as Vec3,
  mass: 0.22,
  envelopeHalf: [0.14, 0.008, 0.09] as Vec3,
  envelopeMass: 0.02,
  bed: [0.33125, 0.1355, -0.00625] as Vec3,
  /** What its crate's tray must allow it (ProjectCrate.thing): the sheets' top over the tray's floor (the lever, resting back, crosses lower), and its depth. */
  thing: { height: 0.68, depth: 0.5 },
} as const;

/**
 * P4 T2: the tool wall (sim/machines/toolwall.ts). Eight tools, each a loose part (kind `tool`) that starts on its peg.
 * Per tool: its body (`half`: the kit's tool bounds, view/kit/pieces/toolwall), where its middle hangs and how it is
 * turned there (`at`, `q`: the board at view/bench.ts LAYOUT `toolwall`, the kit's `hangOf`; tests/unit/view/toolwall.test.ts
 * holds them together), its weight, and its size and material (its note: § B1 property table).
 *   laravel: open-ended spanner (rings)    vue: screwdriver          php: claw hammer (heavy, low)
 *   python: pliers                          rust: flat file           sql: try-square
 *   flutter: flat paint brush               claude-code: hand-cranked drill (the owner chooses between candidates)
 * The board is a body (`board`): a thrown thing meets its face, not the wall behind it; from 1.4 up only (its lowest unit
 * is left to the wall behind: under Revert's height a body there would keep Revert from the bench's back left corner).
 */
export const TOOLWALL = {
  unit: 'toolwall',
  sheet: 'toolwall-sheet',
  look: 'toolwall-look',
  board: { c: [-7.35, 3.705, -4.938], half: [2.76, 2.305, 0.05] } as Box,
  tools: {
    laravel: { half: [0.1696, 0.5645, 0.05], at: [-8.6436, 3.6235, -4.813], q: [0, 0, 0, 1], size: 'M', material: 'metal', mass: 0.12 },
    vue: { half: [0.0893, 0.575, 0.0948], at: [-6.95, 3.703, -4.768], q: [0, 0, 0, 1], size: 'S', material: 'wood', mass: 0.06 },
    php: { half: [0.3515, 0.583, 0.0819], at: [-5.5805, 3.698, -4.788], q: [0, 0, 0, 1], size: 'L', material: 'metal', mass: 0.2 },
    python: { half: [0.1815, 0.5211, 0.0703], at: [-8.6475, 1.7661, -4.803], q: [0, 0, 0, 1], size: 'M', material: 'metal', mass: 0.1 },
    rust: { half: [0.078, 0.6, 0.078], at: [-7.01, 1.878, -4.788], q: [0, 0, -Math.SQRT1_2, Math.SQRT1_2], size: 'S', material: 'metal', mass: 0.08 },
    sql: { half: [0.28, 0.49, 0.054], at: [-5.472, 1.774, -4.809], q: [0, 0, 0, 1], size: 'M', material: 'wood', mass: 0.08 },
    flutter: { half: [0.145, 0.5395, 0.058], at: [-8.7305, 5.068, -4.81], q: [0, 0, -Math.SQRT1_2, Math.SQRT1_2], size: 'S', material: 'wood', mass: 0.05 },
    'claude-code': { half: [0.2136, 0.586, 0.1158], at: [-6.866, 5.4136, -4.7268], q: [0, 0, Math.SQRT1_2, Math.SQRT1_2], size: 'L', material: 'metal', mass: 0.18 },
  } as Readonly<Record<string, { half: Vec3; at: Vec3; q: readonly [number, number, number, number]; size: 'S' | 'M' | 'L'; material: 'metal' | 'wood'; mass: number }>>,
} as const;
/** A tool's part id, its place (a mouth), and the box a look at it out on the bench asks for. */
export const toolId = (kind: string): string => `tool-${kind}`;
export const pegId = (kind: string): string => `peg-${kind}`;
export const toolLook = (kind: string): string => `tool-${kind}-look`;
/** The half extents along the world axes of a body of half extents `h` turned by `q` about Z only (the tools hang in the board's plane). */
function zTurnedHalf(h: Vec3, q: readonly [number, number, number, number]): Vec3 {
  const a = 2 * Math.atan2(q[2], q[3]);
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return [h[0] * c + h[1] * s, h[0] * s + h[1] * c, h[2]];
}
const TOOL_PARTS: readonly PartSpec[] = Object.entries(TOOLWALL.tools).map(([kind, t]) => ({ id: toolId(kind), kind: 'tool' as const, size: t.size, material: t.material, colour: 'bare', label: '', station: 'tools' as const, name: `name.tool.${kind}`, pose: { p: t.at, q: [...t.q] as [number, number, number, number] }, half: t.half, mass: t.mass, stowedIn: TOOLWALL.unit }));
/**
 * Each tool's place on the board, a mouth (tap-then-tap and the keys set a tool down at it: `drop` is where its middle
 * hangs, less its half height, so a tool placed there is where it hangs): its body's box where it hangs, a little more
 * all round, out from the board as far as the wall takes a tool back (`TOOLWALL_TUNING.catchDepth`).
 */
const TOOL_MOUTHS: readonly MouthSpec[] = Object.entries(TOOLWALL.tools).map(([kind, t]) => {
  const w = zTurnedHalf(t.half, t.q);
  return { id: pegId(kind), machine: TOOLWALL.unit, station: 'tools' as const, c: [t.at[0], t.at[1], t.at[2] + 0.25] as Vec3, half: [w[0] + 0.08, w[1] + 0.08, 0.3] as Vec3, drop: [t.at[0], t.at[1] - t.half[1] - 0.01, t.at[2]] as Vec3 };
});

/** Each project crate's latch, its card's plate and its card (sim/machines/crates.ts registers them); the ledger's crate holds its board, the framework's its press, t-components' its paint dial. */
export const PROJECT_CRATES: readonly ProjectCrate[] = Object.entries(PROJECT_OF).map(([crate, project]) => ({ crate, project, lid: `${crate}-lid`, plate: `${crate}-plate`, card: `${crate}-card`, ...(crate === LEDGER.crate ? { holds: LEDGER.board } : crate === PRESS.crate ? { holds: PRESS.body, thing: PRESS.thing } : crate === PAINT.crate ? { holds: PAINT.dial } : {}) }));

const e = CRATE_EDGE;
export const pose = (p: Vec3, yaw = 0): Pose => ({ p, q: qyaw(yaw) });
const box = (id: string, b: Box, extra: Partial<StaticSpec> = {}): StaticSpec => ({ id, shape: { type: 'box', half: b.half }, pose: pose(b.c, (b.yaw ?? 0) * DEG), ...extra });
/** Fetch's lane as the path it rides (S5 round 2: runs of tape, corners rounded): fractions along it, and points on it. */
const lanePathOf = (L: BenchPlaces) => lanePath(L.lane.points, FETCH_TUNING.cornerRadius * CREW_SCALE);
/** The fraction of the path at the point of it nearest (x, z) (a mark given as an x is on its first run: z its first point's). */
const laneT = (L: BenchPlaces, x: number, z = L.lane.points[0]![1]): number => lanePathOf(L).nearest(x, z) / lanePathOf(L).length;
const lanePoint = (L: BenchPlaces, t: number): [number, number] => lanePathOf(L).at(t * lanePathOf(L).length);

/** Unpainted wood: a fresh crate's colour. */
export const BARE = 'bare'; // (TOOL_PARTS above spells it: they are made before this line)

// ───────────── the line (S2): derived from AT, never a number of its own except where noted ─────────────

/** The crew's size against P1's (ART-P2 § 2: drawn 1.5× since L1 round 2). Fetch's body and tuning scale by it. */
export const CREW_SCALE = 1.5;
const FETCH_HALF = defaultHalfExtents('robot', 'M').map((h) => h * CREW_SCALE) as unknown as Vec3;

export const beltTop = AT.belt.c[1] + AT.belt.half[1];
const beltEnd = AT.belt.c[0] + AT.belt.half[0];

/**
 * The dock's roller ramp (sim/ramp.ts), owned here. Its shape constants are the dock piece's (DOCK in
 * view/kit/pieces/dock/dims.ts: a 40° turn, the lead and lip, the sill, the first roller 0.12 past the
 * belt's bed); it starts at the belt's far end and is fitted, the piece's way (`fitRamp`), to bring the
 * door as near `AT.dockDoor` as a bend no tighter than 0.75 allows. The door then stands at
 * `LINE.door.origin`: that is where the dock piece goes (placed with no yaw, `turn` 40).
 */
const RAMP_SHAPE = { turn: 40, lead: 0.12, lipZ: 0.24, sillY: 0.1, gap: 0.12, width: 0.92 } as const;
const RAMP: RampSpec = (() => {
  const t = RAMP_SHAPE.turn * DEG;
  const start: Vec3 = [beltEnd + RAMP_SHAPE.gap, beltTop, AT.belt.c[2]];
  const d = RAMP_SHAPE.lead + RAMP_SHAPE.lipZ;
  const radius = Math.max(0.75, Math.min(2.2, (start[2] - AT.dockDoor[1] - d * Math.sin(t)) / (1 - Math.cos(t))));
  const approach = Math.max(0, AT.dockDoor[0] - start[0] - radius * Math.sin(t) - d * Math.cos(t));
  return { start, approach, radius, turn: RAMP_SHAPE.turn, lead: RAMP_SHAPE.lead, lipZ: RAMP_SHAPE.lipZ, topY: beltTop, sillY: RAMP_SHAPE.sillY, width: RAMP_SHAPE.width };
})();
const DOOR = rampDoor(RAMP);

/** Where the line's machines stand and what they reach, all read from `AT`. */
/**
 * The motor end's deflector, as the simulation owns it (the belt piece draws it: `DEFLECT` in
 * view/kit/pieces/belt/dims.ts; tests/unit/sim/deflector.test.ts holds the two together). In belt space
 * (x from the belt's left end, z from its centre line): the deflector crosses the belt from the near rail
 * at x 0.95 to the far edge at x 0.07; a reversed part meets it about `meet` from the end, goes off the
 * BACK through the 1.0 gap in the far rail and down the slide, and comes to rest at `rest`. Nothing may be
 * dropped onto the belt within `clear` of the end (that is the deflector's).
 */
const DEFLECTOR = { meet: 0.29, rest: [0.5, -1.32] as const, clear: 1.1 } as const;
const OFF_BACK: Vec3 = [AT.belt.c[0] - AT.belt.half[0] + DEFLECTOR.rest[0], 0, AT.belt.c[2] + DEFLECTOR.rest[1]];
/**
 * S7: the slide's foot as a row (world x of its ends): from just clear of the return chute's mouth (a part
 * coming back up it must not be blocked) to where Fetch's footprint reaches at the lane's left end (it
 * overshoots every stop, as far as the lane's end: a part set down closer would be knocked by its next lap). Parts
 * guided off the back fill it from the far (chute) end, side by side. (A part coming back up the chute
 * lands about 0.7 in from its mouth: on the row's far end, if something stands there.)
 */
const OFF_BACK_ROW_MIN = Math.max(AT.chute.p[0] + 0.45, AT.beltMotor.c[0] + AT.beltMotor.half[0] + 0.05);
const OFF_BACK_ROW = {
  // A1 round 6: and right of the belt's control housing, which hides the bench behind it from the home framing; three
  // crates' room (2.4) long, and never into Fetch's reach of its path's start
  minX: OFF_BACK_ROW_MIN,
  maxX: Math.min(OFF_BACK_ROW_MIN + AT.offBackRow, Math.min(...AT.lane.points.map((p) => p[0])) - Math.hypot(FETCH_HALF[0], FETCH_HALF[2])),
} as const;

/** The belt's surface speed as its settings ask (read from the world, not from the belt): the dock's rollers keep up with it. */
const beltFeed = (ctx: SimContext): number => (ctx.setting('belt', BELT_FIELDS.running) === true ? (BELT_TUNING.speeds[(ctx.setting('belt', BELT_FIELDS.speed) as number) - 1] ?? 0) : 0);

export const LINE = {
  belt: { from: AT.belt.c[0] - AT.belt.half[0], to: beltEnd, top: beltTop, z: AT.belt.c[2], halfWidth: AT.belt.half[2], offBack: OFF_BACK, offBackRow: OFF_BACK_ROW, deflectAt: AT.belt.c[0] - AT.belt.half[0] + DEFLECTOR.meet },
  /** The striker's arm crosses the belt at its post's x. */
  strikerX: AT.strikerHammer,
  /** The roller ramp from the belt's far end to the dock's sill. */
  ramp: RAMP,
  /** The dock's door: its origin (where the dock piece stands), the middle of its sill, and the way in. */
  door: DOOR,
} as const;

/** The ramp's colliders: a bridge over the gap from the belt's bed, then short yawed slabs along its centre line, each at its middle's height. */
const RAMP_STATICS: readonly StaticSpec[] = (() => {
  const n = 5;
  const len = rampLength(RAMP);
  const bridge: StaticSpec = { id: 'dock-ramp-0', shape: { type: 'box', half: [RAMP_SHAPE.gap / 2 + 0.04, beltTop / 2, RAMP.width / 2] }, pose: pose([beltEnd + RAMP_SHAPE.gap / 2, beltTop / 2, AT.belt.c[2]]), friction: 0.9 };
  return [bridge, ...Array.from({ length: n }, (_, i) => {
    const m = rampAt(RAMP, ((i + 0.5) * len) / n);
    const top = m.p[1];
    return { id: `dock-ramp-${i + 1}`, shape: { type: 'box' as const, half: [len / n / 2 + 0.04, top / 2, RAMP.width / 2] as Vec3 }, pose: { p: [m.p[0], top / 2, m.p[2]] as Vec3, q: qyaw(Math.atan2(-m.hz, m.hx)) }, friction: 0.9 };
  })];
})();

const L = LINE.belt;
/** The ramp's footprint (x, z bounds of its centre line, widened by half its width). */
const rampBox = (() => {
  const pts = Array.from({ length: 33 }, (_, i) => rampAt(RAMP, (rampLength(RAMP) * i) / 32).p);
  const w = RAMP.width / 2;
  return { minX: Math.min(...pts.map((p) => p[0])) - w * 0.2, maxX: Math.max(...pts.map((p) => p[0])) + w * 0.5, minZ: Math.min(...pts.map((p) => p[2])) - w, maxZ: Math.max(...pts.map((p) => p[2])) + w };
})();
/** The mouths (§ B1 law 2). A part rests in one when its centre is inside. */
const lineMouths = (P: BenchPlaces): readonly MouthSpec[] => [
  // the belt: its whole carrying surface, anything resting on it (centre above the surface)
  { id: 'belt', machine: 'belt', station: 'line', c: [(L.from + L.to) / 2, L.top + 1.5, L.z], half: [(L.to - L.from) / 2, 1.5, L.halfWidth], drop: [Math.max(L.from + DEFLECTOR.clear, P.beltFeed), L.top, L.z - 0.22] },
  // the dock: its ramp from the belt's end to the sill (and the bench either side of it)
  { id: 'dock', machine: 'dock', station: 'line', c: [(L.to + rampBox.maxX) / 2, 1.3, (rampBox.minZ + rampBox.maxZ) / 2], half: [(rampBox.maxX - L.to) / 2, 1.3, (rampBox.maxZ - rampBox.minZ) / 2], drop: rampAt(RAMP, 0.2).p },
];

/**
 * The crates that wait behind the dock door at the start and come up the chute as crates ship (§ D 7; R3's last
 * resort). P4 S5: two, not three, both small, and each a project: with the four on the bench, Taylor's six projects.
 * Small, because on Fetch's rounds it is the small crate it starts with that ships, lap after lap (the stack's two stay
 * where they are until a hand moves them): the dock sends up the same size first, a crate that has waited behind the
 * door before one that has just shipped, so with these two the small crates take turns, and each lap ships another
 * project, which comes back up the chute as itself two laps on. Their ids stay what they were (tests, saves).
 */
const SPARES = ([1, 2] as const).map((n) => ({ id: `crate-spare-${n}`, kind: 'crate' as const, size: 'S' as const, material: 'wood' as const, colour: BARE, label: '', station: 'line' as const, name: `name.project.${PROJECT_OF[`crate-spare-${n}`]}`, pose: pose([0, -4, 0]), shipped: true }));

// ───────────── S4: the Button's ladder, Revert, the UNDO lever (numbers from AT, plus Revert's own places) ─────────────

/**
 * Revert's places on the bench (x, z, heading; 0 faces the visitor) and its track between them. Home is
 * its hatch (`AT.revert`); `button` (A1 round 7; L2: the console in the back left corner) is BEHIND the console,
 * facing the visitor over it, its arm (front left, screen left) toward the guard parked open behind the cap
 * (`REVERT_BEHIND_CONSOLE`), between the console and the wall; `park` is right of centre, behind the phone and the
 * platen, where the window's light falls across the bench. The track (L2) runs from the hatch straight back to
 * `REVERT_BEHIND`, left along behind the console to the Button spot (a corner of the track: it cannot back up, so it
 * stands where it can turn on the spot to leave), back right to the same corner, forward again clear of the switchboard's
 * runner, and right across behind the lever to the park. Its 2.05 x 1.54 body sweeps a circle of radius 1.28 as it turns on the spot:
 * at every corner of the track that circle clears the console, the wall, the lever, Fetch's runs, the platen and
 * Patch's runner (tests/unit/sim/revert-stand.test.ts).
 */
const REVERT_TURN = Math.hypot(AT.revert.half[0], AT.revert.half[2]);
const REVERT_BEHIND = AT.console.c[2] - AT.console.half[2] - REVERT_TURN - 0.04;
/**
 * Behind the console, facing the visitor over it (heading 0), on its track: as near as it can stand and still
 * turn on the spot to leave (0.04 more than its turning circle off the console's back), and across so that its
 * shoulder (0.64 left of its middle at the crew's scale) is in line with the Button's cap.
 */
const REVERT_BEHIND_CONSOLE = { x: AT.buttonCap[0] + 0.64, z: REVERT_BEHIND } as const;
const REVERT_PARK = { x: 1.9, z: -1.8 } as const;
/** L2: where the track turns at the back, straight behind the hatch: its way to the Button and back. */
const REVERT_BACK = [AT.revert.c[0], REVERT_BEHIND] as const;
export const REVERT = {
  home: { x: AT.revert.c[0], z: AT.revert.c[2], heading: 0 },
  button: { x: REVERT_BEHIND_CONSOLE.x, z: REVERT_BEHIND_CONSOLE.z, heading: 0 },
  park: { x: REVERT_PARK.x, z: REVERT_PARK.z, heading: -0.35 },
  path: [
    [AT.revert.c[0], AT.revert.c[2]],
    REVERT_BACK,
    [REVERT_BEHIND_CONSOLE.x, REVERT_BEHIND_CONSOLE.z], // the Button spot, a corner of the track
    REVERT_BACK,
    [AT.revert.c[0], REVERT_PARK.z],
    [REVERT_PARK.x, REVERT_PARK.z],
  ] as readonly (readonly [number, number])[],
  /** S7: where the visitor is (Fetch's `outward`): it sweeps a part from its far side, facing them. */
  outward: [0, 1.6, 14] as Vec3,
} as const;

/** Revert's body: a loose part (kind robot), heavy; it starts down its hatch (its durable place is on the hatch). */
const S4_PARTS = [
  { id: 'revert', kind: 'robot' as const, size: 'L' as const, material: 'metal' as const, colour: 'steel', label: '', station: 'button' as const, name: 'name.revert', pose: pose(AT.revert.c), half: AT.revert.half, mass: 3 },
];

/** Rungs 2 to 4: every station a rung may misfire, at a point on it; "nearest" is from the Button's cap. */
const s4Ladder = (P: BenchPlaces) => ({
  stations: [
    { id: 'undo-lever', at: P.undo.c },
    { id: 'striker', at: AT.striker.c },
    { id: 'cord', at: AT.jacks.storefront },
    { id: 'belt', at: AT.belt.c },
    { id: 'dock', at: AT.dock.c },
    { id: 'chute', at: AT.chute.p },
    { id: 'lamp', at: AT.jacks.lamp },
  ],
  lamp: 'lamp',
  lever: 'undo-lever',
  cord: 'cord',
  stackAt: P.stack,
  stackRadius: 0.6,
  cover: 'button-cover',
  coverName: 'name.button.cover',
});

/**
 * R3: the bench always heals. A crate Fetch may not carry, not stirred for `stir` seconds, goes back into circulation
 * (a pile only after `pile`); Fetch dry for `after` seconds, Revert takes in the scene first.
 */
export const REVERT_HEAL = { after: 20, stir: 8, pile: 30 } as const;

const s4Units = (P: BenchPlaces) => [
  undoLever({ id: 'undo-lever', station: 'button', name: 'name.undo-lever' }),
  revert({
    id: 'revert-crew',
    body: 'revert',
    station: 'button',
    name: 'name.revert',
    home: REVERT.home,
    button: REVERT.button,
    park: REVERT.park,
    path: REVERT.path,
    outward: REVERT.outward,
    stack: { at: P.stack, radius: 0.6, max: 2 },
    start: 'below',
    parkAfter: 120,
    awayGap: 4,
    pad: { at: AT.pad, radius: 0.45 },
    heal: REVERT_HEAL,
  }),
];

// ───────────── Fetch's rounds (S5): positions from AT and the belt's mouth; the pace and the cap are its own ─────────────

/**
 * In play mode Fetch takes the top fresh crate off the stack and sets it on the belt's motor end (the
 * belt mouth's drop point), at most one every `every` seconds and never more than `cap` in play
 * (riding the belt or rolling through the dock, plus the one in its hands); only while the belt runs
 * forward. At the middle speed a crate takes about nine seconds from the drop to the door, so about two
 * ride at once: the striker plays a note every few seconds, and a stopped belt never floods.
 * The layout must keep the stack and the drop within Fetch's reach (`runner.reach`; without it P2's
 * `(FETCH_TUNING.reach + handForward) × CREW_SCALE`, 2.50) of where it stands for each (`runner.stands`;
 * without one, the nearest point of its path between its stops). `canRunLap(bench)` says which place fails.
 */
const fetchRounds = (P: BenchPlaces): FetchRounds => ({
  stack: P.stack,
  stackRadius: 0.55,
  pad: AT.pad,
  padRadius: 0.45,
  mouth: 'belt',
  inPlay: ['belt', 'dock'],
  cap: 3,
  every: 5,
  feedWhen: [
    { target: 'belt', field: BELT_FIELDS.running, is: true },
    { target: 'belt', field: BELT_FIELDS.direction, is: 'forward' },
  ],
});
// ───────────── the Patchlamp station (S3): the cord's four lines, the phone line, Patch, the platen, the storefront, the lamp ─────────────

/**
 * The station's numbers, read from `AT` where `AT` has them: the whole board's six measured jack mouths
 * (`AT.jacks`, A1), the stool's stops (`AT.stoolAt`) and a keyshelf point (`AT.keyshelf`) are there.
 */
export const PATCHLAMP = (() => {
  /** Left to right: two capped RESERVED jacks, then STOREFRONT, PLATEN, BELT, LAMP (the whole board's mouths, measured: `AT.jacks`). */
  const jacks = [
    { id: 'jack-reserved-1', name: 'name.jack.reserved', at: AT.jacks.reserved1 },
    { id: 'jack-reserved-2', name: 'name.jack.reserved', at: AT.jacks.reserved2 },
    { id: 'jack-storefront', name: 'name.jack.storefront', at: AT.jacks.storefront },
    { id: 'jack-platen', name: 'name.jack.platen', at: AT.jacks.platen },
    { id: 'jack-belt', name: 'name.jack.belt', at: AT.jacks.belt },
    { id: 'jack-lamp', name: 'name.jack.lamp', at: AT.jacks.lamp },
  ];
  /**
   * The platen's tray seat: the real piece's deck top (`AT.platen`'s top) over its turntable, 0.05 right
   * of and 0.1 behind the piece's origin (PLATEN.tray in view/kit/pieces/platen/dims.ts); the origin is
   * 0.145 in front of the base's middle (the base runs 1.15 behind it and 0.86 in front).
   */
  const seat: Vec3 = AT.platenSeat;
  const stoolTop: Vec3 = [AT.stool.c[0], AT.stool.c[1] + AT.stool.half[1], AT.stool.c[2]];
  /**
   * The lamp (S6, seam 7): clamped on the wall rail at `clamp` (view/bench.ts LAYOUT `lamp`; PROVISIONAL here until
   * the layout table carries it), its durable setting the AIM on the bench top. `REACH` is the lamp piece's
   * reachable region in its own (x, z) (view/kit/pieces/lamp/aim.ts `REACH`; tests/unit/sim/lamp-reach.test.ts
   * holds the two together), `homeAim` its opening aim in the same space.
   */
  const clamp: Vec3 = [AT.lamp[0], 0, AT.lamp[1]];
  const REACH: readonly (readonly [number, number])[] = [[-5.8, 0.6], [-5.8, 10], [11.0, 10], [11.9, 8.6], [11.9, 6.2], [8.6, 0.6]];
  const homeAim = [5.1, 4.9] as const;
  const lamp = {
    clamp,
    region: REACH,
    home: { aim: [clamp[0] + homeAim[0], 0, clamp[2] + homeAim[1]] as Vec3 },
    reach: { polygon: REACH.map(([x, z]) => [x + clamp[0], z + clamp[2]] as const) },
  };
  return {
    jacks,
    seat,
    platenMouth: { id: 'platen', machine: 'platen', station: 'patchlamp', c: [seat[0], seat[1] + 1.0, seat[2]], half: [0.55, 1.0, 0.55], drop: seat } as MouthSpec,
    lamp,
    patch: {
      seat: stoolTop,
      /** Toward the board (−X). */
      facing: -Math.PI / 2,
      foot: [AT.stool.c[0], 0, AT.stool.c[2] + AT.stool.half[2] + 0.45] as Vec3,
      /** Its seated body at the crew's 1.5× (about 1.6 tall on the stool). */
      body: { up: 0.75, radius: 0.6, head: 1.05, hands: 0.35 },
      /** A caught part is set on the keyshelf (a point on it measured from the piece, `AT.keyshelf`). */
      shelf: AT.keyshelf,
      lever: [AT.undo.c[0], AT.undo.c[1] + AT.undo.half[1], AT.undo.c[2]] as Vec3,
      visitor: [0.6, 2.4, 14] as Vec3,
      /** The stage's eye, as a way: up toward the visitor by the camera's pitch (33°: view/stage/camera.ts `CameraRig`). */
      sight: [0, Math.sin((33 * Math.PI) / 180), Math.cos((33 * Math.PI) / 180)] as Vec3,
      phone: AT.phone.c,
    },
  };
})();

const PATCHLAMP_MOUTHS: readonly MouthSpec[] = [PATCHLAMP.platenMouth];
/**
 * Patch's own body (`PartSpec.crewBody`; `sim/crew/patch-body.ts`; 2026-11-20): out of the world except from the hand
 * taking hold of Patch until its script takes over to recover. Kind `robot`: the parts view does not draw it, and
 * Fetch and Revert treat it as they treat each other's bodies. The last of the bench's parts.
 * - Its box is its bulk sat down (0.52 wide, 0.68 tall, 0.48 deep), its edges rounded as far as the engine allows
 *   (half its least half extent), so it tumbles and rolls over a little before it lies.
 * - Light: 0.08, between a small crate (0.06) and a middle one (0.14). It gets the whole of a throw (the world scales
 *   a throw down only from 0.15) and is a little weightier in the hand than a small crate (the carry's reference is
 *   0.06). What it hits moves by the contact: measured, a small crate standing on the bench goes on at a third to a
 *   half of the speed it was hit at (it is struck above its middle and tips as much as it slides).
 * - Felt, not rubber and not a brick: enough grip that it tumbles rather than slides (0.6; at 0.35 it lands and skids
 *   on its side like a box), next to no bounce of its own (0.05: what bounce it has is its tumbling over its own
 *   edges), a spin that it keeps for a second or so (1.2 a second; at 3.5 its first touchdown stopped it turning and
 *   it then toppled about where it lay for a second more), and no drag from the air (a throw up keeps its drift).
 *   Thrown across the open bench at 10 it comes down after a quarter turn, goes on at 6, and tumbles on the way it
 *   was going, each bounce lower, for a little over a second; at 14, the hardest throw, its first touchdown is a
 *   vault a unit high. Measured against a small crate thrown the same way (the means of four lanes;
 *   tests/scenario/patch-body.test.ts prints them): at 6, 10 and 14 units/s a crate goes 3.2, 6.5 and 10.2 units,
 *   Patch 4.2, 5.5 and 8.9.
 * - Material `paper` is for the things that read a part's material: what Fetch takes its weight to be when hit
 *   (its box as paper weighs 0.05) and the sound of a contact.
 */
export const PATCH_BODY: PartSpec = {
  id: 'patch-body',
  kind: 'robot',
  size: 'S',
  material: 'paper',
  colour: BARE,
  label: '',
  station: 'patchlamp',
  name: 'name.patch',
  pose: pose([0, -4, 0]),
  crewBody: true,
  half: [0.26, 0.34, 0.24],
  round: 0.12,
  mass: 0.08,
  feel: { friction: 0.6, restitution: 0.05, linearDamping: 0, angularDamping: 1.2 },
};

/** Patch's spec: held and thrown it is its body, `PATCH_BODY`. (Plan L4: the lever and the phone it looks at, and the stretch of belt it may cross, are the scene's places.) */
const patchSpec = (P: BenchPlaces): PatchSpec => ({
  id: 'patch',
  station: 'patchlamp',
  name: 'name.patch',
  line: 'line',
  ...PATCHLAMP.patch,
  lever: [P.undo.c[0], P.undo.c[1] + P.undo.half[1], P.undo.c[2]] as Vec3,
  phone: P.phone.c,
  jacks: Object.fromEntries(PATCHLAMP.jacks.map((j) => [j.id, j.at])),
  stations: { storefront: AT.storefront.c, platen: PATCHLAMP.seat, belt: [LINE.belt.from + 1, LINE.belt.top, LINE.belt.z], lamp: PATCHLAMP.lamp.home.aim },
  bench: { minX: AT.bench.minX + 0.4, maxX: AT.bench.maxX - 0.4, minZ: AT.bench.minZ + 0.4, maxZ: AT.bench.maxZ - 0.4 },
  edge: { minX: AT.bench.minX, maxX: AT.bench.maxX, maxZ: AT.bench.maxZ }, // R1: the open edges it can hang from
  // R2: the belt it may cross on its way back: clear of the motor's housing (left) and of the striker's arm (right)
  chute: { from: AT.chute.p, pad: AT.pad }, // R4: thrown off the bench, back up the chute by the pad
  belt: { id: 'belt', bed: 'belt-bed', safe: [AT.beltMotor.c[0] + AT.beltMotor.half[0] + 0.9, P.crossTo ?? LINE.strikerX - 0.75] as const },
  runner: s6PatchRunner(), // S6
  bodyPart: PATCH_BODY.id,
});
const patchlampUnits = (P: BenchPlaces) => [
  line({
    id: 'line',
    station: 'patchlamp',
    name: 'name.line',
    cord: 'cord',
    lines: [
      { jack: 'jack-storefront', line: 'storefront', station: 'storefront' },
      { jack: 'jack-platen', line: 'platen', station: 'platen' },
      { jack: 'jack-belt', line: 'belt', station: 'belt' },
      { jack: 'jack-lamp', line: 'lamp', station: 'lamp' },
    ],
  }),
  patch(patchSpec(P)),
  platen({ id: 'platen', station: 'patchlamp', name: 'name.platen', mouth: 'platen', seat: PATCHLAMP.seat }),
  storefront({ id: 'storefront', station: 'patchlamp', name: 'name.storefront' }),
  lamp({ id: 'lamp', station: 'top', name: 'name.lamp', levels: 5, startLevel: 3, home: PATCHLAMP.lamp.home, reach: PATCHLAMP.lamp.reach }),
];

// ───────────── S6: the simulation joined up (every number read from AT or from the blocks above) ─────────────

/**
 * The Button's ladder knows every station (§ B4 rungs 2 to 4): the Patchlamp station's, besides the line's
 * and the lever's above. The cord (the switchboard's handle) is already listed by S4; the lamp too.
 */
const s6Ladder = (P: BenchPlaces) => ({
  stations: [
    { id: 'line', at: P.phone.c },
    { id: 'platen', at: PATCHLAMP.seat },
    { id: 'storefront', at: AT.storefront.c },
  ],
  line: 'line',
});

/**
 * Patch's stool on its runner (S6, seam 5). It rests at the runner's right end, where the stool stands in
 * `AT`; to work a live jack it stands at that jack's stop (`AT.stoolAt`, measured from the switchboard
 * piece). After `quiet` seconds of a quiet line it rolls back to rest. A function (hoisted) so Patch's
 * spec above can call it.
 */
function s6PatchRunner(): { rest: number; jacks: Record<string, number>; quiet: number } {
  const S = AT.stoolAt;
  return { rest: AT.stool.c[0], jacks: { 'jack-storefront': S.storefront[0], 'jack-platen': S.platen[0], 'jack-belt': S.belt[0], 'jack-lamp': S.lamp[0] }, quiet: 4 };
}

/**
 * Fetch's lane as the bench its wheel and body cover (S6): each run of tape, widened by its footprint (one box per
 * run, S5 round 2). Nothing is set down there by a machine (the belt's deflector skips a place inside it). S5 R1: to
 * the path's true ends: a stand at an end is taken exactly (the pad's, the tray's), so its body reaches there.
 */
function s6LaneBands(P: BenchPlaces): { minX: number; maxX: number; minZ: number; maxZ: number }[] {
  const inset = 0;
  const r = Math.hypot(FETCH_HALF[0], FETCH_HALF[2]);
  const pts = P.lane.points;
  return pts.slice(1).map((b, i) => {
    const a = pts[i] as readonly [number, number];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ia = i === 0 ? inset : 0;
    const ib = i === pts.length - 2 ? inset : 0;
    const s0: [number, number] = [a[0] + ((b[0] - a[0]) * ia) / len, a[1] + ((b[1] - a[1]) * ia) / len];
    const s1: [number, number] = [b[0] - ((b[0] - a[0]) * ib) / len, b[1] - ((b[1] - a[1]) * ib) / len];
    return { minX: Math.min(s0[0], s1[0]) - r, maxX: Math.max(s0[0], s1[0]) + r, minZ: Math.min(s0[1], s1[1]) - r, maxZ: Math.max(s0[1], s1[1]) + r };
  });
}

/**
 * The dock's collider (S6, seam 8): the bay BEHIND its door only. `AT.dock` is the piece's portal and bay
 * as one box, whose front reached 0.15 out in front of the door's plane, over the sill: a part waiting
 * there could be wedged against it, and could not be picked up. This is the same box cut at the door's
 * plane (`LINE.door.origin`, the way in `LINE.door.inward`): from there back to the box's back face.
 */
function s6DockBay(): StaticSpec {
  const yaw = (AT.dock.yaw ?? 0) * DEG;
  const n: [number, number] = [DOOR.inward[0], DOOR.inward[2]];
  const c = AT.dock.c;
  const tc = (c[0] - DOOR.origin[0]) * n[0] + (c[2] - DOOR.origin[2]) * n[1];
  // the box's depth along the way in (its own z, turned with it)
  const hz = AT.dock.half[2];
  const back = tc + hz;
  const front = Math.max(0, tc - hz);
  const mid = (front + back) / 2;
  const centre: Vec3 = [c[0] + n[0] * (mid - tc), c[1], c[2] + n[1] * (mid - tc)];
  return { id: 'dock', shape: { type: 'box', half: [AT.dock.half[0], AT.dock.half[1], (back - front) / 2] }, pose: pose(centre, yaw) };
}

/**
 * Attract mode's lap (S6, § B3), every place from the scene: the platen's tray (its mouth), the phone, the
 * PLATEN jack. The text: "Make it blue." (src/content/attract.json `text.make-it-blue`, verbatim from § B3)
 * and the word the parser reads for it (tests/scenario/attract.test.ts holds that they mean the same).
 */
function s6Attract(P: BenchPlaces): { tray: string; phone: Vec3; jack: string; say: string; words: string } {
  return { tray: PATCHLAMP.platenMouth.id, phone: P.phone.c, jack: 'jack-platen', say: 'attract.text.make-it-blue', words: 'blue' };
}

// ───────────── P4 P1a: Pitch (sim/crew/pitch.ts), a late unit (E1: scenes/bench-pitch.ts), behind one flag ─────────────

/**
 * THE switch: Pitch on the bench. He is never in the scene the page boots (E1): he arrives after the bench is usable,
 * in a chunk of his own, by the late loader (shell/late.ts), and only when this is on (or, on a development page or a
 * build with the development pages, `?pitch=1`). Off, nothing of him is fetched. `withPitch` (scenes/bench-pitch.ts)
 * puts him in a scene from the first step, for the tests.
 */
export const PITCH_ON = false;

/**
 * THE bench: the scene every page and test gets by default. (Until 2026-11-21 its Patch could also be the scripted one,
 * whose flight was hand-written, as the scene `benchScript`; Taylor played the body Patch on 2026-11-20 and kept it.)
 * Pitch is never in it: he joins later (E1, `PITCH_ON`).
 */
function benchBase(P: BenchPlaces): SceneDesc {
  const [sx, sz] = P.stack;
  const start = lanePoint(P, laneT(P, P.fetchStartX, P.fetchStartZ));
  const S4_LADDER = s4Ladder(P);
  const S6_LADDER = s6Ladder(P);
  return {
  id: 'bench',
  gravity: -16,
  bench: { ...AT.bench, top: 0, ceiling: 8 },
  fallY: -1.2,
  statics: [
    { id: 'bench', shape: { type: 'box', half: [(AT.bench.maxX - AT.bench.minX) / 2, 0.5, (AT.bench.maxZ - AT.bench.minZ) / 2], radius: 0 }, pose: pose([(AT.bench.maxX + AT.bench.minX) / 2, -0.5, (AT.bench.maxZ + AT.bench.minZ) / 2]), friction: 0.75, restitution: 0.12 },
    box('back-wall', AT.backWall, { shape: { type: 'box', half: AT.backWall.half, radius: 0 } }),
    box('console', AT.console),
    box('board', AT.board),
    box('board-panel', AT.boardPanel),
    box('board-runner', AT.boardRunner),
    box('stool', AT.stool),
    box('phone', P.phone),
    box('belt-bed', AT.belt, { friction: 0.9 }),
    box('belt-motor', AT.beltMotor),
    box('undo', P.undo),
    box('platen', AT.platen),
    box('platen-plinth', AT.platenPlinth),
    box('platen-column', AT.platenColumn),
    box('platen-tank', AT.platenTank),
    box('storefront', AT.storefront),
    box('striker', AT.striker),
    s6DockBay(), // S6: the bay behind the door only (was box('dock', AT.dock), which reached out over the sill)
    ...AT.pallets.flatMap((p, i) => [box(`pallet-${'abcd'[i]}`, p), box(`pallet-${'abcd'[i]}-stack`, AT.stacks[i]!)]),
    box('mailbox', AT.mailbox),
    ...RAMP_STATICS,
    // P4 T2: the tool wall's board (a thrown thing meets its face)
    box('toolwall-board', TOOLWALL.board),
  ],
  parts: [
    { id: 'crate-1', kind: 'crate', size: 'L', material: 'wood', colour: BARE, label: '', station: 'line', name: `name.project.${PROJECT_OF['crate-1']}`, pose: pose([sx, e.L / 2, sz], 0.04) },
    { id: 'crate-2', kind: 'crate', size: 'M', material: 'wood', colour: BARE, label: '', station: 'line', name: `name.project.${PROJECT_OF['crate-2']}`, pose: pose([sx + 0.04, e.L + e.M / 2, sz - 0.03], -0.09) },
    { id: 'crate-3', kind: 'crate', size: 'S', material: 'wood', colour: BARE, label: '', station: 'line', name: `name.project.${PROJECT_OF['crate-3']}`, pose: pose(P.firstCrate, 0.13) },
    { id: 'crate-4', kind: 'crate', size: 'S', material: 'wood', colour: BARE, label: '', station: 'button', name: `name.project.${PROJECT_OF['crate-4']}`, pose: pose(P.looseCrate) },
    { id: 'fetch', kind: 'robot', size: 'M', material: 'metal', colour: 'tape-yellow', label: '', station: 'line', name: 'name.fetch', pose: pose([start[0], FETCH_HALF[1], start[1]]), half: FETCH_HALF, mass: 0.9 },
    ...SPARES,
    ...S4_PARTS,
    PATCH_BODY,
    // P4 D1: the ledger board, in its crate until the crate is opened
    { id: LEDGER.board, kind: 'tool', size: 'S', material: 'wood', colour: BARE, label: '', station: 'line', name: 'name.ledger.board', pose: pose([0, -4, 0]), half: LEDGER.half, mass: LEDGER.mass, stowedIn: LEDGER.crate },
    // P4 D2b: the paint dial, in its crate until the crate is opened
    { id: PAINT.dial, kind: 'tool', size: 'S', material: 'metal', colour: BARE, label: '', station: 'line', name: 'name.paint.dial', pose: pose([0, -4, 0]), half: PAINT.half, mass: PAINT.mass, stowedIn: PAINT.crate },
    // P4 D3: the report press, in its crate until the crate is opened; its envelope, in the press
    { id: PRESS.body, kind: 'tool', size: 'S', material: 'metal', colour: BARE, label: '', station: 'line', name: 'name.press.body', pose: pose([0, -4, 0]), half: PRESS.half, mass: PRESS.mass, stowedIn: PRESS.crate },
    { id: PRESS.envelope, kind: 'tool', size: 'S', material: 'paper', colour: BARE, label: '', station: 'line', name: 'name.press.envelope', pose: pose([0, -4, 0]), half: PRESS.envelopeHalf, mass: PRESS.envelopeMass, stowedIn: PRESS.body },
    // P4 T2: the eight tools, each on its peg
    ...TOOL_PARTS,
  ],
  fixtures: [],
  chute: { pose: pose(AT.chute.p), linvel: AT.chute.linvel, delay: 1.4 },
  button: {
    id: 'button',
    name: 'name.button',
    at: AT.buttonCap,
    stack: ['crate-1', 'crate-2'],
    flinch: ['lamp', 'belt'],
    shove: [0.6, 0, 1.6],
    cardBy: 'revert',
    // L2: the tells start from the bench's centre, where the Button stood (the stand's place), not from its corner
    tellsFrom: [CENTRE[0], 1.0, CENTRE[2]],
    ladder: { ...S4_LADDER, stations: [...S4_LADDER.stations, ...S6_LADDER.stations], line: S6_LADDER.line },
  },
  cord: {
    id: 'cord',
    name: 'name.cord',
    jacks: PATCHLAMP.jacks,
    start: 'jack-storefront',
  },
  runner: {
    id: 'fetch',
    lane: { points: P.lane.points, endInset: P.lane.endInset }, // (S5 R1: the left end 0.6 in: its laps turn where they did before the tape grew 0.3 for the pad)
    // A1 round 6: its telescoping arms' honest reach at carrying height (fetch-porter reach.ts), and where it stands for each thing
    reach: 1.1,
    stands: P.stands,
    start: laneT(P, P.fetchStartX, P.fetchStartZ),
    carrying: 'crate-4',
    fumbleAt: laneT(P, P.fumbleX, P.fumbleZ),
    fumbleHeading: P.fumble.heading,
    offerHeading: P.fumble.offerHeading,
    toss: { linvel: P.fumble.linvel, angvel: P.fumble.angvel },
    outward: [0, 1.6, 14],
    rounds: fetchRounds(P),
    attract: s6Attract(P), // S6
  },
  crewScale: CREW_SCALE,
  projects: PROJECT_CRATES,
  // P4 D3: the visit remembers what the press's holders show and the copies in its drawer
  keep: [
    { target: PRESS.body, field: 'report' },
    { target: PRESS.body, field: 'drawer' },
  ],
  mouths: [...lineMouths(P), ...PATCHLAMP_MOUTHS, ...TOOL_MOUTHS],
  units: [
    belt({ id: 'belt', station: 'line', name: 'name.belt', mouth: 'belt', ...LINE.belt, dial: { id: 'belt-dial', name: 'name.belt.dial' }, lever: { id: 'belt-lever', name: 'name.belt.lever' }, keepClear: s6LaneBands(P) }),
    striker({ id: 'striker', station: 'line', name: 'name.striker', x: LINE.strikerX, mouth: 'belt' }),
    dock({ id: 'dock', station: 'line', name: 'name.dock', mouth: 'dock', ramp: LINE.ramp, stack: P.stack, feed: beltFeed, stackMax: 2, pad: { at: AT.pad, radius: 0.45, from: AT.chute.p, apex: AT.padApex, near: AT.padNear, home: P.home }, homeward: [PRESS.envelope] }),
    chute({ id: 'chute', station: 'line', name: 'name.chute' }),
    ...s4Units(P),
    ...patchlampUnits(P),
    // P4 S5: the project crates' latches, cards and things (last: their latches and plates follow every other control in the list)
    crates({ id: 'crates', station: 'line' }),
    // P4 D1: the ledger board's crank and plunger (after the crates: its board is on its tray before it deals itself)
    ledger({ id: LEDGER.unit, station: 'line', board: LEDGER.board, crate: LEDGER.crate, crank: { id: LEDGER.crank, name: 'name.ledger.crank' }, plunger: { id: LEDGER.plunger, name: 'name.ledger.plunger' }, look: { card: `${LEDGER.crate}-card`, board: LEDGER.look } }),
    // P4 D2b: the paint dial's knob (after the crates, as the ledger's controls)
    paintDial({ id: PAINT.unit, station: 'line', dial: PAINT.dial, crate: PAINT.crate, knob: { id: PAINT.knob, name: 'name.paint.knob' } }),
    // P4 D3: the report press's lever, after the dock (it hears the dock's shipments on the bus) and the crates
    press({
      id: PRESS.unit,
      station: 'line',
      body: PRESS.body,
      envelope: PRESS.envelope,
      lever: { id: PRESS.lever, name: 'name.press.lever' },
      bed: PRESS.bed,
      belt: { mouth: 'belt', from: L.from, to: L.to, top: L.top, z: L.z, feed: P.beltFeed, clear: DEFLECTOR.clear },
      homeAfter: DOCK_TUNING.returnAfter.tool,
      look: PRESS.look,
      card: `${PRESS.crate}-card`,
      ignore: ['bench', 'belt-bed'],
    }),
    // P4 T2: the tool wall: holds its tools on their pegs and takes them back; the pinned sheet
    toolwall({
      id: TOOLWALL.unit,
      station: 'tools',
      name: 'name.toolwall.wall',
      tools: Object.entries(TOOLWALL.tools).map(([kind, t]) => ({ id: toolId(kind), peg: pegId(kind), hang: { p: t.at, q: [...t.q] as [number, number, number, number] }, look: toolLook(kind) })),
      sheet: { id: TOOLWALL.sheet, name: 'name.toolwall.sheet' },
      look: TOOLWALL.look,
      sight: PATCHLAMP.patch.sight,
    }),
  ],
  };
}
const BENCH_BASE: SceneDesc = benchBase(AT);

/**
 * THE bench: the scene every page and test gets by default (`BENCH_BASE` with the opening stand at its place when
 * `OPENING_STAND_ON`, I2: the stand is how a crate opens). Defined after the stand's section, below.
 */
export let bench: SceneDesc;

/**
 * P4 S5, development only (`?standin=1` on the bench's dev pages): the bench with a stand-in thing in one crate, the
 * kit's test block in t-components' crate (crate-3), to prove a crate's tray: shut, the block is not in the world; open,
 * it sits on the tray; taken off it is a loose part; set back on the open crate it is stowed. The shipped bench has every
 * tray empty. The worked example of sim/machines/crates.ts's three lines.
 */
export const STAND_IN_THING = 'standin-block';
export function withStandIn(scene: SceneDesc = bench): SceneDesc {
  const thing: PartSpec = { id: STAND_IN_THING, kind: 'tool', size: 'S', material: 'wood', colour: BARE, label: '', station: 'line', name: 'name.standin', pose: pose([0, -4, 0]), half: [0.09, 0.09, 0.09], stowedIn: 'crate-3' };
  return {
    ...scene,
    id: `${scene.id}+standin`,
    parts: [...scene.parts.filter((p) => p.id !== PAINT.dial), thing], // (D2b: the stand-in takes the paint dial's place)
    projects: (scene.projects ?? []).map((c) => (c.crate === 'crate-3' ? { ...c, holds: STAND_IN_THING } : c)),
  };
}

/**
 * P4 S5, development only (`?crates=row` on the bench's dev pages): the six project crates at rest in a row across the
 * open bench at the front left, between Revert's hatch and Fetch's tape, none in Fetch's hands or behind the dock door, so all six can be seen (and opened) at
 * once in the bench's own light: the pictures for the owner. Never the shipped bench.
 */
export function withProjectRow(scene: SceneDesc = bench): SceneDesc {
  const row: Record<string, number> = { 'crate-1': -6.2, 'crate-2': -5.25, 'crate-3': -4.5, 'crate-4': -3.85, 'crate-spare-1': -3.2, 'crate-spare-2': -2.55 };
  return {
    ...scene,
    id: `${scene.id}+row`,
    parts: scene.parts.map((p) => {
      const x = row[p.id];
      if (x === undefined) return p;
      const { shipped: _shipped, ...rest } = p;
      return { ...rest, pose: pose([x, CRATE_EDGE[p.size] / 2, 1.65]) };
    }),
    runner: { ...scene.runner, carrying: null },
  };
}

/**
 * P4 S6, behind one switch (`OPENING_STAND_ON`, on since I2 on 2026-11-25: the shipped bench has it; `?open=stand` was its development switch): the opening stand
 * (sim/machines/opening-stand.ts). A stand with one mouth; a project crate the visitor sets down on it opens there and
 * nowhere else. L2 (the owner's layout, 2026-11-24): its place is `centre`, the Button console's old place at the front
 * of the centre in the lamp's pool, at the station size (S6 round two's `STAND_STATION_SIZE`, 1.5 times the table's
 * footprint). There it clears the UNDO lever by 0.33 (its left edge to the lever's body), Fetch's lane by 0.38 beyond
 * Fetch's footprint (its right edge to the jog) and 0.97 (its front to the front run), and the phone by 0.53. A crate it
 * sets aside (a second one brought while one is open, a shut one left lying on it) goes BEHIND it, toward where the
 * console stood: left is the lever, right is Fetch's jog, in front the phone and the lane. `c` (S6's place on the open
 * bench between the platen and the dock) stays for comparison. `things`: `fixed` (a crate's thing stays on its tray) or
 * `loose` (as before).
 */
export const OPENING_STAND_ON = true;
export type StandPlace = 'centre' | 'c';
export const OPENING_STAND = {
  unit: 'opening-stand',
  mouth: 'opening-stand',
  /** The table's top (half extents x, z); it fits the large crate (0.8 x 0.74) with room. */
  half: [0.52, 0.48] as const,
  places: {
    centre: { at: CENTRE, h: 0.22, aside: [0, -1] as const },
    c: { at: [4.15, 0, 2.0] as Vec3, h: 0.22, aside: [-1, 0] as const },
  } satisfies Record<StandPlace, { at: Vec3; h: number; aside: readonly [number, number] }>,
} as const;

/**
 * (round two) A stand of another size (the station's: about one and a half times the table's footprint and with height;
 * I2: the pedestal that ships, view/kit/pieces/opening-stand/): its top's half extents and its height. L2: the stand's size wherever it stands (the
 * default); the bare table's own size only when asked for (`TABLE_SIZE`).
 */
export interface StandSize {
  readonly half: readonly [number, number];
  readonly h: number;
}
export const STAND_STATION_SIZE: StandSize = { half: [0.78, 0.72], h: 0.5 };
/** (L2) The prototype's table as S6 built it first (round one's size). */
export const TABLE_SIZE: StandSize = { half: OPENING_STAND.half, h: 0.22 };

export function withOpeningStand(scene0: SceneDesc = BENCH_BASE, place: StandPlace = 'centre', things: 'fixed' | 'loose' = 'fixed', size: StandSize = STAND_STATION_SIZE): SceneDesc {
  // (I2) a scene that has the stand already (the bench itself, with `OPENING_STAND_ON`) has it put where asked instead
  const scene = withoutOpeningStand(scene0);
  const S0 = OPENING_STAND;
  const S = { ...S0, half: size.half };
  const pl = { ...S0.places[place], h: size.h };
  const top = pl.at[1] + pl.h;
  const body: StaticSpec = { id: S.unit, shape: { type: 'box', half: [S.half[0], pl.h / 2, S.half[1]] }, pose: pose([pl.at[0], pl.at[1] + pl.h / 2, pl.at[2]]) };
  // the mouth: where a crate's middle lies when it rests on the top (the small crate's 0.225 up to the large one's 0.4)
  // (and as high again: a crate set down on top of the open one rests in it too, and the stand hands the first one off)
  const mouth: MouthSpec = { id: S.mouth, machine: S.unit, station: 'line', c: [pl.at[0], top + 0.6, pl.at[2]], half: [S.half[0], 0.55, S.half[1]], drop: [pl.at[0], top, pl.at[2]] };
  return {
    ...scene,
    id: `${scene.id}+stand-${place}${things === 'loose' ? '-loose' : ''}-${size.half[0]}x${size.half[1]}x${size.h}`,
    statics: [...scene.statics, body],
    mouths: [...(scene.mouths ?? []), mouth],
    units: [...(scene.units ?? []), standUnit(openingStand({ id: S.unit, station: 'line', name: 'name.stand', mouth: S.mouth, aside: pl.aside, floor: pl.at[1] }))],
    openingStand: { unit: S.unit, mouth: S.mouth, things },
  };
}

/** (I2) The stand's unit factories, so a scene's stand can be taken out again (the factories themselves are opaque). */
const STAND_UNITS = new WeakSet<UnitFactory>();
function standUnit(f: UnitFactory): UnitFactory {
  STAND_UNITS.add(f);
  return f;
}
/** (I2) `scene` without its opening stand (its body, its mouth, its unit, its rule); a scene without one, as it is. */
export function withoutOpeningStand(scene: SceneDesc): SceneDesc {
  if (scene.openingStand === undefined) return scene;
  const { openingStand: os, ...rest } = scene;
  return {
    ...rest,
    statics: scene.statics.filter((s) => s.id !== os.unit),
    mouths: (scene.mouths ?? []).filter((m) => m.id !== os.mouth),
    units: (scene.units ?? []).filter((u) => !STAND_UNITS.has(u)),
  };
}

// (its id stays `bench`: the shipped bench has one stand, at one place)
bench = OPENING_STAND_ON ? { ...withOpeningStand(BENCH_BASE), id: BENCH_BASE.id } : BENCH_BASE;

// ───────────── plan L1 (2026-11-30): the workstation and its first fixture, the ledger, behind one switch (off) ─────────────

/**
 * Plan L1, behind one switch (`withWorkstation`; off: neither `bench` nor any scene a page boots has it, and no scene's
 * id changes): the workstation (sim/machines/workstation.ts), the same machine for every crate, and the ledger's fixture
 * (sim/machines/ledger-fixture.ts) in the ledger's crate. Drawn on the development page only (`?work=1`).
 *
 * Its numbers are the drawing's (view/kit/pieces/workstation/machine.ts, in the machine's own frame: the chuck's collar
 * at (-0.85, -0.5)), moved by `WS_AT` onto the bench. The bodies are footprints, not a collider design: the headstock
 * (the chuck's collar on top at 1.42, its well inside), the bed's block and its slanted face, the tailstock, the base.
 *
 * Plan L4 (2026-12-01; the owner, 2026-11-30: "I agree with the proposed workstation placement against the conveyor,
 * with Fetch passing behind it"): it stands against the belt, its trays facing the visitor, and Fetch's tape runs behind
 * it (`workPlaces()`, below). Its base's front is 0.02 behind the belt's far rail (z 3.36 against 3.38; the belt's body
 * at 3.48), its back at 1.92 (the headstock's at 1.99); its right end (2.41) 0.36 left of the striker (2.77). There is no
 * opening stand in its scene: a crate with a fixture opens by docking.
 */
const WS_AT: readonly [number, number] = [0, 3.13];
/** A point of the machine's own frame (the drawing's) on the bench. */
const wsAt = (v: readonly [number, number, number]): Vec3 => [v[0] + WS_AT[0], v[1], v[2] + WS_AT[1]];
const wsBox = (c: readonly [number, number, number], half: Vec3): Box => ({ c: wsAt(c), half });
const WS_TILT = Math.atan2(1.18 - 0.88, -0.28 - -0.8);
const WS_BED_ORIGIN: Vec3 = /* @__PURE__ */ wsAt([0, 1.18, -0.8]);
/** A point on the bed's face (world): x along the bed, s down its slope from the upper way's top line, out off the face. */
// (L3, review 3 item 8: x along the bed from the bed's origin, as the workstation's `toBed` reads it)
const wsOnBed = (x: number, s: number, out = 0): Vec3 => [WS_BED_ORIGIN[0] + x, WS_BED_ORIGIN[1] + out * Math.cos(WS_TILT) - s * Math.sin(WS_TILT), WS_BED_ORIGIN[2] + out * Math.sin(WS_TILT) + s * Math.cos(WS_TILT)];
export const WORKSTATION = {
  unit: 'workstation',
  station: 'work' as const,
  chuck: 'ws-chuck',
  funnelMouth: 'ws-funnel',
  handwheel: 'ws-handwheel',
  lever: 'ws-lever',
  eject: 'ws-eject',
  /** (Plan L3, H4) What the page looks at when the crate docks: the fixture on the bed (a pick target the view registers, never pressed). */
  look: 'ws-look',
  /** (Plan L4) Where the machine's own frame (the drawing's) stands on the bench, (x, 0, z): everything below is on the bench. */
  at: /* @__PURE__ */ wsAt([0, 0, 0]),
  /**
   * The collar's top (where a crate is set down to dock, and where an ejected one waits for the hand: plan L4, M6) and
   * the well's floor under it (where a docked crate sits). (Plan L3, H5: the headstock 0.25 lower and 0.1 narrower each
   * way, 1.24 x 1.28 and 1.35 high: a docked large crate, 0.8 tall, stands on the lift with its top third proud of the
   * collar, so a visitor sees which crate is in; the chuck still takes it, the well 0.575 round its diagonal of 0.566.)
   */
  collar: /* @__PURE__ */ wsAt([-0.85, 1.42, -0.5]),
  well: /* @__PURE__ */ wsAt([-0.85, 0.89, -0.5]),
  headstock: /* @__PURE__ */ wsBox([-0.85, 0.745, -0.5], [0.62, 0.675, 0.64]),
  base: /* @__PURE__ */ wsBox([0.43, 0.035, -0.49], [1.98, 0.035, 0.72]),
  bedBlock: /* @__PURE__ */ wsBox([0.87, 0.445, -0.6], [1.05, 0.375, 0.33]),
  tailstock: /* @__PURE__ */ wsBox([2.16, 0.725, -0.6], [0.22, 0.655, 0.44]),
  bed: { origin: WS_BED_ORIGIN, tilt: WS_TILT },
  /** The rail's top (the brass shelf in front of the screw), its first place to its last. */
  rail: { from: /* @__PURE__ */ wsAt([-0.06, 1.27, -0.88]), to: /* @__PURE__ */ wsAt([1.78, 1.27, -0.88]) },
  /**
   * The funnel over the screw's head: its catching volume (middle, radius, height); what it does not take is set down at
   * `out` (plan L4, M7: never on the belt, never in Fetch's lane: on the open bench right of the machine, in front of
   * the platen, left of t-components' crate (a large crate there overlaps no crate's start), seen whole from the opening view, where a
   * hand picks it up. Behind the bed, nearer, it would be half hidden and in the stack's way).
   */
  funnel: { c: /* @__PURE__ */ wsAt([0.02, 1.62, -0.9]), r: 0.19, h: 0.6, out: [3.15, 0, 2.0] as Vec3 },
  /** The carriage's stops: the bed's five tray places, headstock to tailstock (the sketch's ledger train is five trays: four months and the bounced cup's). */
  stops: 5,
  /** (Plan L3, H3) The ledger's cups and its bounced cup as mouths, so a hand can tap a held token into one (and the keys choose one): `ws-cup-<month>-<rank>`, `ws-bounced`. */
  cupMouth: 'ws-cup',
  bouncedMouth: 'ws-bounced',
} as const;

/**
 * Plan L4: THE OWNER'S THREE VALUES, built with the lead's picks of 2026-12-01. He has not answered yet: each is one line
 * here (then rerun the workstation's tests and the stills).
 * - `UNDO_BACK`: the UNDO lever this much further back, IN THIS SCENE ONLY (the default bench's lever does not move).
 *   Behind the machine Fetch needs 1.38 (his footprint, 0.69, either side of his tape); the lever's front (0.81) to the
 *   machine's back (1.92) is 1.11. Moved 0.28, the gap is 1.39; Revert's track still clears the lever's back by 0.64.
 *   (The other way out: a machine at most 1.17 deep, front to back; today 1.44 at the base, 1.28 at the headstock.)
 * - `PHONE`: where the phone stands (by the platen, with Patchlamp's things), and the point of Fetch's tape he taps it
 *   from (the foot of his jog: 1.02 from it; his reach 1.10).
 * - `STACK`: the crate stack, behind the machine's bed, and where he takes from it (1.05 away, as on the default bench).
 * Stage 2 moved two of the lead's picks, measured with Fetch running (tests/scenario/workstation-belt-rounds.test.ts):
 * - with his jog at x 1.91 (stage 1's) his body swept the stack at (1.4, 0.35) off its place on his way to the tray (the
 *   ledger's crate pushed 0.5, to (0.95, 0.09)); and his last run, 0.29, was too short for him to come out of the corner
 *   before the path's end (he turns no nearer an end than 0.23): he stood at the tray turned 43 degrees, his corner 0.19
 *   into the platen's plinth. The jog is at 1.6: his last run is 0.6 and he arrives side-on.
 * - the stack 1.1 left and 0.17 back, (0.3, 0.18): 1.05 off his back run and 1.3 off his jog, as the default bench keeps
 *   it 1.05 off each of his runs. Nearer (0.35 to 0.7 from the left end of the bed, 0.88 off the run), the crate in his
 *   hands swung over its top crate as he turned up the jog, and nudged it 0.17 a lap; at (0.7, 0.35) it knocked the stack
 *   over. Here six attract laps and 400 seconds leave it where it is.
 * - the phone (fix round 1, L1: at (2.5, 1.5) it stood half hidden behind the tailstock): BEHIND the tape, (1.95, -0.15),
 *   by the platen's left foot, where the camera sees it over the machine. He taps it from the foot of his jog (1.02; his
 *   tape 0.70 off its body); facing it he faces down the jog already, so the short run to the tray after the tap still
 *   brings him there side-on (measured: no plinth overlap in the rounds test).
 * - KNOWN, the owner decides (fix round 1, R1): the take from the stack. He turns about after a take by whichever way his
 *   heading's arithmetic signs (crew/fetch.ts `turnToward`), and the crate in his hands swings through the side the stack
 *   is on, or the crate he carries back sweeps it at a corner. Places tried, all on this tape: (1.4, 0.35), (0.7, 0.35),
 *   (0.6, 0.18), (0.35, 0.18), (0.3, 0.18) behind the back run (the about-face after the take swings over it: the
 *   ledger's crate dragged, review 4); (-3.25, 1.75) left of the tape's start, taken from the pad's stand (the take swings
 *   clear, 19 takes in 20 rounds, but the crate he carries back from the tray sweeps it at the corner at (-2.25, 1.23):
 *   crate-2 knocked onto the pad, attract mode's lap stalled with OUT OF MY LANE). The default bench drags its stack's
 *   bottom crate too, under a script that empties the pad (tests/scenario/workstation-belt-rounds.test.ts, R1).
 */
export const UNDO_BACK = 0.28;
export const PHONE = { at: [1.95, -0.15] as const, stand: [1.6, 0.8] as const };
export const STACK = { at: [0.3, 0.18] as const, stand: [0.3, 1.23] as const };

/**
 * Plan L4 (M1 to M3, M8): the workstation's places (`BenchPlaces`). Fetch's tape runs from the pad's stand right to a
 * corner left of the machine (its base's left end at -1.55: 0.70 off), back along x -2.25 to z 1.23, right along BEHIND
 * the machine (0.69 off its base, 0.70 off the lever) to x 1.6, back again to z 0.7 and right to the tray's stand at
 * the platen's left foot (0.6: he arrives side-on, as on the default bench). He feeds the belt from the first corner's
 * curve, so the feed is 0.25 left of the default's, at x -2.45 (1.02 from him); he starts there, the point of his tape
 * nearest the visitor, crate-4 in his hands. Nothing starts or comes home inside the machine or on the belt: crate-4's
 * start and t-components' crate (the first thing to pick up) are on the open bench right of the machine, in front of
 * the platen; the dock throws him back onto his tape.
 */
const WORK_FEED: readonly [number, number] = [-2.62, 2.77];
// (a function, not a value: read at the top level, its property reads would stay in the shipped bench's chunk, which never
// calls `withWorkstation`)
export const workPlaces = (): BenchPlaces => ({
  undo: { c: [AT.undo.c[0], AT.undo.c[1], AT.undo.c[2] - UNDO_BACK], half: AT.undo.half },
  phone: { c: [PHONE.at[0], AT.phone.c[1], PHONE.at[1]], half: AT.phone.half },
  stack: STACK.at,
  lane: { points: [[-2.9, 2.78], [-2.25, 2.78], [-2.25, 1.23], [1.6, 1.23], [1.6, 0.7], [2.2, 0.7]], endInset: AT.lane.endInset },
  stands: { feed: WORK_FEED, phone: PHONE.stand, stack: STACK.stand, tray: AT.stands.tray, pad: AT.stands.pad },
  home: [[-2.9, 2.78], [-2.25, 2.2], [-2.25, 1.65], [-1.6, 1.23]],
  beltFeed: -2.45,
  fetchStartX: WORK_FEED[0],
  fetchStartZ: WORK_FEED[1],
  // (attract mode's fumble: on the run back beside the machine, facing left as on the default bench, the toss less back
  // and more up the bench: it rests at about (-3.15, 1.92), in front of the lever, 0.68 off his tape (clear of his
  // footprint) and 0.90 from it (in his reach), 1.06 from the corner's curve. Measured: thrown as the default bench
  // throws it, it rests at (-3.45, 0.82), out of his reach, and the lap stalls with OUT OF MY LANE.)
  fumbleX: -2.25,
  fumbleZ: 1.75,
  fumble: { heading: AT.fumble.heading, linvel: [0.9, 1.8, -0.9], angvel: AT.fumble.angvel, offerHeading: AT.fumble.offerHeading },
  firstCrate: [3.95, 0.225, 2.3],
  // (right of t-components' crate, clear of the platen's console; the funnel's rejects come out left of it, by the phone)
  looseCrate: [4.3, 0.225, 1.75],
  // (Patch crosses the belt only left of the machine: where it gets off on the far side is clear of the machine's base)
  crossTo: WORKSTATION.base.c[0] - WORKSTATION.base.half[0] - 0.4,
});
/** The bench built from the workstation's places (its units, its bodies, its parts), once: what `withWorkstation` swaps in. */
let workBase: SceneDesc | null = null;

/** The ledger's fixture: its id, its crate, its nine tokens (payments, in rail order), and where its places are on the bed (the sketch's `LEDGER`, `FIXTURES.ledger`). */
export const LEDGER_FIXTURE = {
  id: 'ledger-fixture',
  crate: LEDGER.crate,
  // (plan L3: a list, not a call: with nothing of it called, the shipped bench, which never reads it, carries none of it)
  tokens: ['ledger-pay-0', 'ledger-pay-1', 'ledger-pay-2', 'ledger-pay-3', 'ledger-pay-4', 'ledger-pay-5', 'ledger-pay-6', 'ledger-pay-7', 'ledger-pay-8'] as readonly string[],
  /** (Plan L3, H4: as large as the cups allow: 0.116 across in a cup 0.126 inside, its ranks spread to fit; L2: 0.09) */
  tokenHalf: [0.058, 0.009, 0.058] as Vec3,
  tokenMass: 0.012,
  trays: [0.28, 0.61, 0.94, 1.27],
  ranks: [0.2, 0.365, 0.53],
  bounced: { x: 1.58, s: 0.36 },
  /** A token in a cup: its middle this far off the bed's face (the tray's board, the cup's floor, half the token). */
  out: 0.042,
  /** (Plan L3, H2) Half a month tray's width, half the bounced tray's, the trays' extent down the slope: over a tray is anywhere over its board (the drawing's `TRAY`, `LEDGER_DIMS`). */
  trayHalf: 0.15,
  bouncedHalf: 0.12,
  trayS: [-0.03, 0.63] as const,
  /**
   * L9: the payment that bounces after the first deal: the second month's rent (first tier), in either arrangement, so
   * the two can be compared on the same bounce. In the lanes the repair moves later rent back a month; in the mix (plan
   * L7, the default) month two's general money covers the rent and month three's credit moves back into its own row.
   */
  firstBounce: 3,
} as const;

/** The ledger fixture as the workstation takes it (`ledgerFixture(LEDGER_FIXTURE_SPEC)`). */
// (plan L3: the constants themselves, read nowhere at the top level, so the shipped bench, which has no workstation, carries none of them)
export const LEDGER_FIXTURE_SPEC: LedgerFixtureSpec = LEDGER_FIXTURE;
/**
 * (Plan L4) `scene` (the bench, or a scene made from it) at the workstation's places: every body, part, mouth and unit it
 * has from the default bench (the same object) is swapped for the one built from `workPlaces()` (`benchBase`), and so
 * are the runner's and the Button's fields; what the scene made its own (a test's crate moved, its quiet runner without
 * rounds) it keeps. A runner whose tape is the first runs of the bench's (the tests' quiet bench laps the first run only)
 * gets as many runs of this tape.
 */
function atWorkPlaces(scene: SceneDesc): SceneDesc {
  const B = BENCH_BASE;
  const Wb = (workBase ??= benchBase(workPlaces()));
  const swap = <T extends { readonly id: string }>(xs: readonly T[], from: readonly T[], to: readonly T[]): T[] =>
    xs.map((x) => (from.some((f) => f === x) ? (to.find((t) => t.id === x.id) ?? x) : x));
  const fields = <T extends object>(o: T, from: T, to: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === (from as Record<string, unknown>)[k] ? (to as Record<string, unknown>)[k] : v])) as T;
  const runner = fields(scene.runner, B.runner, Wb.runner);
  const n = scene.runner.lane.points.length;
  const lane = scene.runner.lane === B.runner.lane ? Wb.runner.lane : n < B.runner.lane.points.length ? { ...scene.runner.lane, points: Wb.runner.lane.points.slice(0, n) } : scene.runner.lane;
  return {
    ...scene,
    statics: swap(scene.statics, B.statics, Wb.statics),
    parts: swap(scene.parts, B.parts, Wb.parts),
    mouths: swap(scene.mouths ?? [], B.mouths ?? [], Wb.mouths ?? []),
    units: (scene.units ?? []).map((u) => {
      const i = (B.units ?? []).indexOf(u);
      return i >= 0 ? (Wb.units ?? [])[i]! : u;
    }),
    runner: { ...runner, lane },
    ...(scene.button ? { button: fields(scene.button, B.button!, Wb.button!) } : {}),
  };
}

/**
 * THE switch (plan L1): `scene` with the workstation and the ledger's fixture in its crate. Plan L4: at the belt, the
 * scene at the workstation's places (`workPlaces()`), and no opening stand. Off by default: call it to have it (tests,
 * the development page's `?work=1`). `fixtures`: the fixtures the machine takes (default: the ledger's; W6's seam test
 * adds another).
 */
export function withWorkstation(scene0: SceneDesc = bench, fixtures: readonly FixtureFactory[] = [ledgerFixture(LEDGER_FIXTURE_SPEC)]): SceneDesc {
  const scene = atWorkPlaces(withoutOpeningStand(scene0));
  const W = WORKSTATION;
  const F = LEDGER_FIXTURE;
  const stock = ledgerIds(F.id).stock;
  const plate: StaticSpec = { id: 'ws-bed', shape: { type: 'box', half: [1.05, 0.02, 0.32] }, pose: { p: wsOnBed(0.87, 0.3, -0.02), q: qaxis([1, 0, 0], WS_TILT) } };
  const tokens: PartSpec[] = F.tokens.map((id) => ({ id, kind: 'tool', size: 'S', material: 'metal', colour: BARE, label: '', station: W.station, name: 'name.ledger.payment', pose: pose([0, -4, 0]), half: F.tokenHalf, mass: F.tokenMass, stowedIn: stock }));
  // (L3, H3) each cup and the bounced cup a mouth: a part set there (tap, then tap; the keys) is let go just over it, and the
  // fixture's catch takes it in at the moment of release, by its one rule (`destination`); the box is the cup's room
  const over = (x: number, s: number): Vec3 => wsOnBed(x, s, 0.07);
  const cups: MouthSpec[] = [];
  F.trays.forEach((x, m) => F.ranks.forEach((s, r) => cups.push({ id: `${W.cupMouth}-${m}-${r}`, machine: W.unit, station: W.station, c: over(x, s), half: [0.07, 0.07, 0.07], drop: over(x, s), only: F.tokens })));
  cups.push({ id: W.bouncedMouth, machine: W.unit, station: W.station, c: over(F.bounced.x, F.bounced.s), half: [0.09, 0.08, 0.09], drop: over(F.bounced.x, F.bounced.s), only: F.tokens });
  const mouths: MouthSpec[] = [
    { id: W.chuck, machine: W.unit, station: W.station, c: [W.collar[0], W.collar[1] + 0.55, W.collar[2]], half: [0.62, 0.55, 0.62], drop: W.collar },
    // (its drop: low in the funnel, so a part set there by tap-then-tap has its middle in it, a token or a small crate)
    { id: W.funnelMouth, machine: W.unit, station: W.station, c: W.funnel.c, half: [W.funnel.r, W.funnel.h / 2, W.funnel.r], drop: [W.funnel.c[0], W.funnel.c[1] - 0.12, W.funnel.c[2]] },
    ...cups,
  ];
  return {
    ...scene,
    id: `${scene.id}+workstation`,
    statics: [...scene.statics, box('ws-headstock', W.headstock), box('ws-base', W.base), box('ws-bed-block', W.bedBlock), plate, box('ws-tailstock', W.tailstock)],
    parts: [...scene.parts, ...tokens],
    mouths: [...(scene.mouths ?? []), ...mouths],
    units: [
      ...(scene.units ?? []),
      workstation({
        id: W.unit,
        station: W.station,
        name: 'name.workstation',
        chuck: { mouth: W.chuck, seat: W.well },
        funnel: { mouth: W.funnelMouth, c: W.funnel.c, r: W.funnel.r, h: W.funnel.h, out: W.funnel.out },
        bed: W.bed,
        rail: W.rail,
        stops: W.stops,
        handwheel: { id: W.handwheel, name: 'name.workstation.handwheel' },
        lever: { id: W.lever, name: 'name.workstation.lever' },
        eject: { id: W.eject, name: 'name.workstation.eject' },
        look: W.look,
        fixtures,
      }),
    ],
  };
}
