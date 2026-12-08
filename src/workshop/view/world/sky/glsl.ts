// The outside as one GLSL function, `outsideAt(direction, camera, air)`: the sky (its gradient, the sun, the moon,
// stars, cloud), the land from the panorama (looked up with parallax, so near things move against far ones when the
// camera moves), the weather over both, and what falls in the air. The dome draws it for every pixel beyond the glass;
// the glass calls it again through each drop of water, so a drop shows the world bent. No colour is typed here: every
// colour is a uniform the state sets from palette/sky.ts.

export const OUTSIDE_UNIFORMS = /* glsl */ `
uniform sampler2D uL0;
uniform sampler2D uL1;
uniform sampler2D uL2;
uniform vec4 uPano;
uniform sampler2D uM0;
uniform sampler2D uM1;
uniform sampler2D uM2;
uniform vec4 uPanoM;
uniform float uMix;
uniform float uFogDist;
uniform float uLand;
uniform vec3 uEye;
uniform float uUnit;
uniform float uTime;
uniform float uReduced;
uniform float uDepthLog;
uniform float uDepthMin;
uniform vec2 uZ;
uniform float uLake;
// how far the panorama's eye stands above the lake (metres)
uniform float uEyeUp;

uniform vec3 uSunMap;
uniform vec3 uMoonMap;
uniform vec4 uBodies;
uniform float uSunK;
uniform float uMoonK;
uniform float uAmbK;

uniform vec3 uZenith;
uniform vec3 uHigh;
uniform vec3 uMid;
uniform vec3 uLow;
uniform vec3 uGlow;
uniform vec3 uGlowCore;
uniform vec3 uBelt;
uniform vec3 uEarthShadow;
uniform vec3 uCloudCol;
uniform vec3 uCloudLit;
uniform vec3 uCloudDark;
uniform vec3 uSunCol;
uniform vec3 uAmbCol;
uniform vec3 uHaze;
uniform vec3 uShadowCool;
uniform vec3 uNearWarm;
uniform vec3 uWallCool;
uniform vec3 uWaterDark;

uniform float uLitLine;
uniform float uLitEdge;
uniform float uTwilight;
uniform vec2 uStops;
uniform float uStars;
uniform float uMist;
uniform float uOvercast;
uniform vec4 uWeather;
uniform vec2 uWeather2;
uniform float uWet;
uniform float uSnowCover;
uniform float uDark;
// the deep of the night outside: the land and the sky's own light go nearly black; lightning, the stars, the moon's
// rim on the far range and the town's lights do not
uniform float uDeep;
// how dark the hour alone makes it (no weather): the night's lift follows this
uniform float uNight;
// lightning's light lifted as the night's is before the deep (the night's lift is off in the deep, and a strike there
// must show the valley at least as fully as at eleven); and how far a strike in the deep brings the dark land back
#define FLASH_LIFT ((1.0 + 2.0 * uNight) / (1.0 + 2.0 * uNight * (1.0 - uDeep)))
#define REVEAL (uDeep * smoothstep(0.0, 0.5, uFlash))
// the heavens' own light is lifted as lightning's is: what the deep takes from the land it does not take from the stars
#define HEAV_LIFT FLASH_LIFT
uniform float uFlash;
// the bolt being drawn: (bearing, elevation of its top, of its foot, its channel's light now), (seed, kind: 0 inside
// a cloud 1 cloud to cloud 2 to the ground, power, distance m), (the cloud round it lit now, how far round, -, -)
uniform vec4 uBolt;
uniform vec4 uBolt2;
uniform vec4 uBolt3;
// the second bolt drawn at once (lightning.ts: each bolt held from its rise to the end of its afterglow)
uniform vec4 uBoltB;
uniform vec4 uBoltB2;
uniform vec4 uBoltB3;
// the fall's spray: where each cloud of it hangs (house space, radius in house units), its height in metres
uniform vec4 uSpray[4];
uniform vec4 uSprayM[4];
// the falling water: pieces of its course (map metres from the eye; w the curtain's half-width at that end, 0 past the
// last), and the box of directions it lies in from the eye (bearing, half its span, lowest and highest elevation)
uniform vec4 uFallA[12];
uniform vec4 uFallB[12];
uniform vec4 uFallBox;
uniform vec3 uFoam;
uniform float uDebug;

uniform vec3 uFogCol;
uniform vec3 uOverCloud;
uniform vec3 uOverCloudDark;
uniform vec3 uRainCol;
uniform vec3 uSnowCol;
uniform vec3 uFlashCol;
uniform vec3 uSunDisc;
uniform vec3 uMoonCol;
uniform vec3 uMoonDark;
uniform vec3 uStarCol;
// ---- the heavens by night (heavens.ts, aurora.ts)
// a map direction into the galaxy's frame (x toward its core, y along its band, z its pole), turned by the hour
uniform mat3 uHeav;
// how much of them shows: the brightest stars, the middling, the faint, the band and the dust of stars in it
uniform vec4 uHeavK;
// a shooting star: where it starts, which way it goes, (how far its head has gone and its trail, radians; its light)
uniform vec3 uMetP;
uniform vec3 uMetT;
uniform vec4 uMet;
// the northern lights: (strength, their own clock s, the nearer curtain's distance north km, -)
uniform vec4 uAur;
uniform float uFogLie;
uniform vec3 uStarWarm;
uniform vec3 uStarCold;
uniform vec3 uBandCore;
uniform vec3 uBandRose;
uniform vec3 uBandArm;
uniform vec3 uAurGreen;
uniform vec3 uAurViolet;
uniform vec3 uAurRed;
uniform vec3 uMeteorCol;
`;

export const NOISE = /* glsl */ `
#define DEG 0.017453292519943295
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm3(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return s / 0.875;
}
float fbm4(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return s / 0.9375;
}
`;

/** The air between the eye and anything d metres off: one rule for the land, the cable and the cabin (the shader's
 *  `hazeOf` is written from the same numbers). */
const AIR = { top: 0.86, far: 30000, farK: 0.95, near: 2600, nearK: 0.1, gone0: 7000, gone1: 14000 } as const;
export function hazeOf(d: number): number {
  const t = Math.min(1, Math.max(0, (d - AIR.gone0) / (AIR.gone1 - AIR.gone0)));
  const gone = t * t * (3 - 2 * t);
  return Math.min(AIR.top, (1 - Math.exp(-d / AIR.far)) * AIR.farK + AIR.nearK * (1 - Math.exp(-d / AIR.near)) * (1 - gone));
}
const f = (x: number): string => x.toFixed(2);
export const HAZE = /* glsl */ `
float hazeOf(float d) { return min(${f(AIR.top)}, (1.0 - exp(-d / ${f(AIR.far)})) * ${f(AIR.farK)} + ${f(AIR.nearK)} * (1.0 - exp(-d / ${f(AIR.near)})) * (1.0 - smoothstep(${f(AIR.gone0)}, ${f(AIR.gone1)}, d))); }
`;

/** How far fog, rain and snow let one see (metres): the distance over which they close in. One source for the
 *  land, the cable, the cabin and the lights (the shaders take it as a uniform). */
export function fogDistance(w: { fog: number; rain: number; snow: number }): number {
  let d = 200000 + (240 - 200000) * Math.pow(w.fog, 0.6);
  // (a snowfall hides the far range and keeps the near forest and the lake's shore)
  d = Math.min(d, 1e6 + (2600 - 1e6) * w.rain, 1e6 + (3800 - 1e6) * w.snow);
  return d;
}

export const OUTSIDE_FN = /* glsl */ `
${HAZE}
vec3 toMap(vec3 d) { return vec3(d.x, -d.z, d.y); }
float azOf(vec3 m) { float a = atan(m.x, m.y) / DEG; return a < 0.0 ? a + 360.0 : a; }
float elOf(vec3 m) { return asin(clamp(m.z, -1.0, 1.0)) / DEG; }
float angDiff(float a, float b) { return abs(mod(a - b + 540.0, 360.0) - 180.0); }
vec2 panoUV(vec3 m, vec4 pano) { return vec2(azOf(m) / 360.0, (elOf(m) - pano.z) / (pano.w - pano.z)); }
float depthOf(vec4 b) { float q = (b.g * 255.0 * 256.0 + b.b * 255.0) / 65535.0; return uDepthMin * exp(q * uDepthLog); }

// ---- the sky, without cloud
vec3 skyGradLit(float el) {
  float e = max(el, 0.0);
  if (e < uStops.x) return mix(uLow, uMid, e / uStops.x);
  if (e < uStops.y) return mix(uMid, uHigh, (e - uStops.x) / (uStops.y - uStops.x));
  return mix(uHigh, uZenith, clamp((e - uStops.y) / 40.0, 0.0, 1.0));
}
vec3 skyGrad(float el) { return skyGradLit(el) * (1.0 - uDeep * (0.68 + 0.27 * uOvercast)); }
vec3 skyBase(vec3 m) {
  float el = elOf(m), az = azOf(m), e = max(el, 0.0);
  vec3 col = skyGrad(el);
  float toSun = angDiff(az, uBodies.x);
  // twilight: the afterglow where the sun went, the belt and the earth's shadow opposite
  float g = exp(-toSun * toSun / (2.0 * 50.0 * 50.0)) * exp(-e / 9.0);
  vec3 glow = g > 0.55 ? mix(uGlow, uGlowCore, (g - 0.55) / 0.45) : uGlow;
  vec3 tw = mix(col, glow, clamp(g * 1.4, 0.0, 1.0));
  float anti = exp(-(180.0 - toSun) * (180.0 - toSun) / (2.0 * 70.0 * 70.0));
  float belt = smoothstep(2.0, 5.0, e) * (1.0 - smoothstep(9.0, 16.0, e));
  float shadow = 1.0 - smoothstep(1.5, 4.5, e);
  tw = mix(tw, uBelt, belt * anti * 0.75);
  tw = mix(tw, uEarthShadow, shadow * anti * 0.8 * clamp(0.3 - uBodies.y / 5.0, 0.0, 1.0));
  // day: bright round the sun, a pale haze along the horizon
  float dist = acos(clamp(dot(m, uSunMap), -1.0, 1.0)) / DEG;
  vec3 dy = mix(col, uGlow, clamp(exp(-dist / 9.0) * 1.1, 0.0, 1.0) * smoothstep(-4.0, 2.0, uBodies.y));
  dy = mix(dy, uHaze, (1.0 - smoothstep(0.0, 7.0, e)) * 0.5);
  col = mix(dy, tw, uTwilight);
  // a brush's horizontal pulls across the sky
  col *= 1.0 + (vnoise(vec2(az * 0.35, el * 3.1)) - 0.5) * 0.06 + (vnoise(vec2(az * 1.7, el * 11.0)) - 0.5) * 0.03;
  return col;
}

// ---- cloud: a layer over the canyon, painted in gouache: lumps with a crisp brushed edge, each in three tones (the
// side away from the light, its body, the rim facing it), warm on the sun's side at dusk, taken by the air toward the
// horizon rather than thinning into dashes
// one drawn bolt's light in the cloud round where it strikes, by its own light (its slot's glow)
vec3 cloudLit(vec3 m, vec2 q, float thick, vec4 A, vec4 C) {
  if (C.x < 0.01) return vec3(0.0);
  float fd = angDiff(azOf(m), A.x);
  float de = (elOf(m) - A.y - 2.0) * 1.6;
  float R = C.y;
  float inside = exp(-(fd * fd + de * de) / (R * R)) * smoothstep(0.5, 4.0, elOf(m));
  return uFlashCol * C.x * inside * (0.22 + 0.8 * thick) * (0.5 + 0.5 * vnoise(q * 3.0)) * 1.3 * FLASH_LIFT;
}
vec4 clouds(vec3 m) {
  if (m.z < 0.0) return vec4(0.0);
  // fair-weather cloud is the day's: by night in fair weather most of it has gone
  float fairNight = smoothstep(0.3, 0.9, uDark) * (1.0 - uOvercast);
  float cover = uWeather.x * mix(1.0, 0.3, fairNight);
  // the layer's plane, its perspective held back near the horizon so far cloud stays a cloud; overhead, where the
  // plane's pattern would spread one cloud over the whole of a roof window, a closer pattern
  // (closer still the fairer the weather: a fair sky overhead is many small clouds, never one that fills the window)
  vec2 p = m.xy / (m.z + 0.18) * 0.9 * mix(1.0, mix(4.2, 2.4, uWeather.x), smoothstep(0.35, 0.95, m.z));
  p += vec2(1.0, 0.35) * uTime * (0.002 + 0.01 * uWeather2.x) * (uReduced > 0.5 ? 0.0 : 1.0);
  vec2 q = p * 1.75 + vec2(3.1, 7.7);
  float n = fbm4(q);
  float brush = (vnoise(p * vec2(4.0, 11.0)) - 0.5) * 0.05;
  // (overhead a fair sky is mostly open: one cloud there fills a roof window, so fewer of them)
  float th = mix(0.64, 0.2, cover) + 0.07 * (1.0 - cover) * smoothstep(0.6, 0.95, m.z);
  // (a clear night's deep hours are nearly cloudless: the heavens are the picture then)
  th += 0.22 * uDeep * fairNight;
  // (in a fog the cloud above is seen through its haze: its edges soft, never hard-edged holes of blue overhead)
  float edgeW = 0.012 + 0.1 * smoothstep(0.5, 0.95, uWeather.w);
  float a = smoothstep(th - edgeW, th + edgeW, n + brush);
  if (a < 0.002) return vec4(0.0);
  // the light: is the cloud thinner a little toward the sun (or the moon by night)? then this is its lit side
  vec3 L = uBodies.y > -4.0 ? uSunMap : uMoonMap;
  vec2 toL = L.xy / max(length(L.xy), 1e-3);
  float n2 = fbm4(q + toL * 0.12);
  float side = clamp((n - n2) * 10.0 + 0.5, 0.0, 1.0);
  float thick = smoothstep(th, th + 0.3, n);
  float tone = side * (1.0 - 0.45 * thick) + 0.15 * (1.0 - thick);
  float t3 = tone < 0.36 ? 0.1 : (tone < 0.66 ? 0.5 : 0.95);
  tone = mix(tone, t3, 0.75);
  vec3 shade = mix(uCloudDark, uCloudCol, 0.3);
  vec3 base = tone < 0.5 ? mix(shade, uCloudCol, tone * 2.0) : mix(uCloudCol, uCloudLit, (tone - 0.5) * 2.0);
  // nearer the sun the whole cloud glows
  float dist = acos(clamp(dot(m, uSunMap), -1.0, 1.0)) / DEG;
  base = mix(base, uCloudLit, exp(-dist / 40.0) * 0.45 * smoothstep(-8.0, 0.0, uBodies.y) * (1.0 - uOvercast));
  base = mix(base, mix(uOverCloud, uOverCloudDark, thick * (1.0 - side * 0.5)), uOvercast);
  // moonlight on cloud by night
  float md = acos(clamp(dot(m, uMoonMap), -1.0, 1.0)) / DEG;
  base += uMoonCol * (exp(-md / 25.0) * 0.08 + side * 0.04) * uMoonK;
  // a fair night's few clouds are shapes darker than the sky, against the stars, their moonward edges faintly lit
  // (the moonlit edge only a thread, and only toward the moon: the moon's colour is far brighter than the night sky)
  base = mix(base, skyGrad(elOf(m)) * 0.55 + uMoonCol * pow(side, 3.0) * 0.008 * uMoonK * (0.3 + 0.7 * exp(-md / 40.0)), fairNight);
  // lightning lights the cloud from inside, round where it strikes (above a bolt's top, or the whole of a flicker
  // inside a far cloud): thick cloud glows, the gaps stay dark
  base *= 1.0 - uDeep * (0.5 + 0.45 * uOvercast);
  base += cloudLit(m, q, thick, uBolt, uBolt3) + cloudLit(m, q, thick, uBoltB, uBoltB3);
  // toward the horizon a cloud is far: the air takes it
  // (a low deck the more so: it thins into the paler air over the far ranges, never ending in a hard line)
  base = mix(base, skyGrad(elOf(m)), (1.0 - smoothstep(0.02, mix(0.25, 0.4, uOvercast), m.z)) * mix(0.55, 0.9, uOvercast));
  return vec4(base, a * smoothstep(0.01, 0.1, m.z) * mix(1.0, 0.65 + 0.25 * thick, fairNight));
}

// ---- the heavens by night
// value noise that repeats every P cells along x (the galaxy's longitude goes all the way round)
float pnoise(vec2 p, float P) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float i0 = mod(i.x, P), i1 = mod(i.x + 1.0, P);
  float a = hash12(vec2(i0, i.y)), b = hash12(vec2(i1, i.y)), c = hash12(vec2(i0, i.y + 1.0)), d = hash12(vec2(i1, i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float pfbm(vec2 p, float P) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * pnoise(p, P); p = p * 2.0 + vec2(0.0, 5.3); P *= 2.0; a *= 0.5; }
  return s / 0.9375;
}

// the galaxy's band at its longitude l and latitude b (degrees): light, not paint. A glow of stars past counting (a
// fine grain of light all through it, thicker in its clouds), warm at the core where it rises (ochre, rose in its
// brightest clouds) and blue-white along its arms; the bulge round the core; its star clouds long along it; and its
// dust running along it: the great rift splitting it from the core out along one side, and two fine lanes beside its
// line, each coming and going in long stretches. "stars" says how thick its stars lie (the star layers draw them).
vec3 galaxy(float l, float b, out float stars, float grainK) {
  float L = l / 360.0 + 0.5;
  float al = abs(l);
  float core = exp(-al / 35.0);
  // the band wanders a little off its line, and thickens toward the core
  float bb = b - (pnoise(vec2(L * 12.0, 1.0), 12.0) - 0.5) * 4.0;
  float w = mix(3.6, 7.5, exp(-al / 40.0)) * (0.85 + 0.3 * pnoise(vec2(L * 20.0, 4.0), 20.0));
  float x = bb / w;
  float disk = exp(-0.5 * x * x);
  float halo = exp(-x * x / 18.0) * 0.12;
  float bulge = exp(-l * l / (2.0 * 11.0 * 11.0) - bb * bb / (2.0 * 7.5 * 7.5));
  stars = 0.0;
  if (disk + halo + bulge < 0.004) return vec3(0.0);
  // its star clouds: long along it, about its width across
  float clouds = pfbm(vec2(L * 28.0, x * 0.55), 28.0);
  float cl = smoothstep(0.3, 0.75, clouds);
  float lit = disk * (0.25 + 1.1 * cl) * (0.55 + 0.45 * core) + halo * (0.5 + 0.5 * core) + bulge * (0.9 + 0.6 * clouds);
  // the dust, along it
  float riftC = 0.25 * w + (pnoise(vec2(L * 18.0, 9.0), 18.0) - 0.5) * 0.6 * w;
  float riftW = (0.12 + 0.12 * pnoise(vec2(L * 30.0, 13.0), 30.0)) * w + 0.5;
  float rift = exp(-pow((bb - riftC) / riftW, 2.0)) * smoothstep(-12.0, -2.0, l) * (1.0 - smoothstep(70.0, 120.0, l)) * (0.6 + 0.4 * pnoise(vec2(L * 10.0, 17.0), 10.0));
  float lane1 = exp(-pow((bb + 0.55 * w + (pnoise(vec2(L * 24.0, 21.0), 24.0) - 0.5) * 0.5 * w) / (0.08 * w + 0.25), 2.0)) * smoothstep(0.45, 0.7, pnoise(vec2(L * 14.0, 23.0), 14.0));
  float lane2 = exp(-pow((bb - 0.8 * w + (pnoise(vec2(L * 30.0, 27.0), 30.0) - 0.5) * 0.4 * w) / (0.06 * w + 0.2), 2.0)) * smoothstep(0.5, 0.75, pnoise(vec2(L * 16.0, 29.0), 16.0));
  float dust = clamp(0.88 * rift + 0.6 * lane1 + 0.5 * lane2, 0.0, 0.92);
  lit *= 1.0 - dust;
  // the grain: light made of stars too many to tell apart (mottled at a quarter and an eighth of a degree)
  // (not in the water, where the ripples break it up)
  if (grainK > 0.0) {
    float gr = pnoise(vec2(L * 1440.0, b * 4.0), 1440.0) * 0.6 + pnoise(vec2(L * 2880.0, b * 8.0 + 3.0), 2880.0) * 0.4;
    lit *= mix(0.78, 0.45 + 1.1 * gr * gr, grainK);
  } else lit *= 0.78;
  stars = (disk * (0.4 + 0.6 * cl) + bulge) * (1.0 - dust);
  vec3 warm = mix(uBandCore, uBandRose, smoothstep(0.55, 0.8, clouds) * 0.6);
  return mix(uBandArm, warm, clamp(1.3 * bulge + 0.8 * core, 0.0, 1.0)) * lit;
}

// a direction's place on the faces of a cube round the heavens: (across, up, which face)
vec3 cubeFace(vec3 g) {
  vec3 a = abs(g);
  if (a.x >= a.y && a.x >= a.z) return vec3(g.y / a.x, g.z / a.x, g.x > 0.0 ? 0.0 : 1.0);
  if (a.y >= a.z) return vec3(g.x / a.y, g.z / a.y, g.y > 0.0 ? 2.0 : 3.0);
  return vec3(g.x / a.z, g.y / a.z, g.z > 0.0 ? 4.0 : 5.0);
}
vec3 fromFace(vec2 uv, float face) {
  if (face < 0.5) return normalize(vec3(1.0, uv));
  if (face < 1.5) return normalize(vec3(-1.0, uv));
  if (face < 2.5) return normalize(vec3(uv.x, 1.0, uv.y));
  if (face < 3.5) return normalize(vec3(uv.x, -1.0, uv.y));
  if (face < 4.5) return normalize(vec3(uv, 1.0));
  return normalize(vec3(uv, -1.0));
}

// the stars: four layers on the cube's faces (each face's cells weighted by how much sky they hold, so they lie evenly),
// one star at most to a cell, each a point a pixel or two across whatever the lens; a few bright ones with a little
// colour, warm or cold, many middling, then the faint and the dust of the faintest, thickest in the band, that come out
// only as the night deepens; the brighter ones twinkle slowly (more low down), never under reduced motion
// (a star is looked for in the cells round the one looked through as well, so its glow is never cut at its cell's edge,
// however wide the lens: the brightest in the 3x3 round it, the middling in the 2x2 nearest; and those two layers have
// no stars in a face's outer cells, where a glow would be cut at the face's edge)
vec3 starIn(vec3 g, vec2 cell, float face, int k, float N, float el, float pix, float inBand, float K) {
  if (k < 2 && (abs(cell.x + 0.5) > N - 1.0 || abs(cell.y + 0.5) > N - 1.0)) return vec3(0.0);
  vec2 cc = (cell + 0.5) / N;
  float J = pow(1.0 + dot(cc, cc), -1.5) / 0.5236;
  float pr = (k == 0 ? 0.016 : (k == 1 ? 0.03 : (k == 2 ? 0.03 : 0.006))) * J * (1.0 + (k == 0 ? 0.0 : (k == 1 ? 0.6 : (k == 2 ? 2.0 : 8.0))) * inBand);
  vec3 key = vec3(cell, face * 7.0 + float(k) * 101.0);
  float h = hash13(key);
  if (h >= pr) return vec3(0.0);
  vec2 at = (cell + 0.5 + (vec2(hash13(key + 1.7), hash13(key + 3.1)) - 0.5) * 0.6) / N;
  float d = length(g - fromFace(at, face));
  float b = hash13(key + 7.3);
  float bright = k == 0 ? 0.8 + 3.0 * b * b * b : (k == 1 ? 0.22 + 0.35 * b * b : (k == 2 ? 0.07 + 0.08 * b : 0.035 + 0.04 * b));
  float rad = pix * (k == 0 ? 1.0 + 0.9 * b : (k == 1 ? 0.85 : 0.72));
  float tw = 1.0;
  if (k < 2 && uReduced < 0.5) tw = 1.0 + (0.1 + 0.22 * (1.0 - smoothstep(8.0, 45.0, el))) * sin(uTime * (0.9 + 2.2 * h / pr) + b * 40.0);
  vec3 tint = mix(uStarCol, mix(uStarCold, uStarWarm, hash13(key + 11.1)), k == 0 ? 0.6 : (k == 1 ? 0.35 : 0.12));
  float pt = exp(-d * d / (rad * rad)) + (k == 0 ? 0.1 * exp(-d * d / (6.0 * rad * rad)) : 0.0);
  return tint * pt * bright * tw * K;
}
vec3 starsAt(vec3 g, float el, float pix, float inBand) {
  vec3 fc = cubeFace(g);
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    float K = k == 0 ? uHeavK.x : (k == 1 ? uHeavK.y : (k == 2 ? uHeavK.z : uHeavK.w));
    if (K < 0.004) continue;
    float N = k == 0 ? 18.0 : (k == 1 ? 50.0 : (k == 2 ? 120.0 : 260.0));
    if (k == 0) {
      vec2 c0 = floor(fc.xy * N);
      for (int i = -1; i <= 1; i++)
        for (int j = -1; j <= 1; j++) acc += starIn(g, c0 + vec2(float(i), float(j)), fc.z, k, N, el, pix, inBand, K);
    } else if (k == 1) {
      vec2 c0 = floor(fc.xy * N - 0.5);
      for (int i = 0; i <= 1; i++)
        for (int j = 0; j <= 1; j++) acc += starIn(g, c0 + vec2(float(i), float(j)), fc.z, k, N, el, pix, inBand, K);
    } else acc += starIn(g, floor(fc.xy * N), fc.z, k, N, el, pix, inBand, K);
  }
  return acc;
}

// a shooting star: a soft head and a trail fading behind it, along a great circle
vec3 meteorAt(vec3 m, float pix) {
  if (uMet.z < 0.001) return vec3(0.0);
  float fwd = dot(m, uMetP);
  if (fwd < 0.5) return vec3(0.0);
  float across = dot(m, normalize(cross(uMetP, uMetT)));
  float along = atan(dot(m, uMetT), fwd);
  float w = pix * 1.1;
  float u = (uMet.x - along) / uMet.y;
  float trail = exp(-across * across / (w * w)) * smoothstep(1.0, 0.0, u) * smoothstep(-w / uMet.y, 0.0, u) * pow(clamp(1.0 - u, 0.0, 1.0), 1.5);
  float hd = (along - uMet.x) / (w * 1.5);
  float head = exp(-hd * hd - across * across / (w * w * 2.25));
  return uMeteorCol * uMet.z * (0.9 * trail + 1.6 * head);
}

// ---- the northern lights: curtains hanging from about a hundred km up to three hundred over the north, their foot a
// folded line on the map some way north of the eye (strong, overhead); each ray of sight is followed along the ground to
// where it crosses a curtain between those heights (the earth's curve counted), and the curtain is drawn there: its
// sharp green lower edge, its rays streaking up and drifting, violet and red at the top, brightest where a fold turns
// edge-on to the eye. Everything moves by their own clock (uAur.y), never the sky's hour.
// (the small folds fade with distance s: far off, where the curtain is seen nearly edge-on, they would only crowd it)
float aurFold(float x, float s, float t, float ph) {
  float nearK = 1.0 - smoothstep(250.0, 700.0, s);
  return 40.0 * sin(x / 120.0 + ph + t * 0.03) + nearK * (14.0 * sin(x / 30.0 - t * 0.08 + 2.0 * ph) + 4.0 * sin(x / 11.0 + t * 0.21 + 3.0 * ph));
}
float aurSlope(float x, float s, float t, float ph) {
  float nearK = 1.0 - smoothstep(250.0, 700.0, s);
  return 40.0 / 120.0 * cos(x / 120.0 + ph + t * 0.03) + nearK * (14.0 / 30.0 * cos(x / 30.0 - t * 0.08 + 2.0 * ph) + 4.0 / 11.0 * cos(x / 11.0 + t * 0.21 + 3.0 * ph));
}
vec3 aurLight(float s, vec2 dir, float tanE, float t, float ph, float pix) {
  float x = s * dir.x;
  float h = s * tanE + s * s / 12742.0;
  float up = h - (98.0 + 14.0 * (vnoise(vec2(x / 70.0 - t * 0.05, ph)) - 0.5));
  // (looked at from under it, the rays would close on one point like a shell's ribs and the folds' edges would be
  // lines: there the rays soften into an even glow, as a corona's do, and the edges soften with them)
  float steep = smoothstep(0.4, 1.8, tanE);
  if (up < -6.0 - 14.0 * steep) return vec3(0.0);
  // edge-on it is brightest: the folds that turn toward the eye
  vec2 tng = normalize(vec2(1.0, aurSlope(x, s, t, ph)));
  // (where a fold turns away out of sight its two crossings meet and go: they fade out just before they meet, so its
  // edge-on line keeps its brightness and has no edge that jumps from pixel to pixel as the folds drift; overhead they
  // fade out sooner)
  float sinT = abs(tng.x * dir.y - tng.y * dir.x);
  // (how much of the curtain, km along it, one pixel covers here: the more nearly edge-on, the more)
  float foot = s * sqrt(1.0 + tanE * tanE) * pix / max(sinT, 0.15);
  // its rays: bright and dark streaks along it, drifting, each its own height
  // (each ray the wider the nearer it stands overhead: they close on the zenith softly)
  // (streaks finer than a pixel covers are not drawn, however near: the curtain is evenly lit there, never a moire)
  float w1 = 2.3 + 7.0 * steep;
  float r1 = mix(vnoise(vec2(x / w1 + t * 0.45, ph + 3.0)), 0.5, smoothstep(0.25 * w1, 0.6 * w1, foot));
  float r2 = mix(vnoise(vec2(x / 0.8 - t * 0.7, ph + 5.0)), 0.5, max(smoothstep(0.3, 1.2, tanE), smoothstep(0.2, 0.5, foot)));
  // (and far off the curtain is evenly lit)
  float ray = mix(0.45, 0.2 + 0.8 * r1 * r1 * mix(0.8, 0.55 + 0.45 * r2, 1.0 - smoothstep(150.0, 400.0, s)), 1.0 - smoothstep(400.0, 1100.0, s));
  ray = mix(ray, 0.5, steep * 0.6);
  float tall = 35.0 + 110.0 * mix(vnoise(vec2(x / 6.0 + t * 0.12, ph + 9.0)), 0.5, smoothstep(1.5, 4.0, foot));
  tall = mix(tall, 90.0, steep);
  // brighter in stretches that travel along it
  float wave = 0.35 + 0.65 * smoothstep(0.25, 0.8, vnoise(vec2(x / 55.0 - t * 0.18, ph + 11.0)));
  // (the fade is wide enough that two crossings close enough to fall between two of the samples below are already
  // faint: missed together, they make no pop)
  float path = mix(smoothstep(0.0, 0.25, sinT) / max(sinT, 0.22), 1.3 * smoothstep(0.0, 0.5, sinT), steep);
  float g = smoothstep(-6.0 - 14.0 * steep, 2.0, up) * exp(-max(up, 0.0) / tall);
  float v = smoothstep(tall * 0.6, tall * 1.1, up) * exp(-max(up - tall, 0.0) / 50.0);
  float r = smoothstep(90.0, 150.0, up) * exp(-max(up - 150.0, 0.0) / 90.0);
  // (all of it gone before the top of the stretch followed, so no curtain ends in a line)
  return (uAurGreen * g + uAurViolet * v * 0.45 + uAurRed * r * 0.3) * ray * wave * path * (1.0 - smoothstep(170.0, 225.0, up));
}
vec3 aurCurtain(vec2 dir, float tanE, float Y, float ph, float t, float pix) {
  // the stretch of the ray between 92 and 330 km up (s the distance along the ground, km)
  float s0 = 6371.0 * (sqrt(tanE * tanE + 184.0 / 6371.0) - tanE);
  float s1 = 6371.0 * (sqrt(tanE * tanE + 660.0 / 6371.0) - tanE);
  // and within the folds' reach of the curtain's line
  float A = 60.0;
  float sa = s0, sb = s1;
  if (abs(dir.y) > 1e-3) {
    float ya = (Y - A) / dir.y, yb = (Y + A) / dir.y;
    sa = max(sa, min(ya, yb));
    sb = min(sb, max(ya, yb));
  } else if (abs(Y) > A) return vec3(0.0);
  if (sb <= sa) return vec3(0.0);
  vec3 acc = vec3(0.0);
  float ds = (sb - sa) / 9.0;
  float sP = sa;
  float gP = sa * dir.y - Y - aurFold(sa * dir.x, sa, t, ph);
  for (int i = 1; i <= 9; i++) {
    float s = sa + ds * float(i);
    float gS = s * dir.y - Y - aurFold(s * dir.x, s, t, ph);
    if (gP * gS <= 0.0 && gP != gS) acc += aurLight(sP + (s - sP) * gP / (gP - gS), dir, tanE, t, ph, pix);
    sP = s;
    gP = gS;
  }
  return acc;
}
// (the curtains' lines run east-south-east to west-north-west, the field's own east and west rather than the map's, so
// their arc comes down to the far range in the east-south-east, where the lounge looks, and climbs from there over the
// north: the canyon's own wall hides most of the northern sky from inside)
const vec2 AUR_ALONG = vec2(0.9563, -0.2924);
const vec2 AUR_NORTH = vec2(0.2924, 0.9563);
// (the arc in the east: a curtain running north-north-west to south-south-east some 400 km east of the eye, so it stands
// low over the far range from the north round into the east, highest toward the east-north-east)
const vec2 ARC_ALONG = vec2(0.3420, -0.9397);
const vec2 ARC_OUT = vec2(0.9397, 0.3420);
// (pix: a pixel's size in radians)
vec3 aurora(vec3 m, float pix) {
  if (uAur.x < 0.004 || m.z < -0.02) return vec3(0.0);
  float c = max(length(m.xy), 1e-4);
  vec2 dir = vec2(dot(m.xy, AUR_ALONG), dot(m.xy, AUR_NORTH)) / c;
  float tanE = max(m.z, 0.0) / c;
  float t = uAur.y;
  vec3 a = aurCurtain(dir, tanE, uAur.z, 0.0, t, pix) + 0.6 * aurCurtain(dir, tanE, uAur.z + 120.0, 2.1, t * 0.8 + 40.0, pix);
  // (seen face-on from the house, it has none of the near curtains' edge-on brightness: it is given its own)
  if (uAur.w > 0.004) a += uAur.w * 2.4 * aurCurtain(vec2(dot(m.xy, ARC_ALONG), dot(m.xy, ARC_OUT)) / c, tanE, 400.0, 4.2, t * 0.9 + 80.0, pix);
  return a * uAur.x * 0.08 * smoothstep(-1.0, 6.0, elOf(m));
}

// the heavens over the land, as the lake holds them: the band and the northern lights, no stars (broken by its ripples,
// which also blur away the lights' finest rays)
vec3 heavensSoft(vec3 m) {
  vec3 c = aurora(m, 0.004);
  if (uHeavK.w > 0.003) {
    vec3 g = uHeav * m;
    float st;
    c += galaxy(atan(g.y, g.x) / DEG, asin(clamp(g.z, -1.0, 1.0)) / DEG, st, 0.0) * uHeavK.w * 0.065;
  }
  return c * HEAV_LIFT;
}

// the brightest stars on the water: short upright glints, drawn out by the ripples and coming and going slowly with
// them (the two brightest layers of stars, found where the water's ray meets the heavens)
vec3 starGlints(vec3 r) {
  vec3 g = uHeav * r;
  vec3 fc = cubeFace(g);
  float J = pow(1.0 + dot(fc.xy, fc.xy), -1.5) / 0.5236;
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float K = k == 0 ? uHeavK.x : uHeavK.y;
    if (K < 0.004) continue;
    float N = k == 0 ? 18.0 : 50.0;
    float pr = (k == 0 ? 0.016 : 0.03) * J;
    vec2 cell = floor(fc.xy * N);
    vec3 key = vec3(cell, fc.z * 7.0 + float(k) * 101.0);
    float h = hash13(key);
    if (h >= pr) continue;
    vec2 at = (cell + 0.5 + (vec2(hash13(key + 1.7), hash13(key + 3.1)) - 0.5) * 0.6) / N;
    // (the star in map space: the heavens' turn undone)
    vec3 dd = r - fromFace(at, fc.z) * uHeav;
    float b = hash13(key + 7.3);
    float rad = 0.0009 * (k == 0 ? 1.3 : 1.0);
    float pt = exp(-dot(dd.xy, dd.xy) / (rad * rad) - dd.z * dd.z / (36.0 * rad * rad));
    float shimmer = 0.35 + 0.65 * smoothstep(0.3, 0.7, vnoise(vec2(h * 977.0, uTime * 0.5 * (1.0 - uReduced))));
    vec3 tint = mix(uStarCol, mix(uStarCold, uStarWarm, hash13(key + 11.1)), k == 0 ? 0.6 : 0.35);
    acc += tint * pt * (k == 0 ? 0.8 + 3.0 * b * b * b : 0.22 + 0.35 * b * b) * shimmer * K;
  }
  return acc;
}

// ---- the sun, the moon and the stars
vec3 bodies(vec3 col, vec3 m) {
  float el = elOf(m);
  // (a pixel's size in radians, taken before any branch)
  float pix = max(length(fwidth(m)), 1e-5);
  float sd = dot(m, uSunMap);
  float disc = smoothstep(cos(0.62 * DEG), cos(0.5 * DEG), sd);
  col = mix(col, uSunDisc * 3.0, disc * uSunK);
  col += uGlowCore * pow(max(sd, 0.0), 900.0) * 0.5 * uSunK;
  // the moon: a disc lit on its sun side
  float R = 0.85 * DEG;
  float md = acos(clamp(dot(m, uMoonMap), -1.0, 1.0));
  float mk = smoothstep(-2.0, 1.0, uBodies.w) * (0.35 + 0.65 * uDark) * (1.0 - uOvercast * 0.9);
  if (md < R * 1.2) {
    vec3 f = uMoonMap;
    vec3 r = normalize(cross(vec3(0.0, 0.0, 1.0), f));
    vec3 u = cross(f, r);
    vec3 off = m - f * dot(m, f);
    vec2 q = vec2(dot(off, r), dot(off, u)) / R;
    float c = sqrt(max(0.0, 1.0 - dot(q, q)));
    vec3 n = r * q.x + u * q.y - f * c;
    float litS = smoothstep(-0.08, 0.12, dot(n, uSunMap));
    vec3 mc = mix(uMoonDark * 0.8, uMoonCol * (0.86 + 0.18 * vnoise(q * 3.0 + 4.0)), litS);
    col = mix(col, mc * 1.4, smoothstep(1.0, 0.93, length(q)) * mk);
  }
  col += uMoonCol * exp(-md / (3.0 * DEG)) * 0.07 * mk;
  // the heavens: the band, the stars, now and then a shooting star, and the northern lights, all under the cloud
  // (the cloud is laid over them after), the air low down taking them
  if (uStars > 0.01 && el > -1.0) {
    float fade = smoothstep(-1.0, 10.0, el);
    vec3 g = uHeav * m;
    vec3 heav = vec3(0.0);
    float inBand = 0.0;
    if (uHeavK.w > 0.003 && abs(g.z) < 0.8) heav += galaxy(atan(g.y, g.x) / DEG, asin(clamp(g.z, -1.0, 1.0)) / DEG, inBand, 1.0) * uHeavK.w * 0.065;
    heav += starsAt(g, el, pix, inBand);
    heav += meteorAt(m, pix);
    col += heav * fade * HEAV_LIFT;
  }
  col += aurora(m, pix) * HEAV_LIFT;
  return col;
}

// ---- the land, from the panorama
vec3 shadeLand(sampler2D L0, sampler2D L1, sampler2D L2, vec2 uv, vec3 m, out float cov, out float d, out float litOut) {
  vec4 a = texture2D(L0, uv);
  vec4 b = texture2D(L1, uv);
  vec4 c = texture2D(L2, uv);
  cov = c.b;
  d = depthOf(b);
  vec3 alb = pow(a.rgb, vec3(2.2));
  float water = a.a;
  float amb = b.r;
  float z = uZ.x + b.a * (uZ.y - uZ.x);
  vec3 n = vec3(c.r * 2.0 - 1.0, c.g * 2.0 - 1.0, 0.0);
  n.z = sqrt(max(0.04, 1.0 - dot(n.xy, n.xy)));
  n = normalize(n);
  float tree = c.a;
  // snow lying, and the land wet in rain
  // (a forest under snow stays dark: the snow is on its tops, the needles and the shade under them show)
  float snowy = uSnowCover * smoothstep(0.5, 0.82, n.z) * (tree > 0.5 ? 0.3 : 1.0) * (1.0 - water);
  alb = mix(alb, uSnowCol * 0.82, snowy);
  amb = mix(amb, max(amb, 0.72), snowy);
  alb *= 1.0 - 0.3 * uWet * (1.0 - snowy) * (1.0 - water);
  // the sky's light, in three tones with soft narrow seams, and each stroke's own lift kept
  float tone3 = mix(mix(0.42, 0.74, smoothstep(0.32, 0.44, amb)), 1.0, smoothstep(0.6, 0.72, amb));
  float tone = mix(tone3, 0.3 + 0.7 * amb, 0.45);
  float bright = dot(alb, vec3(0.3, 0.5, 0.2));
  vec3 col = alb * uAmbCol * uAmbK * tone * 2.0;
  col *= 1.0 + 0.15 * smoothstep(0.6, 0.82, bright) * (1.0 - water);
  // in the shade, a face turned toward where the sun is (or was) takes more of the sky's light: two values, so
  // buttresses and gullies read at every hour
  vec2 sunSide = normalize(uSunMap.xy + vec2(1e-4));
  float side = dot(n.xy, sunSide) / max(length(n.xy), 0.05);
  // (stronger close by, where a plane is a block of rock the size of a room)
  float mk = mix(0.5, 0.32, smoothstep(150.0, 1500.0, d));
  float upright = smoothstep(0.08, 0.3, length(n.xy));
  col *= (1.0 - mk * 0.62) + mk * smoothstep(-0.3, 0.3, side) * upright + mk * 0.5 * (1.0 - upright);
  // under a grey sky by day the light comes from above: what faces up is lighter and a face that stands is darker, so
  // rock and forest keep their shapes with no sun on them
  col *= mix(1.0, 0.62 + 0.6 * smoothstep(0.15, 0.85, n.z), uOvercast * (1.0 - uDark) * 0.7);
  // the sun: on what stands above its edge, a face turned to it the more
  float face = dot(n, uSunMap);
  float wander = (vnoise(uv * vec2(70.0, 40.0)) - 0.5) * 2.0 * uLitEdge + (vnoise(uv * vec2(300.0, 170.0)) - 0.5) * uLitEdge * 0.6;
  float line = uLitLine + wander - clamp(face, 0.0, 1.0) * uLitEdge * 1.2;
  float faceMin = d > 9000.0 ? -0.25 : (d > 4000.0 ? 0.15 : 0.3);
  float sunA = clamp(faceMin + face * 1.6, 0.0, 1.0) * smoothstep(line - 60.0, line + 120.0, z) * step(0.001, uSunK);
  // where the light falls is drawn; how strong it is goes with the cloud
  float lit = smoothstep(0.12, 0.4, sunA) * smoothstep(0.08, 0.6, uSunK);
  litOut = lit;
  // two values in the light: a face square to the sun, and one it glances across
  float faceStep = smoothstep(0.22, 0.42, face);
  vec3 sunC = alb * uSunCol * (1.25 + 1.05 * faceStep) * (0.78 + 0.22 * tone) * (0.35 + 0.65 * uSunK) + col * 0.35;
  float rose = smoothstep(uLitLine + 200.0, uLitLine + 1100.0, z) * 0.45 * uTwilight;
  sunC = mix(sunC, uBelt * 1.05, rose);
  col = mix(col, sunC, lit * 0.92 * (1.0 - water));
  // the canyon below the light's edge a step cooler, while the light is on the land above
  col = mix(col, uShadowCool, 0.3 * (1.0 - smoothstep(0.05, 0.3, sunA)) * (d < 9000.0 ? 1.0 : 0.5) * uSunK * (1.0 - water));
  // the moon
  col += alb * uMoonCol * 0.35 * uMoonK * clamp(dot(n, uMoonMap) * 1.4, 0.0, 1.0);
  // by night the colour drains out of the land: values fall and the hues go over to the night's blue-grey, so a
  // meadow at midnight is a dim grey-green and not the day's with a blue filter (dusk keeps most of its colour)
  float night = smoothstep(0.45, 1.0, uDark) * (1.0 - water);
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(col, vec3(lum) * vec3(0.78, 0.9, 1.2), 0.7 * night);
  col *= 1.0 - 0.3 * night;
  // and the night sky's own light on it, deep blue, the more on what faces up: shapes darker than the sky behind them
  // (it comes from the open sky over the canyon, to the south and above: faces turned that way take more, so the wall
  // close by keeps its blocks and ledges at night)
  float skyward = clamp(dot(n, normalize(vec3(0.0, -0.6, 0.8))) * 0.9 + 0.25, 0.0, 1.0);
  col += alb * uHaze * 1.5 * night * (0.2 + 0.8 * skyward);
  // water: the sky turned over and darker, and the sun's and the moon's paths on it
  vec3 heavR = vec3(0.0);
  vec3 mirror = vec3(0.0);
  float wEdge = 0.0;
  if (water > 0.01) {
    float rough = 0.012 + 0.05 * uWeather2.x + 0.04 * uWeather.y;
    vec3 r = vec3(m.xy, -m.z);
    // (ripples are long and level: the cells of the noise that tilts the water are drawn out across the view, so
    // whatever the water holds breaks into level strokes, never into squares)
    r.z += (vnoise(uv * vec2(260.0, 1700.0) + vec2(0.0, uTime * 0.25 * (1.0 - uReduced))) - 0.5) * rough;
    r = normalize(r);
    vec3 refl = skyBase(r);
    vec4 rc = clouds(r);
    refl = mix(refl, rc.rgb, rc.a);
    float graze = 1.0 - smoothstep(1.0, 14.0, -elOf(m));
    // at a glancing angle water is nearly a mirror: the far lake glows with the low sky
    // (under falling snow the lake keeps its dark: the flakes vanish into it, and it is the darkest thing in the white)
    vec3 wc = mix(refl * (1.0 + 0.12 * graze), uWaterDark, 0.48 - 0.4 * graze + 0.2 * uWeather.y + 0.32 * uWeather.z);
    float az = azOf(m), rEl = -elOf(m);
    float sparkle = 0.35 + 0.65 * step(0.55, vnoise(uv * vec2(9000.0, 2600.0) + vec2(uTime * 0.7 * (1.0 - uReduced), 0.0)));
    float dm = uBodies.w - rEl, daz = angDiff(az, uBodies.z);
    float wm = 0.6 + 0.12 * max(dm, 0.0) + 2.0 * uWeather2.x;
    float path = exp(-daz * daz / (2.0 * wm * wm)) * smoothstep(-1.5, 1.0, dm) * (1.0 - smoothstep(14.0, 40.0, dm));
    wc += uMoonCol * path * sparkle * uMoonK * 0.8;
    float ds = uBodies.y - rEl, dsz = angDiff(az, uBodies.x);
    float ws = 0.8 + 0.12 * max(ds, 0.0) + 2.0 * uWeather2.x;
    float spath = exp(-dsz * dsz / (2.0 * ws * ws)) * smoothstep(-1.5, 1.0, ds) * (1.0 - smoothstep(14.0, 40.0, ds));
    wc += uGlowCore * spath * sparkle * uSunK * 0.9;
    col = mix(col, wc, water);
    // by the deep of the night the lake is a second sky: the night sky turned over (the land's dark is not on it), the
    // far range's black mirrored where the water's ray meets the land, the heavens in it broken by the ripples into long
    // level strokes, and the brightest stars as short glints. (The water's ray meets the land as the house sees it:
    // from the water the range stands a little higher.)
    // (before the deep, a faint broken reflection of the heavens only; the deep brings the rest in with it)
    // (the land's edge in the water is found softly, a little shaken by the ripples, never in the panorama's squares)
    float hit = 0.0;
    if (uDeep > 0.01) {
      vec2 tl = 1.5 / vec2(textureSize(uL2, 0));
      vec2 hu = panoUV(r, uPano) + (vec2(vnoise(uv * vec2(260.0, 1700.0) + 3.3), vnoise(uv * vec2(260.0, 1700.0) + 5.1)) - 0.5) * tl * 2.0;
      hit = 0.25 * (texture2D(uL2, hu + vec2(tl.x, 0.0)).b + texture2D(uL2, hu - vec2(tl.x, 0.0)).b + texture2D(uL2, hu + vec2(0.0, tl.y)).b + texture2D(uL2, hu - vec2(0.0, tl.y)).b);
      hit = smoothstep(0.05, 0.95, hit);
    }
    // (and the water's own edge, where the deep's mirror ends at the shore, softened and made irregular the same way)
    vec2 tw = 1.2 / vec2(textureSize(L0, 0));
    vec2 jw = uv + (vec2(vnoise(uv * vec2(300.0, 1800.0) + 2.7), vnoise(uv * vec2(300.0, 1800.0) + 9.4)) - 0.5) * tw * 2.0;
    float wB = 0.25 * (texture2D(L0, jw + vec2(tw.x, 0.0)).a + texture2D(L0, jw - vec2(tw.x, 0.0)).a + texture2D(L0, jw + vec2(0.0, tw.y)).a + texture2D(L0, jw - vec2(0.0, tw.y)).a);
    wEdge = smoothstep(0.1, 0.9, wB);
    float shown = (0.4 + 0.45 * graze) * (1.0 - 0.9 * hit);
    mirror = refl * shown;
    float strokes = smoothstep(0.3, 0.7, vnoise(uv * vec2(140.0, 700.0) + vec2(0.0, uTime * 0.15 * (1.0 - uReduced))));
    // (where the cloud covers them in the sky it covers them in the water)
    float skyOpen = 1.0 - rc.a;
    heavR = heavensSoft(r) * skyOpen * wEdge * mix((0.06 + 0.12 * graze) * (0.35 + 0.65 * strokes), shown * 2.0 * (0.7 + 0.3 * strokes), uDeep);
    if (uDeep > 0.01 && skyOpen > 0.004) heavR += starGlints(r) * skyOpen * smoothstep(-1.0, 10.0, elOf(r)) * wEdge * shown * 2.0 * uDeep * HEAV_LIFT;
  }
  // the deep of the night: the land nearly black, the far range's faces toward the moon keeping a faint cool rim
  // (a strike brings the valley back for its beat, as fully as at eleven: the reveal follows the flash's own rise)
  float deepK = mix(1.0 - 0.94 * uDeep, FLASH_LIFT, REVEAL);
  col *= deepK;
  col = mix(col, mirror, wEdge * uDeep * (1.0 - REVEAL));
  col += uDeep * alb * uMoonCol * 0.035 * uMoonK * smoothstep(0.3, 0.8, dot(n, uMoonMap)) * smoothstep(2500.0, 8000.0, d) * (1.0 - uOvercast);
  col += heavR;
  // strong northern lights: the faintest green on snow and on the far range's faces toward the north
  if (uAur.x > 0.2) col += alb * uAurGreen * 0.004 * uAur.x * uAur.x * smoothstep(0.4, 0.85, dot(n, vec3(AUR_NORTH * 0.7071, 0.7071))) * (snowy + smoothstep(2500.0, 8000.0, d) * (1.0 - water)) * HEAV_LIFT;
  // lightning: the land lit for a moment, the more what faces the strike and the nearer its bearing; enough that the
  // canyon is seen through a wet pane at night for that moment
  // (each drawn bolt lights most what faces it and lies toward it, by its own light; the rest of the flash, strikes felt
  // and not drawn among them, lights the land evenly)
  float azm = azOf(m);
  vec3 toA = normalize(vec3(sin(uBolt.x * DEG), cos(uBolt.x * DEG), 0.7));
  vec3 toB = normalize(vec3(sin(uBoltB.x * DEG), cos(uBoltB.x * DEG), 0.7));
  float dirA = uBolt3.x * (0.35 + 0.65 * max(0.0, dot(n, toA))) * exp(-pow(angDiff(azm, uBolt.x) / 55.0, 2.0));
  float dirB = uBoltB3.x * (0.35 + 0.65 * max(0.0, dot(n, toB))) * exp(-pow(angDiff(azm, uBoltB.x) / 55.0, 2.0));
  col += uFlashCol * 0.75 * alb * (0.21 * uFlash + 0.65 * min(dirA + dirB, 1.0)) * FLASH_LIFT;
  // the planes: our near land warm, the far wall cool
  float pale = smoothstep(0.35, 0.7, bright);
  // (under a grey sky all of it is out of the sun: the warmth is the sun's shade's, and goes with the sun)
  col = mix(col, uNearWarm, 0.15 * (1.0 - smoothstep(250.0, 700.0, d)) * (1.0 - lit) * (1.0 - water) * (1.0 - pale) * (1.0 - 0.8 * uOvercast));
  // under a grey sky the near rock shows its water stains: dark streaks down its standing faces (in the sun they are
  // lost in its light and shade)
  if (uOvercast > 0.01 && d < 2500.0) {
    float stain = smoothstep(0.45, 0.8, vnoise(uv * vec2(1400.0, 25.0))) * 0.6 + smoothstep(0.5, 0.85, vnoise(uv * vec2(3600.0, 60.0) + 7.3)) * 0.4;
    col *= 1.0 - 0.4 * stain * upright * (1.0 - smoothstep(600.0, 2500.0, d)) * (1.0 - water) * (1.0 - snowy) * (1.0 - tree) * uOvercast;
  }
  float wallK = smoothstep(900.0, 1800.0, d) * (1.0 - smoothstep(5500.0, 9000.0, d)) * smoothstep(uLake + 150.0, uLake + 550.0, z);
  col = mix(col, uWallCool * (0.7 + 0.3 * tone), 0.3 * wallK * (1.0 - lit * 0.6));
  // the air: thicker low down far away; what is in the sun keeps more of its colour
  float hz = hazeOf(d);
  float feet = d > 5000.0 ? (1.0 - smoothstep(uLake, uLake + 1100.0, z)) * 0.22 * (1.0 - hz) : 0.0;
  float hzK = 1.0 - (d > 9000.0 ? 0.6 : 0.4) * lit;
  float airK = mix(1.0 - 0.9 * uDeep, FLASH_LIFT, REVEAL);
  col = mix(col, uHaze * airK, (hz + feet) * hzK);
  // mist lying in the canyon
  float mistA = uMist * smoothstep(1500.0, 4000.0, d) * (1.0 - smoothstep(uLake + 20.0, uLake + 220.0, z)) * 0.45;
  col = mix(col, mix(uHaze, uSnowCol, 0.3) * airK, mistA);
  // development views of the layers: 1 depth, 2 coverage, 3 pigment, 4 sky-facing tone, 5 facing, 6 height
  if (uDebug > 0.5) {
    if (uDebug < 1.5) col = vec3(pow(log(d / 2.0) / log(60000.0), 2.2));
    else if (uDebug < 2.5) col = vec3(cov);
    else if (uDebug < 3.5) col = alb;
    else if (uDebug < 4.5) col = vec3(pow(amb, 2.2));
    else if (uDebug < 5.5) col = pow(n * 0.5 + 0.5, vec3(2.2));
    else col = vec3(pow(b.a, 2.2));
  }
  return col;
}

// ---- what falls in the air: rain and snow on three layers round the camera
vec3 air(vec3 col, vec3 m, float landD) {
  float rain = uWeather.y, snow = uWeather.z;
  if (rain < 0.01 && snow < 0.01) return col;
  float az = atan(m.x, m.y);
  float el = asin(clamp(m.z, -0.99, 0.99));
  // (under reduced motion the clock itself runs slow: nothing here slows it again)
  // a pixel's angular size (radians), taken before any branch
  float pa = max(length(fwidth(m)), 1e-5);
  for (int i = 0; i < 3; i++) {
    float R = i == 0 ? 7.0 : (i == 1 ? 16.0 : 38.0);
    if (landD < R) continue;
    float x = az * R, y = tan(el) * R;
    if (rain > 0.01) {
      float slant = 0.15 + 0.55 * uWeather2.x;
      vec2 cs = vec2(0.07, 1.1) * (1.0 + float(i) * 0.5);
      vec2 p = vec2(x + y * slant, y + uTime * 8.0) / cs;
      vec2 cl = floor(p), f = fract(p);
      float h = hash12(cl + float(i) * 17.0);
      float on = step(1.0 - rain * 0.3, h);
      float px = max(pa * R / cs.x, 0.02);
      float xx = abs(f.x - (0.2 + 0.6 * hash12(cl + 3.1)));
      float ln = smoothstep(px * 1.3 + 0.02, 0.0, xx) * smoothstep(0.0, 0.3, f.y) * smoothstep(1.0, 0.55, f.y);
      vec3 rc = uRainCol * (0.12 + 0.88 * (1.0 - uDark)) + uFlashCol * uFlash * 0.15;
      col = mix(col, rc, ln * on * (0.26 - float(i) * 0.07) * (1.0 - 0.65 * uDark) * min(1.0, 0.5 / px + 0.2));
    }
    if (snow > 0.01) {
      // flakes drift: each column of cells falls at its own pace from its own start, so no two neighbours keep step and
      // no grid shows; each flake its own place in its cell, its own size and sway; the nearest layer's flakes are
      // larger and softer (out of focus), the far ones small points
      vec2 cs = vec2(0.26, 0.26) * (1.0 + float(i) * 0.6);
      float fi = float(i);
      float xs = (x + uTime * (0.3 + 1.2 * uWeather2.x)) / cs.x;
      float colI = floor(xs);
      float sp = 0.55 + 0.9 * hash12(vec2(colI, 13.1 + fi));
      float ys = (y + uTime * 0.9 * sp) / cs.y + hash12(vec2(colI, 5.7 + fi)) * 17.0;
      vec2 cl = vec2(colI, floor(ys)), f = vec2(fract(xs), fract(ys));
      float h = hash12(cl + fi * 31.0);
      float on = step(1.0 - snow * 0.42, h);
      vec2 c = vec2(0.15 + 0.7 * hash12(cl + 5.3), 0.15 + 0.7 * hash12(cl + 7.9));
      c.x += sin(uTime * (0.5 + 0.7 * hash12(cl + 2.2)) + h * 30.0) * 0.14;
      float px = max(pa * R / cs.x, 0.01);
      float size = (0.045 + 0.06 * hash12(cl + 9.4)) * (i == 0 ? 1.7 : 1.0);
      float rr = max(size, px * 1.1);
      float dot1 = smoothstep(rr, rr * (i == 0 ? 0.05 : 0.45), length(f - c));
      col = mix(col, uSnowCol * (0.35 + 0.65 * (1.0 - uDark)), dot1 * on * (i == 0 ? 0.6 : 0.85 - fi * 0.2));
    }
  }
  return col;
}

// ---- the falling water, on the rock it pours down: found by where the land seen is (so it is drawn at the screen's own
// resolution from any place in the house, never in the panorama's steps), a narrow curtain of a few soft strands
// moving down, nearly the rock's own value (a little paler in shade, gently lighter in sun), its edge ragged
vec3 fallVeil(vec3 lc, vec3 u, float d, float lit) {
  if (uFallBox.y <= 0.0) return lc;
  float el = elOf(u);
  if (angDiff(azOf(u), uFallBox.x) > uFallBox.y || el < uFallBox.z || el > uFallBox.w) return lc;
  vec3 P = vec3(normalize(u.xy + vec2(1e-6)) * d, d * tan(el * DEG));
  float best = 0.0, acr = 0.0, hw = 1.0;
  for (int i = 0; i < 12; i++) {
    vec4 A = uFallA[i], B = uFallB[i];
    if (A.w <= 0.0) break;
    vec3 ab = B.xyz - A.xyz;
    float t = clamp(dot(P - A.xyz, ab) / max(1e-4, dot(ab, ab)), 0.0, 1.0);
    vec3 o = P - (A.xyz + ab * t);
    float w = mix(A.w, B.w, t);
    // across the water as it is seen, and off the rock's face
    vec3 side = normalize(cross(ab, P) + vec3(1e-6));
    float x = dot(o, side);
    float off = length(o - side * x);
    float rag = 0.8 + 0.35 * vnoise(vec2(P.z * 0.21 + float(i) * 5.3, x > 0.0 ? 1.7 : 8.3));
    float e = (1.0 - smoothstep(w * 0.45 * rag, w * rag, abs(x))) * (1.0 - smoothstep(w * 1.5, w * 3.0, off));
    if (e > best) { best = e; acr = x; hw = w; }
  }
  if (best <= 0.002) return lc;
  float t = uReduced > 0.5 ? 0.0 : uTime;
  // the strands: each continuous down the drop, the water in them moving down
  float s1 = vnoise(vec2(acr / (hw * 0.32) + 3.7, P.z * 0.045 + t * 0.32));
  float s2 = vnoise(vec2(acr / (hw * 0.15) + 9.1, P.z * 0.11 + t * 0.8));
  float strand = smoothstep(0.3, 0.8, 0.6 * s1 + 0.4 * s2);
  float a = best * (0.35 + 0.6 * strand);
  // white water takes the light it is in: the rock's light, less its colour, a little more of it
  float lum = dot(lc, vec3(0.3, 0.5, 0.2));
  vec3 water = mix(lc, vec3(lum), 0.45) * (1.18 + 0.3 * lit) + uFoam * (uAmbCol * uAmbK * 0.06 * (1.0 - 0.9 * uDeep) + uSunCol * 0.06 * lit + uMoonCol * 0.05 * uMoonK * (1.0 - 0.6 * uDeep));
  return mix(lc, water, a);
}

// the sun's warmth in a fog, low over the horizon toward it, round sunrise and sunset
// (only while the sun is up or just under the horizon, morning and evening alike; in fog weather falling with the fog's
// own light as the sun goes down (bySun in state.ts: the s * s), so it stays a warmth in the fog; given as it is to be
// seen, so the lift for a lit room (NIGHT_LIFT, defined below) is taken out of it)
vec3 fogSun(vec3 m) {
  if (uWeather.w < 0.01) return vec3(0.0);
  float da = angDiff(azOf(m), uBodies.x);
  // (the sun in the east is the morning's, in the west the evening's: state.ts SUN_FULL; the other weathers' as they
  // were, Taylor having looked at rain and the storm by dusk and night)
  float fogOnly = smoothstep(0.5, 0.95, uWeather.w);
  float s = smoothstep(-12.0, uBodies.x < 180.0 ? 14.0 : 14.0 + 6.0 * fogOnly, uBodies.y);
  return uGlow * uWeather.w * 0.4 * exp(-da * da / (2.0 * 45.0 * 45.0)) * smoothstep(-3.0, 2.0, uBodies.y) * mix(1.0, s * s, fogOnly) / (1.0 + 2.0 * uNight * (1.0 - uDeep)) * (1.0 - smoothstep(6.0, 22.0, uBodies.y)) * (1.0 - smoothstep(-2.0, 25.0, elOf(m)) * 0.6);
}

// the height of a morning's sea of fog over the lake, in the middle of its top's soft band (metres), and its billows'
// height there (0..1): two slow octaves, some hundreds of metres across
#define FOG_TOP 175.0
float billowAt(vec2 q) { return 0.65 * vnoise(q / 520.0) + 0.35 * vnoise(mat2(0.8, -0.6, 0.6, 0.8) * q / 190.0 + vec2(7.3, 2.9)); }

// ---- the land in a direction from the camera (map space), from one panorama: found by its depth (so it shifts with
// the camera as a real place does), coloured for the hour, then the fog and the veil of rain or snow
vec3 landAt(sampler2D L0, sampler2D L1, sampler2D L2, vec4 pano, vec3 m, vec3 off, out float cov, out float d) {
  // the panorama was painted from the house's eye; the camera stands a few metres from it. Far land: a few steps
  // of "look where the land would be" are enough. Close land (the wall behind the house, the fall), where those steps
  // would skip between near and far and show squares of far land through the near: walk out along the camera's ray
  // until the land in the panorama stands in front of the walker, then close in on that place.
  vec3 u = m;
  float offL = length(off);
  float dd = depthOf(texture2D(L1, panoUV(u, pano))) / max(0.06, cos(elOf(u) * DEG));
  bool found = false;
  if (dd < offL * 30.0) {
    // (f is how far in front of the land the walker stands: above nothing while it is in front, below once behind)
    float t0 = 0.0, t1 = max(1.0, offL * 0.2), f0 = 1.0, f1 = 0.0;
    for (int k = 0; k < 10; k++) {
      vec3 P = off + m * t1;
      float r = length(P);
      vec3 uu = P / r;
      float dl = depthOf(texture2D(L1, panoUV(uu, pano))) / max(0.06, cos(elOf(uu) * DEG));
      f1 = dl - r;
      if (f1 <= 0.0) { found = true; break; }
      t0 = t1;
      f0 = f1;
      t1 *= 1.55;
    }
    if (found) {
      for (int k = 0; k < 5; k++) {
        float tm = 0.5 * (t0 + t1);
        vec3 P = off + m * tm;
        float r = length(P);
        vec3 uu = P / r;
        float fm = depthOf(texture2D(L1, panoUV(uu, pano))) / max(0.06, cos(elOf(uu) * DEG)) - r;
        if (fm <= 0.0) { t1 = tm; f1 = fm; } else { t0 = tm; f0 = fm; }
      }
      // and the last step by proportion, where the land lies between the two (taking the far end of the last step
      // would set every ray that ends in it at one distance, and the wall close by would be drawn smeared and stepped)
      float tc = t0 < 0.001 ? t1 : t0 + (t1 - t0) * clamp(f0 / max(1e-4, f0 - f1), 0.0, 1.0);
      u = normalize(off + m * tc);
    } else dd = t1;
  }
  if (!found) {
    for (int k = 0; k < 2; k++) {
      u = normalize(off + m * dd);
      dd = depthOf(texture2D(L1, panoUV(u, pano))) / max(0.06, cos(elOf(u) * DEG));
    }
    u = normalize(off + m * dd);
  }
  float lit;
  vec3 lc = shadeLand(L0, L1, L2, panoUV(u, pano), u, cov, d, lit);
  lc = fallVeil(lc, u, d, lit);
  float fa = 1.0 - exp(-d / uFogDist);
  // (a morning's fog lies in the valley: the lake and the valley floor in it, its top a little under the house's floor,
  // the near wall above the house and the ridges standing out of it)
  float tone = 1.0;
  vec3 warm = vec3(0.0);
  if (uFogLie > 0.001) {
    float zl = uZ.x + texture2D(L1, panoUV(u, pano)).a * (uZ.y - uZ.x);
    // its top in low soft billows: found where the ray from the camera meets the top's height, so they are larger near
    // and finer far (and gone by 8 km, where they would only flicker), drifting a metre or so a second (still under
    // reduced motion); the top rises and falls with them, so its edge laps the shore and the near wall unevenly; their
    // tone lighter on the crowns and darker in the hollows, and while the sun is low their sides toward it lit and
    // warm and the far sides in shade
    float b = 0.5, slope = 0.0;
    float above = uEyeUp + off.z - FOG_TOP;
    if (m.z < -0.002 && above > 0.0) {
      float t = above / -m.z;
      float nearK = 1.0 - smoothstep(2500.0, 8000.0, t);
      if (nearK > 0.0) {
        vec2 q = off.xy + m.xy * t + vec2(1.1, 0.5) * uTime * (1.0 - uReduced);
        float b0 = billowAt(q);
        // (how the top falls toward the sun over 60 m: + on a side facing it, - on one turned away)
        slope = nearK * clamp((b0 - billowAt(q + normalize(uSunMap.xy + vec2(1e-5, 0.0)) * 60.0)) * 5.0, -1.0, 1.0);
        b = mix(0.5, smoothstep(0.25, 0.75, b0), nearK);
      }
    }
    float sea = smoothstep(uLake + 90.0 + (b - 0.5) * 120.0, uLake + 260.0 + (b - 0.5) * 120.0, zl);
    fa *= 1.0 - uFogLie * 0.92 * sea;
    float inSea = uFogLie * (1.0 - sea);
    float sk = smoothstep(-12.0, 14.0, uBodies.y);
    float low = smoothstep(-1.0, 3.0, uBodies.y) * (1.0 - smoothstep(10.0, 28.0, uBodies.y));
    tone = 1.0 + inSea * (0.18 * (b - 0.5) + 0.16 * slope * low);
    warm = uGlow * inSea * max(slope, 0.0) * low * 0.3 * sk * sk / (1.0 + 2.0 * uNight * (1.0 - uDeep));
  }
  // (the air between holds the night's dark, and a flash's light)
  return mix(lc, ((mix(uHaze, uFogCol, max(uWeather.w, 0.5)) + fogSun(u)) * tone + warm) * mix(1.0 - 0.9 * uDeep, FLASH_LIFT, REVEAL) + uFlashCol * uFlash * 0.12 * FLASH_LIFT, fa);
}

// ---- spray: a soft wash where the fall strikes the rock, taller than wide, its edge broken; hidden by nearer land
vec3 spray(vec3 col, vec3 dn, vec3 camHouse, float landD) {
  for (int i = 0; i < 4; i++) {
    vec4 sp = uSpray[i];
    if (sp.w <= 0.0) continue;
    vec3 rel = sp.xyz - camHouse;
    float dist = length(rel);
    float dm = dist * uUnit;
    if (dm > landD + 25.0) continue;
    vec3 o = dn - rel / dist;
    float sz = sp.w / dist;
    float oy = o.y;
    float ox = length(vec2(o.x, o.z));
    float dy = oy - sz * 0.3;
    // far outside it: nothing to do (most of the picture)
    float e = (ox * ox) / (sz * sz) + (dy * dy) / (1.69 * sz * sz);
    if (e > 6.0) continue;
    float t = uReduced > 0.5 ? 0.0 : uTime;
    float g = exp(-e * (0.9 + 0.2 * vnoise(vec2(float(i) * 7.0, t * 0.3))));
    g *= 0.7 + 0.6 * (vnoise(vec2(ox, oy) / sz * 2.2 + float(i) * 3.1 + vec2(0.0, t * 0.15)) - 0.5);
    float z = uSprayM[i].x;
    vec3 lc = uFoam * uAmbCol * uAmbK * 1.45;
    float sunLit = smoothstep(uLitLine - 60.0, uLitLine + 120.0, z) * smoothstep(0.08, 0.6, uSunK);
    lc = mix(lc, uFoam * uSunCol * 1.25 * (0.35 + 0.65 * uSunK) + lc * 0.3, sunLit * 0.9);
    lc += uFoam * uMoonCol * 0.3 * uMoonK + uFlashCol * uFlash * 0.12;
    lc = mix(lc, uHaze, hazeOf(dm)) * mix(1.0 - 0.92 * uDeep, FLASH_LIFT, REVEAL) + uFlashCol * uFlash * 0.12 * uDeep;
    col = mix(col, lc, clamp(g, 0.0, 1.0) * (0.3 + 0.08 * sunLit) * uLand);
  }
  return col;
}

// ---- the bolt: a channel from the cloud's base to the ground (or along the base, cloud to cloud), jagged at three
// scales, with a few branches fading to their tips; a hot core a pixel or two wide and a glow round it. Its size is
// its distance's: a near one is tall and its jags large
float boltJag(float x, float seed) {
  return (vnoise(vec2(x * 0.35, seed)) - 0.5) * 3.2 + (vnoise(vec2(x * 1.6, seed + 9.0)) - 0.5) * 1.1 + (vnoise(vec2(x * 6.0, seed + 23.0)) - 0.5) * 0.35;
}
vec3 boltLight(vec3 m, float landD, vec4 A, vec4 B, float pix) {
  if (B.y < 0.5 || landD < B.w) return vec3(0.0);
  float az = azOf(m), el = elOf(m);
  float sd = mod(az - A.x + 540.0, 360.0) - 180.0;
  float H = max(A.y - A.z, 1.0);
  float seed = B.x, pw = B.z;
  if (abs(sd) > H * 0.9 + 30.0 * pw + 6.0) return vec3(0.0);
  float best = 1e3, bw = 0.0;
  if (B.y > 1.5) {
    float s = H / 12.0;
    if (el < A.y + 0.3 && el > A.z) {
      float d = abs(sd - boltJag(el / s, seed) * s);
      best = d;
      bw = 1.0;
    }
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float e0 = A.y - H * (0.1 + 0.5 * hash12(vec2(seed + 3.0, fi)));
      float len = H * (0.12 + 0.3 * hash12(vec2(seed + 5.0, fi)));
      if (el > e0 || el < e0 - len) continue;
      float side = hash12(vec2(seed, fi)) < 0.5 ? -1.0 : 1.0;
      float x = boltJag(e0 / s, seed) * s + side * (e0 - el) * (0.35 + 0.6 * hash12(vec2(seed + 7.0, fi))) + boltJag(el / s * 1.7, seed + 40.0 + fi) * s * 0.5;
      float d = abs(sd - x);
      float wgt = 0.55 * (1.0 - (e0 - el) / len);
      if (d * (1.0 / max(wgt, 0.05)) < best * (1.0 / max(bw, 0.05))) {
        best = d;
        bw = wgt;
      }
    }
  } else {
    float span = 8.0 + 18.0 * pw;
    if (abs(sd) < span && el > A.y - 8.0) {
      float s = span / 10.0;
      best = abs(el - (A.y - 1.0 + boltJag(sd / s, seed) * s * 0.4));
      bw = 0.8 * (1.0 - smoothstep(span * 0.7, span, abs(sd)));
    }
  }
  if (bw <= 0.0) return vec3(0.0);
  float core = pix * (0.8 + 1.0 * pw);
  float c = (1.0 - smoothstep(core * 0.5, core * 1.6, best)) * 3.0 + exp(-best / (0.2 + 0.5 * pw)) * 0.35 + exp(-best / (1.5 + 3.0 * pw)) * 0.08;
  return uFlashCol * c * bw * A.w * exp(-B.w / 25000.0) * FLASH_LIFT;
}

// the night is painted a few times lighter than its light would make it: a lit room's picture is graded for the room,
// and its tone curve sinks a night's true values into black (the ridge, the low sky, the land would all go)
#define NIGHT_LIFT (1.0 + 2.0 * uNight * (1.0 - uDeep))

// ---- the whole outside in one direction (house space), seen from a camera (house space)
vec3 outsideAt(vec3 dHouse, vec3 camHouse, float withAir) {
  vec3 m = toMap(normalize(dHouse));
  vec3 col = skyBase(m);
  col = bodies(col, m);
  vec4 cl = clouds(m);
  col = mix(col, cl.rgb, cl.a);
  col += (uOverCloud * 0.55 + uHaze) * uDark * uOvercast * (1.0 - uDeep) * (1.0 - smoothstep(-5.0, 35.0, elOf(m)));
  float landD = 1e9;
  float landCov = 0.0;
  if (uLand > 0.001) {
    vec3 off = toMap(camHouse - uEye) * uUnit;
    float cov, d;
    vec3 lc = landAt(uL0, uL1, uL2, uPano, m, off, cov, d);
    // the first, coarse picture giving way to the full one
    if (uMix < 0.999) {
      float cov2, d2;
      vec3 lc2 = landAt(uM0, uM1, uM2, uPanoM, m, off, cov2, d2);
      lc = mix(lc2, lc, uMix);
      cov = mix(cov2, cov, uMix);
      d = mix(d2, d, uMix);
    }
    col = mix(col, lc, cov * uLand);
    landCov = cov * uLand;
    if (cov > 0.5) landD = d;
  }
  // the spray at the fall's feet: soft and see-through, lit as the land round it, drifting a little
  if (uLand > 0.001) col = spray(col, normalize(dHouse), camHouse, landD);
  // the bolt, in front of whatever land is beyond it and behind whatever is nearer
  // (a pixel's size in degrees, taken before any branch)
  float boltPix = max(length(fwidth(m)) / DEG, 0.004);
  if (uBolt.w > 0.01) col += boltLight(m, landD, uBolt, uBolt2, boltPix);
  if (uBoltB.w > 0.01) col += boltLight(m, landD, uBoltB, uBoltB2, boltPix);
  // fog over the sky too
  // (the land has had its fog by its distance: this is for the sky)
  // (a fog lying in the valley leaves the sky above it open)
  col = mix(col, (uFogCol + fogSun(m)) * (1.0 - 0.85 * uDeep), uWeather.w * 0.85 * (1.0 - smoothstep(-5.0, 30.0, elOf(m)) * 0.5) * (1.0 - landCov) * (1.0 - uFogLie * 0.85 * smoothstep(-1.0, 5.0, elOf(m))));
  if (uDebug > 0.5) return col;
  if (withAir > 0.5) col = air(col, m, landD);
  // the grain of the paper it is painted on
  col *= 1.0 + (vnoise(panoUV(m, uPano) * vec2(5200.0, 1900.0)) - 0.5) * 0.05;
  return col * NIGHT_LIFT;
}

// what a drop on the glass shows: the outside small, turned over and soft, so it needs no parallax, no cloud's
// brushwork and no spray (a pane in the rain is mostly drops: the full outside in each would cost the frame twice)
vec3 outsideSoft(vec3 dHouse) {
  vec3 m = toMap(normalize(dHouse));
  vec3 col = skyBase(m);
  col = mix(col, mix(uCloudCol, uOverCloud, uOvercast), smoothstep(0.0, 0.15, m.z) * min(1.0, uWeather.x * 0.8 + uOvercast));
  if (uLand > 0.001) {
    float cov, d, lit;
    vec3 lc = shadeLand(uL0, uL1, uL2, panoUV(m, uPano), m, cov, d, lit);
    lc = mix(lc, mix(uHaze, uFogCol, max(uWeather.w, 0.5)) * (1.0 - 0.9 * uDeep), 1.0 - exp(-d / uFogDist));
    col = mix(col, lc, cov * uLand);
  }
  return col * NIGHT_LIFT;
}
`;
