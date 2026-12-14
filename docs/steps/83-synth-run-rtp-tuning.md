# Step 83 — SR-2: Synth Run's RTP tuned from 639 % to 93.4 %

**What this step did.**
- The mathematician changed Synth Run's pays and reel strips so that its RTP lands inside the owner's
  band of 93 %–94 %, and proved it with the simulator.
- The backend re-recorded the golden hashes and moved the parity test onto the new strips (still 0
  differences).
- The lead checked the agents' numbers independently, then updated every test and document that
  pinned the old pays or strips.
- The project manager opened SR-2 on the board and copied the two new questions.

**Why:** the owner's answers of 2026-12-14. Q19 b: tune Synth Run "by adjusting the value of the
winning provided by particular symbols or by changing the reel set so that less wild or less paying
symbols occur", so balances fall. Q29 a: the target is 93 %–94 %. Q21 was the lead's choice: fix the
stale "nothing has simulated a spin" notes in this same change, so the maths hash moves once. Q20: no
100,000,000-spin run, and everything runs locally.

**Confirmed with the owner before anything was written** (this session): "Yes, proceed". It is step
83, the strips may be longer than 30, and §8.5's tiers are kept.

**Nothing is committed. Nothing was deployed.** Steps 80–82 are uncommitted underneath this one, in
the same files.

## THE RESULT

> **Synth Run's RTP is now exactly 100,901 / 108,000 = 93.426852 %** (it was 639.288066 %). On
> average a spin now keeps 6.57 % of its stake, so balances fall over time.

| | before (SR-1, step 81) | now (step 83) |
|---|---|---|
| RTP (exact) | 155,347 / 24,300 = 639.288066 % | **100,901 / 108,000 = 93.426852 %** |
| hit frequency (exact) | 45.3222 % (one spin in 2.2) | **2,027 / 10,800 = 18.7685 %** (one in 5.3) |
| a spin pays exactly the stake (1×) | never (the smallest win was 2×) | 3.5989 % |
| a spin pays more than the stake | 45.3222 % | 15.1696 % |
| volatility (SD of win ÷ total bet) | 12.8769 | **3.1967** |
| largest possible win | 365×, on 2 combinations | **144×**, on 2 of 172,800,000, first at stops [10, 1, 2, 23, 6] |
| stop combinations | 30^5 = 24,300,000 | 30 × 60 × 60 × 40 × 40 = 172,800,000 |

## 1 · WHAT CHANGED IN THE MATHS, AND WHY

**The pays.** The tiers are kept (§8.5): PIC1 alone, PIC2 = PIC3 = PIC4, the five royals equal.

| symbol | before (3 / 4 / 5) | now (3 / 4 / 5) |
|---|---|---|
| PIC1 | 8 / 20 / 50 | **5 / 12 / 50** |
| PIC2, PIC3, PIC4 | 5 / 12 / 30 | **2 / 5 / 20** |
| A, K, Q, 10, 9 | 2 / 5 / 15 | **1 / 3 / 7** |

PIC1 × 5 stays at 50, so §9.3's ceiling (2,500 × the total bet) and every note that states it are
still true. `betLevels.json` is not touched.

**The strips.** Lengths are 30 / 60 / 60 / 40 / 40 (they were five of 30). There is still no wild on reel
1 and two on each of reels 2–5. Reel 1 favours A, K and PIC2; reel 2 favours Q, 10 and PIC3; reel 3
favours 9, PIC4 and PIC1. Reels 4 and 5 are near even. The full strips and counts are in ARCHITECTURE
Appendix B.

**Why the strips had to change, not only the pays.**
- Every pay is a whole multiple of the WHOLE total bet, and each row must rise strictly (P6, P7), so
  the lowest row allowed is 1 / 2 / 3 and every win is at least the stake.
- On the old strips even that minimum paytable returns **183.551440 %** (the mathematician's figure;
  the lead's earlier "roughly 120 %" was the three-of-a-kind term alone).
- So the only lever is how often ONE line is a run of three. Making reels 1–3 favour different
  symbols took it from 3.04 % to exactly **0.9 %**. The pays were then set to land in the band.

**What the owner will notice in play:** each of reels 1–3 mostly shows three symbols, and wins come
about one spin in five instead of one in two. That is a new open question (§6, Q30).

## 2 · THE PROOF

**(A) Exact.** The simulator's line formula and its full enumeration of all 172,800,000 combinations
agree as fractions: 100,901 / 108,000. The enumeration took 0.3 s.

**The lead's independent check** used its own throwaway script, outside the repository, reading only
the JSON files (no engine, no simulator). It gives **100901/108000 = 93.426852 %**, the same fraction.

**(B) Monte Carlo through the real engine** (xoshiro128**, local, in process). The interval is mean ±
2.5758 × s/√N.

| run | N | seed | RTP | 99 % interval | hit frequency | check |
|---|---|---|---|---|---|---|
| mathematician, first | 1,000,000 | 20261213 | 93.7212 % | 92.8926–94.5498 % | 18.7532 % | PASS −0.91 SE |
| mathematician, final | 10,000,000 | 20261213 | 93.7421 % | 93.4809–94.0032 % | 18.7922 % | **FAIL −3.11 SE** |
| mathematician, extra | 10,000,000 | 1 / 2 / 3 / 4 | 93.4534 / 93.4920 / 93.5022 / 93.2855 % | each contains (A) | ≈ 18.77 % | PASS (−0.26 / −0.64 / −0.74 / +1.40) |
| **the lead** | **10,000,000** | **424242** | **93.4616 %** | **93.2008–93.7225 %** | **18.7642 %** | **PASS −0.34 SE**, 44.6 s |

**The one FAIL is kept on record, not replaced.**
- The final run on the default seed fell 3.11 standard errors from the exact figure. A gap that large
  happens about once in 535 runs.
- The simulator's rule says a FAIL means "look". The mathematician looked: the real engine scored every
  one of the 172,800,000 combinations (`pnpm sim --exhaustive`, 758 s). Its histogram equals the exact
  enumeration's in every bin, so the engine's own exact RTP is the same 100,901 / 108,000.
- The FAIL is therefore sampling, not a disagreement. Five other 10,000,000-spin runs, the lead's
  included, pass.
- **Consequence for the owner:** `pnpm sim --spins 10000000` with the default seed prints FAIL and
  exits 1. That is expected and explained in the report.

**It can fail.** In an in-memory copy, 9 × 3 changes from 1 to 2: predicted +6.2963 points, giving
99.723148 %. It fails against the real run by about +59 standard errors. The engine on the changed copy
moves +6.29 points.

**Parity (the backend):**
- 100,000 forced spins: 19,012 winning, 45,514 line wins, **0 differences**.
- 100,000 rolled spins: 18,816 winning, **0 differences**.
- Five hand-picked cases, each at all 10 bet levels:

| stops | case | pays |
|---|---|---|
| [12, 21, 2, 10, 4] | PIC1 × 5, line 2 | 110× |
| [11, 2, 2, 5, 7] | PIC1 + four wilds, line 1 | 125× |
| [0, 0, 0, 0, 0] | no win | 0× |
| [10, 1, 2, 23, 6] | the largest win | 144× |
| [29, 59, 59, 39, 39] | wraparound | 4× |

- The lead traced all six stop sets used in this step with its own script; every grid and total
  matches.

## 3 · THE GOLDEN HASHES, OLD → NEW (both moved on purpose)

| | old (step 82) | new (step 83) |
|---|---|---|
| spin | `f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2` | `a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a` |
| maths | `849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05` | `6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc` |

- **Why the maths hash moved:** it covers every value and note in the maths folder. The pays, the
  strips and both provenance notes changed.
- **Why the spin hash moved:** every golden spin reads its stops from the new strips and its wins from
  the new pays.
- `pnpm golden` now reads **same** for both.

## 4 · THE AGENTS' CALLS AND THEIR GATE RESULTS (snapshot checks)

Every file git tracks or would track was hashed before the first call and after each one. Each changed
path's owner was checked against `docs/team/ownership.json`. `pnpm gate <agent>` compares with HEAD,
so it also counts steps 80–82's uncommitted work; both agents saw it fail on that alone and said so.

| call | gate | files | usage |
|---|---|---|---|
| mathematician | **PASS** | `games/synth-run/math/{paytable,reelStrips}.json`, `tools/sim/{exact,index,montecarlo}.ts`, `tools/sim/test/{crosscheck,exact}.test.ts`, `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-14-mathematician-SR-2.md` | 300,151 tokens · 113 tool calls · 1,729 s |
| backend | **PASS** | `games/synth-run/service/test/{golden.json,parity.test.ts}`, `games/synth-run/service/src/{spin,rng}.ts` (comments only, checked: no code line changed), `docs/handoffs/2026-12-14-backend-SR-2.md` | 123,291 tokens · 57 tool calls · 406 s |
| project manager | **PASS** | `docs/board/BOARD.md` (SR-2 opened in Lead Review; two dated lines on SR-1, nothing rewritten), `docs/board/QUESTIONS.md` (Q30, Q31; Q1–Q29 untouched), `docs/handoffs/2026-12-14-project-manager-SR-2.md` | 80,522 tokens · 18 tool calls · 123 s |

Between the first snapshot and the mathematician's, three more files changed: `docs/board/QUESTIONS.md`,
`docs/decisions.md` and `docs/steps/82-bet-ladder.md`. These were the OTHER lead session recording the
owner's Q21, Q23, Q28 and Q29 answers, not an agent.

## 5 · EACH FILE, AND WHY

### Changed by the agents (explained in their notes)

| file | by | what changed | what would have broken otherwise |
|---|---|---|---|
| `games/synth-run/math/paytable.json` | mathematician | All 27 pays (§1). The provenance is rewritten: the tuning, its reason and its RTP. The old "Nothing has simulated a spin" text is kept word for word after a SUPERSEDED marker (Q21). | — (this is the change) |
| `games/synth-run/math/reelStrips.json` | mathematician | New `base` strips. `allThirtyToday` renamed `stripLengths`. The provenance is rewritten the same way (Q21). | — |
| `tools/sim/exact.ts`, `index.ts`, `montecarlo.ts` | mathematician | The enumeration records the largest win's stops. The report prints the 1× and the 2×-or-more shares. New `--exhaustive`: the real engine on every combination. | nothing; `--exhaustive` is what settled the FAIL |
| `tools/sim/test/crosscheck.test.ts`, `exact.test.ts` | mathematician | [0,0,0,0,0] re-traced on the new strips. New tests: the largest-win stops, the hand-worked SR-2 stops (both scorers, line by line), and the engine on every combination of a toy machine. 18 → 21 tests. | `pnpm sim:test` fails on the old [0,0,0,0,0] trace |
| `tools/sim/reports/synth-run-rtp.md` | mathematician | Headline: the tuned game. SR-1's 639.288066 % is kept as a History section. | a report describing maths that no longer exists |
| `games/synth-run/service/test/golden.json` | backend | Both hashes, re-recorded by hand. One new note key gives old → new and the reason. | the golden test fails |
| `games/synth-run/service/test/parity.test.ts` | backend | The five cases re-found (above). The winning-spin floor `SPINS / 4` → `MIN_WINNING = SPINS / 8`: about 18,769 winners expected, SD about 124, so 12,500 is about 50 SD below. The can-fail change is now 9 × 3 from 1 to 2. | 6 failures (the floor twice, four cases on old stops) |
| `games/synth-run/service/src/spin.ts`, `src/rng.ts` | backend | Comments only: strip lengths, and the modulo bias for 60- and 40-long strips (still about 1 in 10^8). | wrong comments only |

### Changed by the lead

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/math-engine/test/realData.test.ts` | Strip lengths pinned as [30,60,60,40,40]. The game's paytable compared with the tuned table, typed out here (`TUNED_PAYTABLE`), with an assertion that the fixture differs. [5,4,7,6,2] re-traced: still a loss, for a new reason (reels 1 and 2 share a 10, reel 3 has no 10 and no wild). The worked spin [25,23,26,19,18] (4,700,000) is replaced by [12,21,2,10,4]: 5,000,000 on the straights, **11,000,000** on fifty lines (lines 2, 8, 38 and 49; line 49 is still the wild-assisted five of a kind off the straight rows). The FINDING test's cells are now PIC2, 10, A, with a note that `mock-game.png` shows the old strips. The sweep's stops use each reel's own length. One test renamed (the windows are 230, not 150). | 6 failures (lengths, the paytable, the trace, both worked-spin tests, the FINDING) |
| `packages/math-engine/test/_fixtures.ts` | Docstring only: the fixture is now §8.5's ORIGINAL table, kept on purpose for the unit tests. **No value changed.** | — |
| `packages/math-engine/src/index.ts` | Two comments said the strips are 30 long. | wrong comments only (no code changed) |
| `client/test/paytable.test.ts` | 9 × 3 at 10,000,000 = 10,000,000 (was 20,000,000). | 1 failure |
| `packages/contracts/src/index.ts` | Comment examples: the `SlotConfig` paytable and first strip symbols; the `LineWinEvent` (now line 8 of the new spin, still 5 × 100,000); `SlotSpinOutcome` and `SpinResult` (stops [12,21,2,10,4], 11,000,000). | wrong documentation only |
| `tools/math-validate/index.ts` | R6's message quoted 36× / 215× / 10,750×, computed from §8.5's table. Recomputed from the tuned pays: **18× / 145× / 7,250×**. No rule changed. | an operator reads wrong figures when the maths is broken |
| `ARCHITECTURE.md` | §8.1: the strips' lengths and why. §8.5: the tuned table plus a dated note on the original and the RTP. §12.2's worked example is marked as history, with the new spin. §18: the strips line. Appendix B: the tuned strips and counts, with the old ones kept below as history. §19.S's hash table. | stale authority |
| `ERRATA-design-brief.md` | §6.2: the R6 figures recomputed (kept paired with R6). §6.3: a dated note with the tuned pays. The old figures stay. | stale authority; R6 and §6.2 out of pair |
| `.claude/agents/backend.md`, `.claude/agents/mathematician.md` | The golden hashes each role must keep "the same" are now the new ones. The mathematician's file gains a dated line: the owner lifted P6 once for SR-2, and it applies again. | both agents would report the correct hashes as "live behaviour changed: stop" |
| `CLAUDE.md` | The current-step line. | — |
| `docs/decisions.md`, this file | The record. | — |

**Not changed, on purpose:**
- `betLevels.json` and the other maths files;
- `_fixtures.ts`'s values and `evaluateSpin.test.ts`. Their hand-worked unit tests run on a fixed
  table, so tuning the game is not reported as a broken engine (the mathematician's recommendation,
  taken by the lead; a decisions line);
- old step, run and release records that quote the old figures: they were true when written;
- `docs/reference/mock-game.png` and `tools/assetgen/mock.py`: the picture shows the old strips at
  [5,4,7,6,2] (a design mock, recorded in the FINDING test; not redrawn here);
- `services/platform/config/levels.json`: XP = the total bet, so RTP does not touch the level curve.
  Balances now fall, so a player's time to a level depends on how long the bankroll lasts. Not
  measured here.

**The paytable popup at 10,000,000 — reasoned, not screenshotted.**
- The widest number on it is still PIC1 × 5 = 500,000,000, the same string step 82 showed fitting.
- Every other figure is no wider than before: PIC2–4 × 5 = 200,000,000 (was 300,000,000); royals × 5 =
  70,000,000 (was 150,000,000).
- The tiers are unchanged, so the pages are too. The paging test passes.
- Try it yourself below.

## 6 · NEW OPEN QUESTIONS (copied to QUESTIONS.md by the project manager as Q30 and Q31)

1. **Q30 (mathematician) The reels look uneven:** each of reels 1–3 mostly shows three symbols.
   - (a) accept;
   - (b) a later architecture change allowing pays smaller than the stake;
   - (c) fewer paylines.
   - Recommendation: **a**.
2. **Q31 (backend) A browser open across the Lambda redeploy** keeps the old 30-long strips from its config.
   - The new stops (up to 59) would draw the wrong symbols.
   - The money stays right, because the server decides it.
   - The lead checked `client/src/game/SlotModel.ts`: every stop is wrapped `% n` of the strip the
     client holds, so there is no crash, only a wrong picture. Reasoned, not tested.
   - Options:
     - (a) deploy with nobody playing, then reload;
     - (b) a later client step re-fetches the config;
     - (c) accept.
   - Recommendation: **a**.

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass: chars 384 text / 252 binary; overlay-cover 79 files; ownership **636 files**, 6 owners, 60 patterns; eslint |
| `pnpm test` | pass: contracts 7, math-engine 58, platform 11, client 35, Synth Run service 18, simulator **21** (was 18) = **150**, 0 failed |
| `pnpm math:validate` | pass, 34 rules |
| `pnpm golden` | spin `a0531e79…b07a`, maths `6d1797ee…2bcc`: **same** |
| `pnpm sim` (exact) | 100,901 / 108,000 = 93.426852 %, inside 93 %–94 % |
| no `w/mixed` · no secret added | 0 · 0 |

## 8 · RELEASE NOTE (not done here: nothing is deployed or committed)

- **The Synth Run Lambda must be redeployed** for the new maths. Until then production plays the old
  maths, whatever `main` says.
- **Deploy with nobody playing** (Q28 a; the step-82 release note's step 0): close the game
  everywhere, wait a minute, read the platform's last log lines. Then reload any open browser
  (Q31).
- Package from this tree with `pnpm deploy`. `pnpm golden` reading **same** on this tree confirms the
  package carries the new strips WITH the new pays (the slot service reads all six maths files at load).
- A round reserved before the deploy and retried after it is rolled and scored fresh on the new maths
  in one invocation (§7.4), so it is never scored half old, half new. Settled rounds keep their stored
  result.
- Step 82's ladder ships in the same merge; its release order (the Lambda first, then `main`) applies.

## WHAT TO RUN — AND TRY TO BREAK

1. **The exact figure, and a quick Monte Carlo:**
   ```powershell
   pnpm sim
   ```
   Expect `100,901 / 108,000 = 93.426852 %`, hit frequency `18.7685 %`, largest `144×` at
   `[10, 1, 2, 23, 6]`, and (B) 1,000,000 spins `93.7212 %` PASS. About 6 seconds.
2. **A seed of your own** (any number): about 99 seeds in 100 PASS.
   ```powershell
   pnpm sim --spins 1000000 --seed 42
   ```
3. **The FAIL that is on record** (about 2 minutes): prints FAIL −3.11 and exits 1. Then read
   "the FAIL" in `tools/sim/reports/synth-run-rtp.md`.
   ```powershell
   pnpm sim --spins 10000000
   ```
4. **Break the maths, then undo each change:**
   - Put a `WILD` anywhere in reel 1's strip: `pnpm math:validate` fails R6, quoting **18× / 145× /
     7,250×**, and `pnpm sim` refuses.
   - Change `"9": { "3": 1` to `2` in `paytable.json`: `pnpm sim` prints **99.723148 %**, out of the
     band; `pnpm test` fails in the service's golden and in `realData.test.ts`'s paytable check.
   - Make two neighbours equal (reel 2, position 1, `10` → `Q`): R5 fails, naming position 0→1.
5. **Play it** (local, production builds, as step 82). Run `pnpm -r build`, then in three terminals
   `pnpm slot`, `pnpm platform` and `pnpm dev`. You should see:
   - wins about one spin in five;
   - every win at least the stake;
   - reel 1 mostly A, K and PIC2.

   Open the paytable at 10,000,000: PIC1 × 5 reads 500,000,000 and fits; the royals read
   10,000,000 / 30,000,000 / 70,000,000. With `pnpm slot:debug`, the forced stops
   `[12,21,2,10,4]` pay 110 × the bet (11,000,000 at 100,000).
6. `pnpm golden`: both **same**. `pnpm test`: 150 pass.

**Found by the project manager, left alone (outside SR-2):** BL-1's ticket still calls Q26–Q28 "all
Open", but all three were answered on 2026-12-14. Fixing it is one dated line in a later board session.
