// The world's sound measured in a browser (plan WD4 acceptance 5): opens the sound page's ?measure=1 (six states, ten
// seconds each, rendered offline through the real Web Audio graph and measured there with the bench's meter), checks
// the numbers against the plan's lines, and writes a picture of each state's waveform and spectrogram, the whole sheet,
// and the numbers as JSON. Sound needs no GPU: headless system Chrome.
//
//   /home/tweenson/taylorremund.com/shots/p2/lead/browser-run.sh \
//     node tests/unit/world/sound/spectrograms.ts http://100.124.43.125:4394/dev/world-sound/?measure=1 shots/wd/sound
//
// Exits 1 if a state breaks a line: a peak above -12 dBFS, a loudest 100 ms above the bench's reference minus 6
// (-36), DC above 1e-3, or more than 1 % of the energy above 8 kHz.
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
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true, null, { timeout: 180_000 });
  const numbers = await page.evaluate(() => (window as unknown as { __measure: StateNumbers[] }).__measure);
  writeFileSync(join(out, 'levels.json'), JSON.stringify(numbers, null, 2));
  await page.screenshot({ path: join(out, 'sheet.png'), fullPage: true });
  for (const n of numbers) {
    await page.locator(`.m-cell[data-id="${n.id}"]`).screenshot({ path: join(out, `${n.id}.png`) });
  }
  console.log('state                 peak   loud   quarters                      DC        >8k%   median');
  for (const n of numbers) {
    const bad: string[] = [];
    if (n.peak > -12) bad.push('peak');
    if (n.loudness > -36) bad.push('loudness');
    if (Math.abs(n.dc) > 1e-3) bad.push('dc');
    if (n.above8k > 1) bad.push('hiss');
    if (bad.length) failed = true;
    console.log(
      `${n.id.padEnd(20)} ${n.peak.toFixed(1).padStart(6)} ${n.loudness.toFixed(1).padStart(6)}   ${n.quarters.map((q) => q.toFixed(1).padStart(6)).join(' ')}   ${n.dc.toExponential(1).padStart(8)} ${n.above8k.toFixed(3).padStart(7)} ${Math.round(n.median).toString().padStart(6)}${bad.length ? '   FAIL ' + bad.join(', ') : ''}`,
    );
  }
  console.log(`pictures in ${out}/`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
