# Handoff — BL-1 · mathematician · 2026-12-22

**Ticket:** BL-1 · Rebalance the bet ladder against player level AND balance (step 100)
**Agent:** mathematician
**Ready for:** Lead Review, as an analysis and a proposal. The owner decides; nothing is built.

## What was done

- Measured, for both games, how long balances of 5,000,000, 50,000,000 and 500,000,000 last at each of the
  ten bets, and under seven ladder designs with three kinds of player, over 100, 500 and 2,000 paid spins.
- Wrote the report for the owner: `tools/sim/reports/bl-1.md`. Its § 1 is the answer, § 8 the questions.
- **Recommendation: design (c), a bet may be at most 1 % of the balance, on top of today's level gates,
  with the lowest bet always allowed.** For the player who always takes the highest bet, at level 10 with
  50,000,000 coins, ruin within 2,000 spins falls from 99.48 % (±0.26) to 7.1 % (±0.9) on Synth Run and
  from 99.52 % (±0.25) to 8.6 % (±1.0) on Viking Raid (5,000 sessions a figure; the ± is the 99 % interval).
- **A window that moves by level alone** (the first form in Q27) leaves players with coins and nothing to
  press: 89.3 % (±1.1) of the middle-bet player's sessions at 50,000,000 on Synth Run.
- **Not done, on purpose:** no maths file, `levels.json`, service, platform or client file changed. How the
  rule would be built is only outlined below; that is the lead's and the backend's.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `tools/sim/ladder.ts` | new | **What it is:** the session model: rounds drawn from a game's exact distribution, the seven designs, the three players, one session of play, and a separate exact calculation that checks them. **Today:** used by `bl-1.ts` and its tests. **Later:** measures the numbers the owner names. **Why its own file:** the rest of `tools/sim` measures one spin of a game; this measures a player's balance over many. |
| `tools/sim/bl-1.ts` | new | **What it is:** the command that prints every table of the report. **Today:** both games, fixed seeds, 53 seconds here; exit code 1 if an exact check fails or, with `--check`, if a line in the report's measured section is not one it printed. **Later:** re-run after the owner's answer. **Why not a mode of `index.ts`:** that one reports a game's RTP and takes one maths folder; this one needs both games and the level table. |
| `tools/sim/test/ladder.test.ts` | new | **What it is:** 14 tests, on hand-worked sessions, a toy game and the owner's real ladder. **Today:** run by `pnpm sim:test`. **Later:** guards any new design. **Why its own file:** one test file per source file, as the others. |
| `tools/sim/reports/bl-1.md` | new | **What it is:** the report in plain words, with a selection of the measured tables. **Today:** for the owner's decision. **Later:** the record of why the share was chosen. **Why here:** beside the two RTP reports. |
| `docs/handoffs/2026-12-22-mathematician-BL-1.md` | new | This note. |

## The gate

Not run with `pnpm gate`: the lead session's snapshot check is the gate result. All five files are under the
mathematician's paths.

| check | result |
|---|---|
| `pnpm sim:test` | 60 tests, 60 pass (14 are new) |
| `pnpm lint` | pass |
| `pnpm math:validate` | both games, all pass |
| `pnpm golden` | spin `bfa6abac…b382`, maths `4c1d4ed8…452c`: both same |
| `pnpm golden:viking` | spin `6c7f4f7c…2491`, maths `42b86101…ab32`: both same |
| `bl-1.ts --check` on the report | PASS, 186 measured lines |

**Proved able to fail:**
- 15 deliberate faults, one at a time, in a scratch copy of `ladder.ts` (for example: the retrigger ignored, a
  locked bet offered, ruin on the last spin missed). `ladder.test.ts` failed on each and passed on the unchanged
  copy.
- `--check` failed on a scratch copy of the report with one figure changed from 86.8 to 86.7, and named the line.

## What to run, and what to try breaking

```
node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/bl-1.ts --check tools/sim/reports/bl-1.md
```

About a minute. Expect twelve PASS lines and `report check: PASS, 186 measured lines`.

- **Change one figure** in a table of § 9 of the report and run it again: it fails and prints your line. Undo it.
- **In `tools/sim/ladder.ts`, change** `bets[i] * k > balance` **to** `>=` and run `pnpm sim:test`: "a share is of
  the balance" fails. Undo it.
- **Add `--seed 7`** without `--check`: the rates move by about their ±, the order of the designs does not.

## Open questions for the owner

1. **Which design should decide the bets a player is offered?** (a) today's level gates only · (b1) a window of
   five by level only · (b2) a window of five by level and balance · (c) a cap on the bet as a share of the
   balance, on top of the level gates · (d) a window of five under that cap · (e) raise to 1 %, keep to 2 %.
   **Recommendation: (c).** It keeps your ten bets, the gates and the lower bets, and never leaves a player
   who can pay 100,000 with nothing to press.
2. **Which share?** (a) 1 %: 500,000 at 50,000,000 coins, and 10,000,000 needs 1,000,000,000 · (b) 2 %: about
   twice the XP pace over the first 500 spins, but more than half of the highest-bet sessions from 50,000,000 are
   ruined by 2,000 spins · (c) 0.5 %. **Recommendation: (a).**
3. **When the balance falls and the bet is no longer allowed, what should autoplay do?** (a) go on at the highest
   bet still allowed, and say so on screen · (b) stop and say why · (c) keep the old bet until autoplay ends.
   **Recommendation: (a).**
4. **Balances under 20,000,000, where only 100,000 is left?** With 5,000,000 coins, 55.5 % (±1.8) of Synth Run
   sessions and 58.2 % (±1.8) of Viking Raid's are ruined within 500 spins even so. (a) leave it so in BL-1 · (b)
   add bets below 100,000, an exception to Q4 · (c) give coins to a player who is running out, as its own ticket.
   **Recommendation: (a)** now, and (c) later if wanted.
5. **The level table, now that high bettors level more slowly** (from level 1 with 50,000,000 on Synth Run, level 10
   after about 670 spins instead of 77)? (a) keep it · (b) make levels cheaper. **Recommendation: (a)**: a player on
   100,000 sees no change, and it can be tuned after play.

**How far Q4 binds, stated and not assumed:** design (c) changes no value, no index and no level gate, so I read it
as inside Q4, and Q33's answer (a balance gate) as already allowing it. (b1), (b2) and (d) also change no value, but
they hide live bets, the low ones included. Bets below 100,000 would break Q4, because every index would move.

## What the next agent needs

- **Product manager (this step's next call):** §§ 1, 5, 6 and 8 of the report. Every number the design needs is
  there; the 1 % is a proposal until question 2 is answered.
- **If (c) is chosen, whoever builds it:**
  - The rule is `bet × 100 ≤ balance`, whole numbers, on the balance **before** the debit, for a paid round only.
    The lowest bet of the ladder is exempt.
  - It belongs beside the level gate in `settle`, under the wallet's lock, and must be skipped on a free round
    (Q54 a). Otherwise a player whose balance fell in another game could not play the free games he has won.
  - The platform does not know today which bet is the ladder's lowest: the outcome carries `totalBet` and
    `minPlayerLevel` only. Something must tell it, or a player under 10,000,000 coins could press nothing.
  - The level-up popup announces newly opened bets; under the cap, one may still be out of the balance's reach.

## Proposed changes to lead-owned files

- **`package.json`**, scripts, so the report has a short command:
  `"sim:bl-1": "node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/bl-1.ts --check tools/sim/reports/bl-1.md"`.
- **`docs/decisions.md`**, proposed lines:
  - 2026-12-22 · Step 100 · BL-1 is measured with sessions of up to 2,000 paid spins, 5,000 a row, every design
    on the same drawn rounds, so that differences come from the design and not from luck.
  - 2026-12-22 · Step 100 · "Ruined" under a design means there is no bet the player can press; at a fixed bet it
    means the balance no longer covers that bet. The two are never mixed in one table.
  - 2026-12-22 · Step 100 · PROPOSED, for the owner: a bet is at most 1 % of the balance, the lowest bet always
    allowed, on top of the level gates. A window by level alone is advised against: it strands players who still
    have coins.
- **`.claude/agents/mathematician.md`:** nothing. Its golden hashes are the current ones.

**A note on my tools:** early in the session I read some files with `cat`, `sed` and `grep` in Bash, and I stopped
two of my own slow test runs by process id. The scratch copies for the proofs are outside the repository. No
repository file was written from the shell.
