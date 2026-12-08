// The sky's materials (the only place the sky constructs one: CLAUDE.md § The look). The outside's colours are all
// uniforms set from palette/sky.ts by the state; nothing here types a colour but the harness frame's, which come from
// the palette too.

import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  Matrix3,
  FrontSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
  type Texture,
} from 'three';
import { FRAME, GONDOLA, LIGHTS } from '../palette/sky.ts';
import { HAZE, NOISE, OUTSIDE_FN, OUTSIDE_UNIFORMS } from '../sky/glsl.ts';

export type Uniforms = Record<string, IUniform>;

const v3 = (): IUniform<Vector3> => ({ value: new Vector3() });

/** The uniforms every outside material shares (one object; the state writes it once a frame). */
export function outsideUniforms(): Uniforms {
  const u: Uniforms = {
    uL0: { value: null as Texture | null },
    uL1: { value: null as Texture | null },
    uL2: { value: null as Texture | null },
    uPano: { value: new Vector4(1, 1, -62, 74) },
    // the first, coarse picture while the full one takes its place (uMix 0 → 1)
    uM0: { value: null as Texture | null },
    uM1: { value: null as Texture | null },
    uM2: { value: null as Texture | null },
    uPanoM: { value: new Vector4(1, 1, -62, 74) },
    uMix: { value: 1 },
    uSpray: { value: [new Vector4(), new Vector4(), new Vector4(), new Vector4()] },
    uSprayM: { value: [new Vector4(), new Vector4(), new Vector4(), new Vector4()] },
    uFallA: { value: Array.from({ length: 12 }, () => new Vector4()) },
    uFallB: { value: Array.from({ length: 12 }, () => new Vector4()) },
    uFallBox: { value: new Vector4() },
    uGust: v3(),
    uDeep: { value: 0 },
    uNight: { value: 0 },
    uFoam: v3(),
    uFogDist: { value: 2e5 },
    uLand: { value: 0 },
    uEye: v3(),
    uUnit: { value: 0.3 },
    uTime: { value: 0 },
    uReduced: { value: 0 },
    uDepthLog: { value: 1 },
    uDepthMin: { value: 2 },
    uZ: { value: new Vector2(1500, 4700) },
    uLake: { value: 1909 },
    uEyeUp: { value: 300 },
    uSunMap: v3(),
    uMoonMap: v3(),
    uBodies: { value: new Vector4() },
    uSunK: { value: 0 },
    uMoonK: { value: 0 },
    uAmbK: { value: 1 },
    uLitLine: { value: 2600 },
    uLitEdge: { value: 150 },
    uTwilight: { value: 0 },
    uStops: { value: new Vector2(4, 13) },
    uStars: { value: 0 },
    uMist: { value: 0 },
    uOvercast: { value: 0 },
    uWeather: { value: new Vector4() },
    uWeather2: { value: new Vector2() },
    uWet: { value: 0 },
    uSnowCover: { value: 0 },
    uDark: { value: 0 },
    uFlash: { value: 0 },
    uBolt: { value: new Vector4() },
    uBolt2: { value: new Vector4(0, 0, 0, 1e9) },
    uBolt3: { value: new Vector4(0, 20, 0, 0) },
    uBoltB: { value: new Vector4() },
    uBoltB2: { value: new Vector4(0, 0, 0, 1e9) },
    uBoltB3: { value: new Vector4(0, 20, 0, 0) },
    uDebug: { value: 0 },
    uHeav: { value: new Matrix3() },
    uHeavK: { value: new Vector4() },
    uMetP: { value: new Vector3(0, 0, 1) },
    uMetT: { value: new Vector3(1, 0, 0) },
    uMet: { value: new Vector4(0, 0.01, 0, 0) },
    uAur: { value: new Vector4(0, 0, 200, 0) },
    uFogLie: { value: 0 },
  };
  for (const k of ['uZenith', 'uHigh', 'uMid', 'uLow', 'uGlow', 'uGlowCore', 'uBelt', 'uEarthShadow', 'uCloudCol', 'uCloudLit', 'uCloudDark', 'uSunCol', 'uAmbCol', 'uHaze', 'uShadowCool', 'uNearWarm', 'uWallCool', 'uWaterDark', 'uFogCol', 'uOverCloud', 'uOverCloudDark', 'uRainCol', 'uSnowCol', 'uFlashCol', 'uSunDisc', 'uMoonCol', 'uMoonDark', 'uStarCol', 'uStarWarm', 'uStarCold', 'uBandCore', 'uBandRose', 'uBandArm', 'uAurGreen', 'uAurViolet', 'uAurRed', 'uMeteorCol']) u[k] = v3();
  return u;
}

const DOME_VS = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const DOME_FS = /* glsl */ `
${OUTSIDE_UNIFORMS}
${NOISE}
${OUTSIDE_FN}
varying vec3 vWorld;
void main() {
  vec3 d = normalize(vWorld - cameraPosition);
  gl_FragColor = vec4(outsideAt(d, cameraPosition, 1.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Everything beyond the glass, drawn on the inside of a sphere round the camera. */
export function outsideMaterial(u: Uniforms): ShaderMaterial {
  return new ShaderMaterial({ uniforms: u, vertexShader: DOME_VS, fragmentShader: DOME_FS, side: BackSide, depthWrite: false, toneMapped: false, fog: false });
}

// ---- the painter: marks laid into the panorama's three layers (one pass a layer)

const MARK_VS = /* glsl */ `
attribute vec4 a0;
attribute vec4 a1;
attribute vec4 a2;
attribute vec4 a3;
attribute vec4 a4;
varying vec2 vQ;
varying vec4 vA0;
varying vec4 vA1;
varying vec4 vA2;
varying vec4 vA3;
varying vec4 vA4;
void main() {
  float len = abs(a0.w), wd = max(a1.x, 0.5), bend = a1.y;
  float ex = len + 2.0;
  float W = wd * (1.0 + abs(bend) * len / wd * 0.3) + 2.0;
  vec2 dir = vec2(cos(a0.z), sin(a0.z)), nrm = vec2(-dir.y, dir.x);
  vec2 p = a0.xy + dir * position.x * ex + nrm * position.y * W;
  vQ = vec2(position.x * ex / max(len, 0.001), position.y * W / wd);
  if (a0.w < 0.0) vQ.x = -vQ.x;
  vA0 = a0; vA1 = a1; vA2 = a2; vA3 = a3; vA4 = a4;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
}
`;

const MARK_FS = /* glsl */ `
uniform float uLayer;
varying vec2 vQ;
varying vec4 vA0;
varying vec4 vA1;
varying vec4 vA2;
varying vec4 vA3;
varying vec4 vA4;
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float kind = vA4.y;
  float seed = vA1.w;
  float len = abs(vA0.w), wd = max(vA1.x, 0.5);
  vec2 q = vQ;
  float lift = 1.0;
  float mask = 0.0;
  if (kind < 0.5) {
    // a stroke: a body and bristles along a gentle curve, round at the ends; a dry brush stops some bristles short
    float v = q.y - vA1.y * 0.25 * (1.0 - 4.0 * q.x * q.x) * len / wd;
    float u = q.x;
    float capR = min(0.5, 0.5 * wd / max(len, 0.001));
    float ue = max(abs(u) - (0.5 - capR), 0.0) / capR;
    float inside = 1.0 - smoothstep(0.85, 1.05, length(vec2(ue, v * 2.0)));
    float body = inside * step(abs(v), 0.36);
    float n = max(1.0, vA4.z);
    float bi = floor((v + 0.5) * n);
    float hb = h12(vec2(bi, seed * 977.0));
    float stop = hb < vA1.z ? 0.35 + 0.5 * h12(vec2(bi + 7.0, seed * 131.0)) : 1.0;
    float bristle = inside * step(abs(v), 0.5) * step(u + 0.5, stop) * step(0.25, fract((v + 0.5) * n + 0.15));
    mask = max(body * 0.85, bristle * (0.55 + 0.4 * hb));
    lift = 0.93 + 0.14 * hb;
  } else if (kind < 1.5) {
    // a disc, its edge broken by the brush
    float r = length(q * 2.0);
    mask = 1.0 - smoothstep(0.7 - 0.3 * vA1.z, 1.0, r + (h12(gl_FragCoord.xy + seed) - 0.5) * 0.3 * vA1.z);
  } else {
    // half a gable: the apex at the start's top
    mask = step(q.x, q.y) * step(abs(q.x), 0.5) * step(abs(q.y), 0.5);
  }
  float th = 0.5 + (h12(gl_FragCoord.xy * 1.37 + seed * 53.0) - 0.5) * 0.35;
  if (mask < th) discard;
  if (uLayer < 0.5) gl_FragColor = vec4(vA2.rgb, vA4.x);
  else if (uLayer < 1.5) {
    float dq = floor(vA3.z * 65535.0 + 0.5);
    float hi = floor(dq / 256.0);
    gl_FragColor = vec4(clamp(vA2.a * lift, 0.0, 1.0), hi / 255.0, (dq - hi * 256.0) / 255.0, vA3.w);
  } else gl_FragColor = vec4(vA3.x, vA3.y, 1.0, vA4.w);
}
`;

export function marksMaterial(): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uLayer: { value: 0 } }, vertexShader: MARK_VS, fragmentShader: MARK_FS, blending: NoBlending, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false });
}

const COPY_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const COPY_FS = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(uTex, vUv); }
`;

const SOFT_FS = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uDepth;
varying vec2 vUv;
// the depth layer keeps its distance in two bytes: undone before blurring, done again after
vec4 get(vec2 uv) {
  vec4 c = texture2D(uTex, uv);
  if (uDepth > 0.5) { c.g = (c.g * 255.0 * 256.0 + c.b * 255.0) / 65535.0; c.b = 0.0; }
  return c;
}
void main() {
  vec4 s = get(vUv) * 0.28 + (get(vUv + uStep) + get(vUv - uStep)) * 0.22 + (get(vUv + 2.0 * uStep) + get(vUv - 2.0 * uStep)) * 0.14;
  if (uDepth > 0.5) {
    float dq = floor(s.g * 65535.0 + 0.5);
    float hi = floor(dq / 256.0);
    s.g = hi / 255.0;
    s.b = (dq - hi * 256.0) / 255.0;
  }
  gl_FragColor = s;
}
`;

/** One pass of a soft blur along `uStep` (the coarse picture's underpainting, so it never shows as pixels). */
export function softMaterial(): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uTex: { value: null }, uStep: { value: new Vector2() }, uDepth: { value: 0 } }, vertexShader: COPY_VS, fragmentShader: SOFT_FS, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false });
}

/** Lays a data texture into a render target as it is. */
export function copyMaterial(): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uTex: { value: null } }, vertexShader: COPY_VS, fragmentShader: COPY_FS, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false });
}

// ---- the lights out there: the town's windows, its lamps, the valley station

/** Things far out in the canyon kept inside the camera's reach: true direction from wherever the camera is, true
 *  distance near by, drawn closer the further they are (so they shift against the land exactly as they should). */
const COMPRESS = /* glsl */ `
uniform float uUnitM;
uniform vec2 uSpan;
float trueDist;
vec3 compress(vec3 w) {
  vec3 rel = w - cameraPosition;
  float L = max(length(rel), 1e-4);
  float d = L * uUnitM;
  trueDist = d;
  float n = uSpan.x, M = uSpan.y;
  float f = d < n ? d : n + (M - n) * (1.0 - exp(-(d - n) / (M - n)));
  return cameraPosition + rel / L * f / uUnitM;
}
`;

const LIGHT_VS = /* glsl */ `
attribute float aOn;
attribute float aSize;
uniform float uDark;
uniform float uPix;
uniform float uFogD;
varying float vA;
${COMPRESS}
void main() {
  vec3 p = compress((modelMatrix * vec4(position, 1.0)).xyz);
  float on = smoothstep(aOn, aOn + 0.08, uDark);
  float fog = exp(-trueDist / uFogD);
  vA = on * fog;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = (2.0 + 3.0 * aSize) * uPix * (0.6 + 0.4 * on);
}
`;
const LIGHT_FS = /* glsl */ `
uniform vec3 uWin;
uniform vec3 uCore;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.32, 0.12, r);
  float halo = exp(-r * r * 5.0) * 0.55;
  if (vA < 0.004 || r > 1.0) discard;
  vec3 c = uCore * core + uWin * halo;
  gl_FragColor = vec4(c * vA, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function lightsMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uDark: { value: 0 }, uPix: { value: 1 }, uFogD: { value: 1e6 }, uUnitM: { value: 0.3 }, uSpan: { value: new Vector2(120, 180) }, uWin: { value: new Color(LIGHTS.window) }, uCore: { value: new Color(LIGHTS.windowCore) } },
    vertexShader: LIGHT_VS,
    fragmentShader: LIGHT_FS,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---- the gondola: its cable and its cabin

const CABLE_VS = /* glsl */ `
varying float vDist;
${COMPRESS}
void main() {
  vec3 p = compress((modelMatrix * vec4(position, 1.0)).xyz);
  vDist = trueDist;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const CABLE_FS = /* glsl */ `
uniform vec3 uCol;
uniform vec3 uHaze;
uniform vec3 uFogC;
uniform vec3 uAmb;
uniform float uFogD;
varying float vDist;
${HAZE}
void main() {
  vec3 c = mix(uCol * (0.08 + uAmb * 0.9), uHaze, hazeOf(vDist));
  c = mix(c, uFogC, 1.0 - exp(-vDist / uFogD));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function cableMaterial(): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uCol: { value: new Color(GONDOLA.cable) }, uHaze: { value: new Vector3() }, uFogC: { value: new Vector3() }, uAmb: { value: new Vector3() }, uFogD: { value: 1e6 }, uUnitM: { value: 0.3 }, uSpan: { value: new Vector2(120, 180) } }, vertexShader: CABLE_VS, fragmentShader: CABLE_FS, toneMapped: false });
}

const CABIN_VS = /* glsl */ `
varying vec3 vN;
void main() { vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const CABIN_FS = /* glsl */ `
uniform vec3 uCol;
uniform vec3 uSunH;
uniform vec3 uSunCol;
uniform vec3 uAmb;
uniform vec3 uHaze;
uniform float uHz;
uniform float uGlow;
uniform vec3 uGlowCol;
varying vec3 vN;
void main() {
  vec3 n = normalize(vN);
  vec3 c = uCol * (uAmb * (0.6 + 0.4 * n.y) + uSunCol * max(dot(n, uSunH), 0.0));
  c += uGlowCol * uGlow;
  gl_FragColor = vec4(mix(c, uHaze, uHz), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export type CabinPart = 'cabin' | 'cabinRoof' | 'cabinWindow';

/** The cabin's body, roof cap and window band; the window glows when it is dark. */
export function cabinMaterial(part: CabinPart): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uCol: { value: new Color(GONDOLA[part]) },
      uSunH: { value: new Vector3() },
      uSunCol: { value: new Vector3() },
      uAmb: { value: new Vector3() },
      uHaze: { value: new Vector3() },
      uHz: { value: 0 },
      uGlow: { value: 0 },
      uGlowCol: { value: part === 'cabinWindow' ? new Color(LIGHTS.window) : new Vector3() },
    },
    vertexShader: CABIN_VS,
    fragmentShader: CABIN_FS,
    toneMapped: false,
  });
}

/** What `glass` hands back once the outside is gone: drawn by nothing, compiled by nothing. */
export function inertMaterial(): MeshBasicMaterial {
  return new MeshBasicMaterial({ visible: false });
}

// ---- the development page's plain frame

export type FramePart = 'timber' | 'wall' | 'floor' | 'lamp';

export function frameMaterial(part: FramePart): MeshStandardMaterial {
  if (part === 'lamp') return new MeshStandardMaterial({ color: new Color(FRAME.lamp), emissive: new Color(FRAME.lamp), emissiveIntensity: 2, roughness: 0.6, side: FrontSide });
  return new MeshStandardMaterial({ color: new Color(FRAME[part]), roughness: part === 'timber' ? 0.7 : 0.9, metalness: 0, side: DoubleSide });
}
