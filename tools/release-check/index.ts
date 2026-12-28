// tools/release-check/index.ts — `pnpm release:check <game>`: MAY THIS GAME'S ART GO LIVE?
//
// Today: prints every stand-in and placeholder in the game's pack (`pack.ts`) and exits
// 1 if there is one. Later: other checks that belong to a release and not to every day.
//
// WHY A COMMAND OF ITS OWN, not part of `pnpm lint`: Viking Raid is BUILT on stand-in
// art on purpose (the owner, 2026-12-22). Only its release waits for its own.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { packProblems } from './pack.ts';

const GAMES = resolve(import.meta.dirname, '..', '..', 'games');
const game = process.argv[2];
if (game === undefined || !existsSync(join(GAMES, game))) {
  console.error(`usage: pnpm release:check <game>   — one of: ${readdirSync(GAMES).join(' · ')}`);
  process.exit(2);
}

// STEP 107: what this game must have before it goes live, over and above what its pack lists.
const required = JSON.parse(readFileSync(join(import.meta.dirname, 'required.json'), 'utf8')) as Record<string, Record<string, string> | undefined>;
const { pictures, problems } = packProblems(GAMES, game, required[game] ?? {});
if (problems.length === 0) {
  console.log(`release-check · ${game} · ${String(pictures)} pictures · none is a stand-in or a placeholder${required[game] === undefined ? '' : ` · has the required ${Object.keys(required[game]).join(', ')}`} · PASS`);
  process.exit(0);
}
/** The same fault on many pictures is said once, with the pictures it is on. */
const byWhat = new Map<string, string[]>();
for (const line of problems) {
  const at = line.indexOf(': ');
  const what = line.slice(at + 2);
  byWhat.set(what, [...(byWhat.get(what) ?? []), line.slice(0, at)]);
}
const missing = problems.filter((p) => p.includes(': missing, ')).length;
const ids = new Set(problems.filter((p) => !p.includes(': missing, ')).map((p) => p.slice(0, p.indexOf(': '))).filter((id) => id !== 'the manifest'));
console.error(`release-check · ${game} · FAIL · ${String(ids.size)} of ${String(pictures)} pictures may not go live${missing > 0 ? `, and ${String(missing)} is not there at all` : ''}:\n`);
for (const [what, on] of byWhat) console.error(`  ${what}\n      ${on.length > 6 ? `${on.slice(0, 6).join(', ')} and ${String(on.length - 6)} more` : on.join(', ')}`);
console.error(`\n${game} must not be released until its own final art is in.`);
process.exit(1);
