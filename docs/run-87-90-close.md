# The run of steps 87–90 — the close (2026-12-20)

**ALL FOUR STEPS ARE BUILT**, on the owner's Windows PC, in one lead session. The session was cut once
by a usage limit during step 89 and resumed on the owner's word. The owner committed the run as ONE
commit on `dev`, `b297065` "viking raid math created", and pushed it. `main` was not touched
(`ce97957`). Nothing was deployed.

| step | state | record |
|---|---|---|
| **87** housekeeping: SR-1, SR-2, SR-3 signed off; VR-2 and PL-1 In Progress | **DONE** | `docs/steps/87-housekeeping.md` |
| **88** VR-2, Viking Raid's maths to gate 2 | **DONE**; gate 2 NOT passed (Q45 c sends it to Rework, step 91) | `docs/steps/88-vr-2-viking-raid-maths.md` |
| **89** PL-1, ARCHITECTURE §19's game-state storage, server side | **DONE** | `docs/steps/89-game-state-server.md` |
| **90** PL-1, the slot cover waits for `slot.state` | **DONE** | `docs/steps/90-game-state-client.md` |

**Start state, checked:** the first check FAILED. `dev` (`fcb7689`, the owner's release-record
commit) was one ahead of `origin/dev`, so the run stopped and changed nothing. The owner pushed. The
lead re-checked with `git ls-remote` (`dev` = `fcb7689`, `main` = `ce97957`, an ancestor), then began.

---

## 1 · CHECKS (every step)

| | 87 | 88 | 89 | 90 |
|---|---|---|---|---|
| `pnpm -r build` | — (docs only) | pass | pass | pass |
| `pnpm lint` (chars, covers, ownership, eslint) | pass | pass | pass | pass |
| `pnpm test`: contracts, math-engine, **platform**, **client**, slot service, **simulator** | — | 7, 59, 11, 36, 18, **46** | 7, 59, **30** (Postgres tests RAN), 36, 18, 46 | 7, 59, 25 + 5 skipped, **44**, 18, 46 |
| `pnpm math:validate` | pass (one game) | **2 games**, 36 + 46 rules | pass | pass |
| golden spin `bfa6abac…b382` / maths `4c1d4ed8…452c` | same | same | same | same |
| `pnpm sim` (Synth Run) | — | 93.592988 %, unchanged | — | — |
| no `w/mixed` · no secret | yes | yes | yes | yes |

**Every new check was shown failing first:**
- **the per-agent snapshot check:** a probe file in a path the agent does not own → FAIL;
- **18 broken copies of Viking Raid's folder:** each new validator rule FAILS (step 88);
- **the lead's independent RTP script** moves with the data (HELMET × 5 = 20 → 98.648607 %);
- **13 breaks of the platform's built output:** each caught by a test (step 89);
- **a database whose 009 lacks `game_state_lock`:** the constraint test fails (step 89);
- **7 breaks of the client's new code:** each caught (step 90).

## 2 · MEASUREMENTS

**Viking Raid, step 88** (the gate-2 candidate the rework replaces):
- **RTP:** exact **565,623,134,488 / 603,460,773,045 = 93.729893 %**. The mathematician's Monte Carlo
  through the real engine (10,000,000 base spins, seed 20261213): 93.6652 %, [93.4701 %, 93.8604 %],
  PASS +0.85. The lead's seed 424242: 93.7443 %, [93.5492 %, 93.9394 %], PASS −0.19.
- **Free games:** trigger one base spin in **121.3**; **8.344038** games per feature; 99.9th
  percentile 18; one feature in a million 33 or more; longest seen 28.
- **Line hit frequency:** 31.5582 %.
- **Volatility:** 2.3953.
- **Largest one-spin win:** 53.8× (ceiling 500×).

The lead's own script, reading only the JSON files, gave the same four fractions.

**The platform, step 89:**
- **Live:** Synth Run's real slot service behind the new platform on a fresh Postgres: 6 spins, all
  paid, 0 `game_state` rows, a debit entry per round.
- **Upgrade:** a database at 008, migrated by `HEAD`'s own code, takes 009 cleanly.

**The client, step 90:**
- `slot.state` answered in **3–26 ms** locally, against the config's 12 ms.
- An OLD platform's 404 gave ONE warning per page, live.

## 3 · NOT MEASURED

- Step 69's frame captures and timings were **not repeated** in step 90. The cover's added wait was
  not timed frame by frame, only read from the logs.
- 009's `DEFAULT false` was not shown on a database that already holds rounds; the upgraded database
  had none. It is reasoned (a column default fills existing rows).
- Only the socket transport was driven live in step 90. The HTTP source's 404 rule is proved in the
  tests, with the HTTP message form.
- Viking Raid's slot service does not exist yet: no free game has been played through a real service.
  The platform's free round is proved against a fake service only.

## 4 · DECIDED WITHOUT THE OWNER — every item, one table

| # | decision | step doc |
|---|---|---|
| D88-1 | `pnpm math:validate` with no argument checks EVERY `games/*/math` folder | 88 §3 |
| D88-2 | the validator rule B7 (the decided ladder) applies to EVERY game, not only Viking Raid | 88 §3 |
| D88-3 | FG6 refuses any number or object in `freeGames.json` outside its five fields (Q5: nothing may cap free games) | 88 §3 |
| D88-4 | the simulator gives the engine the scatter's zero pay row IN MEMORY only (the engine throws otherwise); the engine itself was not changed (now Q49 a) | 88 §1 |
| D89-1 | `SpinResult`'s `free`, `state`, `nextRound` are OPTIONAL in the type (the owner's "all additions optional" over §19.4's "required"); the platform always sends them | 89 §1 |
| D89-2 | a game's state is at most **16,384 bytes** (`GAME_STATE_MAX_BYTES`), the value the owner's Q2 left to the build | 89 §1 |
| D89-3 | built as §19 reads where a question was open: the level gate kept on free rounds (now Q54 a: skip it, a later step); `{}` stored as a state (Q51 a: matches) | 89 §1 |
| D90-1 | an older platform's 404 on `slot.state` = no state, next round paid, warned once per page; every other refusal fails the entry | 90 §1 |
| D90-2 | `core/slotState.ts` warns with `console.warn` and imports nothing that reads Vite's env, so Node can test it | 90 §1 |

## 5 · THE OWNER'S ANSWERS (2026-12-20, verbatim in `docs/board/QUESTIONS.md`)

- **Q45 c:** "We will go with the C option, like the feature should be a little bit more often provided
  to the user." Free games about one base spin in 90. At step 88's pays that alone is 95.95 %, so VR-2
  goes to **Rework** (step 91), not gate 2.
- **Q46–Q57, all (a):** "Rest all are looking good, and go for the recommended one for all the other
  points."
  - Q46: the rare worst case is the length one feature in a million reaches.
  - Q47: three of a kind stays tiered.
  - Q48: Synth Run's layout doubled is accepted (it may change with the rework).
  - Q49: an engine option makes a scatter-led line pay nothing (a later lead step).
  - Q50: the maths hash covers only the files the service reads.
  - Q51: Viking Raid's state IS the free-spins entry, `{}` when none.
  - Q52: the completed feature stays in the state until the next paid spin.
  - Q53: the service refuses a request that disagrees with its state.
  - Q54: the platform skips the level gate on a free round (a later lead step).
  - Q55: the backend's state shape is approved.
  - Q56: pending games play on the live maths.
  - Q57: the lead fixes the role files' golden hashes (done in step 91).
- **No XP from free games:** "the user basically get XP when he plays from the base game only, not from
  the free game". This confirms GDD D17, and it is **already built and tested** in step 89: a free
  round's `xpGained` is 0, and a test fails if it is not.

## 6 · DEFECTS FOUND, AND HOW THEY WERE CLASSIFIED

| what | class | state |
|---|---|---|
| `evaluateSpin` throws on a line led by Viking Raid's scatter (no paytable row), about once per 42 spins | **PRODUCT DEFECT, pre-existing in the engine; reachable only with a scatter** | open: Q49 a, a later lead step, before Viking Raid's service is built |
| the role files quoted step 83's golden hashes (step 86's NOT DONE) | documentation defect | fixed in step 91 (Q57 a) |
| `dev` ahead of `origin/dev` at the start | start-state mismatch, not a defect | the owner pushed |
| the lead's `psql` replay of migrations 002–008 failed | HARNESS FAULT, the lead's | replaced by `HEAD`'s own `migrate()` over `HEAD`'s files |
| the lead's first test expectation for `next_round = 'bonus'` named the wrong constraint (it breaks two) | HARNESS FAULT, the lead's | fixed: either name accepted |

No WINDOWS, AWS or RAILWAY environment failure occurred.

## 7 · OPEN

1. **VR-2 Rework** for Q45 c (step 91).
2. **PL-1's sign-off** (steps 89–90), when the owner says so.
3. **Before the backend builds Viking Raid's slot service** (one lead step): Q49 (the engine option),
   Q54 (skip the level gate on free rounds, §19.3 and step 89's settlement), §19.4–§19.6's text for
   Q51 and the owner's Q4.
4. The validator's failure messages S4, L1, R6 and C1 still quote Synth Run's figures (step 88, not
   asked).
5. The release of steps 89–90 (the platform with migration 009, then the client); no Lambda change.

## 8 · WHAT THE OWNER RUNS AND TRIES TO BREAK — in this order

PowerShell, from the repository root, after `pnpm -r build`.

1. `pnpm math:validate`: two folders, 36 and 46 rules. In `games/viking-raid/math/freeGames.json` set
   `"freeAward": 8`: FG3 FAILS. Add `"maxFreeGames": 100`: FG6 FAILS. Put both back.
2. `pnpm sim games/viking-raid/math`: the exact RTP, PASS, target "inside". Set HELMET "5" to 20 in
   `paytable.json`: the target line says OUTSIDE. Put it back.
3. `pnpm --filter @rfs/platform test`: the game-state tests pass. The 5 Postgres tests are listed SKIP
   unless `RFS_TEST_DATABASE_URL` names a throwaway database (step 89 §6 shows the `docker run`).
4. Three terminals: `pnpm slot`, `pnpm platform`, `pnpm dev`. Open Synth Run. In the console,
   `window.slotState()` gives `{ state: null, nextRound: { kind: 'paid' } }`. Spin a few times: still
   paid, and every spin debited.
5. `curl -H "x-session-id: <yours>" http://localhost:4000/slot/synth-run/state`: the same answer over
   HTTP.
6. **Break it in code** (each in its step doc):
   - in `spinProxy.ts` give a free round XP: a test FAILS;
   - in `InMemoryRepository.ts` make the re-check `false`: "CHECK TWICE" FAILS;
   - in `coverSequence.ts` replace `parts.state` with `Promise.resolve(null as S)`: "THE COVER WAITS
     FOR THE STATE" FAILS.
7. **An old platform** (`git worktree add --detach <a folder outside the repo> ce97957`, then
   `pnpm install --offline` and build the platform there), with today's client: Synth Run opens, ONE
   warning "older than step 89", and no second warning on re-entry. Afterwards `git worktree remove`.

## 9 · THE RELEASE NOTE (nothing released)

1. **No Lambda change** for Synth Run (A77-8).
2. **The platform with migration 009** (applied at boot, additive). An OLD platform restarted against
   the migrated database refuses to start (`migrate.ts`), so roll forward, never back.
3. **The client**, after the platform. In the other order it works, and warns once per page.
4. Viking Raid enters nothing (not `SLOT_SERVICES`, not the catalog) until its own release (§19.8).
