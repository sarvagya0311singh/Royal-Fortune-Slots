# Step 30 — XP and levels (§9.7)

**§14 row 30** (as unit M rewrote it): *"§9.7: `xpGained`, the `levelUp` event, `levels.json`, the badge
and the track; bet levels gated by player level, enforced by the server."* Done-when: *"A brand-new
player spins at the default bet; `xpGained` equals `totalBet`; a level-up shows its event and the
three numbers on both bars; a locked bet level is refused at the platform."*

**Built in the owner's authorised four-unit run** (M, 30, 31, 32), with no owner to ask mid-run. Every
call the owner would normally have taken is marked **DECIDED WITHOUT THE OWNER** below and collected
at the top of `docs/phase-1-part-2-close.md`.

**The done-when is met, and every test below was shown failing when broken:**

| test | result | broken on purpose |
|---|---|---|
| **A** a brand-new player spins at the default bet | 200, `xpGained` 20,000, row `1 / 20,000` | — (B6 in the validator is the guard; see ruling "the trap") |
| **B** `xpGained` = `totalBet` at all six levels, from payload AND database | six `OK` rows | `xpFor` = `totalBet + 1` → six `MISMATCH` rows |
| **C** the gate refused by `curl` at the platform | 403 ×3, nothing written, the open rung still 200 | gate check removed → a level-1 player placed a 2,000,000 bet |
| **D** `kill -9` inside settle: no round, no money, no XP | 3 windows, all exit 137, nothing written; the control committed all four | XP written after COMMIT → a kill at COMMIT left a **paid round with no XP** |
| **E** §9.7's ceiling, fired on purpose | refused at 2⁵³ for one level, at the sum, and with a non-null top; the sum at MAX − 1 starts | (the test is the break) |
| **F** a forced level-up prints the event and the three numbers, on both bars | `LEVEL UP 1 → 2 (the event) · now level 2, xp 0 / 600,000`; DOM and Pixi both `2` · `0% TO LEVEL 3` | — |
| **G** the fill cropped, not scaled, at five fractions | DOM art 200 px at every fraction; Pixi frame 0/50/100/150/200, `scale.x` 1 | Pixi made to scale → **the same on-screen width**, `scale.x` 0.25/0.75, frame 200 |
| **H** the golden | **spin hash UNCHANGED**; maths hash MOVED (the gate is data in the math folder) | — (`pnpm test` said THE MATHS CHANGED before the paste) |

---

## 0 · THE REPORTS, BEFORE ANY CODE

### (a) Is `levelUp` really §12.4's second case? — **No.**

Step 19 ruled: *"the registry arrives when a SECOND event type does; `levelUp` is the obvious one."*
Read against §9.7 and §12.4 together:

1. §12.4: the kernel plays *"the event types every slot has"*, and hands **anything it does not
   recognise** to the current game's handler registry. The registry is for **game-owned** events.
2. §9.7: *"A player has one level across every slot"*, and the table lives in
   `services/platform/config/levels.json`, *"not `games/dragon-run/math/`"*.
3. So a level-up is decided by the **platform** and can appear in **every** slot's payload. By
   §12.4's own definition that is a **kernel** event — `lineWin`'s kind, not `BONUS_PICK`'s.

Both known event types are therefore kernel ones, and **the registry still has zero real cases.** The
genuine first is a game-owned feature (§10.5's `BONUS_PICK`, free spins). So `payloadEvents.ts`
gained a second `case`, the registry stays unbuilt, and §9.7's sentence *"a handler registered by the
game does"* was corrected in **unit M's sixth edit** (`docs/maintenance/architecture-edits.md`).

### (b) Who computes XP — the platform

- The slot service is stateless and *"touches no player data"* (§5.2). It does not know who is
  spinning, let alone their level.
- The platform already injects the one field the maths cannot know (`balance`, `configProxy.ts`). A
  level is the same kind of fact: the **player's**.
- So the platform computes `xpGained = xpFor(totalBet)` (`levels.ts`) and the `levelUp`.

### (c) Settle's transaction, and where the XP write sits

Step 28 ruling 2 and step 29 Q3 left **one** transaction per settlement: the guarded wallet `UPDATE`,
the round, its ledger entries. The XP joins it:

```
BEGIN
  SELECT level, xp FROM players WHERE id = $1 FOR UPDATE      ← NEW, and FIRST: the lock and the gate's input
  (gate)  level < minPlayerLevel  → refused 'locked', nothing written
  UPDATE wallets … WHERE balance >= bet RETURNING balance      ← step 29's guarded debit
  (funds) no row                  → refused 'funds', nothing written
  UPDATE players SET level, xp                                 ← NEW: award(before, xpGained)
  INSERT rounds … result                                       ← the payload now carries xpGained, progress, levelUp
  INSERT wallet_entries (debit[, credit])
COMMIT
```

**The player row is locked first in every settlement**, so two sessions of one player queue on it and
never deadlock on the wallet. The level the gate reads is the one `award` advances, so a level-up in
one session is seen by the other's gate, and no two settlements can add XP to the same start.

### (d) The badge, the track and the fill — already cropped, now one derivation

`topbar.levelBadge`, `topbar.levelTrack`, `topbar.levelFill` were drawn at steps 02 and 08. Both views
already **cropped** the fill:
- the DOM view narrows an `overflow: hidden` wrapper around a full-size fill;
- the Pixi view narrows the fill texture's **frame**.

That matches `mock.py`'s `crop((0,0,132,14))` and §1.5 ("nothing stretches"). Neither scales. What
step 30 changed: the derivation got a branch (the top of the table), so it moved into **one** pure
function (`levelProgress.ts`) that both views call. Test G measures the crop at five fractions, and
its break shows why it reads `scale.x` and the frame and not the width: a scaled fill has the
**same** on-screen width.

### (e) Can `xpGained` or a `levelUp` reach the golden hash? — **No. But the gate moves the maths hash.**

- **XP cannot reach either hash.** XP, `progress` and `levelUp` are the platform's. The golden drives
  the slot service's `spin()` only and hashes `SlotSpinOutcome` field by field (`golden.ts`'s
  `lineFor`). `SlotSpinOutcome.events` stays `LineWinEvent[]`; the platform appends the `levelUp`
  after the slot service has answered.
- **FOUND, and it contradicts the brief (standing rule 3).** Ruling 3 puts the gate on the ladder:
  `betLevels.json` gains `minPlayerLevels`. Step 24's **maths hash covers every value and note in the
  math folder** (step 29's §0.1(i) found the same for a provenance note). So ruling 3 **moves the
  maths hash** — measured: `85c7c33a…` → `312f28f8…`. The **spin hash does not move** (`1f1cf5f8…`,
  same): no outcome changed, and `lineFor` does not hash the new `minPlayerLevel` field.
- **The path chosen (DECIDED WITHOUT THE OWNER):** follow ruling 3, and paste the maths hash into
  `golden.json` by hand, as the owner ruled for the same situation at step 29 (Q7). The brief's
  *"the golden hash unchanged"* holds for the hash that pins the machine; it cannot hold for the one
  that pins the data while the data changes. The alternative, a gate kept outside the math folder,
  breaks ruling 3, and the platform cannot read the ladder to keep one beside it (§5.2, the tier rule).

```
pnpm test (before the paste):  THE MATHS CHANGED — …golden.json was rolled against different data.
    maths hash  recorded 85c7c33ab15eb81224e7d4cd46641d518bd041564f030b3de9ed5bc7786127c6
    spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
                now      1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984  (same — the edit changed no outcome)
    # tests 3 # pass 2 # fail 1
after pasting 312f28f826d3b9ec3141be414638ce04d8567c1380bd45d8ce2287e589c9216c:  # tests 3 # pass 3 # fail 0
```

### The trap, settled before any threshold

`betLevels.json` has `defaultLevel: 2` (20,000). A gate above level 1 on index 2 would open every new
player's game on a bet they cannot place.
- **Settled: index 2 opens at level 1; `defaultLevel` does not move.** The owner kept index 2 as the
  default by ruling 6 at step 29, so the gate bends to it, not the reverse.
- **Made a rule, not a value:** the validator's new **B6** refuses any ladder whose default rung is
  gated above 1.
- `GameScreen` also clamps the opening bet to the highest open rung at or below the default. On the
  shipped data it never moves anything. It is there for a ladder that slipped past the validator.
- **Tested first:** test A.

---

## 1 · THE RULINGS, AS BUILT

### Ruling 1 · Three raw numbers; the fill and the caption derived in the view
- `PlayerProgress { level, xp, xpToNext }` in the contract, on `SessionOpenResponse` and `SpinResult`.
  The model writes all three in **one** setter (`TopBarModel.progress`), with one notification. Three
  setters would emit two snapshots no server ever sent (the new level with the old XP).
- No stored percentage, no lifetime total.
- `levelProgress.ts`'s `readLevel` derives the fraction and the caption for **both** bars.

### Ruling 2 · The platform computes `xpGained` and appends `levelUp`, inside settle's transaction
- `RoundSettlement` gains `minPlayerLevel` and `advance: (before) => after`, a pure function
  (`award`, closed over `xpGained`). `result(money, { before, after })` builds the payload.
- Storage learns no XP rule, as it learns no payload shape.
- **One `levelUp` per round however many levels one spin crosses**: `{ from: 1, to: 3 }`
  (DECIDED WITHOUT THE OWNER). §9.7's example is one event, and one event is what a banner hangs on.
- It is appended **after** the slot service's `lineWin`s, so the maths' payline order is untouched.
- Test D: a crash between paying a round and awarding its XP is impossible. Broken, it is not.

### Ruling 3 · The gate lives on the ladder
- `betLevels.json` gains `minPlayerLevels: [1, 1, 1, 3, 5, 8]`, with `whyTheGateLivesHere` and
  `gateProvenance` notes in the file's own style.
- `levels.json` stays XP-per-level only and knows no game.
- The validator's rule ids G1–G3 were taken (the grid), so the gate rules are **B4–B6**: same length,
  every entry ≥ 1; never decreasing (a locked rung below an open one would be a wall `+` cannot climb
  past); the default open at 1.
- `pnpm math:validate`: 31 → **34 rules**.

### Ruling 4 · The server enforces the gate; the client predicts it
- **Enforced by the platform, in settle, under the lock.** A locked bet gets **403**, the round is
  released, and nothing is written or debited.
- **How the platform knows the gate:** the slot service sends each spin's gate back
  (`SlotSpinOutcome.minPlayerLevel`), as it sends `totalBet`.
  - The slot service holds the ladder and no player data (§5.2).
  - The platform holds the level and cannot read the ladder.
  - An outcome **without** a gate is refused 502: **fail closed**.
- **Cost (DECIDED WITHOUT THE OWNER, debt 90):** the roll happens before the refusal, exactly as for
  the 402. A locked request costs one discarded roll. The alternative was to send the player's level
  to the slot service. That would hand it player data (§5.2), so it was rejected.
- **The client predicts:** `SlotDefinition.minPlayerLevels`; `enablementFor`'s `betPlus` is dark when
  the next rung is locked for the model's level. It reads the level **at the moment of asking**, so a
  level-up mid-visit opens the next rung with nothing re-fetched.
- **Debt 50, decided and closed:** the stepper does **not** grey unaffordable rungs.
  - Affordability changes with every spin.
  - The owner's ROC pop-up (step 29) answers the press.
  - The gate is a fixed fact of (ladder, level) that only a level-up changes, so it is the one thing
    the stepper enforces.

### Ruling 5 · The ceiling, and the top of the table
- **Asserted at load, from the data** (`levels.ts`). Every `xpToNext` and their **sum** must be
  `< Number.MAX_SAFE_INTEGER`. This is `<`, §9.3's own reading as step 22 ruled, not
  `isSafeInteger`'s `≤`.
- The first build used `isSafeInteger`. Test E3 caught the disagreement with the boot line at exactly
  MAX, and it was fixed. A violation **refuses to start**. Test E fired it three ways.
- **`award` only subtracts within a level**, so no intermediate exceeds `max(xpGained, xpToNext)`.
- **The top (DECIDED WITHOUT THE OWNER):**
  - the last entry's `xpToNext` is `null`;
  - a player there has `xp` 0, a full bar and the caption `MAX LEVEL`;
  - **XP still counts as earned** (`xpGained` = `totalBet`, the owner's rule) **but accrues into
    nothing**;
  - a stored level **above** a shortened table reads as the top, so a level is never taken away;
  - an `xp` above a lowered level's cost heals on the next award.
  - Measured: `LEVEL UP 19 → 20`, then a spin at 20 with `xpGained` 2,000,000 and progress
    `{ 20, 0, null }`.

### Ruling 6 · Measured before the numbers were chosen
- **Measured:**
  - a default-bet spin earns **20,000 XP** (test A);
  - the 50,000,000 opening bankroll buys **2,500 default spins** before any win comes back;
  - an autoplay spin at the default bet takes **4,095 ms**: 20 timed in headless Chrome (§2), 81,898
    ms, gaps 3.4–4.9 s. Those 20 took a new player from level 1 to level 2.
- **The table** (`levels.json`, 20 levels, UNTUNED PLACEHOLDERS): 400,000 · 600,000 · 1,000,000 ·
  1,500,000 · 2,500,000 · 4,000,000 · 6,000,000 · 10,000,000 · 15,000,000 · 25,000,000 · … ·
  1,500,000,000 · top. It is a rounded curve that roughly doubles every two levels.
- **The gates:** 100,000 at level 3, 500,000 at 5, 2,000,000 at 8.
- **What that makes, at the default bet:**

  | reach | spins | time |
  |---|---|---|
  | level 2 | 20 | 1.4 min |
  | level 3 (the 100,000 gate) | 50 | 3.4 min |
  | level 5 (the 500,000 gate) | 175 | 12 min |
  | level 8 (the 2,000,000 gate) | 800 | 55 min |
  | level 10 | the whole opening bankroll, no wins: 2,500 | 2.8 h |

  The top, level 20, is 4,166,000,000 XP.
- Both files say all of this in their provenance notes, as `betLevels.json` did before step 29:
  untuned, measured, the owner tunes it.

---

## 2 · THE MEASUREMENT (ruling 6), raw

The Browser pane was hidden, so Pixi's ticker was paused there. The cadence was timed in the installed
Chrome, headless, on a throwaway profile in the scratchpad, driven over the DevTools protocol.
Autoplay was started with `controls.gesture('hold')`, and every `SPIN_PRESSED` was timed from the
machine's own notifications:

```
{"spins":20,"bet":20000,"totalMs":81898,"perSpinMs":4095,"minGap":3402,"maxGap":4934,"visibility":"visible",
 "xpBefore":{"level":1,"xp":0,"xpToNext":400000},"xpAfter":{"level":2,"xp":0,"xpToNext":600000},
 "balanceBefore":50000000,"balanceAfter":50720000}
```

(The balance rose over 20 spins: debt 14, the placeholder paytable.)

---

## 3 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `services/platform/config/levels.json` | **The level table** (§9.7). **Today:** 20 levels of XP-per-level, the last `null` (the top), with notes on the top, the ceiling and the measured provenance. **Later:** the owner tunes the values; slot #2 uses the same table. **Why here:** a player has one level across every slot (§9.7), so it is the platform's, not a game's. |
| `services/platform/src/levels.ts` | **The table, read once at load, and the XP rule.** **Today:** checks the table and refuses to start on §9.7's ceiling. Exports `xpFor` (the owner's one-for-one), `award` (subtract-only, any number of levels, the top) and `progressFor` (the three numbers). **Later:** a tuned curve is an edit to `xpFor`. **Why its own file:** two readers (the spin proxy, the session open), and storage is handed `award` rather than learning the rule. |
| `services/platform/src/storage/migrations/003_levels.sql` | **Migration 003.** **Today:** `players.level` (≥ 1) and `players.xp` (≥ 0); existing players at 1 / 0, said once at boot. **Later:** history. **Why a migration:** step 29's runner; a schema change is a numbered file. |
| `client/src/ui/topbar/levelProgress.ts` | **§9.7's derivation, once, for both bars.** **Today:** `readLevel(state)` → `{ fraction, caption }`, including the top (`MAX LEVEL`). **Later:** the profile panel and a `1,320 / 2,000 XP` readout read it too. **Why its own file:** the derivation grew a branch, and two copies of a branch can take it differently. |
| `docs/steps/30-xp-and-levels.md` | This document. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `PlayerProgress`, `LevelUpEvent`, `ResultEvent` (the union; named apart from the client FSM's `SpinEvent`); `SessionOpenResponse.progress`; `SpinResult.events: ResultEvent[]`, `.xpGained`, `.progress`; `SlotDefinition.minPlayerLevels`; `SlotSpinOutcome.minPlayerLevel`. | No way to carry XP, a level-up or the gate. |
| `games/dragon-run/math/betLevels.json` | `minPlayerLevels` and two notes (ruling 3). **No ladder value moved.** | — the gate's data. |
| `games/dragon-run/service/src/math.ts`, `spin.ts` | `DEFINITION.minPlayerLevels`; each outcome's `minPlayerLevel`. | The platform could not know a gate. |
| `games/dragon-run/service/test/golden.json` | **Only `mathsHash`**, pasted by hand: `85c7c33a…` → `312f28f8…`. The spin hash is unchanged. | `pnpm test` fails with THE MATHS CHANGED. |
| `tools/math-validate/index.ts` | Rules **B4, B5, B6** (the gate; B6 is the trap). | A ladder could lock its own default bet. |
| `services/platform/src/storage/Repository.ts` | `PlayerRepository.standing`; `RoundSettlement.minPlayerLevel` and `.advance`; `result(money, standing)`; `RoundSettleOutcome` refusals `'locked'` / `'funds'`. | Rulings 2 and 4 cannot be expressed at the interface. |
| `services/platform/src/storage/PostgresRepository.ts` | `standing`; settle locks the player row first, checks the gate, then the guarded debit, then writes the XP, all in one transaction. | Debt-76-style races between two sessions' XP; a gate a curl walks through. |
| `services/platform/src/storage/InMemoryRepository.ts` | The same, in one synchronous turn (`Standings` map). | The two columns would differ in kind. |
| `services/platform/src/slot/spinProxy.ts` | `xpFor`, `award`, the `levelUp` appended, `progress`; **403** for a locked bet (released); **502** for an outcome with no gate; the `SETTLED` log line carries the XP; a `LEVEL UP` line. | — the round's half of all of it. |
| `services/platform/src/answers.ts` | `session.open` answers `progress` and logs the level. | The bar could not show a level before the first spin. |
| `services/platform/src/index.ts` | One boot line: `levels: 20 … §9.7 ceiling: …`. | Nothing would say the table loaded. |
| `client/src/core/log.ts` | The `level` channel (on by default). | — |
| `client/src/game/payloadEvents.ts` | **The second `case`, `levelUp`.** `WinReading.levelUps`. The header says why it is not the registry. | Every level-up would THROW in development (§12.4's guard). |
| `client/src/game/GameScreen.ts` | Writes `result.progress` where `balanceAfterBet` is written (on landing); logs each `levelUp` with the three numbers; the gate in `enablementFor` (`betPlus`); the opening-bet clamp; two constructor arguments. A pre-30 stored result without `progress` is skipped, not crashed on. | The bar would never move; `+` would step onto locked rungs. |
| `client/src/game/GameScene.ts`, `client/src/ui/topbar/TopBarPixiView.ts` | A TEMPORARY DEBUG `level()` read of the Pixi bar (badge, caption, crop, `scale.x`), in the shape `money()` uses; the Pixi view calls `readLevel`. | Test G could only have assumed the crop. |
| `client/src/ui/topbar/TopBarDomView.ts` | Calls `readLevel`. | Two copies of the top-of-table branch. |
| `client/src/ui/topbar/TopBarModel.ts` | `xpToNext: number \| null`; the `progress` accessor; stand-ins 1 / 0 / 0 instead of step 02's 4 / 1,320 / 2,000. | A level-up would emit mixed snapshots; the stand-in looked like progress. |
| `client/src/main.ts` | Writes `progress` on the page's session open and on every RECONNECT's; passes `progress` and `level` to `GameScreen`. | — the wiring. |

---

## 4 · ACCEPTANCE — raw output

**The stack:** the owner's own platform was running on :4000 against `rfs`, started during this
session. It was **not touched**. The tests ran on:
- **`rfs_run`**, a restored `pg_dump` of `rfs` (281,213 bytes, kept in the scratchpad) — so migration
  003 was rehearsed on real data;
- the platform on **:4300**, the slot service (`SLOT_DEBUG=1`) on **:4400**, the client on **:5273**.

**`rfs` itself is still at migrations 001, 002.**

### Migration 003, on the copy of the owner's data

```
[platform] boot   migration 003 · applying 003_levels.sql
[platform] boot   migration 003 · players   16 existing player(s) now at level 1 with 0 XP — rounds before step 30 reported no xpGained, so none is invented for them
[platform] boot   storage: postgres postgres://localhost/rfs_run · migrations 001, 002, 003 · found 16 player(s), 187 session(s) (not released: 13 http, 0 socket), 329 settled round(s), 2 fence(s) …
[platform] boot   levels: 20 (config/levels.json) · level 1→2 costs 400,000 XP · the top is level 20 at 4,166,000,000 XP · §9.7 ceiling: every value and their sum < 9,007,199,254,740,991
```

### A · a brand-new player, the default bet, first thing

```
open   {"playerId":"6f69c241-…","balance":50000000,"progress":{"level":1,"xp":0,"xpToNext":400000}}
config betLevels [1000, 5000, 20000, 100000, 500000, 2000000] defaultLevel 2 minPlayerLevels [1, 1, 1, 3, 5, 8]
spin   betLevel 2 → 200 · xpGained 20000 · progress {'level': 1, 'xp': 20000, 'xpToNext': 400000}
row    players 1|20000 · wallets 49980000
```

In the browser (a cleared `rfs.player`, so a new player): the model was `1 / 0 / 400,000` and the
caption `0% TO LEVEL 2`. On entering the game the stepper read **20,000**. `+` was dark and refused
(rung 3 opens at level 3); `−` worked.

### B · `xpGained` = `totalBet` at all six levels, from payload AND database

The player was set to level 8 by `psql` (a **fixture**, stated, so that every rung is open). "DB" is
the cumulative XP the row represents, before and after:

```
betLevel 0 · HTTP 200 · totalBet(row)     1,000 · bet taken     1,000 · payload xpGained     1,000 · DB xp 8/0 → 8/1,000 = +1,000 · OK
betLevel 1 · HTTP 200 · totalBet(row)     5,000 · bet taken     5,000 · payload xpGained     5,000 · DB xp 8/1,000 → 8/6,000 = +5,000 · OK
betLevel 2 · HTTP 200 · totalBet(row)    20,000 · bet taken    20,000 · payload xpGained    20,000 · DB xp 8/6,000 → 8/26,000 = +20,000 · OK
betLevel 3 · HTTP 200 · totalBet(row)   100,000 · bet taken   100,000 · payload xpGained   100,000 · DB xp 8/26,000 → 8/126,000 = +100,000 · OK
betLevel 4 · HTTP 200 · totalBet(row)   500,000 · bet taken   500,000 · payload xpGained   500,000 · DB xp 8/126,000 → 8/626,000 = +500,000 · OK
betLevel 5 · HTTP 200 · totalBet(row) 2,000,000 · bet taken 2,000,000 · payload xpGained 2,000,000 · DB xp 8/626,000 → 8/2,626,000 = +2,000,000 · OK
```

**Broken** (`xpFor` returned `totalBet + 1`):

```
betLevel 0 · … · payload xpGained     1,001 · DB xp 8/0 → 8/1,001 = +1,001 · MISMATCH
betLevel 1 · … · payload xpGained     5,001 · … · MISMATCH
betLevel 2 · … · payload xpGained    20,001 · … · MISMATCH
```

Reverted.

### C · the gate refused by `curl` at the platform

```
player 2eea9a14 level 1
betLevel 3 → 403 {"error":"bet level 3 (100,000 coins) is locked: it opens at player level 3, and this player is level 1", …}
betLevel 4 → 403 … opens at player level 5 …
betLevel 5 → 403 … opens at player level 8 …
rows after: rounds 0 · wallet 50000000 · standing 1/0
the open rung, betLevel 2 → 200
[platform] round  [e37e4b03] RELEASED r_046ca8e1-… · bet level 3 opens at player level 3 and this player is level 1 · nothing rolled into the ledger, nothing debited
```

**Broken** (the check in `settle` skipped): a fresh level-1 player sent betLevel 5. The answer was
**200**: wallet 48,000,000, one round, and the player jumped to **level 4** on 2,000,000 XP. Reverted.

### D · `kill -9` inside settle — no round, no money, no XP

A test-only `pg_sleep(8)` trigger (created and dropped by `killwindow.sh`, never in a migration)
holds settle's one transaction at a chosen statement. The script confirms through
`pg_stat_activity` that the platform is waiting **there**, then sends `kill -9`. The harness started
its own platform so that `wait` could read the exit status.

```
players UPDATE · INSIDE THE WINDOW: [PgSleep · UPDATE players SET level = $2, xp = $3 WHERE id = $1] · kill -9 53980
  exit status 137 · curl 000
  before: rounds 1 · entries 2 · wallet 50080000 · standing 1/20000
  after:  rounds 1 · entries 2 · wallet 50080000 · standing 1/20000
rounds INSERT · INSIDE THE WINDOW: [PgSleep · INSERT INTO rounds (round_id, player_id, session_id, client_] · kill -9 54049
  exit status 137 · curl 000 · before = after (rounds 1 · entries 2 · wallet 50080000 · standing 1/20000)
wallet_entries INSERT · INSIDE THE WINDOW: [PgSleep · INSERT INTO wallet_entries (round_id, wallet_id, kind, amoun] · kill -9 54103
  exit status 137 · curl 000 · before = after
CONTROL, the same stall NOT killed: [PgSleep · UPDATE players …] → HTTP 200
  before: rounds 1 · entries 2 · wallet 50080000 · standing 1/20000
  after:  rounds 2 · entries 4 · wallet 51000000 · standing 1/40000      ← round, ledger, money AND XP, together
```

In the `rounds` and `wallet_entries` windows the XP had **already been written inside the
transaction** when the process died. It was rolled back with everything else.

**Broken: the XP written AFTER the commit, outside the transaction.** The first attempt taught
something:
- a kill during that autocommit `UPDATE` still wrote the XP;
- the reason: **killing Node does not stop a statement Postgres is already running**, and an
  autocommit statement commits on its own;
- so the honest window for "paid but not awarded" is **between COMMIT and the XP write**.

That window is held open by a **deferred** constraint trigger that sleeps **at COMMIT**:

```
BROKEN   rounds COMMIT · INSIDE THE WINDOW: [PgSleep · COMMIT] · kill -9 54370 · exit 137
         before: rounds 3 · entries 6 · wallet 51920000 · standing 1/60000
         after:  rounds 4 · entries 8 · wallet 52840000 · standing 1/60000      ← a PAID round with NO XP
REVERTED rounds COMMIT · INSIDE THE WINDOW: [PgSleep · COMMIT] · kill -9 54485 · exit 137
         before: rounds 4 · entries 8 · wallet 52840000 · standing 1/60000
         after:  rounds 5 · entries 10 · wallet 53760000 · standing 1/80000     ← all four, together
```

A kill **at** COMMIT commits everything: Postgres finishes a commit whose client has died. That is the
atomic answer, and the client's recovery then finds the round SETTLED. Every window gives **all or
nothing**.

### E · §9.7's ceiling, fired on purpose (`levels.json` edited, the platform started, the file restored)

```
E1  level 5 at 9,007,199,254,740,992
    Error: platform: §9.7's CEILING ASSERTION FAILED — level 5 costs 9,007,199,254,740,992 XP,
      which is not below Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991. … So the platform refuses to start rather than award one. Lower it.
    exit status 1 (it REFUSED to start)
E2  every value safe, the SUM not (levels 18 and 19 at 4,503,599,627,370,495)
    Error: … the table's levels 1 to 20 add up to … which is not below Number.MAX_SAFE_INTEGER …   exit status 1
E3  the sum = 9,007,199,254,740,991 − 0   → … add up to 9,007,199,254,740,991 XP, which is not below … exit status 1 (REFUSED)
    the sum = 9,007,199,254,740,991 − 1   → levels: 20 … the top is level 20 at 9,007,199,254,740,990 XP … (STARTED; alarm at 4 s)
E4  the top's xpToNext 2000000000 → Error: platform: level 20's xpToNext is 2000000000. The LAST level is the top of the table: its xpToNext must be null …   exit status 1
levels.json restored byte for byte
```

E3's first run, before the fix, **started** at a sum of exactly MAX. That was `isSafeInteger`'s `≤`
disagreeing with the boot line's `<`. Fixed to `<`, which is §9.3's own reading (step 22).

**The top, through real spins** (a player set by `psql` to level 19, 10,000 XP short):

```
payload 1  xpGained 2000000 · progress {"xp": 0, "level": 20, "xpToNext": null} · [{"to": 20, "from": 19, "type": "levelUp"}]
payload 2  xpGained 2000000 · progress {"xp": 0, "level": 20, "xpToNext": null} · (no levelUp)
row 20 / 0 · a new session for the same player: progress {'level': 20, 'xp': 0, 'xpToNext': None}
```

**`award` at its edges** (the built module, called directly):

```
{1,0} + 20,000          → {1, 20000}
{1,399999} + 1          → {2, 0}
{1,0} + 1,000,000       → {3, 0}          two levels in one spin
{1,0} + 1,000,001       → {3, 1}
{1,0} + 4,166,000,000   → {20, 0} null    the whole table
{19,1499990000} + 2M    → {20, 0} null
{20,0} + 2,000,000      → {20, 0} null    earned into nothing
{25,7} + 1,000          → {25, 0} null    a level above a shortened table: kept, read as the top
{3,5000000} + 1,000     → {4, 1000}       xp above a lowered cost: heals
```

### F · a forced level-up prints the event and the three numbers, on both bars

The player was set to 390,000 XP by `psql`. The bet was 5,000 (the stepper probe had left it on rung
1). The reels were stepped with `motion.step` because the pane was hidden.

```
[level] server progress · level 1 · xp 395,000 / 400,000 (model had level 1, 0 / 400,000)
[level] server progress · level 2 · xp 0 / 600,000 (model had level 1, 395,000 / 400,000)
[level] [e9374727] LEVEL UP 1 → 2 (the event) · now level 2, xp 0 / 600,000 (the three numbers) · xpGained 5,000
payload  levelUp [{"from":1,"to":2,"type":"levelUp"}] · progress {"level":2,"xp":0,"xpToNext":600000} · xpGained 5000
Pixi bar (in game)  badge "2" · caption "0% TO LEVEL 3" · fill scale.x 1
DOM bar (lobby)     badge "2" · caption "0% TO LEVEL 3"
```

### G · the fill cropped, not scaled, at five fractions (`topBar.model.progress` written directly)

```
at    DOM clip  DOM art  DOM transform  Pixi frame  Pixi width  Pixi scale.x  captions (DOM = Pixi)
0       0px     200px    none           200 (hidden)    0          1          0% TO LEVEL 5
25%    50px     200px    none            50            50          1         25% TO LEVEL 5
50%   100px     200px    none           100           100          1         50% TO LEVEL 5
75%   150px     200px    none           150           150          1         75% TO LEVEL 5
MAX   200px     200px    none           200           200          1         MAX LEVEL  (badge 20)
```

**Broken** (the Pixi fill set to `scale.x = width / 200` instead of narrowing its frame):

```
25%  Pixi frame 200 · width 50  · scale.x 0.25 · croppedNotScaled false
75%  Pixi frame 200 · width 150 · scale.x 0.75 · croppedNotScaled false
```

**The width on screen is identical.** A test reading only the width would pass a stretched fill.
That is why this one reads the frame and `scale.x`. Reverted.

### The memory column

```
storage: IN MEMORY …
open {'level': 1, 'xp': 0, 'xpToNext': 400000} 50000000 · default bet → xpGained 20000, {1, 20000, 400000}
locked rung 3 → 403 · after 19 more default spins → [{'type': 'levelUp', 'from': 1, 'to': 2}] {2, 0, 600000}
```

The kill test (D) and the ceiling on a stored row cannot run there. Memory forgets players at a
restart, as at step 29.

### Still true

```
pnpm -r build         exit 0 (every package)
pnpm lint             exit 0
pnpm test             # tests 58 # pass 58 # fail 0 · # tests 3 # pass 3 # fail 0
pnpm math:validate    34 rules checked, all pass.
the lobby entry chunk "pixi" occurrences: 0
```

---

## 5 · THE DEBT LIST

**Closed:**
- **50** — the stepper does not grey unaffordable rungs. It greys **locked** ones; the ROC pop-up
  answers an unaffordable press (ruling 4).

**Added** (87 was unit M's):

| # | item | who owns it |
|---|---|---|
| **88** | **A round stored before step 30 has no `xpGained` or `progress` in its payload.** A replay or a recovery of one gives the client no progress. `GameScreen` skips the write rather than crash. Practically unreachable, because client round ids are fresh UUIDs. | a note |
| **89** | **A resumed round writes its OWN `progress`**, which may be behind the player's current one (the RECONNECT's session already wrote the current). Debt 80's shape, for XP. | **the owner** (feel), with 80 |
| **90** | **The gate is checked after the roll**, like the 402: a locked request costs one discarded slot-service roll. The alternative hands player data to the slot service (§5.2). | a note, or the owner |
| **91** | **Nothing checks a ladder's gates against the platform's table.** A gate above `MAX_LEVEL` (20) would be a rung no player can ever open. The two files sit on opposite sides of §5.2, and neither process can read the other's. | maintenance (a cross-service check), or phase 2 |
| **92** | **A level-up has no banner, sound or badge animation.** The event is logged and the numbers move; nothing celebrates. | an art / feel pass |
| **93** | **ARCHITECTURE does not yet show step 30's contract.** §12.0 lacks `progress`; §12.2 lacks `xpGained`, `progress` and `levelUp`; §12.1 lacks `minPlayerLevels`; the 403. §9.7's "deliberately not decided yet" is now decided as placeholders. | maintenance (an owed edit, like 48) |
| **94** | **The XP curve and the gate thresholds are untuned placeholders** (ruling 6). | **the owner** |

**Carried forward, unchanged:** every item step 29 carried, except 50.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

In four terminals (Postgres as at step 28):

```bash
pnpm -r build && DATABASE_URL=postgres://localhost/rfs LOG=boot,round,socket,wallet pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

The first platform boot applies **migration 003** to `rfs`. It prints how many players it put at
level 1, then `levels: 20 … §9.7 ceiling: …`. In the browser console, the `level` channel prints every
progress the server sends.

1. **Watch a level-up.** Make yourself 10,000 XP short of the next level, reload the page, and spin.
   Find your id with `window.net.player()` in the browser console, then:

   ```bash
   /opt/homebrew/opt/postgresql@17/bin/psql -d rfs -c "update players set xp = 390000 where id = '<your id>'"
   ```

   The console prints `LEVEL UP 1 → 2` and the three numbers. The badge reads 2 on the game bar, and
   on the lobby bar when you go back.
2. **Try a locked bet.** Press `+` from 20,000. It is dark at level 1 and 2.
3. **Walk through the gate by `curl` instead.** Use your session id from `window.topBar.sessionId`:

   ```bash
   curl -s -X POST localhost:4000/slot/dragon-run/spin -H 'content-type: application/json' -H 'x-session-id: <session>' -d '{"schemaVersion":1,"clientRoundId":"try-1","betLevel":5}'
   ```

   Expect 403, `locked: it opens at player level 8`.

| try this | what should happen |
|---|---|
| In `betLevels.json`, set `minPlayerLevels` to `[1, 1, 3, 3, 5, 8]`, then `pnpm math:validate` | FAIL **B6**: every new player would arrive unable to use their own default bet. |
| …`[1, 1, 1, 5, 3, 8]` | FAIL **B5**: a higher bet opens before a lower one. |
| In `levels.json`, set level 5's `xpToNext` to `9007199254740992`, then `pnpm platform` | Refuses to start: `§9.7's CEILING ASSERTION FAILED`. |
| …set level 20's `xpToNext` to a number | Refuses: the last level is the top and must be `null`. |
| In `PostgresRepository.ts` `settle`, change `if (before.level < settlement.minPlayerLevel)` to `if (false)` | The `curl` above answers 200, and a level-1 player places a 2,000,000 bet. |
| In `levels.ts`, make `xpFor` return `totalBet * 2` | Every spin's `xpGained` is twice its bet. The bar fills twice as fast, because the client only shows what the server says. |
| In `TopBarPixiView.ts`, replace `fillTexture.frame.width = …` with `fill.scale.x = width / fillFullWidth` | The bar looks the same width, but the fill art is **squashed** (look at its rounded ends). `window.game.money().topBarLevel.fillScaleX` is no longer 1. |
| In `payloadEvents.ts`, delete the `case 'levelUp'` | The next level-up **throws** in development (§12.4: an unhandled event must not do nothing). |
| `pnpm golden` | Spin hash `same`; maths hash `312f28f8…` = `golden.json`. |

Stop everything:

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

---

## NOT DONE HERE

- No banner, sound or badge animation (debt 92). No tuning (debt 94).
- No §12.4 registry: it has no real case (report (a)).
- No profile panel: that is step 31.
- No edit to ARCHITECTURE beyond unit M's sixth (debt 93 records what is owed).
- The owner's `rfs` was not migrated by this run; it migrates on his next boot.
