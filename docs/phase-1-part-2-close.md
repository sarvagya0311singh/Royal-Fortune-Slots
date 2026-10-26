# Phase 1 part 2 — the close

**Written at the end of the part-2 run, 2026-10-25.** This is the last document of phase 1. The run
was four units, back to back, each with its own record before the next began:

| unit | record |
|---|---|
| **M** | `docs/maintenance/architecture-edits.md` |
| **30** | `docs/steps/30-xp-and-levels.md` |
| **31** | `docs/steps/31-profile-panel.md` |
| **32** | `docs/steps/32-docker-compose.md` |

**Nothing in phase 2 has started**: no second slot, no RTP, volatility or simulation work, no AWS
beyond the handler shape step 24 built, no agent system, no automation. CLAUDE.md: *"Phases never
advance on their own. The owner says when."*

**Read this first, then section 1.**
- **Step 32's done-when is NOT met.** This machine has no container runtime, and I did not install
  one. Everything Compose runs was rehearsed natively from a fresh clone; the container boundary is
  unmeasured (debt 102). Step 32's doc ends with a ten-minute runbook.
- **Nothing was committed.** The working tree holds the whole run; the owner commits.
- **The owner's own platform was left running** on :4000 (pid 49992, started during the run, on the
  build from before it). It was never touched. Its next restart runs this run's code, and **applies
  migrations 003 and 004 to `rfs`**. Every test used a restored copy (`rfs_run`) and an empty
  database (`rfs_fresh`), and different ports.

Seven sections:
1. what was decided without the owner — the part to read;
2. what part 2 built;
3. what the project still does not do;
4. every open debt;
5. what will look like a bug and is not;
6. what to try breaking;
7. the proposed CLAUDE.md footer.

---

## 1 · DECIDED WITHOUT THE OWNER

Standing rule 2: *"make the call, write the reasoning where the code lives, and collect every such
decision into one list."* Every one is reversible; the last column says how.

**Three of them go against a sentence in the brief**, because a measurement or the record said
otherwise (standing rule 3). They are **M2**, **D30-2** and **D31-1**, marked **⚠**.

### Unit M — the architecture edits

| # | decision | reasoning | to reverse |
|---|---|---|---|
| M1 | Each edit **keeps the old words**, quoted in a note beside the new ones (seven notes) | CLAUDE.md rule 4's "the old line stays", in the shape §7.4 and §13 already use | delete the notes |
| ⚠ M2 | **Three stale passages seen and NOT edited**: §7.3's "fresh session" sentence, §13's process-death sweep table (old row numbers), and §17's rows for levels and the profile. **Debt 87.** | the brief named six edits and asked that nothing else move; step 27 had also named §7.3 | edit them in a maintenance pass |
| M3 | Rows 30's and 31's done-whens are **written from the owner's brief** for this run | no other source existed | rewrite the two cells |
| M4 | §9.7's sixth edit made **on unit 30's reading**: `levelUp` is a kernel event | the brief allowed "edit here and cite unit 30" | — |

### Unit 30 — XP and levels

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D30-1 | **`levelUp` is a second `case`; §12.4's registry stays unbuilt** | a level spans every slot and its table is the platform's, so it is a kernel event; the registry still has zero real cases (§10.5's `BONUS_PICK` is the first) | build the registry when a game-owned event exists |
| ⚠ D30-2 | **The golden's MATHS hash was pasted by hand** (`85c7c33a…` → `312f28f8…`); the SPIN hash did not move | ruling 3 puts the gate in `betLevels.json`, and step 24's maths hash covers every value in the math folder, so "the golden unchanged" could not hold for that hash. Step 29's Q7 is the precedent. XP itself reaches neither hash. | move the gate out of the math folder (which breaks ruling 3) |
| D30-3 | **Gate thresholds `[1, 1, 1, 3, 5, 8]`** — untuned placeholders | measured: 50 / 175 / 800 default spins to reach levels 3 / 5 / 8 | edit `minPlayerLevels` (B4–B6 still apply) |
| D30-4 | **A 20-level table**: 400,000 · 600,000 · 1,000,000 … 1,500,000,000, then the top — untuned placeholders | measured: 20,000 XP and 4.1 s per default spin; level 10 = the whole opening bankroll at the default bet | edit `levels.json` (the ceiling still applies) |
| D30-5 | **The trap: the default rung opens at level 1; `defaultLevel` stays 2.** Validator rule B6; a client clamp as backstop. | the owner chose index 2 at step 29 | move `defaultLevel` instead |
| D30-6 | **The platform enforces the gate (403)**, from the slot service's `minPlayerLevel` sent back like `totalBet`, checked under the player row's lock. An outcome **without** a gate is refused 502 (fail closed). The roll precedes the refusal (debt 90). | the slot service may not see player data (§5.2); the platform cannot read the ladder | send the level to the slot service (violates §5.2) |
| D30-7 | **The stepper greys LOCKED rungs, not unaffordable ones.** Debt 50 closed. | affordability changes every spin and the owner's ROC pop-up answers the press | add affordability to `betPlus` |
| D30-8 | **The top of the table:** `xpToNext: null`, `xp` 0, a full bar, `MAX LEVEL`; XP is still `xpGained` but **accrues into nothing**. A stored level above a shortened table is kept and read as the top; `xp` over a lowered cost heals on the next award. | a level is never taken away; no unbounded counter | keep accruing (and assert it at runtime) |
| D30-9 | **§9.7's ceiling is `<`, not `≤`**, on every `xpToNext` and their sum | §9.3's own reading (step 22). The first build used `isSafeInteger`, and the boundary test caught it. | — |
| D30-10 | **One `levelUp` per round, `{ from, to }`**, however many levels a spin crosses, appended after the `lineWin`s | §9.7's example; one event to hang a banner on | one event per level |
| D30-11 | **Existing players start at level 1 with 0 XP** (migration 003) | pre-30 rounds reported no `xpGained`; a backfill would invent one | one `UPDATE` from the ledger |
| D30-12 | **Progress is written on landing**, where `balanceAfterBet` is | the bar never moves before the reels say why | write it on the press |
| D30-13 | **The model's pre-server stand-ins are 1 / 0 / 0**, not step 02's 4 / 1,320 / 2,000 | the old values looked like real progress | — |
| D30-14 | **The player row is locked FIRST in every settlement** | one lock order: two sessions of a player queue, never deadlock | — |
| D30-15 | **The contract's union is `ResultEvent`**; a **`level` log channel**, on by default | the client FSM already owns `SpinEvent`; one line per spin | rename; turn the channel off |

### Unit 31 — the profile panel

| # | decision | reasoning | to reverse |
|---|---|---|---|
| ⚠ D31-1 | **Debt 16 got BOTH callers.** One guard (`controlCharactersIn`, in `@rfs/contracts`) runs over the name **and** over the repository (`pnpm chars`). | the record says debt 16 was a **source-file** tool (step 14's invisible NULs); the brief described it as an input guard. Both are built, and the tool then caught three real cases in this run. | drop either caller |
| D31-2 | **A name is 1–16 code points, surrounding spaces trimmed, case kept**; no uniqueness, no profanity list (the brief). The guard runs on the **raw** text first and refuses C0, DEL, C1 and the bidirectional controls U+202A–U+202E and U+2066–U+2069. | 16 fits the box (`PLAYER 4F2A` is 11); a trailing newline is refused, not silently trimmed | `PLAYER_NAME_MAX`, the `004` CHECK |
| D31-3 | **The default name is derived on read** (`PLAYER` + 4 id characters); the row holds NULL until chosen | no backfill; no write for a player who never opens the panel | store it at creation |
| D31-4 | **The rename is a seventh question on `LobbySource`**: `POST /player/name` and the frame `player.name` | the name is the player's, the session's scope; a new seam for one call is speculative | a profile seam, when a second call exists |
| D31-5 | **Save on `change` (Enter or leaving the field); no save button; no `maxLength`; a refusal restores the stored name** | a too-long name is refused and said, not truncated; an invisible character cannot be fixed by eye | add a button or a limit |
| D31-6 | **The ring's enablement** = connection READY AND the screen allows a modal. The game allows one when §10.3's `bet` is live **and autoplay is off**. | a modal over a landing hides it; over autoplay it hides spins the player can no longer stop | `GameScreen.applyEnablement` |
| D31-7 | **The panel closes on every navigation**, RECONNECT's remount included (debt 101) | a modal over a screen it was not opened on surprises | one line in `main.ts` |
| D31-8 | **Layers: connection 1000 > out-of-coins 999 > profile 998** | a dropped connection must be what is seen | the z-indexes |
| D31-9 | **Eleven regions, five reserved: `avatarChoices`, `stats`, `achievements`, `settings`, `history`**, built as **empty, invisible** elements (no "COMING SOON") | what a profile grows into; each is a place a feature mounts | `profilePanel.reserved`; debt 97 for the copy |
| D31-10 | **The avatar slot is a declared 56 × 56**, audited against the art; **no chooser** with one choice | a rect taken from the art would be a tautology; a one-choice chooser does nothing | debt 95 |
| D31-11 | **`Panel.ts` holds exactly the five duplicated things** (scrim, font, ruler, box, fitted write) and decides nothing | the third case earned the extraction; nothing speculative was added | — |

### Unit 32 — Docker Compose

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D32-1 | **No container runtime was installed. Step 32's done-when is reported NOT MET** (debt 102). | a persistent VM on the owner's machine is his call; standing rule 3 says stop and report | install Docker Desktop or Colima, and run step 32's runbook |
| D32-2 | **One `Dockerfile`, four stages; the whole repository copied** into the Node images | one workspace, one build; the gates read files by path | per-service files, slimmer stages |
| D32-3 | **Node 22.17.1 on `bookworm-slim`** (glibc), pnpm 11.25.0, `postgres:17` (major), `nginx:1.27-alpine` | the run's Node; the lockfile's Linux bundler bindings are `-gnu` | change the tags |
| D32-4 | **The client is the production build behind nginx**, with §13's two hosting rules | `vite preview` breaks the `/games/**` rule | serve `pnpm dev` instead |
| D32-5 | **Published: client 8080, platform 4000. The slot service and the database are not published.** | the browser talks to the platform; §5 hides the maths; a host Postgres is undisturbed | the `ports:` lines |
| D32-6 | **The password is `${RFS_DB_PASSWORD:-rfs-local-only}`**, documented as local-only | ruling 3: no secret committed | set the variable |
| D32-7 | **The volume `db-data` holds the balance**; healthchecks gate start order; `SLOT_DEBUG` off; `docs/` out of the build context | the restart test; §8.7 | — |

### The run itself

| # | decision | reasoning | to reverse |
|---|---|---|---|
| R1 | **Every test ran on copies and other ports**: `rfs_run` (a restored `pg_dump` of `rfs`, 281,213 bytes, kept in the scratchpad) and `rfs_fresh` (empty); platform :4300 / :4600, slot :4400 / :4500, client :5273 / :4700 | the owner's platform was running on :4000 against `rfs` | — |
| R2 | **The owner's `rfs` was not migrated.** His next boot applies 003 and 004. | his data, his moment | — |
| R3 | **Nothing was committed to git**; no screenshots were committed | the owner commits; previous steps committed none | — |
| R4 | **The test databases `rfs_run` and `rfs_fresh` were left in Postgres** for inspection; dropping them is the owner's | deleting a database is not mine to do unasked | `dropdb rfs_run && dropdb rfs_fresh` |

---

## 2 · What phase 1 part 2 built

| unit | title | what it left behind |
|---|---|---|
| 25 | WebSocket transport | One site-wide socket carrying lobby and slot traffic. Two seams (`SpinSource`, `LobbySource`), two implementations each, `?transport=`. |
| 26 | Liveness | The heartbeat (15 s / 30 s), the idle timeout (5 min, reset only by player input), the connection machine, the blocking overlay with RECONNECT. |
| 27 | Resume | A round dropped mid-spin on a live server is found by its `clientRoundId` and played out late; `pnpm drop-proxy`. |
| 28 | Persistence | Postgres behind the repositories (`DATABASE_URL` chooses); settle-before-send survives `kill -9` both ways; fences with a lifetime. |
| 29 | Identity and bankroll | An anonymous player id the browser keeps; the wallet is the player's; one guarded settlement transaction; the migration runner; the ROC pop-up; the ladder kept as the real ladder. |
| M | Architecture edits | ARCHITECTURE.md true again in six places: §7.1, §7.6, §9.4, §9.7, §12.0, §13 row 23 and §14 rows 27–32 (debts 48, 49, 79's §7.6 half). |
| 30 | XP and levels | `xpGained = totalBet` and the `levelUp` event, awarded in settle's transaction; `levels.json` with §9.7's ceiling at load; bet levels gated by player level (platform-enforced, client-predicted); one level derivation for both bars. |
| 31 | The profile panel | The ring opens a panel with the avatar, an editable name and the level, with five reserved regions; one `Panel.ts` for all three overlays; the control-character guard (debt 16) on the name and on the repository (`pnpm chars`). |
| 32 | Docker Compose | `compose.yaml`, a four-stage `Dockerfile`, nginx with §13's hosting rules, `.dockerignore`. **Rehearsed natively from a fresh clone; the container boundary is unmeasured** (debt 102). |

---

## 3 · What the project still does not do

If a bug report is about one of these, it is a **gap**, not a defect.

| it does not… | so you will see… | whose |
|---|---|---|
| **have a second slot** | one tile, Dragon Run | phase 2 |
| **have tuned maths**: no RTP, volatility or simulation | the placeholder paytable pays back far more than it takes (debt 14) | phase 2 |
| **have real art anywhere** | placeholder atlases; win boxes standing in for every panel and button; no level-up celebration; one avatar | an art pass (debts 1, 40, 67, 84, 92, 95, 96) |
| **run in AWS** | `pnpm deploy` builds a Lambda package and invokes it locally; nothing is uploaded | phase 2 |
| **have an agent system or automation** | — | phases 2 and 3 |
| **have a login, a shop, sound, a paytable screen, a menu** | inert STORE, menu and `i`; `SHOP · COMING SOON` | later, by the owner's say |
| **have tuned progression** | an untuned XP curve and gate thresholds (debt 94) | the owner, by playing |
| **have run in a container** | `compose.yaml` that nobody has started (debt 102) | the owner |

---

## 4 · The consolidated open debt list

**Numbering** is the stable numbering since step 15.

**Closed in part 2** (not listed below):

| step | closed |
|---|---|
| 25 | 17, 51 |
| 26 | 31, 66 |
| 27 | 69 |
| 28 | 54, 55 |
| 29 | 68, 71, 73, 76, 78 |
| this run | **16** (31), **48, 49** (M), **50** (30), **79's §7.6 half** (M), **84's duplication half** (31) |

**Who owns it:**
- **phase 2**;
- **an art pass**;
- **maintenance** (a pass with its own record, changing no game behaviour);
- **the owner** (a ruling or a feel decision, which nothing will settle until he does);
- **a note** (recorded, nobody needs to act).

| # | the item | who owns it |
|---|---|---|
| 1 | Placeholder art carries baked text ("GAME TITLE", symbol id labels). | an art pass |
| 2 | `?debug=` does not survive a navigation. | the owner |
| 3 | The ten-lap canvas hash reads a cleared framebuffer. | the owner, then maintenance |
| 4 | Both `.fnt` files declare `face="Poppins"` and collide in Pixi's cache. | the owner |
| 5 | The Pixi bar does not clip the profile ring's 1 px overhang. | the owner |
| 7 | The grid has two sources of truth; `gameId` is stated in four places. | the owner (the §12.5 manifest's step) |
| 8 | `tools/` scripts are not typechecked or importable (now also `tools/control-chars`). | maintenance |
| 9 | `mock.py`'s win frames highlight three different symbols. | maintenance |
| 12 | Two concurrent spins on one wallet could race. *In effect closed by step 29's guarded settle (test G76); never formally closed.* | the owner (close it) |
| 14 | **The placeholder paytable pays back more than it takes.** | phase 2 |
| 15 | The maintenance pass after step 14 has no record document. | the owner |
| 18 | The blur sheet downloads on every entry. | the owner |
| 19 | Four motion timings are untuned. | the owner, by playing |
| 21 | A backgrounded tab freezes a spin mid-flight. | the owner |
| 24 | §13 row 17's done-when contradicts §10.1.1. | the owner |
| 25 | **CLAUDE.md's footer still reads "Current step: 09".** | **the owner** (§7 below) |
| 28 | STOP takes ~0.55 s, not §11.1's 0.2 s. | the owner |
| 29 | The slam reschedule swaps every symbol in one frame. | the owner, then maintenance |
| 30 | A thrown slam schedule leaves `ReelSpin` half-applied. | maintenance |
| 33 | *(open half)* `formatCoins` accepts integers above 2⁵³. | maintenance |
| 34 | `client/src/game/` also holds `SlotModel.ts`, which imports the engine. | maintenance |
| 35 | The win box shows no `WIN` label. | the owner (art or design) |
| 36 | In development an unknown event stops the machine in `EVALUATING`. | maintenance |
| 39 | `motion.step` bypasses Pixi's 100 ms clamp. | a note |
| 40 | The credit glow is a tint, not art. | an art pass |
| 41 | The two bars shrink at different magnitudes. | a note |
| 42 | `fitText` fits the advance box, not the ink. | the owner |
| 45 | A left screen's late reply can briefly overwrite a newer prediction. | the owner |
| 47 | C1's text and §9.3 disagree at the edge (`≤` vs `<`). | maintenance |
| 52 | A recovered SETTLED round ends on `result.balance`, not the recovery's current one. | the owner (with 80) |
| 53 | A leave during an outage leaves a prediction on the lobby bar. | the owner |
| 56 | §7.6(b)'s in-flight failure still says one line in the win box. | an art pass |
| 57 | A round record does not pin the maths it was rolled against. | the owner, or phase 2 |
| 58 | `lsof -ti:4100` kills the platform too (old docs' commands). | maintenance |
| 59 | §10.2's code block shows `console.debug`; the line now goes through the logger. | maintenance (a known edit) |
| 60 | The inert top-bar buttons are silent by default. *The profile ring is live since step 31; STORE and menu remain inert.* | a note |
| 61 | Bytes-per-frame cannot be re-measured (`performance.memory` swings). | a note |
| 62 | `GameScreen` imports `spinSourceStats` from `HttpSpinSource.ts`. | maintenance |
| 63 | Reply validation is duplicated per transport. | maintenance |
| 64 | The default platform origin is written twice. | maintenance |
| 65 | The recovery log line says "(GET /round)" on either transport. | maintenance |
| 67 | The connection overlay has no art. *One swap in `Panel.ts` since step 31.* | an art pass |
| 70 | Unattended autoplay expires at five minutes (feel). | the owner |
| 72 | A drop mid-`STOPPING` with a quick RECONNECT never shows the round (its money half is gone). | the owner |
| 74 | The resume copy is long for a 320 × 50 box. | the owner (copy) |
| 75 | The page-side test harnesses are scratch (this run's too). | phase 2's tooling |
| 77 | *(premise gone since step 29)* The wallet log lines once described pending money. | maintenance (close it) |
| 79 | *(copy half)* `YOUR LAST SPIN NEVER REACHED IT` over-claims after a process death. | the owner (copy) |
| 80 | A resumed round replays its own two balances (the pill steps back). | the owner (feel) |
| 81 | Landing on a NEW player is explained only in the console. | the owner (copy) |
| 82 | HTTP sessions are never released, so their fences live for ever. | the owner |
| 83 | A browser switched to a platform that does not know its id is handed a new one (seen again in this run). | the owner |
| 84 | *(art and shop halves)* The ROC pop-up has no art and no shop. | an art pass, the owner |
| 85 | `CONNECTION LOST / TAP TO START A NEW SESSION` is step 26's copy. | the owner (copy) |
| 86 | One id from two sessions at once is reasoned, not measured, to be refused 409. | a logging / test pass |
| **87** | §7.3, §13's sweep table and §17 are stale; unit M left them by the brief. | maintenance |
| **88** | A round stored before step 30 has no `xpGained` or `progress`. | a note |
| **89** | A resumed round writes its own `progress`, possibly behind the current one. | the owner (with 80) |
| **90** | The gate is checked after the roll: a locked request costs one discarded roll. | a note |
| **91** | Nothing checks a ladder's gates against the platform's level table. | maintenance, or phase 2 |
| **92** | A level-up has no banner, sound or badge animation. | an art / feel pass |
| **93** | ARCHITECTURE does not show step 30's contract (`progress`, `xpGained`, `levelUp`, `minPlayerLevels`, the 403). | maintenance |
| **94** | **The XP curve and the gate thresholds are untuned placeholders.** | **the owner** |
| **95** | No avatar chooser (one picture). | an art pass, then the owner |
| **96** | The profile panel has no art; the lobby shows through its scrim. | an art pass |
| **97** | The panel's reserved regions are invisible to a player. | the owner (copy) |
| **98** | The ring's enablement does not know the ROC pop-up or a notice; a console intent could open the panel under them. | a note |
| **99** | `pnpm chars` is not wired into build, test or a commit hook, though it caught three real cases in this run. | the owner / maintenance |
| **100** | ARCHITECTURE does not show step 31's contract (`name`, the seventh question, the live ring). | maintenance (with 93) |
| **101** | The panel closes on every navigation, RECONNECT's remount included. | the owner (feel) |
| **102** | **STEP 32's DONE-WHEN IS UNMEASURED: no container runtime on this machine.** | **the owner** (step 32's runbook) |
| **103** | A cold `pnpm install` (no warm store) was never measured. | the owner, with 102 |
| **104** | nginx's two hosting rules are unmeasured. | the owner, with 102 |
| **105** | The images are large. | phase 2, if it matters |
| **106** | The client bundle bakes `http://localhost:4000`; another host or port needs a rebuild. | a note |

**Where they land:**

| owner | items |
|---|---|
| **the owner** | 2, 3, 4, 5, 7, 12 (to close), 15, 18, 19, 21, 24, **25**, 28, 29, 35, 42, 45, 52, 53, 57, 70, 72, 74, 79, 80, 81, 82, 83, 85, 89, **94**, 97, 99, 101, **102**, 103, 104 |
| **maintenance** | 8, 9, 30, 33, 34, 36, 47, 58, 59, 62, 63, 64, 65, 77 (to close), 87, 91, 93, 100 |
| **an art pass** | 1, 40, 56, 67, 84, 92, 95, 96 |
| **phase 2** | 14, 75, 105 |
| **a note** | 39, 41, 60, 61, 86, 88, 90, 98, 106 |

---

## 5 · What will look like a bug and is not

| what you see | why it is not a bug | the record |
|---|---|---|
| **The balance drifts UP.** | The placeholder paytable pays back far more than it takes. 20 default spins went 50,000,000 → 50,720,000 in this run's timing test. | debt 14 · phase 2 |
| **Levels come fast, then slow; 100,000 opens at level 3, 500,000 at 5, 2,000,000 at 8.** | The XP curve and gate thresholds are untuned placeholders, measured but not balanced. | debt 94 · `levels.json`, `betLevels.json` |
| **`+` on the stepper is dark at 20,000 for a new player.** | 100,000 is locked until level 3. The platform refuses it too (403). | step 30 ruling 4 |
| **At level 20 the bar is full and stays full; spins still report `xpGained`.** | The top of the table: XP is earned into nothing. | step 30 ruling 5 |
| **For a moment after a reload the bar says `0% TO LEVEL 2`.** | The model's stand-in until `session.open` answers (one round trip). | D30-13 |
| **The profile panel is win boxes over a dim scrim, with the lobby showing through.** | No panel art exists; placeholder boxes take live text. The same is true of the connection overlay and the ROC pop-up. | debts 67, 84, 96 |
| **The profile panel has big empty areas.** | Five regions reserved for later — on purpose. `?debug=layout` shows them. | step 31 ruling 2 · debt 97 |
| **The profile ring is dark while the reels spin, or during autoplay.** | A modal may not open over a round in flight or over autoplay. | D31-6 |
| **The panel closed by itself after a reconnect.** | The RECONNECT remounts the screen, and a navigation closes the panel. | debt 101 |
| **A new name with an emoji, a tab or a pasted invisible character says NOT SAVED.** | Emoji are fine (16 code points). Tabs, newlines and invisible or reordering characters are refused at three layers. | step 31 §0 |
| **Your name is `PLAYER` and four characters.** | The default, derived from your player id, until you choose one. | D31-3 |
| **You became a new player at 50,000,000.** | Your browser's id was unknown to the platform (memory restarted, the database wiped, or a switch between the two). | debt 83 |
| **`pnpm test` says THE MATHS CHANGED after you edit `betLevels.json`.** | The golden doing its job. Paste the new maths hash by hand if the edit was meant. | step 24 · D30-2 |
| **`pnpm chars` fails on a file that looks fine.** | It has a character nobody can see. Write the escape, not the character. | step 31 |
| **Placeholder copy everywhere:** `CONNECTION LOST / TAP TO START A NEW SESSION`, `YOUR LAST SPIN NEVER REACHED IT`, `OUT OF COINS · BALANCE n · BET m`, `SHOP · COMING SOON`, `EDIT YOUR NAME, THEN PRESS ENTER`, `NAME SAVED`, `NOT SAVED · …`, `MAX LEVEL`, `LEVEL n · …` | Working copy, chosen to be exact, waiting for the owner's words. | debts 74, 79, 81, 85, 97 |
| **`docker compose up` was never run here.** | No container runtime on this machine. | debt 102 |

---

## 6 · What to try breaking — one page

**Start everything** (Postgres as at step 28; the first boot applies migrations 003 and 004 to `rfs`):

```bash
pnpm -r build && DATABASE_URL=postgres://localhost/rfs LOG=boot,round,socket,wallet pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

**Stop everything:**

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

### XP, levels and the gate (step 30)

| try | expect |
|---|---|
| Spin at 20,000 as a brand-new player (clear `rfs.player` in DevTools first) | 200; the `level` console line says xp 20,000 / 400,000. |
| `+` from 20,000 at level 1 | Dark. Then `curl` bet level 5 with your session id (step 30's doc) → 403 `locked`. |
| Put yourself 10,000 XP short (`psql … update players set xp = 390000 …`), reload, spin | `LEVEL UP 1 → 2` in the console; the badge reads 2 on both bars. |
| `minPlayerLevels` → `[1, 1, 3, 3, 5, 8]`, then `pnpm math:validate` | FAIL B6: every new player would arrive unable to use the default bet. |
| `levels.json` level 5 → `9007199254740992`, then `pnpm platform` | Refuses: §9.7's CEILING ASSERTION FAILED. |
| `pnpm golden` | Spin hash `same`; maths hash `312f28f8…` = `golden.json`. |

### The profile panel (step 31)

| try | expect |
|---|---|
| Press the avatar ring (lobby, then game); type a name; Enter; quit the browser; reopen | The name is still there. |
| `/?debug=layout`, then open the panel | Eleven outlines, five labelled RESERVED. |
| Stop the platform with the panel closed, then press the ring | The CONNECTION LOST overlay takes the press. |
| `printf 'const x = "a\0b";\n' > client/src/oops.ts && pnpm chars`, then `rm client/src/oops.ts` | Exit 1: `client/src/oops.ts:1:13  U+0000`. |
| The `curl` in step 31's doc with a U+202E inside the name | 400: `the name contains a control character (U+202E at position 4)`. |

### Compose (step 32) — once a container runtime exists

Step 32's runbook: `docker compose up --build` from a fresh clone; `down` / `up` keeps the balance;
each gate exits its container; `/games/nope/…` is a 404.

### Still from part 1 and steps 25–29

The tables in `docs/phase-1-part-1-close.md` §5 and in steps 25–29's "WHAT TO TRY BREAKING" all still
apply. Two changes:
- the ROC pop-up and the connection overlay now sit on `Panel.ts` (same boxes, same copy);
- a resumed round now also writes its own level.

---

## 7 · The proposed CLAUDE.md footer — PROPOSED, NOT WRITTEN

`CLAUDE.md` is the owner's and was not edited. Its last line still reads
`**Current step: 09 — The math data.**` (debt 25, open since part 1). Proposed replacement:

```markdown
**Current phase: 1 is COMPLETE — part 1 (steps 00–24) and part 2 (steps 25–32). Step 32's Compose done-when is unmeasured until a container runtime is installed (debt 102). Testing. Phase 2 begins only when the owner says so.**
```

**Phase 1 is complete. Phase 2 does not begin until the owner says so.**
