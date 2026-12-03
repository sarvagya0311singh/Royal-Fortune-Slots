// tools/control-chars/index.ts — DEBT 16's TOOL: no tracked text file may hold a
// character nobody can see. Step 31.
//
// Today: `pnpm chars` lists every text file git tracks or would track (untracked
// files not ignored are included, so a new file is checked before its commit) and runs the SAME guard
// the player's name goes through (`controlCharactersIn`, in @rfs/contracts) over
// each, allowing only TAB, LF and CR. It names every file, line, column and code
// point it finds and exits 1; otherwise it says how many files it read and exits
// 0. Later: unchanged — a pre-commit hook or a CI step could run it; neither
// exists (debt 8's family: tools are not wired into the build).
//
// STEP 60 (debt 136) — TEXT TYPES ARE ALWAYS READ; ANY OTHER FILE IS READ ONLY
// IF IT IS NOT BINARY (the owner's ruling, 2026-12-03). Until then every file
// outside a short list of picture and font extensions was read whole as text,
// so an untracked 20 MB zip ran through the line-counting loop below for
// minutes. Now:
//   - a file whose extension is in TEXT (below) is ALWAYS read, whatever its
//     bytes, and a NUL in it FAILS like any other forbidden character — step
//     14's two NULs were in a `.ts`, and that is what this tool is for;
//   - any other file is read only after its first 8,000 bytes show no NUL
//     (git's own test for binary); with a NUL it is BINARY, skipped, and
//     counted in the last line. That covers the pictures and fonts the old
//     extension list skipped, and anything nobody listed.
//
// WHY IT EXISTS. Step 14 wrote two raw NUL bytes into `spinProxy.ts` where an
// escape sequence was meant — valid TypeScript, identical behaviour, invisible
// to the code, the diff, the typecheck and the lint, and found only by reading
// the file's bytes. Debt 16 has asked for this check ever since. Step 31 gave
// the guard its first INPUT caller (the name); this is the caller the debt
// originally described.
//
// WHY IT IMPORTS THE CONTRACT'S SOURCE BY PATH. `tools/` scripts are not
// workspace packages (debt 8), so `@rfs/contracts` does not resolve here;
// `--experimental-strip-types` runs the .ts file directly, the way
// `math:validate` runs. One guard function, two callers, no copy.
import { execFileSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { extname, join } from 'node:path';

import { codePointName, controlCharactersIn } from '../../packages/contracts/src/index.ts';

const REPO = join(import.meta.dirname, '..', '..');
/**
 * THE TEXT TYPES — always read, whatever their bytes. TAKEN FROM THE REPOSITORY,
 * not from memory: `git ls-files --eol` on `f067317` (2026-12-03, step 60) put
 * every tracked file of exactly these extensions in its index as TEXT (`i/lf`),
 * and every tracked picture and font (.png .jpg .ttf .woff2) as `-text`; no
 * extension was both. A new text type is added here when the repository first
 * tracks one. (The four tracked files with no extension — Dockerfile, Notes,
 * .gitignore, .dockerignore — are not a type; they get the NUL test, have no
 * NUL, and are read.)
 */
const TEXT = new Set(['.conf', '.env', '.fnt', '.html', '.js', '.json', '.md', '.mjs', '.py', '.sql', '.ts', '.txt', '.yaml']);
/** git's own rule (`buffer_is_binary`): a NUL in the first 8,000 bytes means binary. */
const SNIFF_BYTES = 8000;
/** TAB, LF, CR — what every text file legitimately holds. */
const ALLOWED = [0x09, 0x0a, 0x0d];

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: REPO, encoding: 'utf8' })
  .split('\0')
  .filter((f) => f !== '');

/** Does the file's start hold a NUL? Reads at most SNIFF_BYTES, never the whole file. */
function looksBinary(path: string): boolean {
  const fd = openSync(path, 'r');
  try {
    const head = Buffer.alloc(SNIFF_BYTES);
    const length = readSync(fd, head, 0, SNIFF_BYTES, 0);
    return head.subarray(0, length).includes(0);
  } finally {
    closeSync(fd);
  }
}

let read = 0;
let skipped = 0;
const found: string[] = [];
for (const file of files) {
  const path = join(REPO, file);
  let text: string;
  try {
    if (!TEXT.has(extname(file).toLowerCase()) && looksBinary(path)) {
      skipped += 1;
      continue;
    }
    text = readFileSync(path, 'utf8');
  } catch {
    continue; // deleted in the working tree but still tracked: nothing to read
  }
  read += 1;
  for (const hit of controlCharactersIn(text, ALLOWED)) {
    const before = text.slice(0, hit.index);
    const line = before.split('\n').length;
    const column = hit.index - before.lastIndexOf('\n');
    found.push(`  ${file}:${String(line)}:${String(column)}  ${codePointName(hit.codePoint)}`);
  }
}

if (found.length === 0) {
  console.log(`control-chars · ${String(read)} tracked text files read · skipped ${String(skipped)} binary files · no character nobody can see (TAB, LF and CR allowed)`);
  process.exit(0);
}
console.log(
  `control-chars · ${String(found.length)} character(s) nobody can see, in ${String(read)} tracked text files (skipped ${String(skipped)} binary files):\n` +
    found.join('\n') +
    '\n  Step 14 found two raw NUL bytes in spinProxy.ts exactly like this: valid code, invisible to every review.\n' +
    '  Write the escape sequence (\\u0000) instead of the character, or delete it.',
);
process.exit(1);
