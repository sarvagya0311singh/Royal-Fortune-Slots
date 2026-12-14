# Handoff — step 82 (the owner's bet-ladder reset) · mathematician · 2026-12-13

**Ticket:** Step 82, the lead's call of 2026-12-13: rewrite `games/synth-run/math/betLevels.json` with
the owner's ladder, default and gates (the owner's decision of 2026-12-13). The board's later
ladder rework is BL-1; this is not BL-1.
**Agent:** mathematician
**Ready for:** Lead Review. The validator passes. **Both golden hashes have MOVED**, as this change
had to make them do (see "The checks"), and four math-engine tests that hard-code the old ladder's
coin amounts now fail. Both files belong to other owners, so I have not touched them. The exact
fixes are below.

## What was done

- `betLevels.json` now holds the owner's exact values:
  - `betLevels`: `[100000, 200000, 300000, 500000, 750000, 1000000, 2000000, 3000000, 5000000, 10000000]`
  - `defaultLevel`: `0` (100,000)
  - `minPlayerLevels`: `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`
- `provenance` and `gateProvenance` were rewritten. The old step-29 and step-30 texts are kept
  word for word after a "SUPERSEDED" marker, and the marker says which parts no longer hold.
- No other maths file was touched. Nothing under `tools/sim/**` was touched (step 81 is under the
  owner's review). No Viking Raid maths file was created.
- **Viking Raid:** its GDD's D2 a gives it Synth Run's ladder, default and gates, so it gets this
  same ladder when VR-2 writes its `betLevels.json`. That file does not exist yet, by instruction.
  The new provenance note says so.

### Facts checked myself (not taken on trust)

- **§9.3 ceiling.** The paytable's top multiplier is 50 (PIC1, five of a kind). There are 50 paylines
  (validator L1). That gives 2,500 × the total bet.
  - At the new top bet: 2,500 × 10,000,000 = **25,000,000,000** coins. Number.MAX_SAFE_INTEGER is
    9,007,199,254,740,991, so this is far below it.
  - The highest top bet the current paytable allows is ⌊9,007,199,254,740,991 ÷ 2,500⌋ =
    **3,602,879,701,896**.
  - Validator C1 passes.
- **Step sizes.** 100× over nine steps is about ×1.668 a step (the ninth root of 100). The rounded
  steps are ×2, 1.5, 1.67, 1.5, 1.33, 2, 1.5, 1.67, 2.
- **XP: arithmetic only, nothing new measured.** XP earned = the total bet (§9.7). Read from
  `services/platform/config/levels.json`, the total XP needed to reach each level is:
  - level 2: 400,000; level 3: 1,000,000; level 4: 2,000,000; level 5: 3,500,000;
  - level 6: 6,000,000; level 8: 16,000,000; level 10: 41,000,000; level 11: 66,000,000.

  At 100,000 XP per default spin, each new bet unlocks after this many default spins:

  | bet | unlocks at level | default spins |
  |---|---|---|
  | 500,000 | 2 | 4 |
  | 750,000 | 3 | 10 |
  | 1,000,000 | 4 | 20 |
  | 2,000,000 | 5 | 35 |
  | 3,000,000 | 6 | 60 |
  | 5,000,000 | 8 | 160 |
  | 10,000,000 | 10 | 410 |

  - The whole opening bankroll is 500 default spins with no wins. That is 50,000,000 XP, which
    reaches level 10. Step 30 got the same result over 2,500 spins, because XP is the coins staked,
    whatever the bet.
  - I give spin counts only, not times. Step 30's 4.1 seconds per spin was measured at the old
    default bet. I have not measured it again.
  - I re-derived the old note's figures from the current level table (50 / 175 / 800 spins, and
    level 10 at 2,500 spins). They match, so the superseded text is accurate history.
- **The 50,000,000 opening bankroll** is `STARTING_BANKROLL` in `services/platform/src/config.ts`.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `games/synth-run/math/betLevels.json` | changed | **Values:** the three fields above, set to the owner's numbers. **`provenance`:** now records the owner's decision of 2026-12-13 and its words "for now — to be reworked against level and balance later" (BL-1), plus the design rule (ten bets, about ×1.67 a step, rounded) and the 500-spin default. It records the ONE-TIME RESET as an explicit exception to step 78's rule "Q4 (owner): A GAME's BET LADDER ONLY GROWS", and that the rule holds again from now on. It also covers Viking Raid's D2 a, the recomputed §9.3 ceiling, and XP = the total bet (5× step 30's XP per default spin; the level table is not changed). The step-29 text follows, word for word, marked SUPERSEDED. **`gateProvenance`:** now gives the owner's gates "for now", what BL-1 is to balance (the player's balance, so a high-level player with a modest balance is not pushed to bets they cannot sustain; not designed here), the rule that still holds (the default rung opens at level 1, validator B6), and the spin-count arithmetic above. The step-30 text follows, word for word, marked SUPERSEDED. **Left unchanged, because their reasoning still holds:** `note`, `whyTheGateLivesHere` and `whyDefaultLevelLivesHere`. The last one's example ("2 is meaningless without the array beside it") still reads true as an illustration, even though the default is now 0. **What would have broken otherwise:** without the new gates, validator B4 fails (6 gates for 10 levels). Without the new default, index 2 would open new players at 300,000, which is not the owner's default. |
| `docs/handoffs/2026-12-13-mathematician-step-82.md` | new | This note. It is the session's required handoff (rule 2: no note means the session is not done). It lives in `docs/handoffs/`, the agents' shared hand-off folder, and not in `docs/steps/`, which belongs to the lead. |

All my changes are inside my own paths. I checked both against `pnpm gate mathematician`, which
lists them as `ok`.

## The checks

**`pnpm math:validate` passes: 34 rules checked, all pass, exit 0.** The bet rules, as printed:

```
math-validate · games\synth-run\math
  34 rules checked, all pass.
  ...
  ok   B1 · betLevels.json holds a ladder of positive whole coins
  ok   B2 · bet levels ascend strictly
  ok   B3 · defaultLevel is a valid index into betLevels
  ok   B4 · minPlayerLevels gives every bet level a player level of at least 1
  ok   B5 · a higher bet never opens before a lower one
  ok   B6 · the default bet is open to a brand-new player
  ok   C1 · the largest theoretical win stays an exact integer
```

**`pnpm golden`: both hashes MOVED. This was expected, and is not a moved engine.** Before the
edit, at the start of this session, both read `same` (1f1cf5f8…b984 and d15b7f71…476f). After it:

```
golden · synth-run · seed 6895ac644a13c4652354e1242d92b521 · 100,000 spins
  spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
              now      f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2   MOVED
  maths hash  recorded d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f
              now      849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05   MOVED
```

Why both hashes move:
- **Spin hash** (`games/synth-run/service/test/golden.ts`): each spin's line includes its `betLevel`
  (spin number mod the ladder's length, now 10 rather than 6), its `totalBet` and every win in
  coins. A new ladder changes all three, even though the reel stops are the same.
- **Maths hash:** it hashes every math file's values and notes, so any change to `betLevels.json`
  moves it.

The evidence that the engine itself did not move is the service's parity test. It ran at the new
default bet, and 100,000 random spins plus 100,000 spins rolled by `spin()` agree with the
simulator line for line (tests 10–18 below).

**Tests:**

| suite | result | note |
|---|---|---|
| `pnpm sim:test` | 18/18 pass | |
| `pnpm --filter @game/synth-run-service test` | 17/18 | Only test 7 fails, "the recorded seed reproduces the recorded hash" (the golden, above). |
| `pnpm --filter @rfs/client test` | 35/35 pass | |
| `services/platform` | 11/11 pass | |
| `packages/contracts` | 7/7 pass | |
| `packages/math-engine` | **54/58** | Tests 37, 43, 44 and 47 fail. All are in `test/realData.test.ts` and hard-code coin amounts at the old default of 20,000 and the old top bet of 2,000,000. The multipliers are unchanged: 17× and 47× the total bet. See the proposals below. |

**`pnpm gate mathematician`: FAIL, but only on other sessions' uncommitted files.** It lists 14
paths owned by others (CLAUDE.md, the board, decisions.md, the GDD, other agents' notes,
`docs/steps/80–81`, the backend's parity files, `package.json`). It marks `betLevels.json` and
step 81's `tools/sim/**` as `ok`. Per step 78, the lead session's snapshot check is the gate result.

### `tools/sim/reports/synth-run-rtp.md`: no change needed

It is a dated record of a run made at the old default bet: line 70 reads "Bet: level 2 (20,000
coins), the default". Its measured values do not depend on the bet:
- every pay is a whole multiple of the total bet (§8.5), so the report measures win ÷ total bet;
- the reel stops are drawn without reference to the bet;
- so the RTP (639.288066 %), its interval, the hit frequency, the volatility, the win bands and the
  365× top win are all the same at any rung.

A re-run today with the same seed would give identical figures. The only difference would be that
line, which would read level 0 (100,000 coins). I have not edited it this session (`tools/sim/**`
is off-limits for step 82).

## Open questions for the owner

1. **Does BL-1 rework only the gates, or the values too?**
   - The owner says BL-1 will rework "the ladder" against level and balance.
   - Q4, which applies again from today, says a live level's value never changes and new levels are
     only appended.
   - If BL-1 changes any VALUE, it would need a second exception, and by then a feature may be live.

   Options:
   - (a) BL-1 changes only `minPlayerLevels`, plus any appended levels.
   - (b) BL-1 may change values as a second reset, if it lands before any feature is live.
   - (c) BL-1 may change values whenever it lands.

   **Recommendation: a.** It keeps Q4 whole and lets BL-1 do the job the owner described (balancing
   the gates against the player's balance). (c) would break Q4's guarantee to a pending feature's
   locked bet.

2. **Rounds in flight when the new ladder is deployed.**
   - The platform stores a round's `betLevel` as an INDEX and learns its price only at settlement,
     from the slot service (`Repository.ts`, `RoundRecord.totalBet`).
   - Suppose a round is reserved before the redeploy and retried after it (§7.6 recovery, the same
     `clientRoundId`). It would then be priced on the NEW ladder: for example, index 2 reserved at
     20,000 would settle at 300,000.
   - Settled rounds are not affected, because they store their `totalBet` and `result`.

   Options:
   - (a) Deploy at a moment with no OPEN rounds. The lead or backend adds that check to the deploy
     step.
   - (b) Accept the window, since this is a learning project with few players.
   - (c) The backend makes the service refuse to settle a round reserved under a different ladder.

   **Recommendation: a.** It costs nothing in code, and (c) is a design change for the backend and
   the lead, not for me.

## What the next agent needs

- **Backend:** re-record `games/synth-run/service/test/golden.json` with `pnpm golden`'s new
  hashes, **only after** the owner has accepted `betLevels.json`'s note text. The maths hash covers
  the notes, so any further edit to the wording moves it again. Expected values with today's text:
  spin `f12a8c24…09d1d2`, maths `849001ae…ad4e05`.
- **The lead:** the `realData.test.ts` edits below.
- **The level-table question** (5× faster levelling) is the lead's, in QUESTIONS.md. Nothing here
  depends on its answer.
- **VR-2 (me, later):** Viking Raid's `betLevels.json` copies this ladder, default and gates
  exactly. It comes with its own provenance pointing here, to GDD D2 a and to BL-1.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- **2026-12-13 · Step 82 · The owner resets every slot's bet ladder, ONCE:** ten total bets of
  100,000 · 200,000 · 300,000 · 500,000 · 750,000 · 1,000,000 · 2,000,000 · 3,000,000 · 5,000,000 ·
  10,000,000. The steps are about ×1.67 each (100× over nine steps), rounded to round numbers. Default
  index 0 (100,000: the 50,000,000 opening bankroll lasts 500 spins). Gates
  `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`. These values are for now; BL-1 reworks them against the player's
  level and balance.
- **2026-12-13 · Step 82 · The reset is an explicit exception to step 78's Q4 ("a game's bet ladder
  only grows").** It is allowed because no game feature is live and no free games exist anywhere.
  From now on Q4 holds again: a live value never changes; new levels are only appended.
- **2026-12-13 · Step 82 · §9.3's ceiling at the new top bet:** 2,500 × 10,000,000 = 25,000,000,000.
  It is safe; the top bet may not exceed 3,602,879,701,896.
- **2026-12-13 · Step 82 · Viking Raid takes the same ladder (GDD D2 a)** when VR-2 writes its maths.
  No file is created before then.

## Proposed changes to lead-owned files

1. **`packages/math-engine/test/realData.test.ts`** (lead; four tests fail now). Every coin amount is
   ×5, because the default bet goes from 20,000 to 100,000. The multipliers do not change.
   - Line 52: `assert.equal(BET, 100_000); // defaultLevel 0 → the first rung`
   - Comment lines 155–178, the hand-worked sum:
     - "15 × 20,000 = 300,000" → "15 × 100,000 = 1,500,000";
     - "2 × 20,000 = 40,000" → "2 × 100,000 = 200,000";
     - "300,000 + 40,000 = 340,000" → "1,500,000 + 200,000 = 1,700,000";
     - 340,000 → 1,700,000 and 940,000 → 4,700,000 at lines 155, 160 and 161.
   - Lines 350, 358 and 372 (100,000 spins) are a spin count, not coins: leave them.
   - Line 202: `340_000` → `1_700_000`.
   - Lines 217 and 232 (the `win` fields): `40_000` → `200_000` and `300_000` → `1_500_000`.
   - Test 44's name and its header comment, lines 237–261:
     - "940,000" → "4,700,000";
     - "at bet 20,000" → "at bet 100,000";
     - the per-line coin column: 40,000 → 200,000, 100,000 → 500,000, 300,000 → 1,500,000;
     - "340,000" → "1,700,000" (lines 239 and 268, and the comment at line 313).
   - Line 284: `940_000` → `4_700_000`.
   - Lines 291–299 (the `win` column): 40,000 → 200,000, 300,000 → 1,500,000, 100,000 → 500,000.
   - Line 318: `340_000` → `1_700_000`.
   - Line 383: `assert.equal(maxBet, 10_000_000);`

   Alternative: write the totals as `17 * BET` and `47 * BET`, so that a future ladder edit cannot
   break them. **Recommendation: the literal values.** The test's point is a hand-worked number, and
   BL-1 may move the default again.
2. **`games/synth-run/service/test/golden.json`** (backend's): re-record, as in "What the next agent
   needs".
3. **Stale references to the old ladder, for the lead to decide.** None of them breaks anything; all
   are comments or documents.
   - **`ARCHITECTURE.md` §9.4** (line 1104, "Proposed starting values"): keep as history, or add a line
     pointing at `betLevels.json` as the live ladder.
   - **`ARCHITECTURE.md` §9.7** (line 1226), "spans 1,000 to 2,000,000 … two thousand times faster":
     the span is now 100,000 to 10,000,000, which is **100 times**.
   - **`ARCHITECTURE.md` §12.1's example** (lines 1646–1647) and Appendix B's worked spin (line 1692,
     "20,000, which pays 940,000"): either now reads 100,000 → 4,700,000, or keep it as an example
     at a stated bet.
   - **`packages/contracts/src/index.ts`**, the comment examples at lines 365–366 and 632.
   - **`client/src/game/GameScreen.ts`** (frontend's), the comments at lines 1169 and 1190,
     "`defaultLevel` is 2 → 20,000".
   - **`services/platform/config/levels.json` `provenance`** (platform's), which quotes "a
     default-bet spin earns 20,000 XP". This ties in with the lead's separate levelling question.
