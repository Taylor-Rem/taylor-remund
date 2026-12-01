import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { linkedGlue } from '../../integrations/wasm-glue.ts';

// Plan B1: the physics engine's wasm linked without a second list of its exports (integrations/wasm-glue.ts).
const id = fileURLToPath(new URL('../../node_modules/@dimforge/rapier3d/rapier_wasm3d.js', import.meta.url));
const glue = readFileSync(id, 'utf8');

describe('wasm glue', () => {
  it('rewrites only the first lines of the engine’s glue: the helper, the URL, its imports by name, the instance’s own exports handed over', async () => {
    const wasm = await WebAssembly.compile(readFileSync(fileURLToPath(new URL('../../node_modules/@dimforge/rapier3d/rapier_wasm3d_bg.wasm', import.meta.url))));
    const imports = WebAssembly.Module.imports(wasm);
    const out = await linkedGlue(glue, id);
    expect(out).not.toBeNull();
    expect(out).not.toMatch(/import \* as wasm/);
    expect(out).toContain('import __initWasm from "\\u0000vite/wasm-helper.js";');
    expect(out).toContain('import __wasmUrl from "./rapier_wasm3d_bg.wasm?url";');
    expect(out).toMatch(/__wbg_set_wasm\(\(await __initWasm\(\{ "\.\/rapier_wasm3d_bg\.js": \{ .* \} \}, __wasmUrl\)\)\.exports\);/);
    // every import of the wasm, and nothing else, in the import object
    for (const i of imports) expect(out).toContain(`"${i.name}": __wasmImport`);
    expect(out!.match(/: __wasmImport\d+/g)).toHaveLength(imports.length);
    // the rest of the glue (its export list) is untouched
    expect(out!.slice(out!.indexOf('export {'))).toBe(glue.slice(glue.indexOf('export {')));
  });

  it('leaves any other shape of glue to Vite', async () => {
    expect(await linkedGlue(glue.replace('__wbg_set_wasm(wasm);', 'wasm.__wbindgen_start(); __wbg_set_wasm(wasm);'), id)).toBeNull();
    expect(await linkedGlue('export const x = 1;\n', id)).toBeNull();
  });
});
