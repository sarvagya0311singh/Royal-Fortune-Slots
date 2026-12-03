// client/test/extensionless.mjs — lets Node run the client's TypeScript source
// in a test. Step 59.
//
// Today: one resolve hook. The client's source imports its own files without an
// extension (`'../core/timing'`), which Vite resolves and Node does not: Node's
// ES modules need the full file name. For a RELATIVE import with no extension,
// this tries the same path plus `.ts`, then `/index.ts`; everything else goes to
// Node unchanged. Later: unchanged; it is what any client test needs.
//
// WHY A HOOK AND NOT A TEST RUNNER: the other four packages test with Node's own
// `node:test` and `--experimental-strip-types`, and this keeps the client on the
// same arrangement with no new dependency (debt 127 left a runner, which IS a
// dependency, to the owner). It is loaded by `--import` in the client's `test`
// script, before any test file. `registerHooks` runs in the same thread (Node
// 22.15+), so this file needs no second file to hold the hooks.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const relative = specifier.startsWith('./') || specifier.startsWith('../');
    if (relative && context.parentURL !== undefined && !/\.[cm]?[jt]s$/.test(specifier)) {
      for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
        const url = new URL(candidate, context.parentURL);
        if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
