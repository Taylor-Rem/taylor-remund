/**
 * Looking round from where one stands (WD1): in a view of the house (never the bench's, whose pointer is the bench's
 * own) a drag or the arrow keys turn the head from the view's pose, as far as the view allows (house/views.ts, each
 * pose's `turn`), eased on wall time. The turn stays where it is left; leaving the view (a travel, a cut) lets it go,
 * and the next view starts from its own pose.
 *
 * The pure part: angles in degrees, yaw + to the left (counter-clockwise seen from above), pitch + up. The page turns
 * the camera by them.
 */
import type { ViewId } from '../contract.ts';

/** How far a view lets the head turn from its pose (degrees): to the left, to the right, up, and down. */
export interface TurnLimits {
  left: number;
  right: number;
  up: number;
  down: number;
}

/** How fast the arrow keys turn the head (degrees a second), and how quickly the turn catches its goal (1/s). */
export const TURN_KEYS = 70;
const TURN_EASE = 10;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export class HeadTurn {
  /** the turn now (eased), degrees */
  yaw = 0;
  pitch = 0;
  private goalYaw = 0;
  private goalPitch = 0;
  private limits: TurnLimits | null = null;
  private readonly limitsOf: (view: ViewId) => TurnLimits | null;

  constructor(limitsOf: (view: ViewId) => TurnLimits | null) {
    this.limitsOf = limitsOf;
  }

  /** At rest in a view: its limits (none in the bench's), from its own pose. */
  enter(view: ViewId): void {
    this.limits = this.limitsOf(view);
    this.reset();
  }

  /** Leaving a view: no turn, at once (the caller takes the camera from where it was looking). */
  leave(): void {
    this.limits = null;
    this.reset();
  }

  /** Whether the head may turn here (at rest in a view of the house). */
  get active(): boolean {
    return this.limits !== null;
  }

  /** Turn by this much more (degrees), held to the view's limits. */
  by(dYaw: number, dPitch: number): void {
    const l = this.limits;
    if (!l) return;
    this.goalYaw = clamp(this.goalYaw + dYaw, -l.right, l.left);
    this.goalPitch = clamp(this.goalPitch + dPitch, -l.down, l.up);
  }

  /** Where the turn is going (degrees). */
  get goal(): { yaw: number; pitch: number } {
    return { yaw: this.goalYaw, pitch: this.goalPitch };
  }

  /** Ease toward the goal over `dt` seconds of wall time. */
  update(dt: number): void {
    const k = 1 - Math.exp(-TURN_EASE * Math.min(0.1, Math.max(0, dt)));
    this.yaw += (this.goalYaw - this.yaw) * k;
    this.pitch += (this.goalPitch - this.pitch) * k;
  }

  private reset(): void {
    this.yaw = this.pitch = this.goalYaw = this.goalPitch = 0;
  }
}
