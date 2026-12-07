// The control opens on the state an address asks for (plan WD2, acceptance 4), and the land's depth survives its
// trip through two bytes.

import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESENTATION } from '../../../../src/workshop/view/world/contract.ts';
import { hourText, presentationFromUrl } from '../../../../src/dev-pages/world/sky-control.ts';
import { depthCode, depthOf } from '../../../../src/workshop/view/world/sky/land/paint.ts';

describe('the control', () => {
  it('reads ?hour= and &weather=, and falls back to the default for anything else', () => {
    expect(presentationFromUrl('?hour=9&weather=storm')).toEqual({ hour: 9, weather: 'storm' });
    expect(presentationFromUrl('?hour=25.5')).toEqual({ hour: 1.5, weather: DEFAULT_PRESENTATION.weather });
    expect(presentationFromUrl('?weather=hail')).toEqual(DEFAULT_PRESENTATION);
    expect(presentationFromUrl('?hour=dusk')).toEqual(DEFAULT_PRESENTATION);
    expect(presentationFromUrl('')).toEqual(DEFAULT_PRESENTATION);
  });

  it('shows the hour as a clock does', () => {
    expect(hourText(18.25)).toBe('18:15');
    expect(hourText(0)).toBe('00:00');
    expect(hourText(23.999)).toBe('00:00');
    expect(hourText(9.5)).toBe('09:30');
  });
});

describe('the land’s depth in two bytes', () => {
  it('comes back within a fraction of a percent from a metre to the far ranges', () => {
    for (const d of [3, 40, 300, 2200, 9000, 60000]) {
      const q = Math.round(depthCode(d) * 65535) / 65535;
      expect(Math.abs(depthOf(q) - d) / d).toBeLessThan(0.002);
    }
  });
});
