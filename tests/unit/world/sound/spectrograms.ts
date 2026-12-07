// The world's sound measured in a browser (plan WD4 acceptance 5): opens the sound page's ?measure=1 (six states, ten
// seconds each, rendered offline through the real Web Audio graph and measured there with the bench's meter), checks
// the numbers against the plan's lines, and writes a picture of each state's waveform and spectrogram, the whole sheet,
// and the numbers as JSON. Sound needs no GPU: headless system Chrome.
//
//   /home/tweenson/taylorremund.com/shots/p2/lead/browser-run.sh \
//     node tests/unit/world/sound/spectrograms.ts http://100.124.43.125:4394/dev/world-sound/?measure=1 shots/wd/sound
//
// Exits 1 if a state breaks a line: a peak above -12 dBFS, a loudest 100 ms above the bench's reference minus 6
// (-36), more than 4 dB of it lost to a 200 Hz high-pass (a laptop's speakers), DC above 1e-3, or more than 0.1 % of
// the energy above 8 kHz; or if a line measured from parts of a mix falls short (the crackle 6 dB over the rain by the
// hearth in a storm; the wash over the drops under the skylight; the storm under the loudness and peak lines on three
// seeds over twenty seconds); or if thunder breaks its own: the big near strike over the storm on three seeds (peak at
// or under -6 dBFS, loudest 100 ms about -20, within 4 dB after the high-pass), a middling one about -30, a small far
// one near the storm's level, a storm's minute of strikes on three seeds (under -6 dBFS, about -20, thunder
// sounding most of the minute), the big strike hard to one side, a new big strike every frame for four seconds (under
// -6 and -19.5), and one flash heard through the fallback for a sky that sends no strike. The wind's gusts from the
// sky: the storm by the hearth with them on three seeds (the beds' lines), a gust's swell of 4 to 8 dB in the wind's
// band, light and hard, and the rain thrown at the glass under the skylight.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [url, out = 'shots/wd/sound'] = process.argv.slice(2);
if (!url) {
  console.error('usage: node tests/unit/world/sound/spectrograms.ts <url of /dev/world-sound/?measure=1> [out dir]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });

interface StateNumbers {
  id: string;
  peak: number;
  dc: number;
  loudness: number;
  small: number;
  quarters: number[];
  above8k: number;
  median: number;
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  page.on('console', (m) => {
    if (m.type() === 'error') console.error('page:', m.text());
  });
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true, null, { timeout: 600_000 });
  const measured = await page.evaluate(() => (window as unknown as { __measure: { states: StateNumbers[]; lines: { id: string; value: number; atLeast?: number; atMost?: number }[] } }).__measure);
  const numbers = measured.states;
  writeFileSync(join(out, 'levels.json'), JSON.stringify(measured, null, 2));
  await page.screenshot({ path: join(out, 'sheet.png'), fullPage: true });
  for (const id of [...numbers.map((n) => n.id), 'storm-gusts', 'thunder-big', 'thunder-burst', 'thunder-minute']) {
    await page.locator(`.m-cell[data-id="${id}"]`).screenshot({ path: join(out, `${id}.png`) });
  }
  console.log('state                 peak   loud  small  diff   quarters                      DC        >8k%   median');
  for (const n of numbers) {
    const bad: string[] = [];
    if (n.peak > -12) bad.push('peak');
    if (n.loudness > -36) bad.push('loudness');
    if (n.loudness - n.small > 4) bad.push('small speakers');
    if (Math.abs(n.dc) > 1e-3) bad.push('dc');
    if (n.above8k > 0.1) bad.push('hiss');
    if (bad.length) failed = true;
    console.log(
      `${n.id.padEnd(20)} ${n.peak.toFixed(1).padStart(6)} ${n.loudness.toFixed(1).padStart(6)} ${n.small.toFixed(1).padStart(6)} ${(n.loudness - n.small).toFixed(1).padStart(5)}   ${n.quarters.map((q) => q.toFixed(1).padStart(6)).join(' ')}   ${n.dc.toExponential(1).padStart(8)} ${n.above8k.toFixed(3).padStart(7)} ${Math.round(n.median).toString().padStart(6)}${bad.length ? '   FAIL ' + bad.join(', ') : ''}`,
    );
  }
  for (const l of measured.lines) {
    const ok = (l.atLeast === undefined || l.value >= l.atLeast) && (l.atMost === undefined || l.value <= l.atMost);
    if (!ok) failed = true;
    console.log(`${l.id}: ${l.value.toFixed(1)} (${l.atLeast !== undefined ? `at least ${l.atLeast}` : `at most ${l.atMost}`})${ok ? '' : '   FAIL'}`);
  }
  console.log(`pictures in ${out}/`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
