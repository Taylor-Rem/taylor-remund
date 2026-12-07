/**
 * The things' materials (plan WD3): what the bench's five do not cover. Cloth (wool, linen, canvas), leather,
 * clay (terracotta bare, or glazed where the finish channel says so), leaf, a lamp's shade (cloth or opal glass
 * that reads as lit when the light inside it is on) and clear glass (a lantern's chimney). Made the way
 * view/materials/ makes the bench's: one shared material per class, built on three's PBR materials, the palette
 * hue in the vertex colour, and procedural detail evaluated in material space in `onBeforeCompile` from the same
 * shared GLSL (wear, cavity and finish in `surf`, the part's own frame in `lpos`).
 *
 * The things' pieces name these classes as well as the bench's. `createThingMaterials(base)` is the Materials a
 * thing is realised with: its own classes here, every other class from `base` (the bench's materials), so the
 * steel, brass and wood of a thing are the bench's very own.
 *
 *   const mats = createThingMaterials(createMaterials({ tier }), { tier });
 *   realize(thing('sofa').build(3), mats);
 *   mats.setLit(1); // lamps on: shades and globes glow from inside
 */
import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import type { MaterialClass, MaterialVariant } from '../../kit/types.ts';
import type { Materials, Tier } from '../../types.ts';
import type { ThingMaterials as ContractThingMaterials } from '../contract.ts';
import { createNoiseTexture, NOISE_PERIOD } from '../../materials/noise.ts';
import {
  DEBUG_PARS,
  FRAGMENT_CLOSE,
  FRAGMENT_EMISSIVE,
  FRAGMENT_METALNESS,
  FRAGMENT_NORMAL,
  FRAGMENT_OPEN,
  FRAGMENT_PARS,
  FRAGMENT_ROUGHNESS,
  FRAGMENT_SHEEN,
  VERTEX_MAIN,
  VERTEX_PARS,
} from '../../materials/glsl.ts';

/** The classes the things add to the bench's. */
export const THING_CLASSES = ['cloth', 'leather', 'clay', 'leaf', 'shade', 'clear', 'lacquer', 'glow'] as const;
export type ThingClass = (typeof THING_CLASSES)[number];

/** A things class carried where the kit expects a MaterialClass: `realize` hands it back to `of`. */
export const asClass = (c: ThingClass | MaterialClass): MaterialClass => c as MaterialClass;
export const isThingClass = (c: string): c is ThingClass => (THING_CLASSES as readonly string[]).includes(c);

interface Param {
  value: number;
}
interface ThingClassDef {
  kind: 'standard' | 'physical';
  props: Record<string, number>;
  params: Record<string, number>;
  /** both faces drawn (a leaf, a hammock's bed, a shade seen from inside) */
  doubleSided?: boolean;
  transparent?: boolean;
  glsl: string;
}

/**
 * The GLSL contract is the bench's (materials/classes.ts): read pBase, pWear, pCav, pFinish, pP, pN, pUp, pFacing,
 * pFw; write pAlbedo, pRough, pMetal, pH, pDB, pSpec, pEmit, pSheen.
 */
const DEFS: Record<ThingClass, ThingClassDef> = {
  // Wool, linen and canvas: a weave in the part's own frame (threads along lpos x and y), slubs, a soft sheen in the
  // cloth's own colour, a little lighter where it has been sat on and rubbed (wear), darker in the folds (cavity).
  cloth: {
    kind: 'physical',
    props: { roughness: 0.93, metalness: 0, envMapIntensity: 0.3, sheen: 1, sheenRoughness: 0.85, specularIntensity: 0.1 },
    params: { weave: 95, weaveContrast: 0.16, weaveBump: 0.0009, slub: 0.14, slubScale: 7, cavDark: 0.5, rubbed: 0.16, sheen: 0.3, fuzz: 0.22 },
    glsl: /* glsl */ `
float wAA = pAA(u_weave, pFw);
vec2 th = abs(fract(pP.xy * u_weave) - 0.5) * 2.0;
// over and under: the warp shows where the weft does not, in a checker of thread crossings
float over = step(0.5, fract((floor(pP.x * u_weave) + floor(pP.y * u_weave)) * 0.5));
float thread = mix(1.0 - th.y * th.y, 1.0 - th.x * th.x, over);
vec4 sl = pFbm4(pP * u_slubScale);
vec3 col = pBase * (1.0 + (thread - 0.6) * u_weaveContrast * wAA + (sl.r - 0.5) * u_slub * 2.0);
col *= 1.0 - pCav * u_cavDark;
col = mix(col, col * 1.18 + 0.01, smoothstep(0.2, 0.9, pWear) * u_rubbed);
float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
float rim = pow(1.0 - pFacing, 2.0);
pAlbedo = col * (1.0 + rim * u_fuzz * smoothstep(0.02, 0.3, lum));
pSheen = min(col * 1.3, vec3(0.9)) * u_sheen;
pSpec = 0.3;
pRough = 0.93;
#ifndef TIER_LOW
pH = thread * u_weaveBump * wAA + sl.g * u_weaveBump * 1.5;
#endif
`,
  },
  // Leather: a fine pebbled grain, creases dark, edges and the places hands and backs go burnished: lighter, smoother.
  leather: {
    kind: 'standard',
    props: { roughness: 0.55, metalness: 0, envMapIntensity: 0.55 },
    params: { pebble: 140, pebbleBump: 0.0007, mottle: 0.18, cavDark: 0.6, burnish: 0.3, rough: 0.66, burnishRough: 0.44 },
    glsl: /* glsl */ `
vec4 n1 = pNoise4(pP * u_pebble);
vec4 n2 = pFbm4(pP * 3.0);
float pAAp = pAA(u_pebble, pFw);
float burn = smoothstep(0.15, 0.8, pWear) * u_burnish;
vec3 col = pBase * (1.0 + (n2.r - 0.5) * u_mottle * 2.0);
col *= 1.0 - pCav * u_cavDark;
col = mix(col, col * 1.45 + vec3(0.012, 0.006, 0.0), burn);
pAlbedo = col;
pRough = mix(u_rough + (n2.g - 0.5) * 0.12, u_burnishRough, burn) + (n1.r - 0.5) * 0.1 * pAAp;
pSpec = 0.6;
#ifndef TIER_LOW
pH = (1.0 - abs(n1.r * 2.0 - 1.0)) * u_pebbleBump * pAAp;
#endif
`,
  },
  // Clay: finish 0 is bare fired terracotta (dry, speckled, pale where rubbed); finish 1 is glaze (glossy, pooling
  // darker in hollows, breaking thin and pale over edges).
  clay: {
    kind: 'physical',
    props: { roughness: 0.6, metalness: 0, envMapIntensity: 0.7, clearcoat: 0, specularIntensity: 1 },
    params: { speck: 60, speckAmt: 0.12, glazePool: 0.35, glazeBreak: 0.35, bareRough: 0.88, glazeRough: 0.12, ripple: 0.0006 },
    glsl: /* glsl */ `
float glazed = smoothstep(0.3, 0.7, pFinish);
vec4 n = pNoise4(pP * u_speck);
vec4 m = pFbm4(pP * 2.5);
float sAA = pAA(u_speck, pFw);
vec3 bare = pBase * (1.0 - step(0.72, n.r) * u_speckAmt * 2.0 * sAA + (m.r - 0.5) * 0.15);
bare = mix(bare, bare * 1.25, smoothstep(0.3, 0.9, pWear));
bare *= 1.0 - pCav * 0.35;
vec3 glaze = pBase * (1.0 + (m.g - 0.5) * 0.12);
glaze = mix(glaze, glaze * 0.62, pCav * u_glazePool);
glaze = mix(glaze, glaze * 1.3 + 0.02, smoothstep(0.35, 0.95, pWear) * u_glazeBreak);
pAlbedo = mix(bare, glaze, glazed);
pRough = mix(u_bareRough, u_glazeRough + (m.b - 0.5) * 0.06, glazed);
pSpec = mix(0.35, 1.0, glazed);
#ifndef TIER_LOW
pH = mix(n.g * 0.0004 * sAA, (m.a - 0.5) * u_ripple, glazed);
#endif
`,
  },
  // Leaf: a midrib down the blade (lpos x along it, y across), side veins, a waxy upper face, lighter toward the
  // edge and the tip, a little light through it when lit from behind.
  leaf: {
    kind: 'standard',
    props: { roughness: 0.48, metalness: 0, envMapIntensity: 0.5 },
    params: { vein: 0.22, veinFreq: 9, mottle: 0.16, back: 0.35 },
    doubleSided: true,
    glsl: /* glsl */ `
float across = abs(pP.y);
float rib = 1.0 - smoothstep(0.0, 0.025, across);
float side = 1.0 - smoothstep(0.0, 0.12, abs(fract((pP.x - across * 1.3) * u_veinFreq) - 0.5));
vec4 n = pFbm4(pP * 6.0);
vec3 col = pBase * (1.0 + (n.r - 0.5) * u_mottle * 2.0);
col = mix(col, col * 1.5 + vec3(0.01, 0.02, 0.0), max(rib, side * 0.35) * u_vein);
col *= 1.0 - pCav * 0.45;
// the underside is paler and matte
float under = gl_FrontFacing ? 0.0 : 1.0;
pAlbedo = mix(col, col * 1.25 + vec3(0.01, 0.015, 0.0), under * u_back);
pRough = mix(0.42 + (n.g - 0.5) * 0.15, 0.75, under);
pSpec = 0.7;
`,
  },
  // A lamp's shade or a globe's opal glass: cloth or glass that is lit from inside when `lit` is up (the house turns
  // its lamps on with the dark; the dev page with its switch). The glow is the material's own hue, hottest where
  // one looks through it toward the bulb.
  shade: {
    kind: 'standard',
    props: { roughness: 0.85, metalness: 0, envMapIntensity: 0.3 },
    params: { lit: 0, level: 2.6, weave: 70, weaveContrast: 0.1, edge: 0.45 },
    doubleSided: true,
    glsl: /* glsl */ `
float wAA = pAA(u_weave, pFw);
vec2 th = abs(fract(pP.xy * u_weave) - 0.5) * 2.0;
float thread = 1.0 - min(th.x, th.y) * 0.5;
vec3 col = pBase * (1.0 + (thread - 0.75) * u_weaveContrast * wAA);
// opal glass (finish 1) is smooth; cloth (finish 0) is matte
float opal = step(0.5, pFinish);
pAlbedo = col * (1.0 - pCav * 0.3);
pRough = mix(0.85, 0.25, opal);
// light through it: the inside face brighter than the outside, hottest face-on, thin at the rims (wear)
float inside = gl_FrontFacing ? 0.0 : 1.0;
float through = mix(0.55, 1.0, inside) * mix(u_edge, 1.0, pow(pFacing, 0.6)) * (1.0 - 0.5 * pWear);
pEmit = col * col * 1.6 * u_lit * u_level * through * (1.0 + (thread - 0.75) * 0.3 * wAA);
pSpec = mix(0.4, 1.0, opal);
`,
  },
  // Lacquer: finished wood and moulded plastic under a clear coat (the piano's case, the bass's body, a controller).
  // A faint figure in the part's own frame under the coat; the coat dulled where hands go (wear) and dust in hollows.
  // finish 0 is a satin coat, 1 a gloss coat.
  lacquer: {
    kind: 'physical',
    props: { roughness: 0.4, metalness: 0, envMapIntensity: 0.8, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 0.6 },
    params: { figure: 0.12, figureLen: 1.2, figureFreq: 26, satin: 0.32, gloss: 0.12, rubbed: 0.25, cavDark: 0.4 },
    glsl: /* glsl */ `
vec4 f = pNoise4(pP * vec3(u_figureLen, u_figureFreq, u_figureFreq));
vec4 g = pFbm4(pP * 4.0);
vec3 col = pBase * (1.0 + (f.r - 0.5) * u_figure * 2.0 + (g.r - 0.5) * 0.06);
col *= 1.0 - pCav * u_cavDark;
float rub = smoothstep(0.3, 0.95, pWear) * u_rubbed;
col = mix(col, col * 1.3 + 0.008, rub);
pAlbedo = col;
pRough = mix(u_satin, u_gloss, pFinish) + (g.g - 0.5) * 0.06;
pCoat = mix(0.35, 1.0, pFinish) * (1.0 - rub);
pCoatRough = mix(0.22, 0.05, pFinish) + rub * 0.3;
pSpec = 0.6;
`,
  },
  // What gives the light: a bulb, a flame. Pale glass (or nothing much) when out; when `lit`, hot in the middle and
  // deeper at the edge, as the bench's bulbs are. Never casts.
  glow: {
    kind: 'standard',
    props: { roughness: 0.15, metalness: 0, envMapIntensity: 0.6 },
    params: { lit: 0, level: 16, core: 1.8 },
    glsl: /* glsl */ `
float core = pow(pFacing, u_core);
pAlbedo = pBase * 0.55;
vec3 hot = mix(pBase * pBase * pBase, pBase, core);
pEmit = hot * u_level * u_lit * mix(0.35, 1.0, core);
pRough = 0.15;
`,
  },
  // Clear glass: a lantern's chimney. Mostly see-through; a glint at grazing angles and a little soot.
  clear: {
    kind: 'physical',
    props: { roughness: 0.06, metalness: 0, envMapIntensity: 1.4, ior: 1.5, specularIntensity: 1, opacity: 0.22 },
    params: { soot: 0.5 },
    transparent: true,
    glsl: /* glsl */ `
vec4 n = pFbm4(pP * 5.0);
pAlbedo = pBase * (1.0 - smoothstep(0.55, 0.9, n.r) * u_soot * pCav);
pRough = 0.05 + n.g * 0.05;
pSpec = 1.0;
`,
  },
};

function inject(src: string, chunk: string, code: string, where: 'before' | 'after' | 'replace'): string {
  const tag = `#include <${chunk}>`;
  if (!src.includes(tag)) throw new Error(`things materials: shader chunk <${chunk}> not found (three changed?)`);
  const out = where === 'replace' ? code : where === 'before' ? `${code}\n${tag}` : `${tag}\n${code}`;
  return src.replace(tag, out);
}

type Pbr = MeshStandardMaterial | MeshPhysicalMaterial;

export interface ThingMaterials extends ContractThingMaterials {
  /** 0..1: how lit the shades and globes are (the lamps inside them on); the contract's `setLit`. */
  setLit(level: number): void;
  readonly lit: number;
  /** The live parameters of a things class (`u_<name>` uniforms). */
  uniforms(cls: ThingClass): Record<string, Param>;
  /** The things' own materials made so far (for compile checks). */
  own(): Material[];
}

export interface ThingMaterialsOptions {
  tier: Tier;
}

/** The things' materials over the bench's: realize a thing with this. */
export function createThingMaterials(base: Materials, opts: ThingMaterialsOptions): ThingMaterials {
  const noise = { value: createNoiseTexture() };
  const made = new Map<ThingClass, Pbr>();
  const uniformsBy = new Map<ThingClass, Record<string, Param>>();
  const uniformsOf = (cls: ThingClass): Record<string, Param> => {
    let u = uniformsBy.get(cls);
    if (!u) {
      u = {};
      for (const [k, v] of Object.entries(DEFS[cls].params)) u[`u_${k}`] = { value: v };
      uniformsBy.set(cls, u);
    }
    return u;
  };

  const build = (cls: ThingClass): Pbr => {
    const def = DEFS[cls];
    const mat: Pbr = def.kind === 'physical' ? new MeshPhysicalMaterial() : new MeshStandardMaterial();
    mat.name = `things/${cls}`;
    mat.vertexColors = true;
    (mat as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0], surf: [0, 0, 0], lpos: [0, 0, 0] };
    for (const [k, v] of Object.entries(def.props)) (mat as unknown as Record<string, number>)[k] = v;
    if (def.doubleSided) mat.side = DoubleSide;
    if (def.transparent) {
      mat.transparent = true;
      mat.depthWrite = false;
    }
    const defines: Record<string, string> = { [`MAT_THING_${cls.toUpperCase()}`]: '', NOISE_INV_PERIOD: (1 / NOISE_PERIOD).toFixed(8) };
    if (opts.tier === 'low') defines.TIER_LOW = '';
    mat.defines = { ...(mat.defines ?? {}), ...defines };
    const key = ['things', cls, opts.tier].join(':');
    mat.customProgramCacheKey = () => key;
    const uniforms = uniformsOf(cls);
    const decls = Object.keys(uniforms).map((n) => `uniform float ${n};`).join('\n');
    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms, { uNoiseTex: noise });
      let vs = shader.vertexShader;
      vs = inject(vs, 'common', VERTEX_PARS, 'after');
      vs = inject(vs, 'begin_vertex', VERTEX_MAIN, 'after');
      shader.vertexShader = vs;
      let fs = shader.fragmentShader;
      fs = inject(fs, 'common', `${FRAGMENT_PARS}\n${DEBUG_PARS}\n${decls}`, 'after');
      fs = inject(fs, 'color_fragment', `${FRAGMENT_OPEN}\n{\n${def.glsl}\n}\n${FRAGMENT_CLOSE}`, 'replace');
      fs = inject(fs, 'roughnessmap_fragment', FRAGMENT_ROUGHNESS, 'after');
      fs = inject(fs, 'metalnessmap_fragment', FRAGMENT_METALNESS, 'after');
      fs = inject(fs, 'normal_fragment_maps', FRAGMENT_NORMAL, 'after');
      fs = inject(fs, 'emissivemap_fragment', FRAGMENT_EMISSIVE, 'after');
      fs = inject(fs, 'lights_physical_fragment', FRAGMENT_SHEEN, 'after');
      shader.fragmentShader = fs;
    };
    return mat;
  };

  const ofThing = (cls: ThingClass): Pbr => {
    let m = made.get(cls);
    if (!m) {
      m = build(cls);
      made.set(cls, m);
    }
    return m;
  };

  let lit = 0;
  return {
    of(cls: MaterialClass, variant?: MaterialVariant): Material {
      return isThingClass(cls) ? ofThing(cls) : base.of(cls, variant);
    },
    textured(cls: MaterialClass, key: string): Material {
      return base.textured(cls, key);
    },
    update(time: number): void {
      base.update(time);
    },
    dispose(): void {
      for (const m of made.values()) m.dispose();
      made.clear();
      noise.value.dispose();
    },
    setLit(level: number): void {
      lit = Math.min(1, Math.max(0, level));
      uniformsOf('shade')['u_lit']!.value = lit;
      uniformsOf('glow')['u_lit']!.value = lit;
    },
    get lit() {
      return lit;
    },
    uniforms: uniformsOf,
    own: () => [...made.values()],
  };
}
