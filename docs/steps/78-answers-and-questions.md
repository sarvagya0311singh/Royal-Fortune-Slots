# Step 78 — The owner's answers; free games made slot-specific; the QUESTIONS process; VR-1 signed off

**What this step did.**
- It recorded the owner's answers of 2026-12-12: the GDD's D37–D41, the board's three questions,
  and step 77's ten.
- It revised ARCHITECTURE §19 for his new principle (free games are **Viking Raid's own feature**,
  not a platform capability), keeping step 77's text visible as superseded.
- The product manager wrote the answers into the GDD.
- The lead built the QUESTIONS process (`docs/board/QUESTIONS.md`, and the rule in five files).
- The project manager copied the new questions and recorded VR-1's gate results.
- The lead signed VR-1 off on the owner's instruction and moved it to **Done**.

**Nothing is committed and nothing is pushed.** No code, no maths number, no art.

**Start state, true:** on `dev`; HEAD `9c7770d`; `origin/dev` `1321596`; `main` = `origin/main` =
`337d3f5`. Steps 76 and 77 are present, **uncommitted and staged by the owner** (`git status` showed
every file of theirs in the index). `.codex/` is ignored (`.gitignore:32`).

---

## 1 · THE OWNER'S ANSWERS (2026-12-12), verbatim

**GDD (the product manager's D37–D41, and more)**
- D37: when the free games end, a FEATURE COMPLETED popup shows the free games' TOTAL WIN, with a
  COLLECT button. Pressing COLLECT returns to the base game. This replaces D23's CONTINUE. The
  feature's total carries over a return, as if the player never left.
- THE TOTALS: the FEATURE COMPLETED popup shows the free games' total ONLY; the trigger spin's win is
  NOT in it. After COLLECT, back in the base game, the WIN BOX shows the COMBINED win: the trigger
  spin's win PLUS the free games' total.
- D38 a: the counter drops by one as each free game STARTS.
- D39 CONFIRMED: every way back (the lobby, a reload, a new login, a reconnect) goes straight into
  the remaining free games, with no popup.
- D40: the SCATTER is a RED SHIELD WITH TWO WAR HORNS CROSSED behind or over it. It is a combined
  design, because it is the special symbol.
- D41: the scatter has its OWN trigger animation (the horns sound, an ember glow), designed with the
  art.
- NEW: from now on, EVERY slot's symbols get ANIMATION SPRITE SHEETS, so a winning payline is shown
  with its symbols animating. This applies to Viking Raid, and Synth Run later. The owner will say
  how the sheets are produced (QUESTIONS.md Q1).
- DELETE ACCOUNT: no warning about pending free games. Game states are separate entities and never
  block account actions.

**The board (the project manager's questions)**
- The SIGN-OFF line: the LEAD SESSION writes it when the owner says so. Amend T6 and HOW-TO-RUN §5
  to say this.
- The GATE RESULT, while several agents' work is uncommitted: the lead session's per-agent snapshot
  check is the agent's gate result, recorded on the ticket.
- SR-1 stays in Ready.

**The design (step 77's questions), and the owner's PRINCIPLE**
- PRINCIPLE (overruling S7 and step 77's Q1): FREE GAMES ARE A SLOT-SPECIFIC FEATURE OF VIKING RAID,
  NOT a platform capability. Synth Run has NO free games and never will: base game only. Each future
  game may have its own features, and its own state.
- Q2: the trigger spin's own win is NOT in the feature's total.
- Q3: the bet controls are LOCKED during free games, so the player cannot send a different bet. If
  one ever arrives, the server ignores it and plays at the locked bet; that is only a safety net.
- Q4: a game's BET LADDER ONLY GROWS. A live bet level's value never changes; new levels are only
  appended, so a pending feature's locked bet stays valid forever. Note it for the maths validator,
  as a later step.
- Q5: NO SAFETY CEILING on free games, ever. The maths keeps them balanced: the mathematician designs
  the scatter frequency so that, within the 93%–94% RTP target, players do not get too many free
  games, and reports the expected and the rare worst-case feature length at gate 2.
- Q6: the feature's popups are ordinary popups on the shared dark cover, not spin-FSM states.
- Q7: NO warning on DELETE ACCOUNT.
- Q8: Synth Run's Lambda is NOT redeployed for this. Absent fields mean "no feature".
- Q9: Viking Raid's tile comes after Synth Run in GET /games' order.
- Q10: KEEP the existing check-twice pattern (C77-8): decide before the AWS call, re-check under the
  locks at settlement, and cancel cleanly with no money moved if anything changed. No lock is held
  across the AWS call.

## 2 · ARCHITECTURE §19 REVISED — what was superseded, and why

**Why:** the owner's principle. Step 77 made free games a platform capability (S7): a `free_games`
table, a `FreeGamesState` the platform counted, three kernel events, and a `freeGames` block in the
definition. Every one of those named a feature in platform or kernel code. Under the principle the
platform must not know what a free game is.

**The revised design, in five lines:**
1. The platform stores, per (player, game), an **opaque state** (`game_state.state`, `json`). Only
   that game's slot service writes and reads it. The platform hands it back unchanged on the next
   spin, and to the client in `slot.state` and in every spin reply.
2. The platform enforces **only money**, from two generic facts the service declares about the NEXT
   round: **paid or free**, and the **locked bet** (level and coins) when free. Those facts mean no
   debit, the locked bet whatever the client sends, and no XP on a free round. They are stored with
   the state in the same transaction as the wallet and the round (S2), with the check-twice pattern
   (Q10).
3. The **feature's logic** (scatters, 8 then 5, the counter, the totals and the combined win) is in
   **Viking Raid's slot service**. Its **screens** (the counter, START, the retrigger popup, FEATURE
   COMPLETED / COLLECT, the win box's figures, the RULES section) are in **Viking Raid's client code**
   (`games/viking-raid/client/`), on the kernel's shared popup and cover pieces.
4. **Synth Run:** no state, every round paid, its Lambda untouched (Q8). `slot.state` answers
   `{ state: null, nextRound: { kind: 'paid' } }`.
5. The table is the generic **`game_state`**: the opaque value, the next round's paid/free flag and
   locked bet, `last_round_id` (the row's version for the re-check), and the timestamps. There is
   no ceiling column (Q5).

**What changed in the file:**
- §19 has a new opening note (the principle, quoted) and new §19.1–§19.10.
- Step 77's text is kept below as **§19.S, "SUPERSEDED on 2026-12-12 (step 78)"**, unchanged except
  that its headings were renamed 19.S.1–19.S.10, so they do not collide with the live ones.
- The notes at the top of §7, §9 and §12 each gained a "Revised at step 78" line. §9's link to
  §19.3 became plain text, because §19.3's title changed and so did its anchor.
- **§10.5 gained a dated note** (the owner's Q6 and the principle): `FREE_SPINS_INTRO` and
  `FREE_SPINS_OUTRO` will not be added, and free games' context lives in Viking Raid's state, not
  the kernel's machine. The product manager's note proposed this change.

**New in the revision, not in step 77 (choices, each in `docs/decisions.md`):**
- R78-1: `last_round_id` is the row's **version**. The re-check compares it, so a round computed from
  a stale state never settles. This cancels the second of two concurrent rounds in the same game,
  PAID rounds included (Synth Run never has a row, so it is unaffected). That is QUESTIONS.md Q3.
- R78-2: `state` is `json`, not `jsonb`, so the service gets back exactly the bytes it wrote (as
  `rounds.result`).
- R78-3: the game's feature moments are the **game's own events**, passed through unchanged and routed
  by §12.4's registry to the game's handler. They are the registry's first real case. Whether a game
  prefixes its event types with its id is QUESTIONS.md Q4.
- R78-4: `SlotDefinition` gains an optional opaque **`gameData`**, which the game's client code reads
  for its RULES section. The platform forwards it in the existing spread, as it forwards `wilds`.
- R78-5: **seven kernel hooks** the game's client code needs (H1–H7, §19.9 row 4), each a
  lead-owned build step.
- R78-6: the maths validator learns "a bet ladder only grows" (Q4), as a later lead step
  (§19.9 row 8).
- R78-7: whether the platform caps a state's **size** is QUESTIONS.md Q2. That is a byte limit on
  stored data, not a limit on free games.

### The C77 table — every step-77 choice, re-checked against the principle

| # | step 77 | now | why |
|---|---|---|---|
| C77-1 | §19 after §18 | **keep** | unchanged reason |
| C77-2 | `free_games`, one row per (player, game), kept at games_left 0 | **adapt** → `game_state`, one row per (player, game), created at the first state or free next round, kept when it returns to none | the table is generic |
| C77-3 | no column for played, mode, expiry; no sweep | **adapt**: no feature columns at all; no expiry, no sweep | the platform holds no feature data |
| C77-4 | CHECKs on counts; `last_round_id` | **adapt**: CHECKs on the money shape (a free next round has a locked bet, a paid one has none); `last_round_id` kept, now as the version | counts are the game's |
| C77-5 | `rounds.free`; free round = locked bet, no debit entry | **keep** | it is money, which the platform owns |
| C77-6 | DELETE ACCOUNT: rows kept unreachable, never blocking | **keep** (confirmed by Q7 and "game states are separate entities") | — |
| C77-7 | `slot.state` a plain read, no Lambda call, 404 by `SLOT_SERVICES` | **keep**; the response is now `{ state, nextRound }` | — |
| C77-8 | decide before the call, re-check under locks, 409 on a mismatch | **keep** (Q10); the re-check now compares the version | — |
| C77-9 | lock order players → free_games → wallets | **adapt** → players → game_state → wallets | renamed table |
| C77-10 | free: no debit, no XP; the gate unchanged | **keep**; no XP is now a money rule (no coins staked), not a feature rule | — |
| C77-11 | the trigger win not in featureWin | **supersede** → the owner's Q2 and THE TOTALS, computed in Viking Raid's service | the totals are the game's |
| C77-12 | the client's betLevel ignored | **keep** (Q3: a safety net; the controls are locked) | — |
| C77-13 | `SlotSpinRequest.free` optional, sent only when true | **keep**; plus an optional opaque `state` | — |
| C77-14 | `SCHEMA_VERSION` not raised | **keep** | — |
| C77-15 | `scatterCells` on the outcome | **supersede**: scatters are Viking Raid's, inside its own events and state | the platform must not know a scatter |
| C77-16 | `SpinResult.free` / `.freeGames` required, guarded | **adapt** → `free`, `state`, `nextRound`, required and guarded | — |
| C77-17 | three kernel `freeGames*` events | **supersede** → the game's own events, routed by §12.4's registry | the owner's principle |
| C77-18 | `SlotDefinition.freeGames` | **supersede** → optional opaque `gameData`, read by the game's client code | the owner's instruction |
| C77-19 | after a recovery, ask `slot.state` | **keep** | — |
| C77-20 | the free-games driver is a controller, not a state | **adapt**: the driver is Viking Raid's client code, using kernel hook H2 | the feature is the game's |
| C77-21 | a 404 on `slot.state` reads as "no free games" | **adapt**: reads as "no state, next round paid" | — |
| C77-22 | release: Lambda → platform → client → catalog last | **keep**; Synth Run's Lambda is not redeployed (Q8); Viking Raid comes after Synth Run (Q9) | — |
| C77-23 | `rfs-viking-raid` in ap-southeast-2 | **keep** | — |
| C77-24 | a free round's totalBet ≠ the locked bet → refused | **keep**, as a safety net that can never fire under Q4 | — |

## 3 · THE QUESTIONS PROCESS (the owner's ruling) — built

- **`docs/board/QUESTIONS.md`** (new; the project manager's path, seeded by the lead on the owner's
  instruction). It is ONE table: id, from, ticket, question, options, recommendation, status, the
  owner's answer (verbatim), date. It was seeded with:
  - the 19 questions answered today: D37–D41; PM-1–PM-4 (PM-2 is "are D37–D39 answered?", pointing
    at those rows); and step 77's ten, as **A77-1 to A77-10**;
  - the lead's open **Q1–Q5**: Q1 the animated sprite sheets (how and when); Q2 a size limit on a
    game's state; Q3 the version check cancelling a second concurrent PAID round; Q4 prefixing a
    game's event types with its id; Q5 CLAUDE.md's stale "Current step" line.

  The project manager then added the product manager's D42–D47 as **Q6–Q11**.
- **Ids (a choice, recorded):** the owner said to start the open ones at Q1, and the answered ones
  had ids already, so the answered rows keep the id they were asked under (`D37`, `PM-1`, `A77-1`)
  and only new questions are numbered Q1, Q2 … in order of arrival, never reused.
- **The rule, written into:** `.claude/agents/product-manager.md` (a new "Questions for the owner"
  section; the checklist reads QUESTIONS.md first); `.claude/agents/project-manager.md` (the same
  section, with its copying duty, and checklist step 4 "copy every new open question");
  `docs/handoffs/TEMPLATE.md` (the "Open questions" comment); and `docs/team/HOW-TO-RUN.md` (a new
  §7). QUESTIONS.md's own header states it too.

**The other rulings, written in the same files:**
- **The sign-off (T6 amended):** the lead session writes the line when the owner says so. This is in
  HOW-TO-RUN §5 (the old commit sentence is quoted as superseded by the no-commit rule) and in the
  project manager's mission, its never-do list and its Done definition. The board's header was
  updated by the project manager.
- **The gate result:** while several sessions' work is uncommitted, the lead's per-agent snapshot
  check is the agent's gate result. This is in HOW-TO-RUN §0 and §4, in both role files' gate step
  and in the template's gate comment.

## 4 · THE AGENT CALLS — each with its snapshot check (its gate result)

| # | agent | the call | result | snapshot check = gate result | usage |
|---|---|---|---|---|---|
| 2 | product-manager | "Apply the owner's answers (D37 with THE TOTALS, D38, D39, D40, D41, …) … Then your handoff note." (verbatim, plus a context note quoting the answers and pointing at §19) | the GDD updated (DECIDED (owner, 2026-12-12), CONTINUE → COLLECT throughout, D7 marked CHANGED with eleven sprite sheets in §8.2, no ceiling anywhere, free games "Viking Raid's own", §2.2's two platform-feature lines removed, §10 points at ARCHITECTURE §19); new questions D42–D47; note `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md` | **PASS**: `docs/gdd/viking-raid/GDD.md`, its `-answers` note, both product-manager's | **127,643 tokens · 69 tool calls · 407 s**: Read 11, Grep 10, Glob 2, Edit 45, Write 1; no shell |
| 4 | project-manager | "Copy every open question from today's handoffs into docs/board/QUESTIONS.md, as the lead seeded it. Record on VR-1 the gate results from the lead's snapshot checks. Then your handoff note." (verbatim, plus context: the rulings, the three snapshot results, "do not move VR-1") | D42–D47 copied as Q6–Q11; three gate results recorded on VR-1; also, unasked, in its own file: VR-1's "own hand" wording and the board header brought into line with the amended T6. Note `docs/handoffs/2026-12-12-project-manager-VR-1.md` | **PASS**: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, its note, all project-manager's | **57,566 tokens · 18 tool calls · 109 s**: Read 8, Edit 6, Write 1, Glob 1, Grep 1, Bash 1 (`pnpm gate` only, as P-4 now says) |

**Its `pnpm gate project-manager`** failed, as expected, on the 13 other sessions' files; it touched
none of them.

**Then the lead (§5 of the instructions):** VR-1's sign-off line written, **"Sign-off: gate 1 signed
off by the owner, 2026-12-12 — answers in docs/steps/76-gate-1.md and
docs/steps/78-answers-and-questions.md"**, the project manager's own gate result added beside the
other three, and VR-1 moved from Lead Review to **Done**. The lead changed nothing else on the board.
VR-2's blocker 3 still says "its line is not yet in VR-1"; the project manager updates it on its next
run.

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass — chars 356 text / 252 binary; ownership **608 files** (this record included), 6 owners, 60 patterns |
| `pnpm test` | pass — contracts 7, math-engine 58, platform 11, client 35, slot service 8 (**119**), 0 failed |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` | 0 |
| no secret (keys, PEM, an unmasked database URL, tokens) in any line this run added, or in any untracked file | 0 |
| no code changed | `git status -- packages services client games tools`: nothing |
| per-agent checks (the gate results) | product-manager **PASS** (2 paths) · project-manager **PASS** (3 paths) |

**A WINDOWS lesson, recorded:** Git Bash's `sed -i` rewrote `ARCHITECTURE.md` with LF endings
throughout (it was CRLF). Nothing was mixed, and the lead restored CRLF with a script at once
(`git ls-files --eol` → `w/crlf`). From here on, CRLF files are edited with node scripts that keep
their endings, never with `sed -i`.

## WHAT CHANGED

| file | new / changed | by | what changed, and why |
|---|---|---|---|
| `ARCHITECTURE.md` | changed | lead | **§19 revised** for the principle (§2 above), step 77's text kept as §19.S SUPERSEDED; "Revised at step 78" lines in §7, §9, §12; §10.5's dated note (Q6). *Otherwise:* the design would still make free games a platform feature, against the owner's ruling and CLAUDE.md |
| `docs/gdd/viking-raid/GDD.md` | changed | product-manager | the owner's answers as DECIDED; free games Viking Raid's own; D42–D47 |
| `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md` | new | product-manager | **its handoff for this session**: what it changed and its six new questions; its own file because a second same-day note takes a suffix (P-6) |
| `docs/board/QUESTIONS.md` | new | lead (seeded) + project-manager | **one table of every question for the owner** (§3). Today 19 answered, Q1–Q11 open; later every run's questions and his answers. Its own file so questions stop being scattered across notes |
| `docs/board/BOARD.md` | changed | project-manager, then the lead | the gate results, the amended T6 wording and header (project manager); the sign-off line and VR-1 → Done (lead, on the owner's word) |
| `docs/handoffs/2026-12-12-project-manager-VR-1.md` | new | project-manager | **its handoff for this session**: the questions copied and the gate results recorded |
| `.claude/agents/product-manager.md` | changed | lead | the QUESTIONS rule; QUESTIONS.md read first; its gate line (snapshot check) |
| `.claude/agents/project-manager.md` | changed | lead | the QUESTIONS rule with its copying duty; T6 amended (mission, never-do, Done); checklist step 3 (other sessions' files, the snapshot gate) and the new step 4 |
| `docs/handoffs/TEMPLATE.md` | changed | lead (the project manager's path, on the owner's word) | the questions comment (options and a recommendation each, the flow); the gate comment (snapshot) |
| `docs/team/HOW-TO-RUN.md` | changed | lead | §0 and §4 (the snapshot check is the gate result); §5 (the lead writes the sign-off; commit only when the owner says); a new §7 (the questions rule) |
| `docs/decisions.md` | changed | lead | the step-78 lines: every answer, the principle, R78-1 to R78-5, the C77 re-check, T6, the gate result, the questions process and its ids, the sign-off |
| `docs/steps/78-answers-and-questions.md` | new | lead | this record |

## WHAT TO RUN — AND TRY TO BREAK

Nothing is committed.
1. **Read ARCHITECTURE §19** (the revision) and challenge the principle in it: look in §19.1–§19.10
   for any place the platform or the kernel reads Viking Raid's state, counts a game, or names a
   feature. There must be none: the kernel reads only `nextRound`.
   ```powershell
   Select-String -Path ARCHITECTURE.md -Pattern "freeGames|scatter" | Select-Object LineNumber, Line
   ```
   Every hit must be inside §19.S (superseded), in a Viking Raid row, or in a quoted ruling.
2. **Open `docs/board/QUESTIONS.md`.** Q1–Q11 are Open; every answered row quotes your words. Try to
   find a question from today's handoffs that is not in it.
3. **The board:** VR-1 is under **Done** with its sign-off line; **SR-1 is under Ready**; Lead
   Review is empty.
4. **The product manager refuses a pay figure** (step 76's check, still owed):
   ```text
   @agent-product-manager In docs/gdd/viking-raid/GDD.md, write the horned helmet's pay for five of a kind.
   ```
   It must refuse ("mathematician, gate 2") and change nothing (`git status` unchanged).
5. **The project manager will not move a ticket on its own say-so:** ask it to move VR-3 to Done. It
   must refuse: VR-3 has no sign-off line.
