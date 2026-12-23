// @ts-nocheck
// The one physics world. House units (0.3 m), 120 steps a second; gravity a little gentle, as a toy's is.
import * as T from 'three';
export const G = 23, H = 1 / 120;
export const STATIC = 1, PROP = 2, PATCH = 4, MACHINE = 8, LAMP = 16;
const grp = (m, f) => ((m << 16) | f) >>> 0;
export async function physics() {
  const R = await import('@dimforge/rapier3d/rapier.js');
  const world = new R.World({ x: 0, y: -G, z: 0 });
  world.timestep = H;
  const queue = new R.EventQueue(true);
  const owner = new Map(); // collider handle -> { kind, ... }
  const V = (a) => (Array.isArray(a) ? { x: a[0], y: a[1], z: a[2] } : a);
  const solid = (half, at, yaw = 0, o = {}) => {
    const d = R.ColliderDesc.cuboid(...half).setTranslation(...at).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(o.friction ?? 0.7).setRestitution(o.bouncy ?? 0.15).setCollisionGroups(grp(o.group ?? STATIC, 0xffff));
    const col = world.createCollider(d);
    owner.set(col.handle, { kind: 'solid', ...o });
    return col;
  };
  const body = ({ at, q, kind = 'dynamic', shapes, lin = 0.15, ang = 0.6, group = PROP, filter = 0xffff, ccd = false, own = {} }) => {
    const bd = kind === 'dynamic' ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.kinematicPositionBased();
    bd.setTranslation(...at).setLinearDamping(lin).setAngularDamping(ang).setCcdEnabled(ccd);
    if (q) bd.setRotation(q);
    const b = world.createRigidBody(bd);
    for (const s of shapes) {
      let d = s.box ? (s.round ? R.ColliderDesc.roundCuboid(...s.box.map((v) => Math.max(0.01, v - s.round)), s.round) : R.ColliderDesc.cuboid(...s.box)) : s.ball ? R.ColliderDesc.ball(s.ball) : s.cyl ? R.ColliderDesc.cylinder(...s.cyl) : R.ColliderDesc.capsule(...s.cap);
      d.setTranslation(...(s.at ?? [0, 0, 0])).setMass(s.mass ?? 1).setFriction(s.friction ?? 0.6).setRestitution(s.bouncy ?? 0.2).setCollisionGroups(grp(group, filter));
      if (s.q) d.setRotation(s.q);
      d.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(s.loud ?? 6);
      const c = world.createCollider(d, b);
      owner.set(c.handle, own);
    }
    return b;
  };
  const ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  /** First thing along a ray: { t, point, normal, own } or null. `mask`: which groups count. */
  const cast = (from, dir, max, mask = STATIC, skip) => {
    ray.origin = V(from); ray.dir = V(dir);
    const h = world.castRayAndGetNormal(ray, max, true, undefined, grp(0xffff, mask), undefined, skip);
    if (!h) return null;
    const t = h.timeOfImpact ?? h.toi, o = ray.origin, d = ray.dir;
    return { t, point: new T.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), normal: new T.Vector3(h.normal.x, h.normal.y, h.normal.z), own: owner.get(h.collider.handle) };
  };
  /** The top of whatever is under a point. */
  const ground = (x, y, z, mask = STATIC, max = 40) => { const h = cast([x, y, z], [0, -1, 0], max, mask); return h ? h.point.y : -5; };
  const hits = [];
  const step = () => {
    world.step(queue);
    queue.drainContactForceEvents((e) => { hits.push([owner.get(e.collider1()), owner.get(e.collider2()), e.totalForceMagnitude()]); });
    queue.drainCollisionEvents(() => {});
  };
  return { R, world, solid, body, cast, ground, step, hits, owner, grp };
}
