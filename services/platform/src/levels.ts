// services/platform/src/levels.ts — §9.7's level table, READ ONCE AT LOAD, and
// the one rule that turns a bet into XP.
//
// Today: reads `config/levels.json`, refuses to start if any number in it is
// not exact (§9.7's ceiling discipline), and exports three pure functions —
// `xpFor` (a spin's XP: its total bet, one for one), `award` (where a player
// stands after some XP) and `progressFor` (the three numbers §9.7's model
// holds). Later: unchanged in shape when the owner tunes the table; a second
// slot uses the same table, because a player has one level across every slot.
//
// WHY ITS OWN FILE, and not inside `spinProxy.ts` or storage. Storage is told
// how to move a player's standing by a function it is handed (`advance`), the
// way it is handed `result` to build the payload — it learns no XP rule, as it
// learns no payload shape. The spin proxy decides WHAT happens to a round; the
// table and the arithmetic over it are a separate fact with a second reader
// (`answers.ts`, which reports a player's progress when a session opens). Two
// readers of one table is the reason a module exists.
//
// WHY THE PLATFORM AND NOT THE SLOT SERVICE (step 30's report (b)). The slot
// service is stateless and touches no player data (§5.2): it does not know who
// is spinning, let alone their level. The platform already injects the one
// field the maths cannot know (`balance`, `configProxy.ts`), and a level is the
// same kind of fact — the PLAYER's. So the platform computes `xpGained` and the
// `levelUp`, inside the round's settlement (ruling 2).
//
// IT READS A FILE; IT DOES NOT IMPORT ONE — the slot service's `math.ts`
// reasoning: `readFileSync` at module scope says exactly what it does, and a
// change takes a restart, which is what "read at load" means.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { PlayerProgress } from '@rfs/contracts';

/** `services/platform/config/levels.json`, from `dist/levels.js` or `src/levels.ts` alike. */
export const LEVELS_FILE = fileURLToPath(new URL('../config/levels.json', import.meta.url));

/** What a player row holds: the level, and the XP into it. §9.7's model minus the table's number. */
export interface Standing {
  readonly level: number;
  readonly xp: number;
}

/** A new player: level 1, nothing earned. */
export const NEW_PLAYER: Standing = Object.freeze({ level: 1, xp: 0 });

/** One row of the table, as authored. `null` is the top: there is no next level. */
interface Row {
  readonly level: number;
  readonly xpToNext: number | null;
}

const n = (v: number): string => v.toLocaleString('en-US');

/**
 * Read and check the table. Every failure THROWS, and a throw at module load is
 * the platform refusing to start — §9.3's posture, applied to §9.7's integer.
 */
function load(): { readonly rows: readonly Row[]; readonly total: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(LEVELS_FILE, 'utf8'));
  } catch (error) {
    throw new Error(
      `platform: cannot read the level table at ${LEVELS_FILE}\n` +
        '  §9.7 puts it in the platform, because a player has one level across every slot.\n' +
        `  Without it no spin can award XP. (${String(error)})`,
    );
  }
  const raw = (parsed as { levels?: unknown }).levels;
  if (!Array.isArray(raw) || raw.length < 1) {
    throw new Error(`platform: ${LEVELS_FILE} has no "levels" array. §9.7: { "levels": [ { "level": 1, "xpToNext": 500 }, … ] }.`);
  }

  const rows: Row[] = [];
  raw.forEach((entry: unknown, i: number) => {
    const { level, xpToNext } = (entry ?? {}) as { level?: unknown; xpToNext?: unknown };
    if (level !== i + 1) {
      throw new Error(
        `platform: level table entry ${String(i)} is level ${JSON.stringify(level)}; it must be ${String(i + 1)}.\n` +
          '  The table is read by position: entry 0 is level 1, and each entry is the next level.\n' +
          '  A gap or a repeat would be a level nobody can say the cost of.',
      );
    }
    const last = i === raw.length - 1;
    if (last ? xpToNext !== null : !(typeof xpToNext === 'number' && Number.isInteger(xpToNext) && xpToNext > 0)) {
      throw new Error(
        `platform: level ${String(level)}'s xpToNext is ${JSON.stringify(xpToNext)}.\n` +
          (last
            ? '  The LAST level is the top of the table: its xpToNext must be null — there is no next level.\n'
            : '  Every level below the top costs a positive whole number of XP to leave; only the last is null.\n'),
      );
    }
    rows.push({ level: i + 1, xpToNext: xpToNext as number | null });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // §9.7's CEILING — ASSERTED AT LOAD, FROM THE DATA (step 30's ruling 5).
  //
  // Every number the award arithmetic touches is one of these entries or a
  // spin's `xpGained` (a safe integer, checked by the spin proxy), and `award`
  // only ever SUBTRACTS inside one level — so if every entry is exact, every
  // intermediate is exact. The SUM is the most XP this table can describe (the
  // top of the range, which §9.7 says to assert rather than discover); a later
  // "1,320 / 2,000 XP" readout, a lifetime total, or a backfill from the ledger
  // would all live under it. Both are checked; either failing refuses to start.
  // ───────────────────────────────────────────────────────────────────────────
  let total = 0;
  for (const row of rows) {
    if (row.xpToNext === null) continue;
    // `<`, NOT `Number.isSafeInteger` (which is `≤`): §9.3's own reading, as
    // step 22 ruled for the money ceiling — "§9.3 says `<` … this one is the
    // document's". At exactly MAX_SAFE_INTEGER the two disagree.
    if (!(row.xpToNext < Number.MAX_SAFE_INTEGER)) {
      throw new Error(
        `platform: §9.7's CEILING ASSERTION FAILED — level ${String(row.level)} costs ${n(row.xpToNext)} XP,\n` +
          `  which is not below Number.MAX_SAFE_INTEGER = ${n(Number.MAX_SAFE_INTEGER)}.\n` +
          '  §9.1: integers are exact only below that bound. Past it, a player\'s XP can be wrong by one\n' +
          '  with nothing thrown. So the platform refuses to start rather than award one. Lower it.',
      );
    }
    total += row.xpToNext;
    if (!(total < Number.MAX_SAFE_INTEGER)) {
      throw new Error(
        `platform: §9.7's CEILING ASSERTION FAILED — the table's levels 1 to ${String(row.level + 1)} add up to ${n(total)} XP,\n` +
          `  which is not below Number.MAX_SAFE_INTEGER = ${n(Number.MAX_SAFE_INTEGER)}.\n` +
          '  The sum is the most XP this table can describe. Past that bound XP stops being exact, and\n' +
          '  §9.7 says to assert it at load rather than discover it at the top of the range. Lower the\n' +
          '  top levels, or end the table sooner.',
      );
    }
  }
  return { rows, total };
}

const TABLE = load();

/** The top of the table: the last level. */
export const MAX_LEVEL: number = TABLE.rows.length;

/** One line for the boot log: what was loaded, and the ceiling it passed. */
export const LEVELS_SUMMARY =
  `levels: ${String(MAX_LEVEL)} (config/levels.json) · level 1→2 costs ${n(TABLE.rows[0].xpToNext ?? 0)} XP · ` +
  `the top is level ${String(MAX_LEVEL)} at ${n(TABLE.total)} XP · §9.7 ceiling: every value and their sum < ${n(Number.MAX_SAFE_INTEGER)}`;

/** What it costs to leave `level`; `null` at the top — or above it (a shortened table). */
function costToLeave(level: number): number | null {
  if (level >= MAX_LEVEL) return null;
  return TABLE.rows[level - 1].xpToNext;
}

/**
 * THE RULE: a spin's XP is its total bet, one for one. The owner's answer at
 * step 30 — "a 2,000 bet earns 2,000 XP". One function so the rule has one
 * home; a later curve (§9.7: "some function of totalBet") is an edit here.
 */
export function xpFor(totalBet: number): number {
  return totalBet;
}

/**
 * Where a player stands after `gained` XP. PURE — storage calls it inside the
 * settlement's transaction, on the row it has just locked (ruling 2).
 *
 * **IT ONLY SUBTRACTS**, so no intermediate exceeds `max(gained, xpToNext)`:
 * the room left in this level is taken, the level goes up, and what is left
 * carries into the next — as many levels as one spin's XP crosses. At the top,
 * whatever is left is earned into nothing and `xp` is `0` (ruling 5).
 *
 * A stored `xp` at or above its level's cost (the table LOWERED by an edit)
 * heals on the next award: the room is `≤ 0`, so the level goes up.
 */
export function award(before: Standing, gained: number): Standing {
  let level = before.level;
  let xp = before.xp;
  let left = gained;
  for (;;) {
    const cost = costToLeave(level);
    if (cost === null) return { level, xp: 0 };
    const room = cost - xp;
    if (left < room) return { level, xp: xp + left };
    left -= Math.max(room, 0);
    level += 1;
    xp = 0;
  }
}

/** §9.7's three numbers for a standing — the payload's `progress`. */
export function progressFor(standing: Standing): PlayerProgress {
  const cost = costToLeave(standing.level);
  return cost === null
    ? { level: standing.level, xp: 0, xpToNext: null }
    : { level: standing.level, xp: standing.xp, xpToNext: cost };
}
