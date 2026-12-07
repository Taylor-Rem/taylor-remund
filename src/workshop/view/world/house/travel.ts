/**
 * The travel between two views (WD1): the camera flies through the house's air, out from where it is to the view's
 * approach (over the loft's rail, through the bay's mouth), past the middle of the hall, and in to the other view,
 * on one smooth curve, eased at both ends, in about two seconds. A test holds every path between every pair of views
 * clear of the walls, the floors, the beams and the rail (layout.ts `clear`). Under reduced motion the page cuts and
 * dissolves instead.
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Pose, V3, ViewId } from '../contract.ts';
import { APPROACH, HUB } from './views.ts';

/** On the loft: views whose travel between them need not come down to the hall's middle. */
const LOFT_VIEWS: ReadonlySet<ViewId> = new Set(['room', 'vibe', 'loft']);

export interface Travel {
  /** Seconds the move takes. */
  readonly duration: number;
  /** The camera at time fraction k (0..1). */
  at(k: number): Pose;
  /** The path's points at even steps along it (for tests and drawing). */
  samples(n: number): V3[];
}

/** The waypoints between two views: where the camera is, the two approaches (and the hall's middle between them). */
export function waypoints(from: Pose, fromId: ViewId, to: Pose, toId: ViewId): V3[] {
  const pts: V3[] = [from.pos, APPROACH[fromId]];
  if (!(LOFT_VIEWS.has(fromId) && LOFT_VIEWS.has(toId))) pts.push(HUB);
  pts.push(APPROACH[toId], to.pos);
  // drop a waypoint that sits on its neighbour (a pose at its own approach)
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1], p[2] - pts[i - 1]![2]) > 0.5);
}

/** A smooth ease in and out (zero speed at both ends, zero acceleration too). */
export function smoother(k: number): number {
  const t = Math.min(1, Math.max(0, k));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function travel(from: Pose, fromId: ViewId, to: Pose, toId: ViewId): Travel {
  const pts = waypoints(from, fromId, to, toId).map((p) => new Vector3(...p));
  const curve = pts.length >= 2 ? new CatmullRomCurve3(pts, false, 'centripetal') : null;
  const length = curve ? curve.getLength() : 0;
  const duration = Math.min(2.6, Math.max(1.6, 1.5 + length / 70));
  const p = new Vector3();
  const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return {
    duration,
    at(k) {
      const u = smoother(k);
      if (curve) curve.getPointAt(Math.min(1, Math.max(0, u)), p);
      else p.set(...to.pos);
      // the aim turns from the old view's to the new one's in the middle of the move, the lens with it
      const s = smoother((k - 0.12) / 0.76);
      return { pos: [p.x, p.y, p.z], target: lerp(from.target, to.target, s), fov: from.fov + (to.fov - from.fov) * s };
    },
    samples(n) {
      const out: V3[] = [];
      for (let i = 0; i <= n; i++) {
        if (curve) curve.getPointAt(i / n, p);
        else p.set(...to.pos);
        out.push([p.x, p.y, p.z]);
      }
      return out;
    },
  };
}
