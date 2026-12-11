// tools/team-gate/coverage.ts — `pnpm ownership`: EVERY FILE HAS EXACTLY ONE OWNER. Step 74.
//
// Today: reads `docs/team/ownership.json` and FAILS (exit 1), naming each fault, if
//   1. two different owners have patterns that COULD match the same path — decided
//      from the patterns alone, so an overlap is caught before any file lands in it;
//   2. any file git tracks or would track (untracked but not ignored) matches NO
//      owner's pattern, or more than one.
// Run by `pnpm lint`, after `pnpm covers`, so a new folder nobody owns fails the
// quickest whole-repository check before anything is built.
// Later: unchanged; a new top-level folder, a new tool or a new game file kind is
// added to the map by the lead, which is the point — nothing is owned by default.
//
// WHY BESIDE THE GATE and not inside it: the gate asks "did THIS change stay in
// bounds"; this asks "is the map itself whole". A map with a hole would let the
// gate pass a path for the wrong reason, so the map is checked on every lint.
import { MAP_PATH, gitPaths, loadMap, ownersOf, patternsOverlap, type OwnershipMap } from './ownership.ts';

let map: OwnershipMap;
try {
  map = loadMap();
} catch (e) {
  console.log(`ownership · ${(e as Error).message}`);
  process.exit(1);
}

const faults: string[] = [];

// 1. Overlaps between owners, from the patterns.
const entries = [...map].flatMap(([owner, patterns]) => patterns.map((pattern) => ({ owner, pattern })));
for (let i = 0; i < entries.length; i++) {
  for (let j = i + 1; j < entries.length; j++) {
    const a = entries[i];
    const b = entries[j];
    if (a.owner !== b.owner && patternsOverlap(a.pattern, b.pattern)) {
      faults.push(`  OVERLAP   ${a.pattern} (${a.owner})  ×  ${b.pattern} (${b.owner}) — one path could have two owners`);
    }
  }
}

// 2. Every file git tracks or would track.
const files = gitPaths(['ls-files', '--cached', '--others', '--exclude-standard']);
for (const file of files) {
  const owners = ownersOf(map, file);
  if (owners.length === 0) faults.push(`  UNOWNED   ${file}`);
  else if (owners.length > 1) faults.push(`  OVERLAP   ${file} — owned by ${owners.join(', ')}`);
}

const patternCount = entries.length;
if (faults.length === 0) {
  console.log(
    `ownership · ${String(files.length)} files, ${String(map.size)} owners, ${String(patternCount)} patterns · every file has exactly one owner, no two owners overlap`,
  );
  process.exit(0);
}
console.log(`ownership · ${String(faults.length)} fault(s) in ${MAP_PATH}:\n${faults.join('\n')}`);
console.log(`  Every path has exactly ONE owner (step 74, T2). Add the missing path to its owner, or narrow the overlapping pattern.`);
process.exit(1);
