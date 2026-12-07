/**
 * /dev/world/: leaving the bench's view lets go of whatever the bench holds. The canvas captures the pointer while a
 * part is carried, so the veil over the stage cannot stop a drag that began in the bench's view: without this the part
 * follows the pointer through the moving camera and is dropped off the bench (the review of WD1, 2026-12-07).
 *
 * A part can also be held with no pointer down: taken by a tap (it follows the pointer until the next tap) or by the
 * keys (Enter on it). Cancelling the pointers leaves those held, so they are let go as the visitor's own Escape lets
 * them go: the same key, through the same path into the bench's input (the second review of WD1, 2026-12-07).
 */
import type { ViewId } from '../../workshop/view/world/contract.ts';

/** What the page needs of the bench's gestures. */
export interface Releasable {
  cancelAll(t: number): void;
  /** What is held, if anything (input/gesture.ts). */
  readonly held: unknown;
}

/** The bench's input, as the keys reach it (input/dom.ts: `DomInput.key`, which runs what the key asks at once). */
export interface KeyPath {
  key(k: string, t?: number): boolean;
}

/**
 * Called as the page sets off for `to` from `from` (or flies off free: `to` 'free'): lets go of everything held when it
 * leaves the bench's view.
 */
export function releaseOnLeave(from: ViewId, to: ViewId | 'free', gestures: Releasable, input: KeyPath, now: number): boolean {
  if (from !== 'bench' || to === 'bench') return false;
  gestures.cancelAll(now);
  // still held (by a tap, or by the keys): Escape, which with something held only lets it go where it is
  if (gestures.held) input.key('Escape', now);
  return true;
}
