/**
 * /dev/world/ (WD1): find the sky's and the things' code if it is there. Never a hard import of a file that may not
 * exist: `import.meta.glob` gives an empty record when it is absent, and the house works on its stand-ins. `?standin=1`
 * (or `?standin=sky` / `?standin=things`) asks for the stand-ins even when the real code is present.
 */
import type { CreateOutside, Outside, Presentation, ThingId, ThingMaterialsOf, ThingOf } from '../../workshop/view/world/contract.ts';
import { createStandInOutside, standInThing } from '../../workshop/view/world/house/stand-in.ts';

type Mod = Record<string, unknown>;
const skyMods = import.meta.glob<Mod>('../../workshop/view/world/sky/index.ts');
const thingMods = import.meta.glob<Mod>('../../workshop/view/world/things/index.ts');
const controlMods = import.meta.glob<Mod>('./sky-control.ts');

const first = async (mods: Record<string, () => Promise<Mod>>): Promise<Mod | null> => {
  const load = Object.values(mods)[0];
  if (!load) return null;
  try {
    return await load();
  } catch (e) {
    console.warn('world: could not load', Object.keys(mods)[0], e);
    return null;
  }
};

export interface Found {
  createOutside: CreateOutside;
  sky: 'real' | 'stand-in';
  thingOf: ThingOf;
  things: 'real' | 'stand-in' | 'mixed';
  /** the things' materials (their own classes on the bench's), when the real things are there */
  thingMaterials: ThingMaterialsOf | null;
  /** the ids the real things' code could not give (drawn as stand-ins) */
  missing: ThingId[];
  /** builder-12's development control for the hour and the weather, if it is there */
  mountSkyControl: ((host: HTMLElement, outside: Pick<Outside, 'set'>, initial: Presentation) => unknown) | null;
  /** and how it reads ?hour= and &weather= */
  presentationFromUrl: ((search: string, fallback?: Presentation) => Presentation) | null;
}

export async function discover(q: URLSearchParams): Promise<Found> {
  const want = q.get('standin');
  const standSky = want === '1' || want === 'sky' || want === 'all';
  const standThings = want === '1' || want === 'things' || want === 'all';
  const sky = standSky ? null : await first(skyMods);
  const things = standThings ? null : await first(thingMods);
  const control = await first(controlMods);
  const create = sky && typeof sky['createOutside'] === 'function' ? (sky['createOutside'] as CreateOutside) : null;
  const real = things ? ((things['thing'] ?? things['default']) as ThingOf | undefined) : undefined;
  const mats = things && typeof things['thingMaterials'] === 'function' ? (things['thingMaterials'] as ThingMaterialsOf) : null;
  const missing: ThingId[] = [];
  const thingOf: ThingOf = (id) => {
    if (real) {
      try {
        const t = real(id);
        if (t) return t;
      } catch {
        // not made yet: the stand-in
      }
    }
    if (!missing.includes(id)) missing.push(id);
    return standInThing(id);
  };
  const mount = control && typeof control['mountSkyControl'] === 'function' ? (control['mountSkyControl'] as Found['mountSkyControl']) : null;
  return {
    createOutside: create ?? createStandInOutside,
    sky: create ? 'real' : 'stand-in',
    thingOf,
    get things() {
      return !real ? 'stand-in' : missing.length ? 'mixed' : 'real';
    },
    thingMaterials: real ? mats : null,
    missing,
    mountSkyControl: mount,
    presentationFromUrl: control && typeof control['presentationFromUrl'] === 'function' ? (control['presentationFromUrl'] as Found['presentationFromUrl']) : null,
  };
}
