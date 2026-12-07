/**
 * The house's own materials (WD1): only the stand-ins'. Everything the house builds wears the bench's classes
 * (wood, rubber for stone, metal for iron, bulb for fire), made by the stage's materials; the glass wears the sky's
 * (`outside.glass(pane)`). When the sky's code is absent these stand in: a backdrop that paints its vertex colours
 * and ignores the light, and a faint clear glass.
 */
import { Color, MeshBasicMaterial, type Material } from 'three';
import { houseLinear } from '../palette/house.ts';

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
