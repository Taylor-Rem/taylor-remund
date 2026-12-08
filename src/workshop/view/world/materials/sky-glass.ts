// The glass, seen from indoors (contract.ts `Outside.glass`): clear when dry; beads of water and drops running down it
// in rain (down the slope on a skylight, pooling at its foot); flakes caught on it and mist at its edges in the cold;
// by night a faint warm reflection of the lit room. Each drop is a little lens: it shows the outside bent and turned
// over, by asking the outside's own function for the bent direction, so the water and the world always agree.

import { Color, DoubleSide, ShaderMaterial, Vector2, Vector3 } from 'three';
import type { PaneSpec } from '../contract.ts';
import { GLASS } from '../palette/sky.ts';
import { NOISE, OUTSIDE_FN, OUTSIDE_UNIFORMS } from '../sky/glsl.ts';
import type { Uniforms } from './sky.ts';

const VS = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FS = /* glsl */ `
${OUTSIDE_UNIFORMS}
uniform vec3 uPC;
uniform vec3 uPA;
uniform vec3 uPU;
uniform vec3 uPN;
uniform vec2 uPS;
uniform float uKind;
uniform float uSeed;
uniform float uMetres;
uniform vec3 uTint;
uniform vec3 uFrost;
uniform vec3 uRoom;
uniform vec3 uSheen;
// the gust now: its number, seconds since it came (negative before the first), how strong
uniform vec3 uGust;
varying vec3 vWorld;
${NOISE}
${OUTSIDE_FN}

// one bead in a cell: its centre and radius; present by how wet the glass is. A bead is a little heavier at its foot.
vec4 bead(vec2 p, float cell, float density, float rMin, float rMax, float t, float salt) {
  vec2 c = floor(p / cell);
  float h = hash12(c + salt);
  if (h > density) return vec4(0.0);
  vec2 ctr = (c + 0.08 + 0.84 * vec2(hash12(c + salt + 3.7), hash12(c + salt + 9.1))) * cell;
  // mostly small, a few large
  float r = mix(rMin, rMax, pow(hash12(c + salt + 5.3), 2.2));
  // beads come and go: each grows a while, then is gone (swept by a runner, or run off) and another forms
  float life = fract(t * (0.015 + 0.04 * hash12(c + 1.9)) + h * 13.0);
  r *= smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.92, 1.0, life));
  vec2 q = (p - ctr) / max(r, 1e-5);
  // heavier below: the lower half rounder and fuller, the top a little drawn up
  q.y *= q.y < 0.0 ? 0.92 : 1.18;
  float d = length(q);
  return vec4(q, d, r);
}

void main() {
  vec3 rel = vWorld - uPC;
  // the pane's own coordinates in metres: x along, y up its height
  vec2 p = vec2(dot(rel, uPA), dot(rel, uPU)) * uMetres;
  vec2 half_ = uPS * 0.5 * uMetres;
  // a round pane is the disc of the opening's width
  if (uKind > 1.5 && length(p) > half_.x + 0.002) discard;
  vec3 V = normalize(vWorld - cameraPosition);
  float pa = max(length(fwidth(p)), 1e-5);
  float t = uReduced > 0.5 ? uSeed * 7.0 : uTime;
  float rain = uWeather.y, snow = uWeather.z, wet = uWet, storm = uWeather2.y;
  float sky = uKind > 0.5 && uKind < 1.5 ? 1.0 : 0.0;
  vec2 pp = p + uSeed * 17.0;
  // how far the eye is (metres): panes far off take the cheap way through their water
  // (measured to the pane's centre, so a pane is all one or the other)
  float camD = length(uPC - cameraPosition) * uMetres;
  float nearPane = 1.0 - smoothstep(9.0, 14.0, camD);

  float mask = 0.0;
  vec2 n = vec2(0.0);
  float thick = 0.0;
  float glintK = 1.0;
  float runK = 0.0;
  // this pane in the gust: some panes are hit by each, a beat apart
  float gustHit = 0.0, gustAge = 99.0;
  if (uGust.z > 0.0 && uGust.y >= 0.0 && uReduced < 0.5 && hash12(vec2(uGust.x, uSeed * 7.1 + 0.3)) < 0.5 + 0.2 * sky) {
    gustAge = uGust.y - 0.3 * hash12(vec2(uGust.x, uSeed + 3.3));
    gustHit = gustAge > 0.0 ? uGust.z : 0.0;
  }
  // dry glass in warm air does none of this
  if (wet > 0.003 || rain > 0.003) {
  // beads, at the size water is on a window (Taylor, 2026-12-07: they were far too big): a mist of tiny ones, many
  // small, a few large that gather and run; a storm runs more than it beads. A bead smaller than a pixel is drawn as
  // a pixel's worth of it, faint as its share of the pixel, so far panes have finer water and nothing shimmers big
  float dens = wet * (0.55 + 0.25 * sky) * (1.0 - 0.65 * storm);
  vec4 b3 = bead(pp + 0.031, 0.05, dens * 0.5, 0.004, 0.0095, t, 23.0);
  vec4 b2 = bead(pp + 0.013, 0.019, dens * 0.6, 0.0016, 0.0034, t, 11.0);
  vec4 b1 = nearPane > 0.01 ? bead(pp + 0.007, 0.0085, dens * 0.6, 0.0007, 0.0015, t * 0.7, 5.0) : vec4(0.0);
  // (the disc drawn at least a pixel across; its strength its true area's share of that)
  #define BEAD_MASK(b) (b.w > 0.0 ? (1.0 - smoothstep(max(b.w, 0.6 * pa) - 0.7 * pa, max(b.w, 0.6 * pa) + 0.5 * pa, b.z * b.w)) * min(1.0, pow(b.w / max(b.w, 0.6 * pa), 2.0) * 1.3) : 0.0)
  float m3 = BEAD_MASK(b3), m2 = BEAD_MASK(b2), m1 = BEAD_MASK(b1);
  if (m3 > 0.003) { mask = m3; n = b3.xy; thick = min(b3.z, 1.0); glintK = 0.7; }
  else if (m2 > 0.003) { mask = m2 * 0.85; n = b2.xy; thick = min(b2.z, 1.0); glintK = 0.15; }
  else if (m1 > 0.003) { mask = m1 * 0.7; n = b1.xy; thick = min(b1.z, 1.0); glintK = 0.0; }
  // runnels: a drop grown heavy runs down (down the slope on a skylight), stopping and starting, each at its own pace,
  // leaving a thin trail that breaks into beads; many lanes, more of them running in a storm and after a gust
  float colW = 0.032;
  float running = (rain * (sky > 0.5 ? 0.6 : 0.35) + storm * 0.3 + wet * 0.08 + gustHit * 0.35 * exp(-max(gustAge, 0.0) / 3.0)) * smoothstep(0.4, 1.5, colW / pa);
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    if (k == 2 && storm < 0.3 && sky < 0.5) break;
    vec2 pk = pp + vec2(colW * 0.37 * fk, 0.0);
    float ci = floor(pk.x / colW);
    float hc = hash12(vec2(ci, 3.3 + fk * 7.0 + uSeed));
    if (hc > running) continue;
    float v = ((sky > 0.5 ? 0.03 : 0.06) + 0.2 * hash12(vec2(ci, 8.1 + fk)) + 0.12 * storm) * (uReduced > 0.5 ? 0.0 : 1.0);
    float span = half_.y * 2.0 + 0.6;
    // stick and slip: the head pauses on dry glass and then hurries
    float tt = t * v + hc * 37.0;
    float slip = tt + 0.05 * sin(tt * 9.0 + hc * 20.0);
    float head = half_.y + 0.3 - mod(slip, span);
    float x0 = (ci + 0.5) * colW - uSeed * 17.0 - colW * 0.37 * fk + colW * 0.3 * (hash12(vec2(ci, 1.1 + fk)) - 0.5);
    float wig = 0.016 * (vnoise(vec2(p.y * 6.0, ci * 1.7 + fk * 5.0)) - 0.5) + 0.004 * (vnoise(vec2(p.y * 25.0, ci + 9.0)) - 0.5);
    float dx = p.x - x0 - wig;
    float rh = 0.003 + 0.0025 * hc;
    float rr = max(rh, 0.6 * pa);
    vec2 qh = vec2(dx, (p.y - head) * (p.y < head ? 0.8 : 1.3)) / rr;
    float dh = length(qh);
    float hk = min(1.0, pow(rh / rr, 2.0) * 1.3);
    if (dh < 1.0 + pa / rr) { float mh = (1.0 - smoothstep(1.0 - 0.7 * pa / rr, 1.0 + 0.5 * pa / rr, dh)) * hk; if (mh > mask) { mask = mh; n = qh; thick = min(dh, 1.0); glintK = 1.0; runK = 1.0; } }
    else {
      float L = 0.12 + 0.4 * hash12(vec2(ci, 5.5 + fk)) + 0.2 * storm;
      float along = (p.y - head) / L;
      if (along > 0.0 && along < 1.0) {
        float w = rh * 0.45 * (1.0 - along * 0.6);
        float ww = max(w, 0.5 * pa);
        float trail = (1.0 - smoothstep(ww - 0.5 * pa, ww + 0.5 * pa, abs(dx))) * min(1.0, w / ww * 1.2);
        // the trail breaks into beads toward its tail
        float broken = step(0.3 + 0.6 * along, vnoise(vec2(p.y * 160.0, ci + fk * 3.0)));
        trail *= mix(1.0, broken, smoothstep(0.25, 0.75, along));
        if (trail * 0.85 > mask) { mask = trail * 0.85; n = vec2(dx / max(w, 1e-5), 0.0); thick = min(abs(dx) / max(w, 1e-5), 1.0); glintK = 0.35; runK = 1.0 - 0.5 * along; }
      }
    }
  }
  // a gust throws water at the glass: a ragged front comes down the pane quickly, the water behind it breaks at once
  // into streaks and thins from the top; a second or so, lighter than the water already there, and only on the panes
  // the gust reaches
  if (gustHit > 0.0 && gustAge < 1.6) {
    float speed = 1.3 + 0.7 * hash12(vec2(uGust.x, uSeed + 2.2));
    // (torn: long tongues where the water came thickest, short ones where it came thin)
    float front = half_.y + 0.05 - gustAge * speed + 0.16 * (vnoise(vec2(p.x * 3.0, uGust.x * 3.1)) - 0.5)
      + 0.07 * (vnoise(vec2(p.x * 13.0, uGust.x + 2.0)) - 0.5) + 0.03 * (vnoise(vec2(p.x * 47.0, uGust.x + 5.0)) - 0.5);
    float since = (p.y - front) / speed;
    if (since > -0.02) {
      float edge = smoothstep(-0.02, 0.01, since);
      // streaks: thin, many, each its own length
      float streak = smoothstep(0.5, 0.85, vnoise(vec2(p.x * 160.0 + uGust.x * 7.0, p.y * 4.0)));
      // the front itself in pieces, not a line ruled across the pane
      float torn = smoothstep(0.35, 0.65, vnoise(vec2(p.x * 38.0, uGust.x * 1.7)));
      float film = 0.28 * torn * (1.0 - smoothstep(0.05, 0.35, since)) + 0.5 * streak * (1.0 - smoothstep(0.3, 1.0, since));
      float sheet = edge * film * gustHit * (1.0 - smoothstep(1.1, 1.6, gustAge));
      if (sheet > mask) { mask = sheet; n = vec2((streak - 0.5) * 0.4, 0.0); thick = 0.3; glintK = 0.15; runK = 0.5 * streak; }
    }
  }
  // a skylight: water gathers along its lower edge
  if (sky > 0.5) {
    float pool = (1.0 - smoothstep(0.0, 0.03 + 0.02 * vnoise(vec2(p.x * 12.0, 1.0)), p.y + half_.y)) * wet;
    if (pool > mask) { mask = pool * 0.9; n = vec2(0.0, -0.6); thick = 0.6; }
  }
  }

  // the cold: flakes caught on the glass, mist and frost creeping in from the edges, snow lying on a skylight
  float cold = max(snow, uSnowCover * 0.8) + uWeather.w * 0.35;
  vec2 e = half_ - abs(p);
  float edge = min(e.x, e.y);
  if (uKind > 1.5) edge = half_.x - length(p);
  float frost = 0.0;
  if (cold > 0.003) {
    float fr = fbm4(p * 9.0 + uSeed) * 0.07 + fbm4(p * 40.0) * 0.02;
    frost = (1.0 - smoothstep(0.0, 0.02 + 0.12 * cold, edge - fr)) * cold;
  }
  float flakes = 0.0;
  if (snow > 0.01) {
    vec4 f = bead(pp + 0.31, 0.06, snow * (0.35 + 0.5 * sky), 0.002, 0.005, t * 0.2, 41.0);
    if (f.w > 0.0) flakes = (1.0 - smoothstep(0.6, 1.0, f.z + (hash12(floor(p * 700.0)) - 0.5) * 0.5)) * 0.9;
  }
  // snow lying on a skylight: thicker toward its low edge, where it slides and gathers, thinner and broken up the slope,
  // its edges irregular; seen from under it thin snow glows with the light through it and thick snow is darker
  float lying = 0.0, lyingThick = 0.0;
  if (sky * uSnowCover > 0.003) {
    vec2 q = p * 2.6 + uSeed;
    float w1 = fbm4(q + vec2(fbm4(q * 1.7 + 3.1), fbm4(q * 1.7 + 8.3)) * 0.9);
    float lowK = 1.0 - smoothstep(-half_.y, half_.y * 0.6, p.y);
    float depth = w1 * 0.75 + lowK * 0.5 + uSnowCover * 0.2 - 0.38;
    lying = sky * uSnowCover * smoothstep(0.02, 0.22, depth);
    lyingThick = smoothstep(0.25, 0.85, depth);
  }

  // the colour through a drop: the outside, bent and turned over (near panes ask the outside for it; far ones take the
  // sky's colour and the land's average, which at that size no one can tell apart)
  vec4 outCol = vec4(0.0);
  if (mask > 0.003) {
    vec3 bend = -(n.x * uPA + n.y * uPU) * 0.38 * (1.0 - thick * 0.3);
    vec3 d = normalize(V + bend);
    vec3 through;
    if (nearPane > 0.01) through = outsideSoft(d) * 0.92;
    else {
      vec3 md = toMap(d);
      through = (md.z > 0.0 ? skyBase(md) : mix(uHaze, uAmbCol * uAmbK, 0.6) * 0.6 * (1.0 - 0.9 * uDeep)) * NIGHT_LIFT;
    }
    // the rim is darker, and the world turned over inside it: the lower half of a drop holds the bright sky
    float rim = smoothstep(0.45, 0.95, thick);
    through *= 1.0 - 0.75 * rim;
    through *= 1.0 + 0.35 * smoothstep(0.1, -0.6, n.y) * (1.0 - uDark * 0.7);
    // a glint of the light behind the viewer: by day the sky's sheen; by night a small warm point of the room's light,
    // which is what says "rain on glass" in a lit room at night; a fainter one where the light comes out at its foot
    float hl = smoothstep(mix(0.3, 0.2, uDark), 0.0, length(n - vec2(-0.32, 0.42)));
    float hl2 = smoothstep(0.22, 0.0, length(n - vec2(0.25, -0.62))) * 0.35;
    // (at the size water really is on a pane, a drop is a pixel or three: its glint is dim and warm, or the glass at
    // night reads as a field of stars)
    vec3 glint = mix(uSheen * 0.3, uRoom * 0.9, uDark);
    through += glint * (hl + hl2 * uDark) * glintK;
    // and by night the room's light caught round each drop's edge, so a drop is seen whole and not as a point
    through += uRoom * 0.08 * uDark * rim * step(0.99, glintK);
    // and each drop a little curved mirror of the lit room: a faint warm body
    through += uRoom * uDark * (0.04 * step(0.6, glintK) + 0.02) * (1.0 - smoothstep(0.35, 1.0, thick));
    // what runs catches the room's light along its length: by night a storm's glass is warm threads running down
    through += uRoom * uDark * 0.09 * runK;
    through += uFlashCol * uFlash * 0.12;
    outCol = vec4(through, mask);
  }
  vec3 col = outCol.rgb;
  float a = outCol.a;
  // seen from outside (free roam): the water is lit by the room behind it, faint, and no outside is seen through it
  // (the lens looking in through the glass, not out)
  if (dot(V, uPN) < 0.0) {
    col = mix(uSheen * 0.35, uRoom * 0.3, uDark) + uFlashCol * uFlash * 0.12;
    a *= 0.3;
  }
  // frost and flakes over the water
  vec3 frostCol = uFrost * (0.25 + 0.75 * (1.0 - uDark)) + uRoom * uDark * 0.12;
  float fa = max(frost * 0.75, flakes);
  col = mix(col, frostCol, fa);
  // (the snow lying over it: by day the light through it, less where it is thick; by night dark, the room's warmth on it)
  vec3 lyingCol = uFrost * mix(0.95, 0.5, lyingThick) * (0.05 + 0.95 * (1.0 - uDark)) + uRoom * uDark * 0.05;
  // (seen from outside, from above the roof, it is snow in the outside's light as the land's snow is: the sky's, the
  // sun's and the moon's on it, so by night dark and cold; the room's warmth is only seen from under it)
  float lyingW = lying * 0.95;
  if (dot(V, uPN) < 0.0) {
    vec3 nM = toMap(uPN);
    vec3 outLight = uAmbCol * uAmbK * 2.0 + uSunCol * uSunK * clamp(dot(nM, uSunMap) * 1.4, 0.0, 1.0) + uMoonCol * 0.35 * uMoonK * clamp(dot(nM, uMoonMap) * 1.4, 0.0, 1.0);
    lyingCol = uSnowCol * mix(0.82, 0.7, lyingThick) * outLight * (1.0 - 0.9 * uDeep);
    // (laid over the pane as it is, so where the snow thins it is the snow fading and not the room's warm light that
    // the bare glass carries from outside: that made a tan band round every patch)
    lyingW = lyingW / max(lyingW + max(a, fa) * (1.0 - lyingW), 1e-4);
  }
  col = mix(col, lyingCol, lyingW);
  a = max(a, max(fa, lying * 0.95));
  // the glass itself: a breath of tint by day; by night the room's warm light comes back off it
  float fres = pow(1.0 - abs(dot(V, uPN)), 3.0);
  float sheen = 0.07 * fres;
  // by night the room comes back off the glass faintly, more at a glancing angle; the pane stays dark and deep
  float roomA = uDark * (0.01 + 0.05 * fres);
  vec3 film = mix(uTint, uRoom * 0.3, uDark);
  float filmA = sheen * (1.0 - uDark) + roomA;
  // a wet pane has a faint streaked veil too
  if (wet > 0.003) filmA += wet * 0.03 * (1.0 - 0.7 * uDark) * (0.6 + 0.4 * vnoise(vec2(p.x * 40.0, p.y * 2.0)));
  col = mix(film, col, a / max(a + filmA * (1.0 - a), 1e-4));
  a = a + filmA * (1.0 - a);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** A pane's own axes: `along` its width, `up` the glass (contract.ts: `normal × along`, so up the slope on a
 *  skylight), `normal` out of the house. Water runs toward `-up` and pools at the edge `centre - up * height / 2`. */
export function paneAxes(pane: PaneSpec): { along: Vector3; up: Vector3; normal: Vector3; low: Vector3 } {
  const along = new Vector3(...pane.along).normalize();
  const normal = new Vector3(...pane.normal).normalize();
  const up = new Vector3().crossVectors(normal, along).normalize();
  const low = new Vector3(...pane.centre).addScaledVector(up, -pane.height / 2);
  return { along, up, normal, low };
}

/** One pane's material. `shared` is the outside's uniforms (the same objects, so the state reaches every pane). The
 *  shader's y runs along `up` and the skylight's water gathers where y = -height / 2. */
export function glassMaterial(pane: PaneSpec, shared: Uniforms, seed: number, metres: number): ShaderMaterial {
  const { along: A, up: U, normal: N } = paneAxes(pane);
  const kind = pane.kind === 'wall' ? 0 : pane.kind === 'skylight' ? 1 : 2;
  return new ShaderMaterial({
    uniforms: {
      ...shared,
      uPC: { value: new Vector3(...pane.centre) },
      uPA: { value: A },
      uPU: { value: U },
      uPN: { value: N },
      uPS: { value: new Vector2(pane.width, pane.height) },
      uKind: { value: kind },
      uSeed: { value: seed },
      uMetres: { value: metres },
      uTint: { value: new Color(GLASS.tint) },
      uFrost: { value: new Color(GLASS.frost) },
      uRoom: { value: new Color(GLASS.room) },
      uSheen: { value: new Color(GLASS.sheen) },
    },
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
}
