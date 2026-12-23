import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { devPagePattern, devPagesEnabled, missingFiles } from '../../integrations/dev-pages.ts';

describe('dev pages', () => {
  it('are on in astro dev, off in a build unless WORKSHOP_DEV_PAGES=1', () => {
    expect(devPagesEnabled('dev', {})).toBe(true);
    expect(devPagesEnabled('build', {})).toBe(false);
    expect(devPagesEnabled('build', { WORKSHOP_DEV_PAGES: '0' })).toBe(false);
    expect(devPagesEnabled('build', { WORKSHOP_DEV_PAGES: '1' })).toBe(true);
  });

  it('map files to /dev/ routes', () => {
    expect(devPagePattern('index.astro')).toBe('/dev');
    expect(devPagePattern('kit.astro')).toBe('/dev/kit');
    expect(devPagePattern('kit/index.astro')).toBe('/dev/kit');
    expect(devPagePattern('kit/crate.astro')).toBe('/dev/kit/crate');
    expect(devPagePattern('reindex.astro')).toBe('/dev/reindex');
  });

  it('name the films and pictures a page asks for that are not in this checkout', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dev-pages-'));
    try {
      writeFileSync(join(dir, 'here.jpg'), '');
      const page = join(dir, 'film.astro');
      writeFileSync(page, "---\nimport a from './here.jpg?url';\nimport b from './film.mp4?url';\nimport c from './notes.html?raw';\nimport d from './code.ts';\n---\n");
      expect(missingFiles(page)).toEqual(['./film.mp4', './notes.html']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
