/**
 * The house's own materials (WD1): only the stand-ins'. Everything the house builds wears the bench's classes
 * (wood, rubber for stone, metal for iron, bulb for fire), made by the stage's materials; the glass wears the sky's
 * (`outside.glass(pane)`). When the sky's code is absent these stand in: a backdrop that paints its vertex colours
 * and ignores the light, and a faint clear glass.
 */
import { AdditiveBlending, Color, DoubleSide, MeshBasicMaterial, type Material } from 'three';
import { houseLinear } from '../palette/house.ts';

/**
 * A screen against the moon's light (kit/house-light.ts `shadowScreen`): only the shadow's camera sees it, which takes
 * its depth from the box and its sides from this; it writes no colour should anything ever draw it.
 */
export function screenMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide });
  m.name = 'house-moon-screen';
  return m;
}

/**
 * A lamp's painted pool of light (kit/house-light.ts): its vertex colours times its colour, added to what is under
 * it. Its colour is the lamp's, scaled each frame by how lit the lamp is and whether a real light already does the
 * work (house/light.ts); black adds nothing. One per lamp.
 */
export function lightPoolMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: true });
  m.color.setScalar(0);
  m.name = 'house-light-pool';
  return m;
}

/**
 * The fire's flames (kit/house-hearth.ts `flameMesh`): their vertex colours, added to what is behind them, seen from
 * both sides, writing no depth (so they never hide one another). Its colour is a gain the house sets each frame with
 * the fire's breath: well over 1, so the hot middle of a flame blooms. One for all the flames.
 */
export function flameMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: true });
  m.color.setScalar(0);
  m.name = 'house-flame';
  return m;
}

/** The stand-in backdrop: vertex colours, unlit, behind everything (its faces turn inward: kit/house-standin.ts). */
export function standInDomeMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ vertexColors: true, depthWrite: false, fog: false, toneMapped: true });
  m.name = 'house-standin-dome';
  return m;
}

/** The stand-in glass: very nearly clear, a faint cool tint, a sheen of the room on it. */
export function standInGlassMaterial(): Material {
  const m = new MeshBasicMaterial({ color: new Color(...houseLinear('standin-glass')), transparent: true, opacity: 0.08, depthWrite: false });
  m.name = 'house-standin-glass';
  return m;
}
