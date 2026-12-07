/**
 * The five fixed views (WD1; REWRITE.md § G, the direction, parts 3, 6, 9 and 18). Each is a painting first and a
 * place second: what it is a picture of is written beside its pose, and the architecture was laid out for these
 * pictures (layout.ts). "Every view should double as a toy and as a painting"; the test is whether a screenshot of
 * it, without the controls, would make a desirable desktop wallpaper.
 *
 * A pose is where the camera rests on a 16:10 screen. On a screen held upright the house widens the lens and may
 * move the camera (`phone`); in a view the pointer leans the camera a few degrees (`LEAN`). The bench's pose is the
 * bench's own camera, unchanged: the one here is where it stands at 1440×900, for planning the travel; the page
 * asks the bench's camera rig where it really is.
 */
import type { Pose, V3, ViewId } from '../contract.ts';
import { F, FB, LOFT } from './layout.ts';
import type { TurnLimits } from './turn.ts';

/** A pose, and how it changes on a screen held upright. */
export interface ViewPose extends Pose {
  /** On a tall screen: another place and aim, and a lens (degrees, vertical) for a 390×844 window. */
  phone?: Partial<Pose>;
  /** How far the head may turn from the pose (house/turn.ts): narrower where something unfinished lies beyond. None:
   *  the head does not turn (the bench's view, whose pointer is the bench's). */
  turn?: TurnLimits;
}

/** The usual room to look round: about fifty degrees either way, twenty up and down. */
const ROUND: TurnLimits = { left: 50, right: 50, up: 20, down: 20 };
const P = (pos: V3, target: V3, fov: number, phone?: Partial<Pose>, turn: TurnLimits | null = ROUND): ViewPose => ({ pos, target, fov, ...(phone ? { phone } : {}), ...(turn ? { turn } : {}) });

// What each view is a picture of, written before the view was built and kept on its pose (a comment: these are notes
// for whoever composes the view, never words a visitor reads).
export const POSES: Readonly<Record<ViewId, ViewPose>> = {
  /**
   * The painting: from the loft rail at the west end, standing, looking east down the length of the hall. The rail's
   * cap runs across the bottom of the picture; below it the hall opens: the bench along the left under its
   * clerestory, alive and lit by its own lamp, the open floor in the middle, the stair climbing the right-hand wall.
   * At the far end the glazed gable fills the top of the picture with the canyon, the river and the lake; under it,
   * three steps down, the bay glows with its fire. Timber frames the whole thing: the bents and the collars overhead
   * are the picture's frame, not something in the way. Warm near, cool far; the house in front of the land. (On a
   * screen held upright, from the rail's north end looking east and down the hall, so the picture stacks: the gable
   * and the canyon at the top, the bay and its fire under them, the island in the middle, the bench's top below.)
   */
  room: P([-14.2, LOFT + 5.6, 30], [16, F + 2.2, 6.5], 54, { pos: [-14.2, LOFT + 5.6, 0.5], target: [22, F + 1.5, 12], fov: 80 }),
  /**
   * The painting: the bench, exactly as it is: its own camera, its lamp, its crew. The house shows only at the edges
   * and through its window, the mountain right there beyond the glass. (Nominal: the bench's own camera at home,
   * 1440×900; the page asks the rig.)
   */
  bench: P([0, 21.8, 30.4], [0, 0.6, 1.2], 20, undefined, null),
  /**
   * The painting: the loft's south-west end, from a few steps back, looking south into the dormer at the round
   * window, which holds the town below across the canyon and the gondola's line falling to it (straight across: the
   * pose stands on the window's line to the town, by the map; a test holds it). The window is the one cool, bright
   * thing, the camera on its tripod dark against it; the rest is amber pools from the lamps on timber and the
   * instruments, and blue shadow up in the dormer's slopes. Close, eclectic and a little untidy: someone works here.
   */
  vibe: P([-17.6, LOFT + 5.4, 26], [-20, LOFT + 4.6, 42], 50, { pos: [-17.8, LOFT + 5.2, 27.5], target: [-19.8, LOFT + 4.8, 42], fov: 74 }),
  /**
   * The painting: at the top of the steps down into the glass bay, looking east. In the left third the fieldstone
   * hearth set into the living rock, its fire burning, the warmest thing in the picture and the light of the room: on
   * the hearthstone, the rug, the rocking chair turned to it with a blanket on its seat and a mug on the table at its
   * elbow. Across the middle and the right the east glass, thin dark bars, and the canyon going east to the lake and
   * the far range: the sunset across the canyon, and at night the rain on the glass. (The sofa, turned to the fire,
   * is behind the right shoulder.) Sheltered, and surrounded by something enormous. (Looking round: to the left
   * not past the rock's west end, nor far up.)
   */
  relax: P([29.5, FB + 6.2, 25], [48, FB + 3.5, 17.5], 58, { pos: [27, FB + 6.0, 28.5], target: [41.9, FB + 2.8, 15.1], fov: 62 }, { left: 30, right: 50, up: 14, down: 20 }),
  /**
   * The painting: a bed under a window. From the loft's north end by the rail, looking down the length of the loft:
   * the daybed under the skylight, its lamp at its head the one warm light, the boards round it; above it the glass
   * between the rafters with the sky in it (by day a soft cool fill falls from it onto the bed and the boards, on a
   * clear night with the moon up a faint moonlit patch); at the far end the round window over the Vibe Corner. The
   * quietest picture in the house. (A little lower and wider than first framed, so the bed stands clear of the
   * hour's panel at the foot of a laptop's screen with the glass still whole above it.)
   */
  loft: P([-15, LOFT + 5.4, 2], [-21.5, LOFT + 8.6, 24], 70, { fov: 80 }),
};

/**
 * How loud the bench's own sounds are in each view (dB; Taylor, 2026-12-07: "too loud when you're in other rooms ...
 * I honestly wouldn't even hate it if you couldn't hear the workbench at all from the other rooms"): full at the
 * bench, a hint from the rail over the same hall that something is working down there, nothing from the rooms
 * beyond. `null`: not heard.
 */
export const BENCH_HEARD: Readonly<Record<ViewId, number | null>> = { bench: 0, room: -24, vibe: null, relax: null, loft: null };

/** Where silence starts, for easing into and out of it (dB). */
const QUIET = -60;

/**
 * The bench's level (gain, 0..1) travelling from view `a` to `b` at eased progress k (at rest: a = b): eased in
 * decibels, so a fade sounds even all the way down; silent wherever it is not heard and the travel is over.
 */
export function benchHeard(a: ViewId, b: ViewId, k: number): number {
  const da = BENCH_HEARD[a] ?? QUIET, db = BENCH_HEARD[b] ?? QUIET;
  const t = Math.min(1, Math.max(0, k));
  const d = da + (db - da) * t;
  return d <= QUIET + 1e-9 ? 0 : 10 ** (d / 20);
}

/** How far the pointer leans the camera from its pose (degrees, each way). */
export const LEAN = { yaw: 3.5, pitch: 2.2 } as const;

/** How far the head may turn in a view (none in the bench's). */
export function turnLimits(id: ViewId): TurnLimits | null {
  return POSES[id].turn ?? null;
}

/** The pose for a screen of this aspect (width / height): the phone's on a tall screen, the lens widened between. */
export function poseFor(id: ViewId, aspect: number): Pose {
  const v = POSES[id];
  if (aspect >= 1 || !v.phone) return { pos: v.pos, target: v.target, fov: fovFor(v.fov, aspect) };
  return { pos: v.phone.pos ?? v.pos, target: v.phone.target ?? v.target, fov: v.phone.fov ?? fovFor(v.fov, aspect) };
}

/**
 * The vertical lens for a screen of this aspect: at 16:10 the pose's own; narrower screens widen it so that most of
 * the picture's width survives (all of it would need a fish-eye on a phone), never past 82 degrees.
 */
export function fovFor(fov: number, aspect: number): number {
  if (aspect >= 1.6) return fov;
  const half = (fov * Math.PI) / 360;
  const wide = Math.atan(Math.tan(half) * 1.6); // the horizontal half-angle at 16:10
  const keep = 0.72 + 0.28 * Math.min(1, aspect / 1.6); // how much of it a narrower screen keeps
  const v = (2 * Math.atan(Math.tan(wide * keep) / Math.max(0.3, aspect)) * 180) / Math.PI;
  return Math.min(82, Math.max(fov, v));
}

/**
 * Where the travel leaves and joins each view: a point in the open air a little way out from the pose, from which
 * the pose can be reached in a straight line (over the loft's rail, through the bay's mouth).
 */
export const APPROACH: Readonly<Record<ViewId, V3>> = {
  room: [-9.5, LOFT + 5.8, 27],
  bench: [0, 19, 28],
  vibe: [-9.5, LOFT + 5.6, 25],
  relax: [24, 1.6, 23],
  loft: [-9.5, LOFT + 5.8, 21],
};

/** The middle of the hall's air: every travel passes near it. */
export const HUB: V3 = [6, 9.5, 21];
