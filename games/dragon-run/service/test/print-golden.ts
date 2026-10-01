// games/dragon-run/service/test/print-golden.ts — `pnpm golden`.
//
// Today: computes both hashes now and prints them beside `golden.json`'s, with
// the runtime. Later: the same; it is what phase 2's agents run to see whether
// a change moved the machine.
//
// IT NEVER WRITES `golden.json`. There is deliberately no `--update`. A golden
// that a command can rewrite is a golden that gets rewritten whenever it is
// inconvenient, and then it records nothing. When a hash moves ON PURPOSE, a
// person pastes the new value into the file by hand and the diff shows it —
// the same rule as `ARCHITECTURE.md`: the change is the record.
//
// Its own file rather than a flag on the test because the test's job is to
// pass or fail, and this one's is to show the numbers when it does not.

import { GAME_ID, readGolden, runGolden } from './golden.ts';

const recorded = readGolden();
const now = runGolden(recorded.seed, recorded.spins);

const mark = (a: string, b: string): string => (a === b ? 'same' : 'MOVED');

console.log(`golden · ${GAME_ID} · seed ${recorded.seed} · ${recorded.spins.toLocaleString('en-US')} spins`);
console.log(`  spin hash   recorded ${recorded.spinHash}`);
console.log(`              now      ${now.spinHash}   ${mark(recorded.spinHash, now.spinHash)}`);
console.log(`  maths hash  recorded ${recorded.mathsHash}`);
console.log(`              now      ${now.mathsHash}   ${mark(recorded.mathsHash, now.mathsHash)}`);
console.log(`  ${now.ms.toFixed(0)} ms for the spins · node ${process.version} · ${process.platform}-${process.arch}`);
