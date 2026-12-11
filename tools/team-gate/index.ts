// tools/team-gate/index.ts — `pnpm gate <agent> [<base>]`: DID THIS AGENT STAY INSIDE ITS PATHS? Step 74.
//
// Today: collects every path changed since <base> — `git diff --name-only
// <base>...HEAD` (committed), plus staged, unstaged and untracked changes — and
// looks each one up in `docs/team/ownership.json`. For an AGENT it FAILS (exit 1),
// naming each file, if any changed path is not that agent's. For `lead` (the
// owner) it fails only if a changed path has NO owner, or more than one.
// Usage faults (unknown owner, bad base, no map) exit 2. <base> defaults to HEAD:
// agents do not commit (the lead commits after Lead Review), so a session's work
// is exactly the working tree's changes.
// Later: the same check the playbook's `gate.sh` makes, but as a prefix → owner
// lookup (ARCHITECTURE §3's note: `games/synth-run/` holds four owners' work, so
// "two top-level folders" cannot be the test). An RTP gate joins it only when a
// game's maths declares a target (ARCHITECTURE §15.2) — not in this step.
//
// AN AGENT IS JUDGED BY THE MAP COMMITTED AT <base>, NOT THE ONE IN THE WORKING
// TREE, so an agent cannot pass by editing the map to give itself the path (the
// edit itself is a lead-owned change and fails anyway). The lead is judged by
// the working tree's map, because the lead is the one who edits it.
import { execFileSync } from 'node:child_process';
import { MAP_PATH, REPO, gitPaths, loadMap, loadMapAt, ownersOf, type OwnershipMap } from './ownership.ts';

function usage(message: string): never {
  console.log(`team-gate · ${message}\n  usage: pnpm gate <agent> [<base>]   (base defaults to HEAD)`);
  process.exit(2);
}

const [agent, base = 'HEAD'] = process.argv.slice(2);
if (!agent) usage('name the agent to check, or "lead"');

try {
  execFileSync('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { cwd: REPO, stdio: 'ignore' });
} catch {
  usage(`"${base}" is not a commit`);
}

let map: OwnershipMap;
try {
  map = agent === 'lead' ? loadMap() : loadMapAt(base);
} catch (e) {
  usage((e as Error).message);
}
if (!map.has(agent)) usage(`"${agent}" is not an owner in ${MAP_PATH} (owners: ${[...map.keys()].join(', ')})`);

// --no-renames: a moved file is a deletion of one path and an addition of
// another, and BOTH must be the agent's.
const changed = [
  ...new Set([
    ...gitPaths(['diff', '--name-only', '--no-renames', `${base}...HEAD`]),
    ...gitPaths(['diff', '--name-only', '--no-renames', '--cached']),
    ...gitPaths(['diff', '--name-only', '--no-renames']),
    ...gitPaths(['ls-files', '--others', '--exclude-standard']),
  ]),
].sort();

const lines: string[] = [];
let failures = 0;
for (const path of changed) {
  const owners = ownersOf(map, path);
  let fault: string | null = null;
  if (owners.length === 0) fault = 'NO OWNER in the map';
  else if (owners.length > 1) fault = `MORE THAN ONE OWNER (${owners.join(', ')})`;
  else if (agent !== 'lead' && owners[0] !== agent) fault = `owned by ${owners[0]}`;
  if (fault) failures++;
  lines.push(`  ${fault ? 'FAIL' : 'ok  '}  ${path}${fault ? `  — ${fault}` : ''}`);
}

const what = agent === 'lead' ? 'lead (every changed path must have exactly one owner)' : `agent ${agent}`;
console.log(`team-gate · ${what} · base ${base} · ${String(changed.length)} changed path(s)`);
if (lines.length) console.log(lines.join('\n'));
if (failures === 0) {
  console.log(`team-gate · PASS`);
  process.exit(0);
}
console.log(
  agent === 'lead'
    ? `team-gate · FAIL: ${String(failures)} path(s) without exactly one owner. Give each an owner in ${MAP_PATH}.`
    : `team-gate · FAIL: ${String(failures)} path(s) outside ${agent}'s paths (${(map.get(agent) ?? []).join(', ')}).\n` +
        `  An agent never edits a path it does not own: undo the change and PROPOSE it in the handoff note instead.`,
);
process.exit(1);
