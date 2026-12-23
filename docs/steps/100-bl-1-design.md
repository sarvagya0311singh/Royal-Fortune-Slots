# Step 100 — BL-1 as a DESIGN: the bet ladder against level AND balance

**What this step did.** It measured the problem, compared six designs, and wrote what each looks like to the
player. **The owner decides.** No bet, level, maths file, service or screen changed. BL-1 is in Lead Review.

> **The owner's decision, 2026-12-23: the bets stay as they are for now, in both games (Q67 a).** The design below is not
> adopted, and nothing is to be built from it. It is kept for whenever he returns to it.

## 1 · The answer in short

**The problem is real.** Today a level-10 player with 50,000,000 coins who always takes the highest bet offered
is out of coins within 2,000 spins in 99.48 % of sessions on Synth Run, and half of those sessions are over by
spin 13.

**Recommended by both agents: design (c) at 1 %.** Keep the ten bets and the level gates; allow a bet of at most
1 % of the balance, with 100,000 always allowed. To the player: "your balance must be 100 times the bet."

| design (level 10, 50,000,000, always the highest bet) | Synth Run: out of coins by 2,000 spins | Viking Raid |
|---|---|---|
| (a) today | 99.48 % | 99.52 % |
| (b2) a window of 5 by level and balance | 61.1 % | 63.4 % |
| (c) a cap at 2 % | 53.1 % | 56.3 % |
| **(c) a cap at 1 %** | **7.1 %** | **8.6 %** |
| (e) raise to 1 %, keep to 2 % | 32.7 % | 35.7 % |

- **The sliding window by level alone does harm:** it hides the low bets, so players end with coins in hand and
  nothing they can press.
- **The cost:** a player who bets high reaches level 10 in about 670 spins instead of 77. One who stays on 100,000
  sees no change. The 10,000,000 bet needs 1,000,000,000 coins.
- **What it does not fix:** a balance of 5,000,000, where even 100,000 is 2 % of the balance.
- **The limit of the figures:** they depend on assumed player habits. The order of the designs is firmer than
  the rates.

The whole of it: `tools/sim/reports/bl-1.md` (the measurements), `docs/gdd/bl-1-bet-ladder.md` (the player).

## 2 · How it was checked

- **The mathematician's:** five points per game against a separate exact calculation; 14 new tests, each failed
  by at least one of 15 deliberate faults; the report's tables compared with a fresh run by `pnpm sim:bl-1`.
- **The lead's own:** separate code that shares nothing with it (Synth Run's real service, 400,000 rolled spins,
  4,000 sessions a design, its own random draws): (a) 99.4 % ±0.3, (c) at 2 % 54.8 % ±2.0, (c) at 1 % 7.0 % ±1.0.
  All agree within the error.
- **The document's figures:** each percentage and coin figure in the product manager's document was looked up in the
  report by script. Three are not there; they are the worked example's own subtraction from 50,000,000.

## 3 · If the owner chooses (c), what the build must handle

From the two notes, for the step that builds it:
- the rule is `bet × 100 ≤ balance`, before the debit, on a PAID round only, beside the level gate; skipped on a free
  round (as Q54 a), or a player could not play free games he has won;
- the platform does not know which bet is the lowest, and must be told, or a player under 10,000,000 coins could
  press nothing;
- a lowered bet waits until COLLECT;
- the client only predicts it; the server decides.

## 4 · The per-agent checks (the lead's snapshots)

| agent | result | usage |
|---|---|---|
| mathematician | **PASS**, 5 paths, all its own | 286,068 tokens, 84 tool uses, 1,626 s |
| product-manager | **PASS**, 2 paths, all its own | 136,994 tokens, 41 tool uses, 168 s |
| project-manager | **PASS**, 3 paths, all its own; BL-1 to Lead Review, Q67–Q75 opened | 120,151 tokens, 28 tool uses, 140 s |

The mathematician read some files with `cat`, `sed` and `grep` in Bash, which its role file does not allow, and
said so itself; so did the project manager. Nothing was written that way.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; 314 tests: 309 pass, 0 fail, 5 skipped (they need
a throwaway Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same; `pnpm sim:bl-1`, the
report's 186 measured lines all reproduced; no `w/mixed`, no secret; no maths, service, platform or client file
changed.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `tools/sim/reports/bl-1.md` | mathematician | **new**: the measurements, in plain words; later, the record of why the ladder is what it is |
| `tools/sim/ladder.ts` | mathematician | **new**: the designs and the player habits as functions, so tests can check them apart from the report |
| `tools/sim/bl-1.ts` | mathematician | **new**: runs the sessions and checks the report's tables; later, a new share is one more row |
| `tools/sim/test/ladder.test.ts` | mathematician | **new**: their tests |
| `docs/gdd/bl-1-bet-ladder.md` | product manager | **new**: the player's side; a file of its own because it is about both games, not one game's GDD |
| `package.json` | lead | `pnpm sim:bl-1`: the report again, in one short command |
| `docs/board/**`, three handoff notes | agents | BL-1 in Lead Review; the questions |
| `docs/decisions.md`, `CLAUDE.md`, this record | lead | the step's lines |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| read `docs/gdd/bl-1-bet-ladder.md`, then § 1 of the report | about five minutes; then the questions in `docs/board/QUESTIONS.md` |
| `pnpm sim:bl-1` | about a minute; it says the report's tables match |
| **break it:** change one percentage in a table of `tools/sim/reports/bl-1.md` and run it again | it FAILS and names the figure. Put it back |
