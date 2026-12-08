// How much a gust swells the wind (development furniture: the page's measuring and the Node tests use the same
// measure). In the wind's band (the band the graph's gust slides through, 200 to 800 Hz, with an octave's margin each
// side of the moving band's centre: 150 to 1200 Hz), the loudest quarter second in the four seconds from the gust's
// start, over the floor: the power mean of the quarter seconds in the four seconds before it.

import { biquad, type Buf } from '../../workshop/view/world/sound/dsp.ts';

export const SWELL_BAND: readonly [number, number] = [150, 1200];

/** The swell (dB) of a gust beginning at `at` seconds, in `L` and `R` at `sr`. */
export function swellDb(L: Buf, R: Buf, sr: number, at: number): number {
  const bp = (b: Buf): Buf => {
    const c = b.slice();
    biquad(c, sr, 'highpass', SWELL_BAND[0]);
    biquad(c, sr, 'highpass', SWELL_BAND[0]);
    biquad(c, sr, 'lowpass', SWELL_BAND[1]);
    return biquad(c, sr, 'lowpass', SWELL_BAND[1]);
  };
  const l = bp(L), r = bp(R);
  const w = Math.round(sr / 4);
  const power = (from: number): number => {
    let p = 0;
    for (let i = from; i < from + w && i < l.length; i++) p += l[i]! ** 2 + r[i]! ** 2;
    return p / w;
  };
  const s0 = Math.round(at * sr);
  let floor = 0, n = 0;
  for (let i = s0 - 4 * sr; i + w <= s0; i += w) {
    if (i < 0) continue;
    floor += power(i);
    n++;
  }
  let top = 0;
  for (let i = s0; i + w <= s0 + 4 * sr && i + w <= l.length; i += Math.round(w / 4)) top = Math.max(top, power(i));
  return 10 * Math.log10(top / (floor / Math.max(1, n)));
}
