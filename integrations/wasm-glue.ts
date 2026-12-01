import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { AstroIntegration } from 'astro';

/**
 * The physics engine's wasm, linked without spelling its exports out twice (plan B1, 2026-12-01).
 *
 * wasm-bindgen's "bundler" output (`@dimforge/rapier3d/rapier_wasm3d.js`) starts:
 *
 *   import * as wasm from "./rapier_wasm3d_bg.wasm";
 *   import { __wbg_set_wasm } from "./rapier_wasm3d_bg.js";
 *   __wbg_set_wasm(wasm);
 *
 * Vite turns the `.wasm` import into a module that instantiates it and exports each of its 902 exports by name
 * (`export const { a, b, … } = instance.exports`); because the namespace is then handed over as a value, the bundler
 * builds it again as an object with all 902 names (`{ a: () => a, … }`). Both lists ship: about 72,000 characters,
 * 12,988 B on the wire (measured 2026-12-01), to rebuild the object the instance already has. Here, in a build, those lines become
 *
 *   import __initWasm from "\0vite/wasm-helper.js";            (Vite's own helper: the same fetch, the same instantiate)
 *   import __wasmUrl from "./rapier_wasm3d_bg.wasm?url";       (the same asset, the same URL)
 *   import { __wbg_set_wasm, <its 29 imports> } from "./rapier_wasm3d_bg.js";
 *   __wbg_set_wasm((await __initWasm({ "./rapier_wasm3d_bg.js": { <its 29 imports> } }, __wasmUrl)).exports);
 *
 * which is what Vite's module did, in the same order (the glue module evaluated first, then the wasm fetched and
 * instantiated with the same import object, then handed over). What is handed over is the instance's own exports
 * object instead of a copy of it, and it is the same thing in every way the glue can see, with one exception the code
 * refuses rather than repairs: a global export. The wasm exports two (`__abort_handler`, `__instance_terminated`);
 * Vite's copy unwraps them to numbers, the instance's own object holds `WebAssembly.Global`s. The glue (`_bg.js`)
 * of rapier 0.21.0 names neither, so nothing can tell; if a later glue names one, this leaves it to Vite.
 *
 * Left to Vite as before (the saving stops and the budget's row says so): any other shape of glue; the namespace
 * (`wasm`) used again after those lines (newer wasm-bindgen output calls `wasm.__wbindgen_start()` there); an
 * import from another module, a global import, or a name the glue cannot import; a global export the glue names.
 *
 * After any upgrade of Vite, Astro or the physics engine, run the stage page's browser tests on a build
 * (`tests/browser/home.spec.ts` and `smoke.spec.ts`). A renamed helper fails the build loudly (tried); a helper
 * that RETURNS something else (today `(imports, url) => instance`) builds cleanly and only a page that loads the
 * engine shows it. `tests/unit/wasm-glue.test.ts` holds the shapes above against the engine's own glue.
 */
const GLUE = /^import \* as (\w+) from "(\.\/[\w-]+_bg\.wasm)";\s*\nimport \{ __wbg_set_wasm \} from "(\.\/[\w-]+_bg\.js)";\s*\n\s*__wbg_set_wasm\(\1\);\s*\n/m;
const WASM_HELPER = '\0vite/wasm-helper.js';

/**
 * The replacement for the glue's first lines, or null (left to Vite) when it would not be the same engine started
 * the same way: see the header. `glueSource` is the `_bg.js` file's text (read beside `id` when not given).
 */
export async function linkedGlue(code: string, id: string, glueSource?: string): Promise<string | null> {
  const m = GLUE.exec(code);
  if (!m) return null;
  const [all, ns, wasmSpec, glueSpec] = m as unknown as [string, string, string, string];
  // the namespace still used after the lines that declare it (e.g. `wasm.__wbindgen_start();`): it would be undeclared
  if (new RegExp(`(^|[^\\w$.])${ns}(?![\\w$])`).test(code.replace(all, ''))) return null;
  const mod = await WebAssembly.compile(readFileSync(resolve(dirname(id), wasmSpec)));
  const imports = WebAssembly.Module.imports(mod);
  if (imports.some((i) => i.module !== glueSpec || i.kind !== 'function' || !/^[A-Za-z_$][\w$]*$/.test(i.name))) return null;
  // a global export the glue names would reach it as a WebAssembly.Global, where Vite's copy gave a number
  const bg = glueSource ?? readFileSync(resolve(dirname(id), glueSpec), 'utf8');
  const globals = WebAssembly.Module.exports(mod).filter((e) => e.kind === 'global').map((e) => e.name);
  if (globals.some((g) => new RegExp(`(^|[^\\w$])${g.replace(/\$/g, '\\$')}(?![\\w$])`).test(bg))) return null;
  const names = imports.map((i) => i.name);
  const local = names.map((n, k) => `${n} as __wasmImport${k}`);
  const object = names.map((n, k) => `${JSON.stringify(n)}: __wasmImport${k}`);
  const lines = [
    `import __initWasm from ${JSON.stringify(WASM_HELPER)};`,
    `import __wasmUrl from ${JSON.stringify(`${wasmSpec}?url`)};`,
    `import { __wbg_set_wasm${local.map((l) => `, ${l}`).join('')} } from ${JSON.stringify(glueSpec)};`,
    `__wbg_set_wasm((await __initWasm({ ${JSON.stringify(glueSpec)}: { ${object.join(', ')} } }, __wasmUrl)).exports);`,
    '',
  ];
  return code.replace(all, lines.join('\n'));
}

export default function wasmGlue(): AstroIntegration {
  return {
    name: 'workshop:wasm-glue',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'workshop:wasm-glue',
                apply: 'build',
                // the browser's build only (the server's build never loads the engine; its helper reads files)
                applyToEnvironment: (env: { config: { consumer: string } }) => env.config.consumer === 'client',
                enforce: 'pre',
                async transform(code: string, id: string) {
                  if (!/\/node_modules\/@dimforge\/rapier3d\/rapier_wasm3d\.js$/.test(id)) return null;
                  const out = await linkedGlue(code, id);
                  return out === null ? null : { code: out, map: null };
                },
              },
            ],
          },
        });
      },
    },
  };
}
