# Step 86 — SR-3: Synth Run retuned: every three of a kind pays 0.1×, RTP 93.59 %

**What this step did.**
- The mathematician changed Synth Run's pays and reels. Every three of a kind now pays **0.1 × the
  total bet**. The four and five pays are smaller, and high symbols pay clearly more than low. The
  reels are short and even. The RTP stays inside your band of 93 %–94 %.
- The backend made the golden test and the parity test work with decimal pays, and re-recorded both
  golden hashes (they move on purpose).
- The lead checked the agents' numbers independently, then updated every test and document that
  pinned the old pays or strips.
- The project manager opened SR-3 on the board and recorded your three new answers (Q41–Q43).

**Why:** your answers of 2026-12-15 (verbatim in `docs/board/QUESTIONS.md`):
- **Q38:** "for the three symbol it should pay only 0.1"; four and five "whatever you decide, but make
  it look like that the high symbols should be getting better reward and low symbol should be getting
  worse".
- **Q40 a:** "Yes, change reels".
- **Q29:** the band stays 93 %–94 %.
- In this session you chose "Both here, as 85 then 86". Step 85 (decimal pays allowed, nothing moved)
  was finished and checked before this step changed a number.

**Asked in this session, after the mathematician's proposal** (Q41–Q43, all "(Recommended)"):
- hit frequency **33.5 %**;
- reels 4 and 5 stay 11 long, with a wild in view on 6 of their 11 stops (**accept**);
- `betLevels.json`'s stale ceiling text is fixed **now**, so the maths hash moves once.

**Nothing is committed. Nothing was deployed.** Steps 84 and 85 are uncommitted underneath this one.

## THE RESULT

> **Synth Run's RTP is now exactly 695,000 / 742,577 = 93.592988 %**, inside 93 %–94 %. A spin
> wins one time in three (it was one in five), and the swings are smaller.

| | step 83 (live today) | step 86 |
|---|---|---|
| exact RTP | 100,901 / 108,000 = 93.426852 % | **695,000 / 742,577 = 93.592988 %** |
| hit frequency | 18.7685 % | **33.4854 %** (one spin in 2.99) |
| no win | 81.2315 % | 66.5146 % |
| a win LESS than the stake | 0 % (impossible) | **12.1962 %** |
| exactly the stake | 3.5989 % | 0.9241 % |
| MORE than the stake | 15.1696 % | **20.3652 %** |
| volatility (SD of win ÷ bet) | 3.1967 | **2.3167** |
| largest possible win | 144× | **53.3×**, at stops [8, 2, 13, 0, 9] |
| §9.3 ceiling multiplier | 2,500 | **400** |
| strip lengths | 30 / 60 / 60 / 40 / 40 | **17 / 19 / 19 / 11 / 11** |

Share of the RTP: three of a kind 15.70 points, four 40.56, five 37.33.

## 1 · THE NEW MATHS

**Pays (× the total bet):**

| symbol | 3 | 4 | 5 |
|---|---|---|---|
| PIC1 | 0.1 | 3 | 8 |
| PIC2 = PIC3 = PIC4 | 0.1 | 1.5 | 4 |
| A = K = Q = 10 = 9 | 0.1 | 0.5 | 1 |

- Every number you gave was met:
  - a picture's five of a kind is 4× (you said "3 or 4 times");
  - PIC1's is 8×, the one larger pay;
  - a royal's four is 0.5× and its five 1×, so low symbols pay at or below the bet;
  - the volatility is lower, and wins come more often without "a pay line on nearly every spin".
- §8.5's tiers are kept: PIC1 alone, the three pictures identical, the five royals identical. The
  paytable popup therefore has the same pages.

**Reels (ARCHITECTURE Appendix B):**
- Even: each paying symbol has the same number of copies on a reel; PIC1 has half as many on reels
  1–3.
- Reel 1 has no wild; reels 2–5 have two each.
- Reels 1–3 are built from the same four pairs (PIC2 + A, PIC3 + K, PIC4 + Q, 10 + 9), laid X Y X Y.
- Short reels 4 and 5 let a run of three often grow to four or five. That is how small four and five
  pays can still hold the band.

**The order of reels 1–3 sets the hit frequency, not the RTP** (measured; same counts and pays):

| order | hit frequency | volatility | largest win |
|---|---|---|---|
| copies spread apart | 61.27 % | 1.9484 | 23.6× |
| pairs that differ per reel | 44.74 % | 2.1377 | 40.4× |
| **the same pairs on reels 1–3 (built; you chose it)** | **33.49 %** | **2.3167** | **53.3×** |

**What it costs, and you accepted it:**
- a WILD is in view on 6 of 11 stops of reels 4 and 5;
- the strips are short, so a spinning reel repeats quickly;
- reels 1–3 often show the same symbol on their top and bottom rows.

## 2 · THE PROOF

| check | result |
|---|---|
| (A1) line formula = (A2) full enumeration | equal as fractions: 695,000 / 742,577 |
| Monte Carlo, real engine, 1,000,000 spins, seed 20261213 | 93.9257 %, 99 % interval 93.3276 %–94.5237 %: **PASS** (−1.43 SE) |
| final run, 10,000,000 spins | 93.6040 %, 99 % interval 93.4152 %–93.7927 %, SE 0.0733 %: **PASS** (−0.15 SE) |
| can-fail proof, 9 × 3 from 0.1 to 0.2 in memory, 10,000,000 spins | the real maths FAILS against the changed copy by +25.73 SE; the engine moves +1.8976 points against +1.8961 predicted: **shown** |
| the lead's own check | an independent Python scorer, written in this session, re-scored [8,2,13,0,9] (18 lines, 53.3×), [5,4,7,6,2] (0), [16,9,9,1,3] (8×), [15,3,3,5,5] and [16,18,18,10,10] from the JSON files alone, and agreed with the mathematician's hand-worked values on every one. The lead also re-ran `pnpm sim` (93.592988 %, PASS) and `pnpm math:validate` (35 rules) itself. |

The interval is mean ± 2.5758 × SE. `--exhaustive` was not run, because (A) and the Monte Carlo
agree.

## 3 · THE GOLDEN HASHES, OLD → NEW (both moved on purpose)

| | old (step 83) | new (step 86) |
|---|---|---|
| spin | `a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a` | `bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382` |
| maths | `6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc` | `4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c` |

- **Why the maths hash moved:** the pays, the strips, both provenance notes, and the one sentence
  added to `betLevels.json` (Q43, so it moved once, not twice).
- **Why the spin hash moved, two reasons at once:**
  - every golden spin reads its stops from the new strips and its wins from the new pays;
  - the golden now hashes `mult` as whole hundredths (0.1 → `10`).
- **A gap in step 85, found here.** `pnpm golden` stopped on the first 0.1 pay: "mult is 0.1, which
  is not a safe integer". Step 85 changed every reader of a pay except this test helper. Step 85's
  golden passed only because no decimal pay existed yet. The backend fixed it here; its
  `hundredths()` refuses a pay finer than 0.01×, as the simulator does. Step 85's record carries a
  dated note pointing here.
- `pnpm golden` now reads **same** for both.

## 4 · THE AGENTS' CALLS AND THEIR GATE RESULTS (snapshot checks)

Every file git tracks or would track was hashed before each call and after it. Each changed path's
owner was checked against `docs/team/ownership.json`.

| call | gate | files | usage |
|---|---|---|---|
| mathematician (the retune) | **PASS** | `games/synth-run/math/{paytable,reelStrips}.json`, `tools/sim/test/crosscheck.test.ts`, `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-15-mathematician-SR-3.md` | 366,320 tokens · 119 tool calls · 1,655 s |
| mathematician, resumed twice (Q43; then the report's maths hash) | **PASS** | `games/synth-run/math/betLevels.json` (one sentence of text, no value), `tools/sim/reports/synth-run-rtp.md`, its note | 6,166 tokens · 7 tool calls · 46 s |
| backend | **PASS** | `games/synth-run/service/test/{golden.ts,golden.json,parity.test.ts}`, `games/synth-run/service/src/{spin,rng}.ts` (comments only; the lead checked `git diff -U0`: no code line changed), `docs/handoffs/2026-12-15-backend-SR-3.md` | 154,929 tokens · 65 tool calls · 452 s |
| project manager | **PASS** | `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-15-project-manager-SR-3.md` | 122,437 tokens · 25 tool calls · 192 s |

- During the calls the lead edited only its own files (ARCHITECTURE, ERRATA, the contracts, the
  engine's comments, the validator's messages, the two tests, this record).
- **One deviation, reported by the mathematician itself:** to choose the design it ran `node` on
  throwaway scripts in the session's scratchpad, outside its own paths. Its role allows `node` only on
  files inside its paths. Nothing in the repository came from them, and they wrote nothing there.

## 5 · EACH FILE, AND WHY

### Changed by the agents (explained in their notes)

| file | by | what changed | what would have broken otherwise |
|---|---|---|---|
| `games/synth-run/math/paytable.json` | mathematician | All 27 pays (§1). The provenance is rewritten, step 83's text kept word for word after SUPERSEDED. | — (this is the change) |
| `games/synth-run/math/reelStrips.json` | mathematician | New `base` strips and `stripLengths`; the provenance rewritten the same way. | — |
| `games/synth-run/math/betLevels.json` | mathematician | One sentence of text: the ceiling is now 400×, and the top bet's bound is 22,517,998,136,852 (Q43). No value changed. | The ladder's own record would state a ceiling that no longer exists. |
| `tools/sim/test/crosscheck.test.ts` | mathematician | The engine and the scorer are compared in hundredths. A new test of your hard requirements (every three of a kind 0.1; high above low). SR-3's hand-worked cases. 32 → 33 tests. | Failures on float sums and on the old stops |
| `tools/sim/reports/synth-run-rtp.md` | mathematician | SR-3 is the headline, with SR-2 and SR-1 kept as history, and the final maths hash. | A report describing maths that no longer exists |
| `games/synth-run/service/test/golden.ts` | backend | `hundredths()`: `mult` is hashed as whole hundredths, or refused. The header documents the line format and why. | `pnpm golden` and the golden test stop on 0.1 |
| `games/synth-run/service/test/golden.json` | backend | Both hashes re-recorded by hand, with a note key: old → new and the reasons. | The golden test fails |
| `games/synth-run/service/test/parity.test.ts` | backend | Compared in hundredths (`independentScorerInHundredths`, × bet ÷ 100, exact). The five cases are re-worked by hand on the new strips (8×, 11.6×, 0, 53.3× on exactly 18 lines, a wrap that pays 0). `MIN_WINNING` is back to `SPINS / 4`: about 33,485 winners are expected, SD about 149, so 25,000 is about 57 SD below. The can-fail change is 9 × 3 from 0.1 to 0.2. | 9 of 18 failures |
| `games/synth-run/service/src/spin.ts`, `src/rng.ts` | backend | Comments only: the strip lengths; the modulo bias for 17-, 19- and 11-long strips (about 1 in 253, 226 and 390 million). | Wrong comments only |

### Changed by the lead

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/math-engine/test/realData.test.ts` | Strip lengths pinned as [17,19,19,11,11]. The game's paytable compared with the retuned table typed out here. [5,4,7,6,2] re-traced: still a loss, now because reel 2's top is a WILD but reel 3 shares nothing with reel 1. The worked spin is now [8,2,13,0,9], the largest win: **410,000** on the straights (line 1 Q × 3 at 0.1, line 3 PIC4 × 5 at 4), **5,330,000** on all fifty (18 lines, every one listed). Line 49 stays the wild-assisted five off the straight rows. "Sums to its lines" uses `Math.round(mult × bet)`, the engine's rule. The ceiling's top multiplier is 8. The FINDING's cells are PIC3, 10, A. | 8 failures |
| `client/test/paytable.test.ts` | PIC1 × 5 at 100,000 = **800,000**; 9 × 3 at 10,000,000 = **1,000,000**. | 1 failure |
| `tools/math-validate/index.ts` | Messages only, no rule changed. R6 quotes **1.3× / 25× / 1,250×** (worked in the comment: 0.5 + 8 × 0.1; 8 + 3 × 4 + 5 × 1; × 50). L1 gives the 400× cap. C1 gives the bet bound **22,517,998,136,852**. | An operator reads wrong figures exactly when the maths is broken. |
| `packages/math-engine/src/index.ts` | Two comments said the strips are 30, 60, 60, 40, 40. | Wrong comments only. |
| `packages/contracts/src/index.ts` | Comment examples: the `LineWinEvent` is now line 11 of [8,2,13,0,9], `Q WILD WILD WILD`, **mult 0.5, win 50,000** (a decimal pay, asserted in `realData.test.ts`). The `SlotConfig` example's strips and paytable. `SlotSpinOutcome` and `SpinResult`: totalWin 5,330,000, balance 56,510,000. | Wrong documentation only. |
| `ARCHITECTURE.md` | §8.1: the new lengths and why. §8.5: the new table and a dated paragraph; step 83's table kept as history. §9.3: 400 and 22,517,998,136,852, with the old figures kept. §9.4: 4,000,000,000. §12.2: the new worked spin. §18: the strips and line-win lines. Appendix B: the new strips and counts, generated from `reelStrips.json`; step 83's are kept below as history. §19's table: the golden hashes the next Lambda must keep, with step 83's kept beside them. | Stale authority. |
| `ERRATA-design-brief.md` | §5.3: 400 and the new bet bound. §6.2: R6's figures recomputed (kept paired with R6). §6.3: the new pays. Every old figure is kept. | Stale authority; R6 and §6.2 out of pair. |
| `.claude/agents/mathematician.md`, `.claude/agents/backend.md` | The mathematician's: a dated line that you lifted P6 once more for SR-3. **NOT DONE: the golden hashes each role file quotes as "must stay the same" (`.claude/agents/backend.md` line 69, `.claude/agents/mathematician.md` line 72) still read step 83's `a0531e79…b07a` / `6d1797ee…2bcc`.** The auto-mode permission check refused the lead's edit to the role files. It waits for your approval (§6). | Both agents would report the correct hashes as "live behaviour changed: stop". |
| `CLAUDE.md`, `docs/decisions.md`, this file | The record. | — |

**Not changed, on purpose:**
- `_fixtures.ts` and `evaluateSpin.test.ts`'s hand-worked unit tests, which run on §8.5's ORIGINAL
  table, as at step 83, so a retune is not reported as a broken engine.
- `paylines.json`, `symbols.json`, `config.json`, and `betLevels.json`'s values (only its text).
- Old step, run and release records that quote old figures: they were true when written.
- `docs/reference/mock-game.png` and `tools/assetgen/mock.py`. The picture still shows step 09's
  strips. At [5,4,7,6,2] the new strips would show K PIC3 K / WILD 10 9 / PIC2 A PIC1 / WILD PIC2 A
  / 9 PIC1 A; this is recorded in the FINDING test.
- `services/platform/config/levels.json`: XP is the total bet, so the RTP does not touch the level
  curve.

## 6 · OPEN QUESTIONS

- **Q41–Q43: answered by you in this session** (QUESTIONS.md, by the project manager): 33.5 %; accept;
  fix now.
- **Q44 (backend), Open:** `games/synth-run/service/src/math.ts:206` still quotes §9.3's old worked
  example, "50 × 50 = 2,500" (now 50 × 8 = 400). Nothing breaks, because the code reads the files.
  (a) the backend updates the comment in a later session; (b) leave it. Recommendation: **a**.
- **Q30 (mathematician, step 83)** was answered on 2026-12-14, "All as recommended" (a: accept the
  uneven-looking reels). SR-3's reels are even, so the answer no longer has anything to apply to; the
  project manager left its row as it is.
- **Stale board lines the project manager found and left alone** (outside SR-3): SR-2 still calls
  Q30 and Q31 Open, BL-1 calls Q26–Q28 Open, and SR-1 calls Q22 Open. All were answered. Each is one
  dated line in a later board session.
- **For you, not a question:** the two role files' golden hashes (§5): approve the lead's edit, or
  make it yourself.

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass: chars 394 text / 256 binary; overlay-cover 79 files; ownership **650 files**, 6 owners, 60 patterns; eslint |
| `pnpm test` | pass: contracts 7, math-engine 59, platform 11, client 36, Synth Run service 18, simulator **33** = **164**, 0 failed |
| `pnpm math:validate` | pass, 35 rules |
| `pnpm golden` | spin `bfa6abac…b382`, maths `4c1d4ed8…452c`: **same** |
| `pnpm sim` (exact) | 695,000 / 742,577 = 93.592988 %, inside 93 %–94 %; Monte Carlo PASS −1.43 SE |
| `pnpm sim --spins 10000000` | the mathematician's run: PASS −0.15 SE (not re-run by the lead) |
| no `w/mixed` · no secret added | 0 · 0 |

## 8 · RELEASE NOTE (not done here: nothing is deployed or committed)

- **The Synth Run Lambda must be redeployed** for the new maths. Until then production plays step
  83's maths (and step 85's rounding is not live either), whatever `main` says.
- **Deploy with nobody playing** (Q28 a, Q31 a): close the game everywhere, wait a minute, and read
  the platform's last log lines. Then reload any open browser. A browser that opened Synth Run before
  the deploy holds the old 30 / 60 / 60 / 40 / 40 strips and would draw the wrong symbols; the money
  stays right, because the server decides it.
- Package from this tree with `pnpm deploy`. `pnpm golden` reading **same** confirms that the package
  carries the new strips with the new pays.
- Steps 85 and 86 must ship together: step 86's 0.1 pays need step 85's engine (the rounding) and
  validator (P6), or the service refuses to start (P6 would reject 0.1).

## WHAT TO RUN — AND TRY TO BREAK

1. **The exact figure and a quick Monte Carlo:**
   ```powershell
   pnpm sim
   ```
   Expect `695,000 / 742,577 = 93.592988 %`, hit frequency `2,055 / 6,137 = 33.4854 %`, volatility
   `2.3167`, largest `53.3×` at `[8, 2, 13, 0, 9]`, and (B) `93.9257 %` **PASS −1.43**. About 5 s.
2. **The final run** (about 40 s): (B) `93.6040 %`, **PASS −0.15**.
   ```powershell
   pnpm sim --spins 10000000
   ```
3. **Both hashes:**
   ```powershell
   pnpm golden
   ```
   Both **same**: spin `bfa6abac…b382`, maths `4c1d4ed8…452c`.
4. **Break the maths, then undo each change:**
   - Set `"9": { "3": 0.2` in `paytable.json`. `pnpm math:validate` still passes (0.2 is legal).
     `pnpm sim` prints **95.489087 %**, outside the band. `pnpm test` fails: the simulator's
     "owner's hard requirements" test, the golden, `realData.test.ts`'s paytable check, and the
     parity test's can-fail case ("was not flagged").
   - Set `"A": { "4": 0.505`. The validator passes (0.505 × every bet is whole), but `pnpm sim` and
     `pnpm golden` refuse it: "finer than a hundredth". This is the accepted mismatch from step 85.
   - Re-order reel 1 without changing its counts (`PIC2 A PIC3 K PIC4 Q 10 9 PIC1 PIC2 A PIC3 K PIC4
     Q 10 9`). `pnpm sim` prints the SAME RTP, 695,000 / 742,577, but the hit frequency rises to
     about 39.7 %: the order sets how often you win, not how much you get back.
   - Put a `WILD` on reel 1: R6 fails, quoting **1.3× / 25× / 1,250×**.
5. **Break the golden:** in `games/synth-run/service/test/golden.ts`, change `hundredths(e.mult,`
   back to `int(e.mult,`. `pnpm golden` stops with "mult is 0.1, which is not a safe integer". That
   was the step-85 gap. Put it back.
6. **Play it** (local, production builds). Run `pnpm -r build`, then in three terminals `pnpm slot`,
   `pnpm platform` and `pnpm dev`. You should see:
   - about one spin in three win;
   - some wins SMALLER than the bet (a three of a kind at 100,000 pays 10,000);
   - wilds often in view on reels 4 and 5.

   Open the paytable at 100,000: PIC1 reads 800,000 / 300,000 / 10,000, and a royal 100,000 /
   50,000 / 10,000. With `pnpm slot:debug`, the forced stops `[8,2,13,0,9]` pay 53.3 × the bet
   (5,330,000 at 100,000) on 18 lines.
