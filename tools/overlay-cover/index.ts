// tools/overlay-cover/index.ts — `pnpm covers`: THE STANDING RULE, CHECKED BEFORE
// ANYTHING IS BUILT. Step 50.
//
// Today: reads every client source file git tracks or would track and fails
// (exit 1, naming file and line) where anything but `client/src/ui/cover.ts`
// gives an element `data-overlay` — `.dataset.overlay =`, or `setAttribute(
// 'data-overlay', …)`. An overlay is, by the project's definition, an element with
// that attribute, and `createCover` is the only maker of one, so an overlay built
// elsewhere is an overlay WITHOUT the shared dark cover. Run by `pnpm lint`, after
// `pnpm chars`. Later: unchanged; the runtime half (`watchCovers`) catches a
// stage-covering element that does not use the attribute at all.
//
// WHY A TOOL and not an eslint rule: the repository's lint is a flat config with
// no custom rules, and a ten-line scan reads the rule the way a person states
// it. `pnpm chars` (step 31) is the precedent.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = join(import.meta.dirname, '..', '..');
const ALLOWED = 'client/src/ui/cover.ts';
const PATTERN = /\.dataset\.overlay\s*=|setAttribute\(\s*['"]data-overlay['"]/;

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'client/src'], { cwd: REPO, encoding: 'utf8' })
  .split('\0')
  .filter((f) => /\.(ts|tsx|js)$/.test(f));

const found: string[] = [];
for (const file of files) {
  if (file === ALLOWED) continue;
  let text: string;
  try {
    text = readFileSync(join(REPO, file), 'utf8');
  } catch {
    continue;
  }
  text.split('\n').forEach((line, i) => {
    if (PATTERN.test(line) && !line.trimStart().startsWith('//')) found.push(`  ${file}:${String(i + 1)}  ${line.trim()}`);
  });
}

if (found.length === 0) {
  console.log(`overlay-cover · ${String(files.length)} client source files read · every overlay is made by ${ALLOWED} (the shared dark cover)`);
  process.exit(0);
}
console.log(
  `overlay-cover · ${String(found.length)} overlay(s) made WITHOUT the shared dark cover:\n` +
    found.join('\n') +
    `\n  The standing rule (ARCHITECTURE §6, step 50): every popup sits on the shared dark cover. Build its root with createCover() from ${ALLOWED}.`,
);
process.exit(1);
