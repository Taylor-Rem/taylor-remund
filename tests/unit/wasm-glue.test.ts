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

  it('(review 8, G1) leaves it to Vite when the namespace is used after it is handed over (newer wasm-bindgen: `wasm.__wbindgen_start()`)', async () => {
    const newer = glue.replace('__wbg_set_wasm(wasm);\n', '__wbg_set_wasm(wasm);\nwasm.__wbindgen_start();\n');
    expect(newer).not.toBe(glue);
    expect(await linkedGlue(newer, id)).toBeNull();
    // and anywhere later in the file, not only on the next line
    expect(await linkedGlue(`${glue}\nexport const raw = wasm;\n`, id)).toBeNull();
    // a word that only contains the name, or a property of that name, is not a use of it (anything else that
    // looks like one is: the check errs towards leaving it to Vite)
    expect(await linkedGlue(`${glue}\nexport const rapier_wasm = 1, x = globalThis.wasm;\n`, id)).not.toBeNull();
  });

  it('(review 8, G2) leaves it to Vite when the glue names one of the wasm’s global exports (a WebAssembly.Global here, a number from Vite)', async () => {
    const bg = readFileSync(fileURLToPath(new URL('../../node_modules/@dimforge/rapier3d/rapier_wasm3d_bg.js', import.meta.url)), 'utf8');
    // the engine's glue today names neither of the two
    expect(await linkedGlue(glue, id, bg)).not.toBeNull();
    expect(await linkedGlue(glue, id, `${bg}\nexport function aborted() { return wasm.__abort_handler; }\n`)).toBeNull();
    expect(await linkedGlue(glue, id, `${bg}\nexport const t = () => wasm.__instance_terminated;\n`)).toBeNull();
  });
});
