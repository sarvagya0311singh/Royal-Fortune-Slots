// games/viking-raid/service/test/print-golden.ts — `pnpm golden:viking`.
//
// Today: computes both hashes now and prints them beside `golden.json`'s. Later:
// the same. It NEVER WRITES golden.json: a record a command can rewrite is rewritten
// whenever it is inconvenient. A hash that moved on purpose is pasted in by hand.
//
// Its own file rather than a flag on the test: the test passes or fails, this shows
// the numbers.

import { GAME_ID, readGolden, runGolden } from './golden.ts';

const recorded = readGolden();
const now = runGolden(recorded.seed, recorded.spins);
const mark = (a: string, b: string): string => (a === b ? 'same' : 'MOVED');
const n = (value: number): string => value.toLocaleString('en-US');

console.log(`golden · ${GAME_ID} · seed ${recorded.seed} · ${n(recorded.spins)} paid spins, every feature played out`);
console.log(`  spin hash   recorded ${recorded.spinHash}`);
console.log(`              now      ${now.spinHash}   ${mark(recorded.spinHash, now.spinHash)}`);
console.log(`  maths hash  recorded ${recorded.mathsHash}`);
console.log(`              now      ${now.mathsHash}   ${mark(recorded.mathsHash, now.mathsHash)}`);
console.log(`  ${n(now.run.triggers)} triggers · ${n(now.run.retriggers)} retriggers · ${n(now.run.freeGames)} free games`);
console.log(`  ${now.ms.toFixed(0)} ms for the spins · node ${process.version} · ${process.platform}-${process.arch}`);
