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
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

import { codePointName, controlCharactersIn } from '../../packages/contracts/src/index.ts';

const REPO = join(import.meta.dirname, '..', '..');
/** Files that are pictures or fonts, not text. Everything else tracked is read. */
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.pdf']);
/** TAB, LF, CR — what every text file legitimately holds. */
const ALLOWED = [0x09, 0x0a, 0x0d];

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: REPO, encoding: 'utf8' })
  .split('\0')
  .filter((f) => f !== '' && !BINARY.has(extname(f).toLowerCase()));

let read = 0;
const found: string[] = [];
for (const file of files) {
  let text: string;
  try {
    text = readFileSync(join(REPO, file), 'utf8');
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
  console.log(`control-chars · ${String(read)} tracked text files read · no character nobody can see (TAB, LF and CR allowed)`);
  process.exit(0);
}
console.log(
  `control-chars · ${String(found.length)} character(s) nobody can see, in ${String(read)} tracked text files:\n` +
    found.join('\n') +
    '\n  Step 14 found two raw NUL bytes in spinProxy.ts exactly like this: valid code, invisible to every review.\n' +
    '  Write the escape sequence (\\u0000) instead of the character, or delete it.',
);
process.exit(1);
