# Step 77 — Design only: the player's state in a game, and free games on the server

**What this step did.** It wrote the DESIGN for keeping free games on the server into
`ARCHITECTURE.md`: a new **§19, "The player's state in a game, and free games"**, linked from §7, §9
and §12, plus a Contents line. **No code**: nothing changed in `packages/`, `services/`, `client/` or
`games/`. The table, the types and the order of the spin are written as specifications for later
steps (§19.9 lists them). **Nothing is committed** (CLAUDE.md, step 76).

**Why now.** Viking Raid's free games need state between spins. The brief's architect's question
said where it lives is decided with the owner before any engine code. The owner decided it on
2026-12-12 (S1–S7), and VR-2 is blocked on this design (the board).

## 1 · WHAT WAS DESIGNED, AND WHY — in one page

- **Where:** a Postgres table `free_games`, one row per (player, game), kept by the **platform**
  (S1, S2). No Redis, no new service: Railway's free plan has three services and all three are used.
- **When it moves:** only inside the round's **settlement transaction**, the one that already moves
  the wallet, awards the XP and records the round (step 29, step 30). So no spin can take or pay
  money without updating the free games, or the reverse (S2).
- **How the spin runs (§19.3):** the existing **reserve → call → settle / release** pattern, unchanged
  (S2's instruction). The platform decides "free or paid" from the row **before** the call, without a
  lock. It calls the stateless Lambda with `free` and the bet (S4). Then, inside the settlement, it
  **re-checks that decision under the row locks** (players → free_games → wallets). If another tab
  changed the state in between, nothing is written: the round is released and the reply is 409.
  While games remain, every spin is free at the locked bet, whatever the client sends; a paid spin
  cannot happen (S5).
- **The Lambda stays stateless (S4):** it gains `free?` on the request, and `scatterCells?` and
  `freeGamesAwarded?` on the outcome. The platform counts: remaining − 1 (if free) + awarded.
- **The client (S3, S5, S6):** entering a game sends `slot.state` (the HTTP twin is
  `GET /slot/:gameId/state`). The slot cover waits for the art, the config AND the state. Every spin's
  reply carries the state after it. A small driver (not a state) sends the free spins while the
  server says games remain. On return there is no popup: the free games start by themselves.
- **Game-agnostic (S7):** the platform adds what any game awards; no game is named anywhere. The
  events are kernel events appended by the platform, like `levelUp`. There is no `Feature`
  interface.
- **Recovery (§19.5):** a free game is used only by the settlement that records its round, so a lost
  reply replays it, a crash uses none, and two tabs are serialised by the row lock.
- **Release (§19.8):** the Lambda(s), then the platform with migration 009 (Viking Raid in
  `SLOT_SERVICES`), then the client, and **last** Viking Raid in the catalog, so no old client ever
  shows its tile.
- **Who builds it (§19.9):** the contract, migration, platform and client flow are the **lead's**;
  the slot service's side is the **backend's**; the scatter and award numbers are the
  **mathematician's**.

## 2 · EVERY CHOICE TAKEN WITHOUT THE OWNER

Each is recorded in `docs/decisions.md` with its reason. Those that are really his to make are also
open questions (§3).

| # | choice | why | the alternative |
|---|---|---|---|
| C77-1 | The section is **§19**, after §18 and before the appendices; Contents' appendix items renumbered 20 and 21 | renumbering §13–§18 would break every "§N" reference in the docs and the code comments | insert it after §12 and renumber |
| C77-2 | The table is `free_games`; key (player_id, game_id); created by an upsert at the first award; **kept** at `games_left = 0` when a feature ends | one place to read the state of a game; no `DELETE` beside the append-only ledger | delete the row at the end |
| C77-3 | No column for games played, a mode or an expiry; **no sweep** | played = `awarded − games_left` (§9.7: a stored derived value drifts); mode = `games_left > 0`; nothing expires (S1) | store them |
| C77-4 | CHECKs: non-negative counts, `total_bet > 0`, `games_left <= awarded`, ordered times; `last_round_id` references `rounds` | the database refuses an impossible state (step 28's "the DATABASE refuses") | checks in code only |
| C77-5 | `rounds` gains `free boolean NOT NULL DEFAULT false`. A free round records the locked bet as `total_bet` and has **no debit entry** | `total_bet > 0` and `wallet_matches_ledger` hold unchanged; the round says it was free | a `total_bet` of 0 (breaks the CHECK) |
| C77-6 | DELETE ACCOUNT: the rows are **kept and unreachable**, as the wallet is; pending free games do not block the delete | S1 "deleting loses them"; step 47's "retired, not erased" | delete or zero them in `retire` |
| C77-7 | `slot.state` is a plain read with no lock; it never calls the Lambda; 404 uses the spin route's `SLOT_SERVICES` test | the settlement is the only writer; the state should answer even when the Lambda is down | read it under a lock; proxy the Lambda |
| C77-8 | The free/paid decision is made before the call without a lock, and **re-checked under the locks at settlement**. A mismatch → `refused: 'freeGamesChanged'`, the round released, **409** | the existing pattern holds no transaction across the AWS call, and S2 says follow it exactly. A lock held for up to `UPSTREAM_TIMEOUT_MS` would queue every spin of the player | hold a row lock across the call (a new pattern, refused by S2) |
| C77-9 | Lock order: players → free_games → wallets | step 30's order, extended; one order means no deadlock | — |
| C77-10 | A free spin debits nothing and earns **no XP** (D17 a); the level gate is unchanged (it cannot fail: the level was open at the trigger and never falls) | the owner's D17; one code path for the gate | skip the gate for free spins |
| C77-11 | The trigger spin's own win is **not** in `featureWin` | the trigger is a base-game spin; the feature is the free games | include it (open question 2) |
| C77-12 | During free games the client's `betLevel` is **ignored**, not refused | S5: "whatever bet the client sends" | refuse a different level with 400 (open question 3) |
| C77-13 | `SlotSpinRequest.free` is optional and **sent only when true** | every paid spin's body stays byte-for-byte today's; an old platform means "base game" | always send it |
| C77-14 | **`SCHEMA_VERSION` is not raised**; every addition is optional | both ends refuse any other version, so raising it would break every old end | raise it to 2 |
| C77-15 | The outcome carries **`scatterCells`**; the owner's "scatter count" is its length | the client needs the cells to light them (§12.2), and a count plus the cells is two sources for one fact | a separate `scatterCount` |
| C77-16 | `SpinResult.free` and `.freeGames` are **required in the type**; the client guards their absence | D64-1 and D64-2 (step 64) | optional in the type |
| C77-17 | Three **kernel** events (`freeGamesTriggered`, `freeGamesRetriggered`, `freeGamesEnded`), appended by the platform after the `lineWin`s and before `levelUp` | S7: a platform capability, like `levelUp` (§9.7); events, not inferences | game events in §12.4's registry (open question 1) |
| C77-18 | `SlotDefinition` gains an **optional** `freeGames { scatter, minScatters, awardBase, awardFree }` | the owner's D31: the RULES section is "GENERATED from the game's data like the wild's sentences" | write the RULES text in the client (breaks "no `if` naming a game") |
| C77-19 | After a recovery the client asks `slot.state`; `RoundStateResponse` is **unchanged** | one fewer contract change; recovery is the rare path | add the current state to the round answers |
| C77-20 | The free-games driver is a **controller, not a state** (like autoplay) | §10.5: "never states — separate machines: autoplay …" | a state in the spin FSM |
| C77-21 | A new client meeting an old platform treats a **404 on `slot.state`** as "no free games" and logs §5.4's warning | §5.4's runbook: an order slip must not break the game | lift the cover onto an error |
| C77-22 | Release adds a **fourth** step: Viking Raid enters the catalog last; it is in `SLOT_SERVICES` with the platform's release | a catalog entry makes a tile appear for every client (§12.0), the old ones included | add it with the platform |
| C77-23 | The Lambda's name is **`rfs-viking-raid`** | Synth Run's pattern (`rfs-synth-run`) | another name |
| C77-24 | A free spin whose `totalBet` ≠ the locked coins is **refused (502, released)** | money must not move at a price nobody locked | play it at the new price (open question 4) |

## 3 · THE OPEN QUESTIONS (ARCHITECTURE §19.10) — for the owner, not answered here

1. S7 against CLAUDE.md's "any `if` in the kernel naming … a feature is a bug": is free games as a
   platform capability (like `levelUp`) the reading you want, and should CLAUDE.md say so?
2. Should the trigger spin's own win count in the feature's total?
3. During free games, should a client sending a different `betLevel` be refused, or played at the
   locked bet (this design)?
4. If the bet ladder changes while a feature is pending: refuse (this design), play at the new
   price, or forbid the change?
5. With no cap (D16 a), should the platform assert a ceiling once gate 2 reports?
6. The popups: future FSM states (§10.5's `FREE_SPINS_INTRO`/`OUTRO`) or overlays?
7. Should DELETE ACCOUNT's popup warn that pending free games will be lost?
8. Should Synth Run's Lambda be redeployed to send `freeGamesAwarded: 0`, or left alone?
9. Is Viking Raid's tile after Synth Run in `GET /games`' order?
10. The GDD's D37, D38 and D39 (step 76) touch what the client shows after a return and when the
    counter drops. None changes the table or the spin.

## 4 · THE OWNER'S REVIEW LIST — read §19 and challenge it

1. **The transaction order (§19.3).** The decision is made without a lock and re-checked under one.
   Is there any interleaving of two spins, a recovery query and a DELETE ACCOUNT where money moves
   and the free games do not, or the reverse? Try "tab A's last free game against tab B's paid
   spin", and "DELETE ACCOUNT between the decision and the settlement" (the retired check comes
   first under the player lock).
2. **A lost reply mid-feature (§19.5).** Follow one free game whose reply is lost: the replay gives
   the stored result with the state after it, then `slot.state`. Can the player ever see a game
   counted twice, or lose one?
3. **Two tabs (§19.5).** Both in the feature; the race for the last game; a paid spin against a
   trigger. Is a 409 and "ask `slot.state`" the behaviour you want the player to see?
4. **What changed from your words:** your "read the state (row lock) → … → commit" is done in two
   halves (C77-8), because S2 also says to follow the existing pattern exactly, and that pattern
   holds no lock across the AWS call. If you meant a lock held across the call, that is a new
   pattern and your call.

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars, covers, ownership, eslint) | pass |
| `pnpm test` | pass — 7, 58, 11, 35, 8 (**119**) |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | 0 · 0 in everything this run wrote. A whole-file search of `docs/decisions.md` also finds line 869, `postgresql://postgres:***@`, which was already in `HEAD` and is already masked: not a secret, not this run's |
| no code changed | `git status`: step 77 touched `ARCHITECTURE.md`, `docs/decisions.md` and this file only |

## WHAT CHANGED

| file | new / changed | what |
|---|---|---|
| `ARCHITECTURE.md` | changed | **New §19** (the table, `slot.state`, the spin step by step, the new fields, recovery, the client flow, compatibility, the release order, who builds what, open questions), as specifications. A dated note at the top of §7, §9 and §12 links to it, and a Contents line was added (appendices renumbered 20 and 21 in the list only). **Why:** S1–S7 need one authoritative design before any engine code, and ARCHITECTURE.md owns contracts and state. **Otherwise:** VR-2 and the build steps would each invent the state's shape |
| `docs/decisions.md` | changed | one line per ruling S1–S7 and one per choice C77-1 to C77-24, plus a heading line and the open questions |
| `docs/steps/77-free-games-state-design.md` | new | **This record.** What was designed and why, the choices taken without the owner, the open questions and the review list. **Later:** the build steps of §19.9 cite it. **Why its own file:** rule 1, one record per step |

## WHAT TO RUN — AND TRY TO BREAK

1. Read ARCHITECTURE §19, then challenge it with §4's four points. A design is "broken" when you
   find an interleaving where money and free games disagree. Write it down: it becomes a test in
   the build step.
2. Answer §3's questions, or mark which ones wait for gate 2 or gate 3.
3. Check that no code moved:
   ```powershell
   git status --short -- packages services client games
   ```
   It must print nothing.
4. `pnpm lint` passes with the new section, so its characters are clean.
