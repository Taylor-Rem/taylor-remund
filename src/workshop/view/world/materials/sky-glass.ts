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
varying vec3 vWorld;
${NOISE}
${OUTSIDE_FN}

// one bead in a cell: its centre and radius; present by how wet the glass is
vec4 bead(vec2 p, float cell, float density, float rMin, float rMax, float t, float salt) {
  vec2 c = floor(p / cell);
  float h = hash12(c + salt);
  if (h > density) return vec4(0.0);
  vec2 ctr = (c + 0.25 + 0.5 * vec2(hash12(c + salt + 3.7), hash12(c + salt + 9.1))) * cell;
  float r = mix(rMin, rMax, hash12(c + salt + 5.3));
  // beads come and go: each lives a while, then is gone (swept by a runner, or dried) and another forms
  float life = fract(t * (0.02 + 0.05 * hash12(c + 1.9)) + h * 13.0);
  r *= smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.9, 1.0, life));
  vec2 q = (p - ctr) / max(r, 1e-5);
  q.y *= 1.12;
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
  float rain = uWeather.y, snow = uWeather.z, wet = uWet;
  float sky = uKind > 0.5 && uKind < 1.5 ? 1.0 : 0.0;
  vec2 pp = p + uSeed * 17.0;

  float mask = 0.0;
  vec2 n = vec2(0.0);
  float thick = 0.0;
  // dry glass in warm air does none of this
  if (wet > 0.003 || rain > 0.003) {
  // beads: big ones and a mist of small ones
  float dens = wet * (0.55 + 0.25 * sky);
  vec4 b1 = bead(pp, 0.04, dens * 0.85, 0.0035, 0.0085, t, 0.0);
  vec4 b2 = bead(pp + 0.013, 0.016, dens * 0.9, 0.0016, 0.0032, t, 11.0);
  if (b1.w > 0.0 && b1.z < 1.0) { mask = 1.0 - smoothstep(1.0 - pa / b1.w * 1.5, 1.0, b1.z); n = b1.xy; thick = b1.z; }
  else if (b2.w > 0.0 && b2.z < 1.0) { mask = (1.0 - smoothstep(1.0 - pa / b2.w * 1.5, 1.0, b2.z)) * 0.8; n = b2.xy; thick = b2.z; }
  // runners: a drop grown heavy runs down (down the slope on a skylight), leaving a trail and a few beads
  float colW = 0.07;
  float ci = floor(pp.x / colW);
  float hc = hash12(vec2(ci, 3.3 + uSeed));
  float running = rain * (sky > 0.5 ? 0.7 : 0.45) + wet * 0.12;
  if (hc < running) {
    float v = (sky > 0.5 ? 0.05 : 0.12) + 0.2 * hash12(vec2(ci, 8.1));
    float span = half_.y * 2.0 + 0.6;
    float head = half_.y + 0.3 - mod(t * v * (uReduced > 0.5 ? 0.0 : 1.0) + hc * 37.0, span);
    float x0 = (ci + 0.5) * colW - uSeed * 17.0;
    float wig = 0.006 * sin(p.y * 23.0 + hc * 40.0) + 0.004 * sin(p.y * 61.0 + hc * 9.0);
    float dx = p.x - x0 - wig;
    float rh = 0.0045 + 0.002 * hc;
    vec2 qh = vec2(dx, (p.y - head) * 0.8) / rh;
    float dh = length(qh);
    if (dh < 1.0) { mask = max(mask, 1.0 - smoothstep(1.0 - pa / rh * 1.5, 1.0, dh)); n = qh; thick = dh; }
    else {
      float L = 0.25 + 0.5 * hash12(vec2(ci, 5.5));
      float along = (p.y - head) / L;
      if (along > 0.0 && along < 1.0) {
        float w = rh * 0.42 * (1.0 - along * 0.7);
        float trail = 1.0 - smoothstep(w - pa, w + pa * 0.5, abs(dx));
        // the trail breaks into beads toward its tail
        float broken = step(0.35 + 0.6 * along, vnoise(vec2(p.y * 90.0, ci)));
        trail *= mix(1.0, broken, smoothstep(0.3, 0.8, along));
        if (trail > mask) { mask = trail * 0.85; n = vec2(dx / max(w, 1e-5), 0.0); thick = abs(dx) / max(w, 1e-5); }
      }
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
  float lying = sky * uSnowCover > 0.003 ? sky * uSnowCover * smoothstep(0.35, 0.65, vnoise(p * 6.0 + uSeed) * 0.6 + uSnowCover * 0.5) : 0.0;

  // the colour through a drop: the outside, bent and turned over
  vec4 outCol = vec4(0.0);
  if (mask > 0.003) {
    vec3 bend = -(n.x * uPA + n.y * uPU) * 0.38 * (1.0 - thick * 0.3);
    vec3 d = normalize(V + bend);
    vec3 through = outsideSoft(d) * 0.92;
    // the rim is darker, and catches a highlight from the light behind the viewer
    float rim = smoothstep(0.45, 0.95, thick);
    through *= 1.0 - 0.7 * rim;
    // the world turned over inside it: the lower half of a drop holds the bright sky
    through *= 1.0 + 0.35 * smoothstep(0.1, -0.6, n.y) * (1.0 - uDark * 0.7);
    // by night each drop holds a small warm glint of the room's light: that is what says rain on glass
    float hl = smoothstep(mix(0.32, 0.2, uDark), 0.0, length(n - vec2(-0.35, 0.45))) * 0.9;
    through += mix(uSheen * (1.0 - uDark) * 0.25, uRoom * 1.6, uDark) * hl;
    through += uFlashCol * uFlash * 0.12;
    outCol = vec4(through, mask);
  }
  vec3 col = outCol.rgb;
  float a = outCol.a;
  // frost and flakes over the water
  vec3 frostCol = uFrost * (0.25 + 0.75 * (1.0 - uDark)) + uRoom * uDark * 0.12;
  float fa = max(frost * 0.75, max(flakes, lying * 0.95));
  col = mix(col, frostCol, fa);
  a = max(a, fa);
  // the glass itself: a breath of tint by day; by night the room's warm light comes back off it
  float fres = pow(1.0 - abs(dot(V, uPN)), 3.0);
  float sheen = 0.07 * fres;
  float roomA = uDark * (0.025 + 0.06 * fres);
  vec3 film = mix(uTint, uRoom, uDark);
  float filmA = sheen * (1.0 - uDark) + roomA;
  // a wet pane has a faint streaked veil too
  if (wet > 0.003) filmA += wet * 0.04 * (0.6 + 0.4 * vnoise(vec2(p.x * 40.0, p.y * 2.0)));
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
