# Handoff — step 82 (Synth Run's new bet ladder: golden hashes re-recorded) · backend · 2026-12-13

**Ticket:** step 82, the lead's call: re-record Synth Run's golden hashes after the owner's new bet
ladder (one-time reset, the owner's decision of 2026-12-13)
**Agent:** backend
**Ready for:** Lead Review

## What was done

- I ran `pnpm golden` myself and got the same two "now" values the lead reported. Both hashes had
  MOVED.
- I pasted the new `spinHash` and `mathsHash` into `games/synth-run/service/test/golden.json` by hand,
  as that file's own "how to change it" rule says. I added one comment key that records both old
  values, the date and the reason.
- I searched every file under `games/synth-run/service/src/` and `games/synth-run/service/test/` for
  a hard-coded old bet value (1,000 / 5,000 / 20,000 / 2,000,000, `defaultLevel` 2, a ladder length
  of 6, the old player-level gates) and found **none**. Every bet figure is read from `DEFINITION`,
  which `src/math.ts` projects from `betLevels.json`. That includes the golden (`i % DEFINITION.betLevels.length`)
  and the parity test (`LEVELS = DEFINITION.betLevels.length`, `DEFINITION.defaultLevel`,
  `DEFINITION.betLevels[betLevel]`).
  - There is one near miss, and I left it alone. `src/spin.ts:169` has a refusal hint whose example
    body is `{ "schemaVersion": 1, "betLevel": 2 }`. That `2` is an example level INDEX, not an amount
    of coins, and index 2 is still a valid level on the new 10-level ladder, so the text is still
    true. Changing it would change a src file for no reason.
- I did NOT touch the maths, `tools/sim/`, the platform, the client or the contracts. I changed no
  `seed` and no `spins`. I did not edit `docs/decisions.md`, which is the lead's; the line is
  proposed below.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `games/synth-run/service/test/golden.json` | changed | **What:** `spinHash` `1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984` → `f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2`; `mathsHash` `d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f` → `849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05`. I added one key, `"// both hashes re-recorded (step 82)"`, right after the step-37 `"// maths hash re-recorded"` key. It holds the date, both old values and the reason. Every other key and its text is unchanged; `seed` and `spins` are unchanged. **Why:** the owner's new ladder changed `betLevels.json`. The spin hash moved because each golden line carries `betLevel` (i mod the ladder's length, now 10, not 6), `totalBet` and every win in coins. The reel stops and the seeds do not depend on the bet. The maths hash moved because `betLevels.json`'s values and notes changed; the lead diffed the other five maths files and they are byte-identical. **Otherwise:** `golden.test.ts` would keep failing on both hashes, and anyone reading it could not tell an intended new machine from a defect. |

`games/synth-run/service/tsconfig.test.json` also shows in `git diff`, but the change is from an earlier
session (it was already modified when this session began). This session did not touch it.

## The gate

All three commands were run locally, in-process (Q14). Nothing touched production or the Lambda.

`pnpm golden`, before the edit:
```
golden · synth-run · seed 6895ac644a13c4652354e1242d92b521 · 100,000 spins
  spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
              now      f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2   MOVED
  maths hash  recorded d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f
              now      849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05   MOVED
```

`pnpm golden`, after the edit:
```
  spin hash   recorded f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2
              now      f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2   same
  maths hash  recorded 849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05
              now      849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05   same
```

`pnpm --filter @game/synth-run-service test`: **18 tests, 18 pass, 0 fail.** These include
`ok 7 - the recorded seed reproduces the recorded hash against the recorded maths` and
`ok 8 - a second run in the same process agrees`. All 10 parity tests also pass against the new ladder,
including "agrees at all 10 bet levels".

`pnpm math:validate`: exit 0. P1–P7, B1–B6 and C1 are all `ok`.

The gate result itself is the lead session's snapshot check (step 78).

## Open questions for the owner

none

## What the next agent needs

- **The lead:** add the decisions line below, and check that `golden.json`'s diff has only the two
  hash values plus the one new comment key.
- **The owner, to break it:**
  1. Change one character of `spinHash` in `golden.json`. `pnpm --filter @game/synth-run-service test`
     fails on test 7, and `pnpm golden` prints MOVED for the spin hash only. Put the character back.
  2. Change one value in `games/synth-run/math/betLevels.json`, for example 100000 → 100001. Both
     hashes move: the maths hash because the file changed, the spin hash because `totalBet` and
     every win are in coins. Put the value back.
  3. Change only a note string in `betLevels.json`. Only the maths hash moves. This is the step-37
     case.
- **Synth Run's service** can rely on every test reading the ladder from `betLevels.json`. A future
  ladder change will move the hashes again, but no test will need its numbers edited.

## Proposed changes to lead-owned files

`docs/decisions.md`: append one line (the lead's wording may differ):

> 2026-12-13 · step 82 · Synth Run's golden hashes re-recorded by hand for the owner's new bet ladder (one-time reset; ten levels 100,000 … 10,000,000, defaultLevel 0): spin `1f1cf5f8…b984` → `f12a8c24…d1d2` (each golden line carries betLevel, totalBet and wins in coins; stops and seeds are bet-independent), maths `d15b7f71…476f` → `849001ae…4e05` (betLevels.json's values and notes; the other five maths files byte-identical). No slot-service test hard-coded an old bet value.
