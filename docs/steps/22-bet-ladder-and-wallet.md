# Step 22 — Bet ladder and wallet

**§13 row 22:** *"Working stepper, optimistic client debit on the press, server-side debit and
credit, session default bankroll, the §9.3 ceiling assertion."* Learning goal: *where money is
allowed to be decided, and why the client's number is a prediction.* Done-when:

- ***"100 autospins leave the balance exactly where the arithmetic says"*** — **met.** Every term
  was read from the platform's own log and banner, and the difference was **0** (test A).
- ***"raising `maxBet` past the ceiling refuses to start the service"*** — **met, and it was already
  met before this step** by the validator's C1 behind `gate.ts`. §9.3's own assertion was built
  anyway, on the owner's ruling. It refuses for a bigger bet AND for a bigger multiplier, and a typed
  constant would not have caught the second (test B).

**Not built here:** no `spinTimeout`, no `ERROR`/`RECOVERING` behaviour, no round-state query, no
retry, no autoplay cancelling beyond §10.4's. No persistence, no profile, no login, no golden test,
no Lambda packaging, no info button, no big-win tiers, no handler registry, no new rows in
`transitions.ts`. No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the asset
manifests or any math JSON.

> CLAUDE.md's last line still reads "Current step: 09 — The math data". It is stale, and this step
> may not edit CLAUDE.md, so it was left alone. The step was confirmed from step 21's own closing
> line and the owner's brief.

---

## 0 · THE FIVE REPORTS, BEFORE ANY CODE

### (a) The server-side debit and credit — **already built at step 14. Nothing changed.**

`services/platform/src/slot/spinProxy.ts:445–469`:

```ts
const before = await storage.wallets.balance(session.id);          // 445
if (before < outcome.totalBet) { … release … 402 }                 // 453
const balanceAfterBet = await storage.wallets.debit(session.id, outcome.totalBet);   // 465
const balance = outcome.totalWin > 0
  ? await storage.wallets.credit(session.id, outcome.totalWin)     // 468
  : balanceAfterBet;
```

The order is: reserve the round → the slot service rolls and prices it → check → debit → credit →
SETTLE → log `SETTLED · … bet · win` → reply. Test A proves it exact over 100 spins.

### (b) The session default bankroll — **the platform's own constant.**

`services/platform/src/config.ts:32`, `export const STARTING_BANKROLL = 50_000_000`, seeded into
the wallet by `openSession` (`index.ts:313`) and printed in the banner (`starting bankroll:
50,000,000 coins`). It is **not** `betLevels.json`'s neighbour. §9.4's proposed JSON puts
`"default": 50000000` beside `levels`, but the committed `betLevels.json` has no such field, and the
platform cannot read `games/` anyway (the tier rule). Nor is it hard-coded in the client: the
client's `TopBarModel` `50_000_000` is an initial value that `/session/open` overwrites. Left where
it is, because a wallet belongs to a session, not to a game.

### (c) The §9.3 ceiling — **already asserted, by the validator. The step's premise was wrong, and it was raised.**

`gate.ts` contains no ceiling arithmetic, as the brief said. But **`tools/math-validate`'s rule C1
does assert it** (`index.ts:702–727`, step 09), from all three numbers in the data:

```ts
const maxBet = betLevels[betLevels.length - 1];
const maxTotal = paylines.length * maxMultiplier;        // maxMultiplier: max over every paytable entry
check('C1 · the largest theoretical win stays an exact integer', …, Number.isSafeInteger(maxBet * maxTotal), …)
```

`gate.ts` runs the validator and exits 1 on failure, so `pnpm slot` **already** refused to start on
a bet level past the ceiling. Step 09's doc §5e shows C1 firing. C1's own comment reserved the rest:
*"The runtime assertion that refuses to start the service is step 22's and lives in the math
module; this is only the check that the numbers on disk could not produce an unsafe integer. Two
different things, deliberately."*

**Owner's ruling: build §9.3's own assertion anyway, in `math.ts`, beside C1.** There are two
reasons. First, C1 runs only through `gate.ts`, a spawned repo-local script that step 24 deletes for
Lambda ("a Lambda has no start"), and a Lambda's equivalent of startup is module load. Second, C1
uses `Number.isSafeInteger`, which is `≤`, where §9.3 says `<`.

### (d) A "what is my balance" endpoint — **none that names no round.**

Before this step the platform had five routes: `POST /session/open`, `GET /games`,
`GET /slot/:gameId/config`, `POST /slot/:gameId/spin`, `GET /round?clientRoundId=`. The last one
carries `balance` in every answer, `UNKNOWN` included, but it answers §7.6's question (*what did
round X do?*), and it needs a round id to ask.

**Owner's ruling: add `GET /balance`, a separate minimal route.** It did not exist before because
nothing had ever needed to ask. Until the optimistic debit, a failed spin left the displayed balance
untouched, and untouched was right.

**Raised mid-build and ruled:** the client's ask needs a home. ARCHITECTURE §7.1 gives `SpinSource`
exactly three methods, and `core/SpinSource.ts` quotes it "verbatim". **Owner's ruling: a fourth
method, `balance()`**, because the ask is session traffic and step 25's socket must carry it too.
ARCHITECTURE.md is not edited by this step; the divergence is debt 48.

### (e) The stepper's art and coordinates — and **`TOTAL BET` is not in the art.**

From `client/public/assets/manifest.json`:

```
bar.betMinus  w 44  h 46  anchor [0.5, 0.5]  atlas shell  frame bar.betMinus
bar.betValue  w 140 h 46  anchor [0.5, 0.5]  atlas shell  frame bar.betValue  note "FIXED SIZE - text shrinks to fit"
bar.betPlus   w 44  h 46  anchor [0.5, 0.5]  atlas shell  frame bar.betPlus
```

`tools/assetgen/mock.py:60–62`, the bottom-bar line (`cy = 761`):

```python
blit(c,S['bar.betMinus'],94,cy); blit(c,S['bar.betValue'],186,cy); blit(c,S['bar.betPlus'],278,cy)
d.text((186,cy-6),"20,000",font=f(FONT_UI,17),fill=(255,236,186),anchor="mm")
d.text((186,cy+13),"TOTAL BET",font=f(FONT_UIM,9),fill=(178,160,212),anchor="mm")
```

**Settled by looking at the frame**, as step 18 settled the spin button's labels. `bar.betValue`
was cropped out of `shell@2x.png` (frame `x 1468 y 660 w 280 h 92`). Counting distinct colours per
row across its middle (x 30…250) gives `4 4 3 3 3 3 2 2 2 1 1 1 … 1 1 2 2 2 2 2 2`: a vertical
gradient and a rim, **no glyphs**. It is `ui.py:138`'s `inset_box`, which draws no text. mock.py
draws the caption with `d.text` for the same reason. So `TOTAL BET` is drawn as live text. Contrast
`bar.spin.*`, whose manifest note is "label baked in".

---

## 1 · THE THREE RULINGS

**1 · The optimistic debit moves to the press, and step 21's counter is what shows it.** `SPINNING`'s
entry reads the bet **once**, after `presentation.end()` has landed any rolling money on its target,
and calls `#onPredictedDebit(coins)`. That lands in `TopBarModel.predictDebit`, which sets
`#prediction = #balance − bet`. The pill's counter sees a lower number to show and plays the 250 ms
count-down and the pop, **on the press** (test D). Step 21's view code is unchanged. At `EVALUATING`,
`#onServerBalance(result.balanceAfterBet)` is the authority replacing the guess. In part 1 the two
agree, so the shown number does not move: that is §12.2's invisible reconciliation (test A: 100 of
100).

*Which line is which, in the code:* `TopBarModel.predictDebit` marks `this.#prediction =
this.#balance - bet` as **THE PREDICTION**, "the only subtraction of money in the client". `set
balance` opens with **"THE AUTHORITY REPLACING THE PREDICTION"**. `GameScreen` tags its two call
sites `← THE PREDICTION` and `← THE AUTHORITY`. `main.ts` hands the screen two callbacks with two
names rather than one callback with a flag.

*It is not kept.* The guess lives in a separate `#prediction` field. `model.balance` still holds
only server numbers, and every write to it drops the guess wholesale. That includes a write of the
same number as before, which is the "request never arrived" case; without it, the guess would
survive a server message that happened to equal the old balance.

**2 · On a failed request the client asks.** The optimistic debit broke steps 15, 16 and 18's
`balanceUnchanged: true`: the bar has already dropped by the bet. So `SPINNING`'s `catch` now calls
`#askBalance()`, one `GET /balance`, and writes the answer as the authority. That is one request and
one number, with no revert, no retry, no round query and no `RECOVERING`. It sits on the failure
itself and before the `mine()` guard, because the wallet and the guess are both page-level (see
§3 H). **If the ask itself fails, the guess stays on screen**: nothing is reverted and nothing is
retried. Debt 43.

**3 · The ceiling is computed from the data, never typed.** `math.ts`'s `CEILING` takes the line
count from `paylines.json`'s length, the largest value **anywhere** in `paytable.json`, and the
largest value in `betLevels.json` (`Math.max`, so it does not lean on the validator's ascending
rule). It throws at module load unless `maxBet × lines × maxMultiplier < 9,007,199,254,740,991`.
`index.ts` prints the three numbers and where each came from in the banner. Test B makes it fire
for a bet and for a multiplier, and shows a typed 2,500 missing the multiplier.

---

## 2 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `services/platform/src/wallet/balanceQuery.ts` | **`GET /balance`'s decider: session header in, `{schemaVersion, balance}` out.** **Today:** the client asks it once per failed spin, so the bar replaces its prediction with the server's number (§7.5). **Later:** unchanged at step 25, when the question travels as a socket frame. **Why its own file, under `wallet/`:** it is `roundQuery.ts`'s plain-in / plain-out shape, but it is not slot traffic (no game, no round, nothing proxied). It reads the wallet the session owns (§9.4). |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | **`BalanceResponse { schemaVersion, balance }`**, with the argument for why it is not `RoundStateResponse`. Header list updated. | The platform and the client would each hold a private copy of the answer's shape. |
| `services/platform/src/index.ts` | **The `GET /balance` route** (four-line `serveBalance`, the same shape as its neighbours), listed in the 404's route list. Header now says six routes. No CORS change: the session header was already allowed. | Nothing on the platform could answer §7.5's question without a round id. |
| `services/platform/src/config.ts` | **Header only.** It had promised "the §9.3 ceiling assertion at step 22" here. That was never possible, because the platform cannot open `games/`, so the line now says where it went instead. | A comment pointing the next reader at the wrong process. |
| `games/dragon-run/service/src/math.ts` | **§9.3's `CEILING`**: three numbers derived from the parsed JSON, strict `<`, a throw at module load that names all three numbers and their files plus the largest bet that would pass; **`CEILING_SUMMARY`** for the banner. | The only ceiling check would have been C1, which uses `≤` and disappears with the gate at step 24. |
| `games/dragon-run/service/src/index.ts` | Imports `CEILING_SUMMARY` beside `LOADED_SUMMARY` and prints it at `listen`. The comment says where the assertion actually runs (the `handler.js` import evaluates `math.ts`, right after `gateOrExit`). | The ceiling would pass or fail invisibly; test B's "print the three values" had nowhere to print. |
| `client/src/core/SpinSource.ts` | **A fourth method, `balance(): Promise<number>`**, the owner's ruling. The header records the departure from §7.1's three. | The ask would sit outside the seam, and step 25's swap would touch two things. |
| `client/src/core/net/HttpSpinSource.ts` | **`balance()`** → `GET /balance`, with version and integer checks; a **`balanceAsks`** counter in `spinSourceStats()`. | No way to ask; no way to count that a good spin asks zero times. |
| `client/src/ui/topbar/TopBarModel.ts` | **`#prediction`**, **`predictDebit(bet)`** (the prediction) and the **`prediction`** getter. `set balance` (the authority) now drops the prediction and emits even when the number is unchanged, if a prediction was standing. `state.balance` is the number to SHOW, plus `state.predicted`. | Writing the guess into `balance` would make the model keep a client-computed number as if it were the server's. Keeping the old early return would leave the guess on screen when the server said "nothing happened". |
| `client/src/ui/topbar/TopBarPixiView.ts` | **Comments only.** The render branch is unchanged; the notes now explain that the shown number is sometimes a prediction and why `EVALUATING` does not animate. | — |
| `client/src/main.ts` | Passes a sixth argument to `GameScreen`: `(bet) => model.predictDebit(bet)`, beside the authority's `(coins) => model.balance = coins`. | The screen cannot reach the model; there would be nowhere for the prediction to go. |
| `client/src/core/layout.ts` | **`game.betMinus` (94), `betValue` (186), `betPlus` (278)** on the derived centre line; **`betValueText`** (`cy − 6`), **`betCaption`** (`cy + 13`); **`betValueTextInset: 20`**, all with mock.py provenance. Header updated. | Coordinates would have appeared outside `core/layout.ts`. |
| `client/src/game/GameScene.ts` | **The stepper**: three shell sprites (`pointertap` on `−`/`+` reporting `-1`/`+1`), the value as bold `BitmapText` fitted by a cached `createTextFitter` to `bar.betValue`'s width − 2 × 20 = 100, and `TOTAL BET` as medium `BitmapText`, in mock.py's colours. **`setBetValue(coins)`**, **`setBetEnabled(minus, plus)`** (the spin button's 0.45 alpha for dead), debug **`betStepper()`**. The ruler is destroyed with the scene. | There was no stepper; `fitText` had nothing to apply to. |
| `client/src/game/GameScreen.ts` | **The bet level** (`let betLevel = config.defaultLevel`, an index, per entry). **`enablementFor(state, wantsStop, level)`** now also returns `betMinus` and `betPlus`, and `applyEnablement` applies them. **`stepBet(±1)`** asks that function, moves the index, updates the scene. `#onEnterState` receives the bet as a reader; `SPINNING` reads it once, records `#pressedBet`, **predicts**, then sends the index. `SPINNING`'s `catch` **asks** (`#askBalance`). A left screen still writes the server's `balance`. Debug **`window.bet`**. Constructor takes `onPredictedDebit`. Comments for `EVALUATING` and `ERROR` updated. | No stepper, no prediction, no ask; §10.3's `bet` column computed and never applied. |

**`betLevels.json` did not change.** No test required it, every ceiling edit in test B was reverted,
and `git status games/` shows only the two service source files.

---

## 3 · ACCEPTANCE — raw output

**The harness.** The platform ran through `sh -c "pnpm platform | tee platform.log"`, so its log
could be summed without copying it by hand. The client ran against a **stand-in platform on :4001**
(a scratch script, not in the repo). It forwards everything to :4000, and on command it drops a
spin's reply *after* the platform has answered, or adds 1,000,000 to both balances.
`VITE_PLATFORM_URL=http://localhost:4001` pointed the client at it. It passed everything through
unchanged except in tests C and E. The slot service ran as `pnpm slot:debug` for forced offsets.
When the Browser pane was hidden (from test E on), the clock was driven by `window.motion.step`,
as at step 21. Test A ran at `timeScale(0.2)`, set directly on the one multiplier, to fit 100 spins
into 82 seconds. It measures arithmetic, not timing.

### A · 100 autospins, and the arithmetic is the server's

Unattended autoplay (`hold`), stopped with a tap on the 100th spin:

```
settled rounds in the platform log   100
start      (platform banner)          50,000,000
Σ bets     (platform log)             2,000,000   (100 × [20000])
Σ wins     (platform log)             15,860,000   (48 winning rounds)
expected   start − Σ bets + Σ wins    63,860,000
actual     GET :4000/balance          63,860,000
difference                            0
```

The client, at the end: `model.balance 63,860,000 · prediction null · shown 63,860,000 · pill text
"63,860,000"` — **equal to the platform's.** Spins / POSTs / settled rounds: **100 / 100 / 100.**
`balanceAsks` +0. `assertIsRow` fires: **0**. The console held no errors.

**Which way it moved: up, by 13,860,000.** That is expected. Debt 14 records that the placeholder
paytable pays back more than it takes; nothing has simulated it (phase 2). The test is exactness,
not direction. (A first 100-spin run against an un-teed platform ended at 60,040,000; its log could
not be summed without transcription, so it was re-run.)

### B · The ceiling refuses to start the service — made to fire

**B0 · unedited.** The banner prints what was derived, and from where:

```
[slot:gate] math validated — 31 rules, all pass (62 ms)
[slot:dragon-run] listening on http://localhost:4100
[slot:dragon-run] game dragon-run · grid 5×3 · reelsets base · 50 paylines · 10 symbols · 6 bet levels
[slot:dragon-run] §9.3 ceiling · maxBet 2,000,000 (betLevels.json) × 50 lines (paylines.json) × 50 (paytable.json, PIC1 × 5) = 5,000,000,000 < 9,007,199,254,740,991
```
```
CEILING = {"lines":50,"maxMultiplier":50,"maxMultiplierAt":"PIC1 × 5","maxBet":2000000,
           "maxTotalMultiplier":2500,"worstWin":5000000000,"largestSafeBet":3602879701896}
```

`largestSafeBet` 3,602,879,701,896 is §9.3's own figure, derived rather than copied.

**B1 · a bet level past the ceiling.** A seventh level of **3,602,879,701,896** (§9.3's figure)
loads: `= 9,007,199,254,740,000 < 9,007,199,254,740,991`. A seventh level of
**3,602,879,701,897**, one coin more:

`pnpm slot`, verbatim (the gate fires first, on C1):
```
[slot:gate] THE MATH IS INVALID. This service will not start.
math-validate · games/dragon-run/math
  FAIL  C1 · the largest theoretical win stays an exact integer
        in betLevels.json × paytable.json × paylines.json
        maxBet 3,602,879,701,897 × (50 lines × 50 top multiplier = 2,500) = 9,007,199,254,742,500, which exceeds Number.MAX_SAFE_INTEGER (9,007,199,254,740,991). §9.1: money is plain JavaScript integers, exact only below that bound. Past it, addition silently stops being addition and a balance can be wrong by a coin with nothing thrown. §9.3 fixes the maximum bet at just under 3,602,879,701,896 for the current paytable. Lower a bet level, or lower the top multiplier — the two are not independent.
  1 failure across 1 rule. The math folder is NOT valid and the slot service must not serve it.
[slot:gate] Nothing is being served. Fix the data, or run `pnpm math:validate` to see
            this again without starting the service.
[ELIFECYCLE] Command failed with exit code 1.
```

The math module imported directly, with no gate (the Lambda-shaped load), verbatim:
```
Error: slot-service: §9.3's CEILING ASSERTION FAILED — this maths can pay a win JavaScript cannot count.
  maxBet             3,602,879,701,897   ← the largest value in betLevels.json
  lines              50   ← paylines.json's length
  maxMultiplier      50   ← the largest value in paytable.json (PIC1 × 5)
  maxBet × lines × maxMultiplier = 9,007,199,254,742,500
  which is not below Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991.
  §9.1: money is plain integers, exact only below that bound — past it a balance can be
  wrong by a coin with nothing thrown. So the service refuses to start rather than pay one.
  With this paytable the largest bet that passes is 3,602,879,701,896. Lower a bet
  level or lower the top multiplier; the two are not independent.
```

**B2 · the subtler half: `betLevels.json` untouched, a bigger multiplier.** The edited entry is
**`"9"` five of a kind**, not PIC1's, to prove the check reads the largest value anywhere in the
file. `"5": 90071992` loads (`… × 90,071,992 (paytable.json, 9 × 5) = 9,007,199,200,000,000 <
9,007,199,254,740,991`). `"5": 90071993` refuses, through `pnpm slot` (C1 again) and through the
module directly:

```
Error: slot-service: §9.3's CEILING ASSERTION FAILED — this maths can pay a win JavaScript cannot count.
  maxBet             2,000,000   ← the largest value in betLevels.json
  lines              50   ← paylines.json's length
  maxMultiplier      90,071,993   ← the largest value in paytable.json (9 × 5)
  maxBet × lines × maxMultiplier = 9,007,199,300,000,000
  which is not below Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991.
  …
  With this paytable the largest bet that passes is 1,999,999. …
```

**Broken on purpose.** I made a scratch copy of the built module with the multiplier loop replaced
by a typed `const maxMultiplier = 50`, then applied the same `"9" × 5 = 90,071,993` edit:

```
LOADED — refusal did NOT fire · §9.3 ceiling · maxBet 2,000,000 (betLevels.json) × 50 lines (paylines.json) × 50 (paytable.json, TYPED (PIC1 × 5, per §9.3)) = 5,000,000,000 < 9,007,199,254,740,991
```

That is the tautology ruling 3 forbids, passing a maths that can overflow. The copy was deleted.

**Reverted.** `git status --short games/` → only `service/src/index.ts` and `service/src/math.ts`.
The service starts again with the B0 banner.

(The strict `<` versus C1's `≤` cannot be told apart with 50 lines: equality needs
`maxBet × 50 × m = 2⁵³ − 1`, which is odd. The difference is real only in text today. Debt 47.)

### C · The reconciliation is invisible, and the check can fail

**Over test A's 100 spins**, sampled at `SPINNING → STOPPING` (the result is in, `EVALUATING` has
not run) and again at `EVALUATING`:

```
prediction === payload.balanceAfterBet            100 / 100
at EVALUATING: model = balanceAfterBet, prediction null, pill target unchanged   100 / 100
a new flash started at EVALUATING                  0
first three:  prediction 49,980,000 = balanceAfterBet 49,980,000 (win 300,000)
              prediction 50,260,000 = balanceAfterBet 50,260,000 (win 240,000)
              prediction 50,480,000 = balanceAfterBet 50,480,000 (loss)
```

**A fabricated payload where they differ.** This is the same shape as step 19's test A and step
20's test C, but through the real `EVALUATING` path. The stand-in added 1,000,000 to both balances
of one reply (`[5,4,7,6,2]`, a loss):

```
[standin] TAMPERED /slot/dragon-run/spin: server said {"balanceAfterBet":63840000,"balance":63840000},
          browser gets {"balanceAfterBet":64840000,"balance":64840000}

   0 ms  before press          model 63,860,000  prediction null        shown 63,860,000
   0 ms  IDLE→SPINNING         model 63,860,000  prediction 63,840,000  pill target 63,840,000  flash debit
3389 ms  STOPPING→EVALUATING   model 64,840,000  prediction null        pill target 64,840,000  flash credit
4003 ms  settled               model 64,840,000                         pill text  "64,840,000"
```

The client predicted 63,840,000, the "server" said 64,840,000, and **the client took the server's
number**. The pill rolled up to it, with the credit glow, because up is a credit. The next real
payload put the platform's true number back (the wallet read 64,000,000 on both sides before test D).

### D · The debit is on the press now

Manual clock, 5 ms steps, forced loss `[5,4,7,6,2]`, bet 20,000:

```
   0 ms  SPINNING   64,000,000  flash debit 0/250    scale 1.0000
   5 ms  SPINNING   63,998,824  flash debit 5/250    scale 1.0038
  50 ms  SPINNING   63,990,240  flash debit 50/250   scale 1.0353
 125 ms  SPINNING   63,982,500  flash debit 125/250  scale 1.0600   ← peak
 200 ms  SPINNING   63,980,160  flash debit 200/250  scale 1.0353
 245 ms  SPINNING   63,980,000  flash debit 245/250  scale 1.0038
 250 ms  SPINNING   63,980,000  flash none           scale 1.0000
 300 ms  SPINNING   63,980,000  flash none           scale 1.0000

at EVALUATING:  text 63,980,000 · target 63,980,000 · prediction null · model 63,980,000 · flash none · scale 1
EVALUATING+0    63,980,000  flash none  scale 1.0000
EVALUATING+100  63,980,000  flash none  scale 1.0000
EVALUATING+200  63,980,000  flash none  scale 1.0000
EVALUATING+300  63,980,000  flash none  scale 1.0000
payload balanceAfterBet 63,980,000 · balance 63,980,000
```

The count-down and the pop begin at the press and finish at 250 ms, **inside `SPINNING`, before
any server has been heard from**. The pop returns to exactly 1. The `EVALUATING` transition moves
nothing, because the numbers agree. Step 21's test F had the same curve starting at `EVALUATING`.

### E · A failed spin asks, and does not revert

| | **1 · slot service killed** (the request never became a round) | **2 · reply dropped AFTER the round settled** (forced win `[25,23,26,19,18]`) |
|---|---|---|
| before the press | 63,980,000 | 64,900,000 |
| the prediction, at the press | 63,960,000 (−20,000) | 64,880,000 (−20,000) |
| the request | `returned HTTP 502` — the platform released the round | `ERR_EMPTY_RESPONSE` — the stand-in dropped the socket after the platform's 200 |
| machine | `IDLE→SPINNING` (0 ms) → `SPINNING→ERROR` (8 ms) | `PRESENTING→SPINNING` (0 ms) → `SPINNING→ERROR` (20 ms) |
| the client asked | **1** · `GET /balance` → 63,980,000 | **1** · `GET /balance` → 65,820,000 |
| the balance it ends on | **63,980,000** (prediction null) | **65,820,000** (prediction null) |
| the platform's wallet | 63,980,000 | 65,820,000 (`SETTLED · bet 20000 · win 940000`) |
| **reverting would show** | 63,980,000 — the same | **64,900,000 — wrong by 920,000** |

Scenario 1 is §7.5's "reverting and asking look the same when nothing happened". Scenario 2 is the
case that matters: the round happened and the player won, so a revert would have hidden 920,000
coins. The reels still come back to the old grid, because what happened to the *round* is step 23's
question. The *balance* is right.

**Finding, from scenario 2's first attempt: the browser re-sent the POST by itself.** The first try
dropped the reply once. The stand-in logged `DROPPED the reply … AFTER the platform answered HTTP
200` for `r_06295b85…`, yet the client landed the win normally and never failed. Chromium re-sends a
request whose reused keep-alive socket closes before any response byte arrives. The re-send carried
the same `clientRoundId`, so the platform returned the **stored** result: one `SETTLED` line for
that round, the same `roundId` in the reply, the wallet at 64,900,000 = one debit and one credit.
Only dropping **every** attempt produced a failure; the stand-in then logged two drops for the one
round `r_ae569eae…`, and the platform one settle. This is step 14's idempotency working without
being asked, and a warning for step 23 (debt 46).

### F · The stepper

Every level, through `window.bet.step`, which is the function the sprites call:

```
entry            level 2     20,000     17 px  width  61.89 / 100   −live  +live
step −1   moved  level 1      5,000     17 px  width  50.47 / 100   −live  +live
step −1   moved  level 0      1,000     17 px  width  50.47 / 100   −DEAD  +live
step −1   REFUSED  level 0    1,000     17 px  width  50.47 / 100   −DEAD  +live
step +1   moved  level 1      5,000     17 px  width  50.47 / 100   −live  +live
step +1   moved  level 2     20,000     17 px  width  61.89 / 100   −live  +live
step +1   moved  level 3    100,000     17 px  width  73.31 / 100   −live  +live
step +1   moved  level 4    500,000     17 px  width  73.31 / 100   −live  +live
step +1   moved  level 5  2,000,000     17 px  width  89.52 / 100   −live  +DEAD
step +1   REFUSED  level 5  2,000,000   17 px  width  89.52 / 100   −live  +DEAD
tabular: true
```

Every ladder value fits at the full 17 px, so the ladder alone cannot show `fitText` working. The
same fitter, handed larger numbers through `game.setBetValue`:

```
        2,000,000     17 px  width 89.52 / 100
       20,000,000  16.84 px  width 99.99 / 100
      200,000,000  15.13 px  width 100.00 / 100
    2,000,000,000  13.22 px  width 99.98 / 100
3,602,879,701,896  10.14 px  width 99.97 / 100     ← §9.3's largest legal bet, still inside the padding
```

The full-size crossover is between 9,999,999 and 10,000,000. The ladder tops out at 2,000,000.

Measured sprites: `bar.betMinus` 72–116, `bar.betValue` 116–256, `bar.betPlus` 256–300, all at y
738–784. The three butt edge to edge, as §1.5's bracket notation reads. Value text at y 739.86,
caption at 765.98.

**§10.3's `bet` column across all seven states**, from `fsm.enablementFor(state, false, level)`:

```
state       spin  bet  | L0: −  +  | L2: −  +  | L5: −  +
IDLE         ●    ●    |     ·  ●  |     ●  ●  |     ●  ·
SPINNING     ●    ·    |     ·  ·  |     ·  ·  |     ·  ·
STOPPING     ●    ·    |     ·  ·  |     ·  ·  |     ·  ·
EVALUATING   ·    ·    |     ·  ·  |     ·  ·  |     ·  ·
PRESENTING   ●    ●    |     ·  ●  |     ●  ●  |     ●  ·
ERROR        ·    ·    |     ·  ·  |     ·  ·  |     ·  ·
RECOVERING   ·    ·    |     ·  ·  |     ·  ·  |     ·  ·
with wantsStop = true: no control is live in any state
```

The **applied** sprites during a real spin, sampled on every transition, with a step attempted each
time:

```
IDLE→SPINNING:        −dead +dead  step(+1) → refused
SPINNING→STOPPING:    −dead +dead  step(+1) → refused
STOPPING→EVALUATING:  −dead +dead  step(+1) → refused
EVALUATING→IDLE:      −live +live  step(+1) → MOVED
```

**Change the level, spin, read the platform.** Level 4 was selected, and the press recorded
`{ level: 4, coins: 500000 }`:

```
[platform] round r_c65b7d37-… SETTLED · dragon-run · bet 500000 · win 0 · stops [5,4,7,6,2] · FORCED …
```

### G · A level change cannot touch a round in flight

Level 1 (5,000) selected. After the press I tried to raise it three times mid-spin: with a real
pointer tap on `+` (a synthetic `pointerdown`/`pointerup` on the canvas at the button's stage
position, which moves the level in `IDLE`: 1 → 2 → 1 in a check beforehand) and with
`window.bet.step(+1)`:

```
at press   state SPINNING   tap + → level 1 (was 1)   console step(+1) → refused   level now 1
answered   state STOPPING   tap + → level 1 (was 1)   console step(+1) → refused   level now 1
mid-reels  state STOPPING   tap + → level 1 (was 1)   console step(+1) → refused   level now 1
landed     state IDLE       tap + → level 2 (was 1)   console step(+1) → MOVED     level now 3

pressed recorded: { level: 1, coins: 5000 }
[platform] round r_fcc4725f-… SETTLED · dragon-run · bet 5000 · win 0 · stops [5,4,7,6,2]
```

There are two defences, and they are independent. The stepper is dead from the press to the
landing (§10.3). And `SPINNING`'s entry reads the level **once**, through a reader, then sends that
index, so a later change could not reach the request even if one got through.

### H · Teardown — ten laps, a level change and a spin in each

Laps alternate `+1` and `−1`; laps divisible by 4 are forced wins; laps 3, 6 and 9 leave mid-spin.

```
lap  1 | entry level 2 → step ok → charged L3 100000 | left in IDLE       pred@exit     null | after exit: pred null model 65215000 platform 65215000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 4/4
lap  2 | entry level 2 → step ok → charged L1   5000 | left in IDLE       pred@exit     null | after exit: pred null model 65210000 platform 65210000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 5/5
lap  3 | entry level 2 → step ok → charged L3 100000 | left in SPINNING   pred@exit 65110000 | after exit: pred null model 65210000 platform 65210000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 6/6
lap  4 | entry level 2 → step ok → charged L1   5000 | left in PRESENTING pred@exit     null | after exit: pred null model 65440000 platform 65440000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 7/7
lap  5 | entry level 2 → step ok → charged L3 100000 | left in IDLE       pred@exit     null | after exit: pred null model 65340000 platform 65340000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 8/8
lap  6 | entry level 2 → step ok → charged L1   5000 | left in SPINNING   pred@exit 65335000 | after exit: pred null model 65340000 platform 65340000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 9/9
lap  7 | entry level 2 → step ok → charged L3 100000 | left in IDLE       pred@exit     null | after exit: pred null model 65240000 platform 65240000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 10/10
lap  8 | entry level 2 → step ok → charged L1   5000 | left in PRESENTING pred@exit     null | after exit: pred null model 65470000 platform 65470000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 11/11
lap  9 | entry level 2 → step ok → charged L3 100000 | left in SPINNING   pred@exit 65370000 | after exit: pred null model 65470000 platform 65470000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 12/12
lap 10 | entry level 2 → step ok → charged L1   5000 | left in IDLE       pred@exit     null | after exit: pred null model 65465000 platform 65465000 = | ticker 4 shared 7/7 fsmL 2 ptr 4 | handles null/null | canvases 0 | models 13/13
```

Every count is flat: ticker listeners 4, shared sources 7/7 alive, machine listeners 2, pointer
listeners 4, no canvases after exit, models created = destroyed. Every entry starts at level 2, and
after every exit the client equals the platform.

**Read laps 3, 6 and 9 carefully.** They left in the same synchronous turn as the press. The press
predicted, then `teardown` called `spins.leave()`, which cleared the source's game id **before**
`requestSpin` read it (after its session `await`). So the spin was **never sent**: `requestSpin`
threw, the failure path asked, and the server said the untouched balance. That result is correct,
by an odd route (debt 51). To exercise a reply that arrives *after* the screen is gone, three more
laps waited 3 ms with the POST on the wire before leaving:

```
lap 11 | before 65465000 | charged L3 100000 | left in SPINNING | pred@exit 65365000 | after: pred null model 65365000 platform 65365000 | asks +0 | lobby DOM text 65,365,000
lap 12 | before 65365000 | charged L3 100000 | left in SPINNING | pred@exit 65265000 | after: pred null model 69965000 platform 69965000 | asks +0 | lobby DOM text 69,965,000
lap 13 | before 69965000 | charged L3 100000 | left in SPINNING | pred@exit 69865000 | after: pred null model 69865000 platform 69865000 | asks +0 | lobby DOM text 69,865,000
```

Lap 12 is a forced win at 100,000: the lobby's DOM bar shows the server's 69,965,000. Before this
step's "a left screen still hands its balance out", it would have shown the guess, 65,265,000,
until the next game entry.

**A fresh session** (page reload): `balance 50,000,000 · level 2 · coins 20,000 · value "20,000" ·
sessionOpens 1`.

### I · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    M games/dragon-run/service/src/index.ts · M games/dragon-run/service/src/math.ts
                     (no math JSON changed; betLevels.json untouched)

THE CHUNK SPLIT: entry 40,306 bytes · 25 chunks      (step 21: 38,840 — +1,466 for the prediction, the ask, the ladder wiring)
  entry:  "pixi" FALSE · "holdFill" FALSE · "rfs-debug-fsm" FALSE · "evaluateSpin" FALSE · "winOverlay.frame" FALSE
          "bar.betMinus" FALSE · "TOTAL BET" FALSE
          "fitText" TRUE · "measureText" TRUE · "predictDebit" TRUE · "/balance" TRUE
  GameScene chunk: "TOTAL BET" · "holdFill" · "winOverlay.frame" — the stepper rides with the renderer

regions                 lobby 7 · game 21 ("all 21 regions agree with their art") · sessionOpens() === 1
7 × 11 matrix           13 accepted / 64 ignored (transitionCount 13), every state reached
assertIsRow             0 fires across every run above
autoplay through wins   20 SPIN_PRESSED → 20 HTTP POSTs → 20 rounds SETTLED
                        platform WWLWLLWWWLLLLLWWWLWL = client WWLWLLWWWLLLLLWWWLWL · 10 wins · 10 PRESENTING→IDLE
                        client 51,700,000 = platform 51,700,000 · balanceAsks +0
step 19's test A        box 777,777 (not the 3,000 sum); Stage B line 1 frames (222,235) (406,607) (590,235) — its scatter cells
step 20's test C        model 12,345,678 immediately after present (the sum would be 10,777,777); pill ends "12,345,678"
step 21's test A        100,000,000,000,000 → 15.17 px, width 169.951, spans 216.02–385.97 (pill ends 386)
step 21's test B        99,999,999,999 → 20 px · 100,000,000,000 → 19.08 px
step 21's test E           0 ms  shown 50,000,000  target 60,000,000  flash credit 0/500
                         150 ms  shown 56,570,000  target 60,000,000  flash credit 150/500
                        200+ ms  shown 60,000,000  target 70,000,000  flash credit 0/500   ← jumped; flash restarted
                         450 ms  shown 68,750,000  target 70,000,000  flash credit 250/500
                         700 ms  shown 70,000,000  target 70,000,000  flash none
STOP / slam case 1      STOP_PRESSED in STOPPING at 1,000 ms → all five scheduled at 1,200 (STOP + slamSettle 200); grid == payload
slam case 2             STOP_PRESSED in SPINNING → all five scheduled together (spread 0); grid == payload
slam case 3             the guard still bites: "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep …"
hold boundaries         released at 600.5 ms by the page clock (a setTimeout(599), late in the hidden pane) → a tap: autoplay false, 1 post
                        held: autoplay first seen at 608.4 ms → true; the release added no post (1 → 1)
```

---

## 4 · THE DEBT LIST

**Closed by this step:** none by number. No open item named step 22.

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
21, 23, 24, 25, 28, 29, 30, 31, 33 (its open half), 34, 35, 36, 39, 40, 41, 42. Their text is as in
`docs/steps/20-win-presentation.md` §4 and `docs/steps/21-money-on-screen.md` §4. Item 12 (two
concurrent spins from one session racing the wallet) is still open: the stepper does not touch it.

**Added by this step:**

| # | item |
|---|---|
| **43** | **IF THE ASK ITSELF FAILS, THE PREDICTION STAYS ON SCREEN.** The platform down, or the ask timing out, leaves the bar at "balance − bet" until the next server number: the next spin's payload or the next game entry's config. Nothing reverts (forbidden) and nothing retries (step 23). Step 23's overlay and recovery are where this gets a visible answer. |
| **44** | **MONEY COMING BACK AFTER A FAILED SPIN LOOKS LIKE A WIN.** When the ask returns the untouched balance (E scenario 1), the pill rolls UP from the prediction with the credit's gold glow, because the view tells credit from debit by direction alone. Honest about the number, misleading about the event. A presentation decision for step 23 or later, not a money bug. |
| **45** | **A LEFT SCREEN'S REPLY IS WRITTEN WITH NO ORDERING.** If a player leaves mid-spin, re-enters and presses again before the old reply lands, the old `balance` can briefly overwrite the new prediction until the new spin's `balanceAfterBet` arrives. There is no server sequence number to order two balances by. Part 2's socket, which pushes balances, is where this can be ordered. |
| **46** | **CHROMIUM RE-SENDS A POST WHOSE REPLY WAS DROPPED ON A REUSED CONNECTION.** Measured in test E: one drop was healed silently, and only dropping every attempt produced `ERR_EMPTY_RESPONSE`. The `clientRoundId` makes the re-send safe (one settle, a replayed result). But step 23's "a spin whose reply is lost" test must drop every attempt, or it will pass without the client ever seeing a failure. |
| **47** | **C1's TEXT AND §9.3 DISAGREE AT THE EDGE.** C1 says the maximum bet is "just under 3,602,879,701,896", but that exact value passes both checks (B1a). C1 also uses `≤` where §9.3 says `<`, which is unreachable with 50 lines (the equality would need an even product to equal an odd one). `tools/math-validate` is step 09's and was not edited here. |
| **48** | **`SpinSource` HAS FOUR METHODS IN CODE AND THREE IN ARCHITECTURE §7.1.** The owner's ruling added `balance()`. §7.1's interface block needs a maintenance edit to match, and step 23's round-state query will face the same question. |
| **49** | **§13 ROW 23 STILL LISTS "the ask-don't-revert balance rule".** Its balance half is built here, on the owner's ruling. Row 23 keeps the round half: the timeout, `ERROR`/`RECOVERING`, the round query and the late replay. The row text needs a maintenance edit. |
| **50** | **A PREDICTION CAN GO NEGATIVE.** A bet larger than the balance predicts a negative number until the server's 402 fails the spin and the ask replaces it. `formatCoins` formats `-…`, and the bitmap font may not carry a minus. Not reached in any test (bankroll 50,000,000, top bet 2,000,000). Whether the stepper should grey out levels the wallet cannot cover is a design question; today the server decides. |
| **51** | **LEAVING IN THE SAME TURN AS THE PRESS SENDS NO SPIN.** `HttpSpinSource.requestSpin` reads `#gameId` after its session `await`, and teardown's `leave()` clears it first. The press predicted, nothing was sent, the failure path asked, and the balance came back right (test H laps 3, 6, 9). The result is correct by an odd route. Step 25's socket source should decide deliberately whether a press survives its screen. |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run`. Stop everything with `lsof -ti:4000,4100,5173 | xargs kill`.

### 1 · The stepper
Press `−` twice: `5,000`, then `1,000`, and `−` goes dim. Press `+` five times, to `2,000,000`, and
`+` goes dim. Hold the spin button for autoplay: both are dim while the reels turn and come back
between spins. Leave for the lobby and come back: it is `20,000` again (per entry, by design).

### 2 · The debit is on the press
Watch the balance and press SPIN. It counts down by the bet with a small pop **immediately**, while
the reels are still accelerating, and it does not move again when they land on a loss.

### 3 · The ceiling
Stop the slot service. Add `, 3602879701897` to the end of `betLevels` in
`games/dragon-run/math/betLevels.json` and run `pnpm slot`. It refuses. Put it back. Then change
`"9"`'s `"5": 15` in `paytable.json` to `90071993` and run `pnpm slot` again. It refuses for the
multiplier this time. Put it back. The banner on a good start prints the three numbers and which
file each came from.

### 4 · Ask, don't revert
With the game open and idle, stop the slot service (`lsof -ti:4100 | xargs kill`), note the balance,
and press SPIN. It drops by the bet, the request fails, and it comes back. That is the client asking
`GET /balance`. `window.bet.lastAsk()` shows what came back. The machine is in `ERROR`; leave and
come back to spin again.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `math.ts`, replace the multiplier loop with `const maxMultiplier = 50`, rebuild, repeat the `"9" × 5` edit | The service **starts**, which is the tautology ruling 3 forbids, and what test B's broken copy showed. |
| In `TopBarModel`'s `set balance`, restore the old `if (value === this.#balance) return;` without the prediction check | Kill the slot service and press: the ask returns the old balance, the setter returns early, and the bar is stuck showing the prediction. |
| In `GameScreen`'s `SPINNING` `catch`, replace `void this.#askBalance()` with nothing | Scenario 1 leaves the bar 20,000 short after a spin that never happened, and it stays wrong until some later server number arrives (the next entry's config). |
| Make `stepBet` skip its `enablementFor` check, then `window.bet.step(1)` mid-spin | The value changes mid-spin, but the platform still charges the level read at the press (test G's second defence). |
| `window.bet.step(1)` at level 5, `window.bet.step(-1)` at level 0 | `false`: refused by the same function that dims the button. |
| `window.fsm.enablementFor('SPINNING', false, 2)` | `{ spin: true, bet: false, betMinus: false, betPlus: false }` |
| `window.slotStats().balanceAsks` before and after a normal spin | Unchanged. It rises by exactly one per failed spin. |

---

## NOT DONE HERE

No `spinTimeout` behaviour, no `ERROR`/`RECOVERING`, no round-state query, no retry, no autoplay
cancelling beyond §10.4's. `ERROR` is still terminal and debt 23 stays open. No persistence, no
profile, no login. No golden test, no Lambda packaging. No info button, no big-win tiers, no handler
registry, no new rows in `transitions.ts`. Debt items 31, 34, 35, 36, 39, 40, 41, 42 and the open
half of 33 untouched. No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the asset
manifests or the math JSON.

**Step 23 is the next session.**
