# Handoff — VR-2 (rework, step 91) · backend · 2026-12-20

**Ticket:** VR-2 · Viking Raid's maths, reworked for the owner's Q45 c. **The backend's second look, review
only (no code)**, called by the lead session in step 91, part 4, because the rework changed "the number
of scatters per reel" on one reel, which my step-88 feasibility review
(`docs/handoffs/2026-12-20-backend-VR-2.md`) relied on.
**Agent:** backend
**Ready for:** Lead Review, beside the mathematician's rework note, for the owner's gate-2 decision.
Nothing is committed or pushed.

## What was done

- **The verdict: nothing in my step-88 review changes in substance. The reworked maths can still be
  implemented EXACTLY** by a stateless Viking Raid slot service on Synth Run's pattern, with every
  number read from `games/viking-raid/math/`. Two plain facts in that note are now out of date and are
  corrected below: "every reel holds exactly one SCATTER" (reel 1 now holds two) and the expected
  counts in the golden plan (more triggers per 100,000 spins). Neither changes any design.
- **What I read:** the mathematician's rework note; the four changed maths files (`reelStrips.json`,
  `paytable.json`, `freeGames.json`, plus `betLevels.json` and `paylines.json` to check them);
  QUESTIONS.md Q45–Q57 with the owner's answers; my step-88 note.
- **What I checked by hand, from the JSON alone:**
  - Reel 1 is 42 stops, no WILD, SCATTER at positions **18 and 39**. They are 21 apart going forwards
    and 21 apart going backwards (42 − 21), so they are never both visible in a 3-row window. With
    `rows` = 3, offsets 16, 17 and 18 show the first copy and 37, 38 and 39 show the second: 6 stops
    in 42, one spin in 7, as the note says. No two neighbouring stops hold the same symbol, wrap-around
    included.
  - The mathematician's re-traced spin **[16, 3, 3, 0, 0]**. Reel 1 shows HELMET / A / SCATTER. Line 13
    (`[2, 1, 1, 1, 2]`) reads SCATTER WILD WILD HELMET 9, so it is still a scatter-led line that makes
    the raw engine throw. It is the ONLY one in that spin: I walked the other 15 lines that start on
    row 2, and each one stops at a run of 1 or 2. Line 12 reads HELMET WILD WILD HELMET WILD (HELMET × 5
    = 10×). Line 1 reads A WILD WILD HELMET (A × 3 = 0.1×). So the hand case I named at step 88 is still
    the right one. Only its line number moved, from 1 to 13.
  - The new pay **0.5 × the total bet** gives whole coins at every level: every value in
    `betLevels.json` is a multiple of 100,000. So step 85's rounding never meets a half coin. The
    validator's C2 confirms this.
- **Checks run** (pasted below): `pnpm math:validate`, both games pass (Synth Run 36, Viking Raid 46);
  `pnpm golden` same / same at step 86's hashes; `pnpm gate backend`.
- **Not done, on purpose:** no code, no test, no `games/viking-raid/service/` folder, no reference run
  (so no Lambda and no production, Q14). I changed no file except this note.

## The review, point by point (against step 88's note)

### 1. Counting the scatters on the grid: unchanged

- The method stays as it was: count the reels whose window, in the `grid` returned by `evaluateSpin`,
  shows the symbol marked `"scatter": true`. It never assumed one copy per strip, so a second copy on
  reel 1 needs no change.
- **Corrected fact:** step 88's note said "Every reel holds exactly one SCATTER (positions 17 / 19 / 19 /
  11 / 11), so no window can show two". It now reads: reel 1 holds two (18 and 39, 21 apart) and reels
  2 to 5 hold one each (19 / 19 / 11 / 11). The conclusion still holds, because of the spacing rule
  below, not because there is one copy: a window shows at most one scatter, so "the number of
  scatters" and "the number of reels showing one" are still the same number (D9).
- D11 (the wild never stands in for the scatter) and D12 (4 or 5 count the same as 3): unchanged.

### 2. The load-time checks: unchanged, and the rework passes every one

- **Exactly one symbol marked as the scatter:** `symbols.json` is unchanged. The validator's S6 passes.
- **`freeGames.json`'s `scatter` is that symbol:** `"SCATTER"`, unchanged. FG2 passes.
- **On every strip, any two scatters at least `rows` positions apart, wrap-around included:** this is
  the check the rework actually exercises for the first time. Reel 1's two copies are 21 apart either
  way round, and 21 ≥ 3, so the service would start. Note the exact threshold: two copies at circular
  distance d are both visible when d ≤ `rows` − 1, so the rule "d ≥ `rows`" is exactly right, neither
  looser nor stricter. The validator now implements it as **FG4** ("SCATTER never appears twice in any
  3-row window of a strip, wrap-around included"), and it passes. The service repeats it at Lambda start
  as planned, as `math.ts` repeats the WILD rules the validator also checks.
- **Corrected fact:** step 88's "something to try breaking" said the FG rules were only proposed, so
  changing `baseAward` would still pass `pnpm math:validate`. That is no longer true: FG1–FG7 are in the
  validator, and FG3 pins 3 / 8 / 5.

### 3. The free-games logic: unchanged

`freeGames.json`'s four settings are unchanged (`SCATTER`, 3, 8, 5), and so are the rules: no cap, one
reelset, the trigger's bet, no multiplier. Step 88's table (paid with < 3; a trigger leaves 8; a free game
leaves R − 1, or R − 1 + 5 on a retrigger; `next` free while games remain) stands as written. Only the
frequencies move: a trigger now comes one base spin in 89.5, and a feature retriggers one in 11.6
(step 88: one in 15.6). The logic has no frequency in it.

### 4. The state's shape: unchanged (Q55 a, approved)

- Fixed-size counters and totals, no list of games, about 150 bytes. The longer tail (53 free games at one
  in a billion, against 48) is a larger number in the same `remaining` counter.
- **The safe-integer argument still holds with the same figure.** The largest one-spin win is still
  bounded by 500 × the top bet = 5,000,000,000. A feature's total would need about 1.8 million free games
  to leave the safe integers (9,007,199,254,740,991 ÷ 5,000,000,000), against 53 at one in a billion.
- Q51 a (the state IS the free-spins entry, `{}` when none), Q52 a (the completed feature stays until the
  next paid spin), Q53 a (refuse a mismatch with 400) and Q56 a (pending games play on the live maths,
  no maths version in the state): none of them depends on the strips. All apply as answered.

### 5. The next-round declaration: unchanged

`next` is `{ kind: 'free', betLevel, totalBet }` while games remain, otherwise `{ kind: 'paid' }`, always
sent. Nothing in the rework touches it. Synth Run still sends neither field and its Lambda is not
redeployed (Q8).

### 6. The §9.3 ceiling: unchanged, 500×

The largest entry in `paytable.json` is still HELMET × 5 = 10. The new 0.5 is far below it, so 50
lines × 10 = **500 × the total bet**. At the top bet, 10,000,000, that is **5,000,000,000**, and the largest
safe bet is still **18,014,398,509,481**. The strips' real largest one-spin win is 54× (step 88: 53.8×).
The ceiling is a bound, not that figure. The validator's C1 passes.

### 7. The golden and parity plans (Q50 a): unchanged in design; two details updated

- **The maths hash (Q50 a):** it covers exactly the files the service reads, from the service's own list
  (seven files, not `math-spec.json`). The rework changed text in `freeGames.json` and data in
  `reelStrips.json` and `paytable.json`, so a Viking Raid maths hash would differ from a step-88 one. No
  Viking Raid golden exists yet, so nothing has to be re-recorded. The hash is first recorded when the
  service is built, on the maths gate 2 freezes.
- **The spin hash's expected counts (corrected):** at 100,000 paid spins from one seed, every feature
  played out, expect about **1,117 triggers, about 9,466 free games and about 96 retriggering
  features** (step 88's note: about 825, 6,900 and 50). I computed these from the mathematician's exact
  p = 6,991 / 625,807, E[N] = 8.473283 and one feature in 11.6 retriggering. They are estimates, not
  test assertions. The hash coverage only gets better, because more state paths are exercised.
- **Parity:** the plan is unchanged. The built service is fed the stops stream of
  `runFreeGamesMonteCarlo`, the state is threaded through, and the totals are compared exactly; lines
  are compared against `scoreStops` and `independentScorerInHundredths`. `tools/sim` code did not change
  in the rework, so the plan needs nothing new from the mathematician.
- **Hand cases, updated:** [16, 3, 3, 0, 0] stays; its scatter-led line is now line 13. **Add one:** a
  trigger in which reel 1's scatter comes from its SECOND copy (reel-1 offset 37, 38 or 39). This proves
  the count does not depend on which copy is in view, and that both copies pass the load check.

## Q49: do the more frequent scatter-led lines change anything?

**No change to the answer or to the design. They make it more necessary, not different.**

- The owner chose **(a)**: an optional engine input makes a line led by the scatter on reel 1 pay
  nothing and emit no event, in a later lead step. That is a test of reel 1's symbol id (`continue`),
  so it is the same code whether such lines come one per 42 spins or one per 25.5, and whether reel 1
  holds one copy or two.
- **What the frequency does change:** without that option, a Viking Raid service would answer 500 on
  more spins. The mathematician's figure is 429,876 such lines in 10,947,512 spins, about one per 25.5.
  That counts LINES, and one spin can hold more than one, so the share of spins that would fail is at
  most one in 25.5. The build already waits for the option (the owner's plan: the lead step comes
  before the backend builds the service), so this changes the order of nothing.
- **For the lead's engine step (no change to my proposal):** step 88's proposed change 1
  (`SpinInput.scatter?`, a `continue` right after `const symbol = line[0];`) still fits as written, and
  the golden must still read **same** for Synth Run after it. The rework gives that step a ready test
  case on real data: stops [16, 3, 3, 0, 0] on today's strips throw without the option. With it, line 13
  is skipped, line 12 pays 10× and line 1 pays 0.1×.
- **Parity:** the simulator's zero-row driver now emits more zero-coin events. My plan already compares
  wins and totals, not raw event lists, so nothing changes. If the mathematician later switches
  `montecarlo.ts` to the engine option, the event lists become directly comparable too. That is their
  choice.

## The checks (pasted)

```
$ pnpm math:validate
math-validate · games\synth-run\math
  36 rules checked, all pass.
math-validate · games\viking-raid\math
  46 rules checked, all pass.
  (among them: R6 WILD never in reel 1 · C1 the largest theoretical win stays an exact integer ·
   C2 every pay × every bet level is a whole coin · S6 · S7 · FG1–FG7, FG4 "SCATTER never appears
   twice in any 3-row window of a strip, wrap-around included" · B7 · MS1, every one ok)
math-validate · 2 game folder(s): games\synth-run\math, games\viking-raid\math · all pass

$ pnpm golden
golden · synth-run · seed 6895ac644a13c4652354e1242d92b521 · 100,000 spins
  spin hash   recorded bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382
              now      bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382   same
  maths hash  recorded 4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c
              now      4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c   same
  1685 ms for the spins · node v22.17.1 · win32-x64
```

No service tests were run, because no service was touched. (`pnpm golden` builds Synth Run's service and
its packages: that is a build only, with no source change.) `git status` shows nothing under
`games/synth-run/**`.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/handoffs/2026-12-20-backend-VR-2-rework.md` | new | **What:** this note, the backend's second look at VR-2 after the step-91 rework. **Today:** says that the step-88 feasibility review still holds, corrects its two out-of-date facts (scatters per reel; the golden's expected counts), and answers whether Q49 changes. **Later:** read beside the step-88 note as the brief for building `games/viking-raid/service/` after gate 2 and the lead's engine step. **Why its own file:** every session ends with a note (T5); a second VR-2 note on the same day takes the `-rework` suffix, as the mathematician's does. |

No other file was changed.

## The gate

```
$ pnpm gate backend
team-gate · agent backend · base HEAD · 12 changed path(s)
  FAIL  .claude/agents/backend.md  — owned by lead
  FAIL  .claude/agents/mathematician.md  — owned by lead
  FAIL  docs/board/BOARD.md  — owned by project-manager
  FAIL  docs/handoffs/2026-12-20-mathematician-VR-2-rework.md  — owned by mathematician
  FAIL  docs/handoffs/2026-12-20-project-manager-VR-2-rework.md  — owned by project-manager
  FAIL  docs/run-87-90-close.md  — owned by lead
  FAIL  games/viking-raid/math/freeGames.json  — owned by mathematician
  FAIL  games/viking-raid/math/math-spec.json  — owned by mathematician
  FAIL  games/viking-raid/math/paytable.json  — owned by mathematician
  FAIL  games/viking-raid/math/reelStrips.json  — owned by mathematician
  FAIL  tools/sim/reports/viking-raid-rtp.md  — owned by mathematician
  FAIL  tools/sim/test/viking-raid.test.ts  — owned by mathematician
team-gate · FAIL: 12 path(s) outside backend's paths
```

I ran this before this note existed. **All 12 paths are earlier work in this run by other sessions**
(the lead's part 1, the project manager's part 2, the mathematician's part 3), already in the tree when
this session began; the git status at its start shows exactly those 12. By step 78, **the lead session's
per-agent snapshot check is the gate result.** My one path for that check is this note.

## Open questions for the owner

**None new.** Everything the rework touches was already decided (Q45 c, Q49 a, Q50 a, Q51 a–Q53 a,
Q55 a, Q56 a), and nothing in this review needed a guess. The open lead work is unchanged and already
scheduled before the build: Q49's engine option, Q54's level-gate skip on a free round, and the
§19.4–§19.6 text for Q51.

## What the next agent needs

- **The lead (this step):** no backend change is needed for the rework. For the step record: the reasons
  are §1–§7 above.
- **The owner (gate 2), something to try breaking now:**
  1. In `games/viking-raid/math/reelStrips.json`, reel 1, move the second `"SCATTER"` (position 39) so
     it sits two stops after the first. For example, swap it with the `"Q"` at position 20, which puts
     the copies at 18 and 20. Run `pnpm math:validate`: it **fails FG4**. That is the same rule the
     service will check at start, so such a strip could never reach a spin. Put it back.
  2. In `freeGames.json`, set `"baseAward"` to 10 and run `pnpm math:validate`: it **fails FG3**. This
     corrects my step-88 note, which said this would still pass. Put it back.
  3. `pnpm golden` → both `same` (Synth Run untouched).
- **The lead's engine step (Q49 a):** step 88's proposed change 1 stands. Test it on stops
  [16, 3, 3, 0, 0] with today's strips: without the option the engine throws on line 13; with it, line 13
  is skipped and the spin pays line 12 (10×) plus line 1 (0.1×), with no zero-coin event.
- **The backend's own build step (after gate 2, the engine step and the §19 text):** as in step 88's
  note, plus the reel-1 second-copy hand case (§7) and the corrected golden expectations.

## Proposed changes to lead-owned files

None new. Step 88's proposals 1–4 stand unchanged. Its proposal 5 (the stale golden hashes in
`.claude/agents/backend.md`) is done: my role file now quotes `bfa6abac…b382` / `4c1d4ed8…452c`.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- 2026-12-20 · VR-2 rework (step 91) · BACKEND SECOND LOOK: THE STEP-88 FEASIBILITY REVIEW STILL HOLDS.
  Reel 1's second scatter (positions 18 and 39, 21 apart) is still at most one per window. The
  service's plan counts reels showing the scatter and checks the `rows` spacing at load; it never
  assumed one copy per strip. Why: the free-games rules, the state's shape, `next` and the 500× ceiling
  are untouched by the rework.
- 2026-12-20 · VR-2 rework · Q49's MORE FREQUENT SCATTER-LED LINES (one per 25.5 spins, step 88: one
  per 42) CHANGE NOTHING IN OPTION (a). Why: the engine option is a test of reel 1's symbol, independent
  of frequency; the service build already waits for it.
