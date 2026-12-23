// client/test/viteEnv.mjs — gives the client's source an `import.meta.env` in Node. Step 104
// (debt 127).
//
// Today: a load hook. Vite writes `import.meta.env` into the source it serves and Node has no
// such thing, so a file that reads `import.meta.env.DEV` threw the moment a test imported it.
// This replaces those words, in memory, with what a PRODUCTION build has: DEV false. The tests
// therefore run the code that ships, with the development logging off. Later: unchanged.
//
// WHY ITS OWN FILE beside extensionless.mjs: that one finds files, this one changes what is
// read. WHY NOT A TEST RUNNER: a runner is a dependency for one constant (step 59's choice).
import { registerHooks } from 'node:module';

registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (!/\/client\/src\/.*\.ts$/.test(url) || loaded.source === undefined || loaded.source === null) return loaded;
    const source = String(loaded.source);
    return source.includes('import.meta.env') ? { ...loaded, source: source.replaceAll('import.meta.env', '({ DEV: false })') } : loaded;
  },
});
