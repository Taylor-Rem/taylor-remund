/**
 * /dev/world/: leaving the bench's view lets go of whatever the bench holds. The canvas captures the pointer while a
 * part is carried, so the veil over the stage cannot stop a drag that began in the bench's view: without this the part
 * follows the pointer through the moving camera and is dropped off the bench (the review of WD1, 2026-12-07).
 */
import type { ViewId } from '../../workshop/view/world/contract.ts';

/** What the page needs of the bench's gestures. */
export interface Releasable {
  cancelAll(t: number): void;
}

/** Called as the page sets off for `to` from `from`: cancels every held gesture when it leaves the bench's view. */
export function releaseOnLeave(from: ViewId, to: ViewId, gestures: Releasable, now: number): boolean {
  if (from !== 'bench' || to === 'bench') return false;
  gestures.cancelAll(now);
  return true;
}
