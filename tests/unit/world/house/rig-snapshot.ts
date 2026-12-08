// The rooms' light as numbers, for holding the default dusk and the evening against values recorded before the night's
// work (WD1c): the house mounted in Node with the real things and empty drawings, lit from the sky's own state at an
// hour and a weather, at rest in a view; every real light, the sun's, the painted pools', the shades' glow, the hemisphere.
// rig-before-night.json is `rigAt(skyAt(hour, weather), view)` on main at e6b05286, before WD1c: 18.25 in all six
// weathers and 19, 20, 21, 22, 23, 23.5, 23.9 clear, each in all five views (keyed "hour weather view").
// rig-before-night-more.json is the same, from copies of e6b05286's house files (checked against the first file's
// cases), without the pools and the hemisphere: 18.5 and 19.25 in every weather, 20, 21 and 23.5 in every weather but
// clear, and the morning at 6.5, 7 and 8 in every weather, each in the room, the Vibe Corner, the lounge and the loft.
import { Color, Group, type Mesh, type MeshBasicMaterial, type PointLight } from 'three';
import type { SkyState, ViewId, Weather } from '../../../../src/workshop/view/world/contract.ts';
import { buildHouse, mountHouse, type MountedHouse } from '../../../../src/workshop/view/world/house/index.ts';
import { thing } from '../../../../src/workshop/view/world/things/index.ts';
import { SkyModel } from '../../../../src/workshop/view/world/sky/state.ts';

export const RIG_VIEWS: readonly ViewId[] = ['room', 'vibe', 'relax', 'loft', 'bench'];

let built: ReturnType<typeof buildHouse> | null = null;
/** The one build every test's house is mounted on. */
export function houseBuild(): ReturnType<typeof buildHouse> {
  built ??= buildHouse(thing);
  return built;
}
/** A house mounted afresh (its lamps' easing starts at the sky it is first given), on the one build. */
export function house(o: { reducedMotion?: boolean } = {}): { house: MountedHouse; lit: { v: number } } {
  const lit = { v: -1 };
  const house = mountHouse(houseBuild(), () => new Group(),{ reducedMotion: o.reducedMotion ?? true, standInThings: false, things: { realize: () => new Group(), setLit: (v) => (lit.v = v) } });
  return { house, lit };
}

export const skyAt = (hour: number, weather: Weather = 'clear'): SkyState => new SkyModel({ hour, weather }, { reducedMotion: false }).step(0).state;

const r = (x: number): number => Math.round(x * 1e6) / 1e6;
const rgb = (c: Color): number[] => [r(c.r), r(c.g), r(c.b)];

/** The rig at rest in a view, after a few frames at this sky (the lamps' easing settled: the first frame takes its level at once). */
export function rigAt(sky: SkyState, view: ViewId, frames = 3): Record<string, unknown> {
  const { house: H, lit } = house();
  return rigOf(H, lit, sky, view, frames);
}

/** The same, of a house already mounted (its lamps' easing where it is). */
export function rigOf(H: MountedHouse, lit: { v: number }, sky: SkyState, view: ViewId, frames = 3): Record<string, unknown> {
  H.setShare(view === 'bench' ? 0 : 1);
  H.setViews(view, view, 0);
  for (let i = 0; i < frames; i++) H.light(sky, 1 / 60);
  const L = H.lights;
  const points = L.points.map((p: PointLight) => ({ i: r(p.intensity), c: rgb(p.color), at: [r(p.position.x), r(p.position.y), r(p.position.z)], d: r(p.distance) }));
  const pools: Array<{ v: boolean; c: number[] }> = [];
  // (the lamps' pools only; the windows' night pools, the moon's screens and its trace, which came with WD1c, apart)
  L.root.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && m.name === 'house-light-pool') pools.push({ v: m.visible, c: rgb((m.material as MeshBasicMaterial).color) });
  });
  const s = L.sun;
  const amb = L.ambient(sky, new Color(), new Color());
  return {
    points,
    sun: { i: r(s.intensity), c: rgb(s.color), at: [r(s.position.x), r(s.position.y), r(s.position.z)] },
    pools,
    shades: r(L.shades),
    setLit: r(lit.v),
    sources: L.sources.map((x) => ({ id: x.id, p: r(x.power) })),
    ambient: { sky: rgb(amb.sky), ground: rgb(amb.ground), i: r(amb.intensity) },
  };
}
