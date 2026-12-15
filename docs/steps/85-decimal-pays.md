# Step 85 — Pays may be decimals of the total bet, rounded to the nearest coin (no spin pays differently)

**What this step did.**
- A pay in `paytable.json` may now be a **decimal multiplier of the whole total bet**: `0.1` means a
  tenth of the bet. Until today every pay had to be a whole number, so the smallest win was the
  whole stake.
- A line win is the pay × the total bet **rounded to the nearest whole coin**.
- Everything that reads a pay now accepts a decimal: the engine, the validator, the simulator, the
  paytable screen and the contract's comments. ARCHITECTURE and ERRATA record the reversal.
- **No number in the game changed.** Today's pays are still 5 / 12 / 50, 2 / 5 / 20 and 1 / 3 / 7.
  The same stops pay the same coins, and the simulator still says 93.426852 %. Step 86 writes the
  first decimal pays.

**Why:** the owner's rulings of 2026-12-15 (verbatim in `docs/board/QUESTIONS.md`):
- **Q36 b:** "change my rule that the pay line win should be a multiplier of the bet. It can be a zero
  point 0.1, 0.2 of the bet value too."
- **Q39 b**, asked in this session: "replace the 1 multiplier with 0.1 [...] You just don't divide that
  by 100". He was then shown that 2.3 × 100,000 = 229,999.99999999997 in JavaScript (8 of 110 pay × bet
  products are not whole, measured). His answer: "We will not have decimal values as a reward. We have
  to round it off to the nearest integer value."
- **Steps 85 and 86 in one session:** asked whether the retune waits for its own session (rule 1), he
  chose "Both here, as 85 then 86". Step 85 was finished and checked before step 86 changed a number.

**Not chosen:** the lead's recommendation for Q39 was whole numbers in HUNDREDTHS in the file
(10 = 0.1×). The owner chose decimals in the file. The simulator still counts in hundredths
**internally** (§2), because its exact maths needs whole numbers. That is invisible in the files.

**Nothing is committed. Nothing was deployed.** Step 84's record is uncommitted underneath this one.

## 1 · THE RULE, AND WHY THE ROUNDING NEVER DECIDES A WIN

```
lineWin  = round( paytable[symbol][count] × totalBet )    ← nearest whole coin (Math.round)
totalWin = sum of every winning line                       ← whole coins, as before
```

- **Rounded, never floored.** 2.3 × 100,000 is 229,999.99999999997 in JavaScript. A floor or a
  truncation would pay 229,999; rounding pays 230,000, the intended amount.
- **Rounding only removes float error.** The new validator rule **C2** multiplies every pay by every
  bet level. Each product must already be within a millionth of a coin of a whole number; otherwise the
  folder is refused, naming the pay and the bet.
  - Example of a pay C2 refuses: 0.15 on a bet of 100,050 gives 15,007.5 coins. Without C2 the
    rounding would quietly pay 15,008.
  - With pays in hundredths (0.01×), every bet level must divide by 100. Today's ladder (100,000 to
    10,000,000) does.
- **Whole pays are untouched.** `Math.round` of an exact whole number is that number. The golden spin
  hash proves it: 100,000 spins at every bet level, unchanged (§3).
- **Money is still whole coins (§9.1).** Only a win is rounded, never a stake or a balance. The engine
  still refuses a fractional bet.

## 2 · THE SIMULATOR (the mathematician's)

The mathematician's job; its note is `docs/handoffs/2026-12-15-mathematician-step-85.md`.

- **It counts every win in whole hundredths of the total bet, internally,** and prints everything back
  in × the total bet (`0.1` prints as `0.1`, not `10`). Its exact formula stays whole numbers (BigInt)
  with a factor 100 in the denominator, so "(A1) = (A2)" is still an exact equality of fractions.
- **It refuses a pay finer than 0.01×** (`pnpm sim --change 9:3:0.125` is refused, naming the pay).
- **It refuses to run the engine at a bet where a pay × bet is not a whole coin** (the mathematician's
  own safeguard). Such a bet never occurs on the real ladder; C2 already forbids it there.
- **"More than the stake" now means a win over 1×.** Until today the test was "2× or more", which was
  the same thing only while every win was whole. Today's figure is unchanged: 15.1696 %.
- `--change sym:count:value` accepts a decimal, still in memory only.

**`pnpm sim` is unchanged for today's maths.** The mathematician compared it line by line with a run
made before any edit. The only differences are the timings and the "(over 1×)" label:

| | value |
|---|---|
| exact RTP | 100,901 / 108,000 = **93.426852 %** |
| hit frequency · SD · largest win | 18.7685 % · 3.1967 · 144× at [10, 1, 2, 23, 6] |
| Monte Carlo, 1,000,000 spins, seed 20261213 | 93.7212 %, 99 % interval 92.8926 %–94.5498 %: **PASS**, −0.91 SE |

**A decimal, measured, nothing tuned:** `pnpm sim --change 9:3:0.1` (only 9 × 3 at 0.1):
- exact 94,781 / 108,000 = 87.760185 %;
- the real engine gives 88.1025 %, 99 % interval 87.2879 %–88.9171 % over 1,000,000 spins: PASS;
- 1.9418 % of spins win between 0× and 1×. Those wins could not exist before today.

**One mismatch, recorded and left alone.** The validator's C2 would pass a pay finer than 0.01× if
every bet level made it whole (0.005 × 100,000 = 500). The simulator would refuse that pay loudly. It
never stays silent, and no such pay exists or is planned. Making the two agree is a one-line rule if
it is ever wanted.

**Noted for the backend (step 86):** the parity test multiplies the independent scorer's multiple by
the bet. With decimal pays that product carries float error, so it must round or work in hundredths.

## 3 · THE GOLDEN HASHES (both unchanged, the proof the step is pure)

| | before this step | after this step |
|---|---|---|
| spin | `a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a` | **same** |
| maths | `6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc` | **same** |

- **Spin hash the same:** the 100,000 golden spins pay the same coins with the rounding in place.
- **Maths hash the same:** no file in `games/synth-run/math/` changed in this step.
  - The task brief expected the maths hash to move, because `paytable.json` would be rewritten in
    hundredths. The owner chose decimals (Q39 b), so today's pays are already in the new unit and the
    file did not need touching.

## 4 · THE AGENT'S CALL AND ITS GATE RESULT (snapshot check)

Every file git tracks or would track was hashed before the call and after it
(`docs/team/HOW-TO-RUN.md` §0). Each changed path's owner was checked against
`docs/team/ownership.json`.

| call | gate | files | usage |
|---|---|---|---|
| mathematician | **PASS** | `tools/sim/{maths,exact,montecarlo,stats,index}.ts`, `tools/sim/test/{exact,crosscheck}.test.ts`, `tools/sim/test/decimal.test.ts` (new: 11 tests of the decimal path, where the exact formula, the enumeration and the real engine agree on made-up decimal maths at bets 100, 100,000 and 5,000,000, and a pay finer than 0.01× is refused), `docs/handoffs/2026-12-15-mathematician-step-85.md` | 161,311 tokens · 88 tool calls · 572 s |

The lead re-ran every check after the call (§6) rather than taking the note's word for it.

## 5 · EACH FILE, AND WHY

### Changed by the lead

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/math-engine/src/index.ts` | `win = Math.round(mult * totalBet)`. The comment above `evaluateSpin` now states the rule and the measurement, keeping the old "no rounding anywhere" text as history. The `Paytable` type's comment, and the bad-bet message (it said §8.5 exists so no rounding is needed), are updated. | A decimal pay would pay a fractional coin (229,999.99999999997). The platform would store it in an integer column or reject it, and `formatCoins` throws on it. |
| `packages/math-engine/test/evaluateSpin.test.ts` | New test, worked by hand: 0.1 × 100,000 = 10,000; 2.3 × 100,000 = 230,000 (asserting JavaScript's own product is 229,999.99999999997, so the test cannot pass by accident); 1.1 × 750,000 = 825,000; `mult` still carries 0.1 as written. | — (the proof of the rule) |
| `tools/math-validate/index.ts` | **P6** was "every paytable value is a positive integer". It is now "a number greater than zero" (a string such as `"0.1"` still fails). **P7** (rows increase) accepts decimals. `maxMultiplier` and a list of every pay are collected for C1 and C2. **C1** bounds the ROUNDED worst win. **New C2:** every pay × every bet level is a whole coin before rounding. 34 → 35 rules. | `pnpm math:validate`, and the slot service that runs it at start, would refuse step 86's 0.1 pays. Nothing would check that the rounding is harmless. |
| `client/src/ui/paytablePages.ts` | The PAYS page's coins are `Math.round(pay × totalBet)`, the engine's rule. The header comment explains why. | The paytable screen would throw on a pay such as 2.3 (`formatCoins` refuses a fraction), and the popup would fail to open. |
| `client/test/paytable.test.ts` | The ladder-wide check compares against the rounded product. New test: a made-up row 0.1 / 2.3 / 5 shows 10,000 / 230,000 / 500,000 at 100,000. | — |
| `packages/contracts/src/index.ts` | Comments only: `LineWinEvent.mult` may be a decimal; `win` is rounded to the nearest coin; `PaytableWire`. No type changed, because `number` already allows a decimal. | Wrong documentation, telling the next reader that no rounding exists. |
| `ARCHITECTURE.md` | §8.5: a dated REVERSED block under the old "every multiplier is a whole number" paragraph, which stays. §9.2: the amended formula, and bet levels now have a checked constraint (C2). §9.3: a note that the ceiling is unchanged in form and recomputed from the file. | Stale authority. Two documents and the code would say different things. |
| `ERRATA-design-brief.md` | New section "§5.4 · Whole-number multipliers — REVERSED, 2026-12-15". The "Nothing below has changed" bullet for §5.1/§5.4 keeps its words, plus a pointer saying §5.4 was reversed and §5.1 stands. | The errata would still list §5.4 as unchanged. |
| `.claude/agents/mathematician.md` | The "whole-number multiple" rule line now records step 85 (decimals, rounding, C2) and keeps the old rule as history. | The agent would refuse or "correct" a decimal pay as a broken rule. |
| `docs/board/QUESTIONS.md` | Q39: Answered, the owner's words verbatim, b. | — |
| `docs/decisions.md`, `CLAUDE.md`, this file | The record. | — |

**Not changed, on purpose:**
- **`games/synth-run/math/**`.** No pay needed rewriting (§3). Step 86 changes the numbers.
- **`games/synth-run/service/**` (the backend's).** It never multiplies a pay. It calls the engine,
  and its §9.3 ceiling (`math.ts`) takes the largest pay with `>` and compares with `<`; a decimal
  works in both. Its tests and the golden prove it: `pnpm --filter @game/synth-run-service test` 18 pass, the golden **same**.
- **`client/src/game/SlotModel.ts`'s fingerprint.** It prints the first row's five-of-a-kind pay
  with `String()`, which shows `0.1` as `0.1`. It does no arithmetic.
- **The platform.** It stores `win` and `totalWin`, which are still whole coins.

> **Correction, found at step 86 (same day):** this was true of `src/` but NOT of the service's
> golden TEST. `games/synth-run/service/test/golden.ts` hashed each event's `mult` through an
> integer-only helper. It passed here only because no pay was a decimal yet; the first 0.1 pay
> (step 86) stopped `pnpm golden` with "mult is 0.1, which is not a safe integer". The backend fixed
> it in step 86 (`mult` hashed as whole hundredths); `docs/steps/86-sr-3-decimal-retune.md` §3. The
> lesson for a unit change: prove it with ONE decimal value through every reader, not only with
> today's values.

## 6 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass: chars 391 text / 256 binary; overlay-cover 79 files; ownership **647 files**, 6 owners, 60 patterns; eslint |
| `pnpm test` | pass: contracts 7, math-engine **59** (was 58), platform 11, client **36** (was 35), Synth Run service 18, simulator **32** (was 21) = **163**, 0 failed |
| `pnpm math:validate` | pass, **35** rules (was 34: C2) |
| `pnpm golden` | spin `a0531e79…b07a`, maths `6d1797ee…2bcc`: **same** |
| `pnpm sim` | 100,901 / 108,000 = **93.426852 %**, PASS −0.91 SE (unchanged) |
| the new rules can fail | on scratch copies of the math folder: a pay of 0.0000015 fails **C2**, naming 8 pay × bet products; a pay written `"0.1"` (a string) fails **P6** and **P7**; a pay of 0.1 passes |

## WHAT TO RUN — AND TRY TO BREAK

1. **Nothing moved:**
   ```powershell
   pnpm golden
   ```
   Both hashes **same**. Then `pnpm sim`: `100,901 / 108,000 = 93.426852 %`, PASS.
2. **A decimal pays, measured, not saved:**
   ```powershell
   pnpm sim --change 9:3:0.1
   ```
   The changed copy is 87.760185 % exactly, and the engine agrees (PASS). Then `--change 9:3:0.125`:
   refused, finer than 0.01×.
3. **Break the validator (undo each change after):** in `games/synth-run/math/paytable.json`:
   - set `"9": { "3": 0.1` → `pnpm math:validate` **passes** (a decimal is now legal);
   - set it to `0.0000015` → **C2** fails, naming the pay and each bet;
   - set it to `"0.1"` with quotes → **P6** and **P7** fail;
   - set it to `0` → P6 fails.
4. **Break the rounding:** in `packages/math-engine/src/index.ts`, change `Math.round(mult * totalBet)`
   to `Math.floor(...)`, then run `pnpm --filter @rfs/math-engine test`. The step-85 test fails:
   2.3 × 100,000 pays 229,999. Remove the `Math.round` entirely and it fails with
   229,999.99999999997. Put it back.
5. **Break the screen:** in `client/src/ui/paytablePages.ts`, remove the `Math.round`, then run
   `pnpm --filter @rfs/client test`. The step-85 client test throws (`formatCoins` refuses a fraction).
   Put it back.
