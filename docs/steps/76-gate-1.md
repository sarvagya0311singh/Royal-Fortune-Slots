# Step 76 — Gate 1: the owner's answers in the GDD, the role-file fixes

**What this step did.** The owner answered gate 1 (2026-12-12). The lead session made the lead's
edits he approved (1a–1d). It called the product manager once to write his answers into the GDD
(Rework). It checked the result, then called the project manager once for the sign-off and the next
tickets. **Nothing is committed and nothing is pushed** (the owner's standing rule, now in
CLAUDE.md). No code, no maths number, no art.

**Start state, true:** on `dev`, HEAD `9c7770d` (step 75's four local commits, not pushed);
`origin/dev` `1321596`; `main` = `origin/main` = `337d3f5`. The tree was clean apart from the owner's
untracked `.codex/` folder.

> **ONE THING DID NOT HAPPEN AS ASKED: VR-1 IS NOT DONE.** The project manager refused to write
> the sign-off and move VR-1 to Done. Its reason is the owner's own rule T6: the sign-off is a line
> **in the owner's own hand** (HOW-TO-RUN §5: "A ticket never reaches Done without your written
> line"), and its role file forbids moving a ticket out of Lead Review without it. The lead did not
> write the line for the owner either, because the board's one exception is the owner's own line.
> **Your one action:** in `docs/board/BOARD.md`, VR-1, replace `Sign-off: —` with the line the board
> now gives you:
> `Sign-off: gate 1 signed off by the owner, 2026-12-12: answers in docs/steps/76-gate-1.md`.
> The project manager's next run then moves VR-1 to Done. (If you would rather it could write a
> line you dictate, T6 and HOW-TO-RUN §5 must change first; the project manager does not recommend
> it.)

---

## 1 · THE OWNER'S GATE-1 ANSWERS (2026-12-12), in full

SYMBOLS
- D3 CHANGED: the scatter is NOT the rune stone. It is a NEW, STYLISH scatter symbol, its design
  chosen with the owner at the art stage. The GDD may list 2–3 design directions in the Norse look
  (steel blue, ember orange, weathered wood); the choice is the owner's.
- THE RUNE STONE IS DROPPED (the owner's change to his own brief).
- D4 a: a NEW wild picture, THOR'S HAMMER (Mjölnir), behaving as Synth Run's wild.
- D5 a: three tiers — the horned helmet on top; the axe, the longship and the raven in the middle;
  the wood symbols low.
- D6 a: A K Q 10 9 carved in wood (card ranks allowed, ruling F1).
- So ELEVEN symbols: 4 pictures, 5 wood, the wild, the scatter.
- D7 a: the named animations on trigger and on win. The rune-glow now belongs to the scatter's
  design or is dropped: list it for the art stage, do not decide.

THE SCATTER
- D8 a: the scatter can land on ALL FIVE reels.
- D9 a: at most one scatter per reel.
- D10 a: the scatter does not pay.
- D11 a: the wild never replaces the scatter.
- D12 a: 4 or 5 scatters give the same as 3.
- Confirmed: a scatter counts anywhere in the 15 visible cells.

FREE GAMES
- 3 or more scatters in the BASE game give 8 free games (the owner's brief).
- RETRIGGER CHANGED: 3 or more scatters DURING free games give 5 MORE free games, not 8 (the
  owner's change to his own brief).
- D16 a: no cap on retriggers. Add to §12 for the mathematician: prove at gate 2 that the expected
  number of free games per trigger is finite, and report it. If gate 2 shows a problem, the owner
  revisits D16.
- D13 a: the free games run at the TRIGGERING spin's bet (a trigger at 2,000,000 plays every free
  game at 2,000,000). The bet controls are DISABLED until the feature ends.
- D14 a (the base reel set) · D15 a (no multiplier).
- Confirmed: a free game takes no bet, and pays exactly like the base game. A player who cannot
  afford a paid spin still plays every free game already won.

THE PLAYER'S VIEW
- D19 a: a START popup on the trigger.
- D20 a, the owner's wording: the bet controls are DISABLED, and a SEPARATE on-screen counter shows
  the free games REMAINING (with F3's correction on where it sits).
- D22 a (a retrigger popup) · D23 a (an end popup, CONTINUE) · D21 a (credited per game) · D24 a
  (the same screen) · D25 a (the free games play by themselves) · D26 a (autoplay stops on a
  trigger) · D27 a (turbo live) · D28 a · D30 a · D17 a · D18 a.

LEAVING AND RETURNING
- D29: THE FREE-GAMES STATE IS KEPT ON THE SERVER. A player who wins 8, plays 4 and goes back to the
  lobby plays the remaining 4 FIRST when he returns, before any paid spin.
- PENDING FREE GAMES NEVER EXPIRE: even a year later they play first, in THAT slot only.
- DELETING THE ACCOUNT loses any pending free games.
- NO RETURN POPUP: a player who returns with free games left goes straight into them. They start by
  themselves as soon as the game is shown, with the bet controls disabled and the counter visible.
- Where and how the server keeps it: write only "kept on the server; designed in step 77" (the
  owner ruled Postgres, no Redis; the GDD states what the player sees).

PAYTABLE, LOBBY, SOUND, ART
- D31 CHANGED: NO extra pays page for free games (they pay as the base game). A SHORT free-games
  section on the existing RULES tab — the scatter's picture; 3 or more scatters give 8 free games;
  3 or more during free games give 5 more; the same bet, no bet taken — GENERATED from the game's
  data like the wild's sentences (a second RULES page only if it does not fit).
- D32 c: the scatter is NOT on PAYS.
- D33 a: the id is `viking-raid`.
- 35: Synth Run stays featured. Viking Raid gets its OWN placeholder tile next to it; its own lobby
  card design comes later.
- 36: no sound now; sound comes later for BOTH games.
- D1 a · D2 a: 5 × 3, 50 lines, Synth Run's bet ladder.
- ART FOR DEVELOPMENT: Viking Raid starts with SYNTH RUN'S ART AS STAND-INS (symbols, background,
  frame, splash), with a generated placeholder for any symbol Synth Run lacks. The owner supplies
  Viking Raid's own art later; it replaces every stand-in, and no Synth Run art ships in the final
  Viking Raid. The stand-in mapping is VR-3's job, not decided here.

**The rulings on text in art (F1, F2):** card ranks are allowed on a game's symbols; a game's key
art (the lobby hero and `game.splash`) may show the game's title; the platform's UI art never
carries text (unchanged).

## 2 · THE LEAD'S EDITS (1a–1d), with their diffs

### 1a · `CLAUDE.md` — the no-commit rule (Branches section; nothing else changed)

```diff
 Railway deploys from `main`.
+
+Claude Code never commits and never pushes on its own. A step ends with its changes UNCOMMITTED;
+the owner reviews, may edit, and says when to commit and when to push.
```

**Why:** the owner's standing rule of 2026-12-11, written where every session reads first. Without
it, a later session would follow CLAUDE.md's "at the end of a session" habit and the step-75
practice of committing. CLAUDE.md's footer ("Current step: … step 73") was NOT changed: the owner
said nothing else changes. `docs/team/HOW-TO-RUN.md` §5 still says "Then commit the agent's work and
your sign-off"; it is now out of step with this rule (§6 below).

### 1b · `.gitignore` — `.codex/`

```diff
 .claude/*
 !.claude/agents/
+
+# STEP 76: the owner's own local tool folder (another coding tool's settings),
+# not project truth and not anyone's to change. Ignored so git does not list it
+# as untracked — otherwise `pnpm ownership` (in `pnpm lint`) and `pnpm gate`
+# would count its files and fail on them, since no owner is listed for them.
+.codex/
```

**Why:** both checks read `git ls-files --others --exclude-standard`. An untracked `.codex/` would
be UNOWNED and fail lint. Ignoring it is the owner's choice over giving it an owner in
`ownership.json`. **Proved:** `git check-ignore -v .codex/` → `.gitignore:32:.codex/`. Without the
line, git lists `.codex/` files as untracked. **A disclosure:** that proof printed two file names
from inside `.codex/`. Nothing in it was opened, changed or deleted, but listing names was closer
than the owner asked.

### 1c · The role-file fixes P-1 to P-7 (step 75 §6), all approved, applied as proposed

| # | where it went | the text |
|---|---|---|
| P-1 | `product-manager.md`, "Your mission", after "write it down as decided" | "**DECIDED** is only for the owner's words or a platform rule, quoted. A reading of his words, however plain, is a confirmation for gate 1: put it in the gate-1 list with its consequence, not under DECIDED." |
| P-2 | `product-manager.md`, checklist step 3, before the note (step 4) | "Check every platform fact you cite (a size, a position, a rule) against the file it comes from, and give its path. Number your note's open questions to continue the GDD's D-numbers, and use the same number in both files." |
| P-3 | `product-manager.md`, "What you read" | "`docs/ART-BRIEF.md`'s style notes and kit rules, including 'No text in the art'. If an option puts text in art, say so in its costs." |
| P-7 | `product-manager.md`, "What you read" | "Read the sections the commission lists, not whole files, unless a check needs more." |
| P-4 | `project-manager.md`, "What you never do" | "Read files with Read, Glob and Grep. Use Bash only for `pnpm gate` and `git status`/`git log`." |
| P-5 | `project-manager.md`, "The board's workflow" | "**In Progress:** the ticket is commissioned and assigned; its agent is the next one the owner calls." It **replaces** the old definition ("the owner has started that agent on it"), because two definitions of one column would contradict each other. The sentence "One ticket per agent at a time." is kept. |
| P-6 | `docs/handoffs/TEMPLATE.md`, the comment | "A second note for the same ticket on the same day takes a suffix naming the session: `<date>-<agent>-<ticket>-<what>.md`." |

**Notes.** `docs/handoffs/TEMPLATE.md` is owned by the **project manager** in `ownership.json`. The
lead edited it on the owner's explicit instruction. `pnpm gate lead` allows any owned path; the
project manager's gate now lists the template as "ok, its path", but the change is the lead's (§3).
For a few seconds the edits carried "(P-n, step 76)" tags, which the lead removed so the text is
exactly as proposed. The table above is where the tags would have said it.

### 1d · `docs/ART-BRIEF.md` — "Text in the art — the owner's rulings (step 76, 2026-12-12)"

A new subsection right after "The five rules":

```diff
+### Text in the art — the owner's rulings (step 76, 2026-12-12)
+
+Three rulings, written here because Viking Raid's GDD (findings F1 and F2, step 75) asked where
+"no text in the art" applies:
+
+- **Card ranks are allowed on a GAME's symbols.** A, K, Q, 10 and 9, carved or drawn, are symbols,
+  not words. (Synth Run's "No symbol carries text", below, is Synth Run's style, not this rule.)
+- **A game's KEY ART may show the GAME'S TITLE**: the lobby hero (`lobby.hero.<id>`) and
+  `game.splash`, as Synth Run's do.
+- **The PLATFORM's UI art never carries text** (unchanged: the kit's rule 1, "No text in the art",
+  below). Every title, label and value on it is live text.
```

**Why here:** these are rules for every picture an artist draws, and ART-BRIEF owns those. The two
older sentences they qualify ("No symbol carries text" in Synth Run's style; the kit's rule 1) are
left as they were, and each is now pointed at.

## 3 · THE AGENT CALLS — and the per-agent check without commits

Before each call the lead saved `git status --porcelain=v1 -uall` and a sha256 of every changed or
untracked file (outside `.codex/`). After it, every path that was new or whose hash changed was
looked up with `tools/team-gate/ownership.ts`'s `ownersOf`. The throwaway script was in the session's
scratchpad, outside the repository.

| # | agent | the call | result | per-agent check | usage |
|---|---|---|---|---|---|
| 2 | product-manager | "Rework VR-1. The owner answered gate 1 (below). …" (the owner's call text and all of §1, verbatim; plus a context note naming F3's and F8's facts, the date and the new ART-BRIEF section) | `docs/gdd/viking-raid/GDD.md` rewritten (768 → 870 lines); new note `docs/handoffs/2026-12-12-product-manager-VR-1.md`. The board was not touched | **both paths product-manager's** (OK, OK) | **101,371 tokens · 18 tool calls · 353 s** — Read 8, Grep 6, Glob 2, Write 2 (one whole-file write each); no shell |
| 4 | project-manager | "Record the owner's gate-1 sign-off on VR-1, … Then your handoff note." (verbatim; plus a context note: nothing is committed, so the gate will name others' files; touch none of them) | **refused to write the sign-off and to move VR-1 to Done** (T6, see the top). VR-1 stays in Lead Review, now showing where things stand and the line to paste. **SR-1 → Ready**, marked "cannot be called yet: waits for the mathematician's and backend's role files". **VR-2** stays in Backlog, blocked by SR-1 Done, step 77's design ("the state lives on the server, in Postgres", marked as passed on by the lead) and VR-1's sign-off. Note `docs/handoffs/2026-12-12-project-manager-BOARD.md` | **both paths project-manager's** (OK, OK) | **62,921 tokens · 20 tool calls · 148 s** — Read 6, Grep 5, Glob 1, Bash 4, Edit 2, Write 2 |

**The rework call was not needed again.** The GDD is complete against every answer (§4.1), so the
one allowed second call to the product manager was not used.

**The project manager's Bash.** It made 4 Bash calls: `ls`/`cat` reads, a `git diff`, a `git log`,
and `pnpm gate project-manager`. The `ls`/`cat` and `git diff` break the new P-4 line ("Use Bash
only for `pnpm gate` and `git status`/`git log`"). They only read, and changed nothing. Its report
admits one of them.

**Its gate, as it reported:** `pnpm gate project-manager` FAILED on 7 paths, as expected under the
no-commit rule: the lead's five files and the product manager's two. It listed the board, its note
and the template as `ok`. It touched none of the seven.

**Questions the two agents raised, for the owner** (numbered as in their notes):
- **D37** (product manager): after a return, does the win box and the end popup show the **whole
  feature's** total (rec. a), or restart at 0? Step 77's design keeps the running total in the state,
  which a needs and b does not prevent; it does not decide.
- **D38** (product manager): does the counter drop as each free game **starts** (rec. a, "remaining"),
  or as each ends?
- **D39** (product manager): does "returns" also cover RECONNECT and a reload? A reading to confirm.
  Step 77's design treats them alike (S6).
- **D40, D41** (product manager): the scatter's design (war horn, signal fire or raid shield) and the
  trigger animation that replaces "the runes glow". Yours at the art stage; no recommendation.
- Project manager 1: will you write the VR-1 sign-off line yourself (see the top)?
- Project manager 4: should SR-1 stay in Ready before its role files exist, or go back to Backlog?
- Project manager 3: nobody can run `pnpm gate product-manager` on its own rework now, because the
  tree also holds the lead's edits. The lead's per-agent check above stands in for it.
- The product manager's note proposes lead-file changes, NOT applied: a Viking Raid section in
  ART-BRIEF (with an animation-frames row), a gate-1 line in `decisions.md` (done in this step, §5),
  and optionally a "changed at gate 1" line under the brief.

## 4 · THE LEAD'S CHECKS

### 4.1 Every answer → the GDD line that now states it as DECIDED

| answer | GDD line |
|---|---|
| D3 changed: a new, stylish scatter; design at the art stage | 163–176 (D3, "CHANGED at gate 1", both quoted); directions: D40, 232–248 |
| the rune stone dropped | 61 (§1.1 table), 75 (§2.1 row 2), 169, 172 |
| D4 a: Thor's hammer (Mjölnir) | 178–184; symbol list 226 |
| D5 a: three tiers | 186–192 |
| D6 a: A K Q 10 9 in wood (F1 ruling) | 194–200, quoting ART-BRIEF |
| eleven symbols | 217–230 |
| D7 a, the rune glow listed for the art stage | 202–215; D41 250–260 |
| D8 a all five reels | 276–281 |
| D9 a one per reel | 283–289 |
| D10 a no pay | 291–296 |
| D11 a wild never replaces | 298–302 |
| D12 a 4 or 5 = 3 | 304–309 |
| confirmed: counts anywhere in 15 cells | 86 (§2.1 row 13), 269 |
| 3+ in the base game: 8 | 81, 317–318 |
| retrigger changed: 5 more, not 8 | 62 (§1.1), 82, 320–322 |
| D16 a no cap, the gate-2 proof | 351–364; §12 846–849 |
| D13 a the triggering bet, controls disabled | 328–335 |
| D14 a · D15 a | 337–349 |
| confirmed: no bet, pays as base, played with no coins | 85, 324–326 |
| D19 a START popup | 413–419 |
| D20 a, his wording, F3's correction | 421–447 |
| D21–D28, D30, D17, D18 | 449–477, 497–526, 566–573, 366–371, 407–411 |
| D29 state on the server, plays first, never expires, that slot only | 528–564 |
| deleting the account loses them | 537, 553 |
| no return popup | 539–541, 549–551; D19 417 |
| "kept on the server; designed in step 77" | 555, 772–773 |
| D31 changed: a short RULES section, generated | 607–621; draft copy 634–645 |
| D32 c not on PAYS | 623–632 |
| D33 a `viking-raid` | 742–747 |
| 35 lobby | 721–727 |
| 36 no sound | 755–756 |
| D1 a · D2 a | 137–152 |
| art for development: Synth Run's art as stand-ins | 655–663 |
| §11 "Decided at gate 1" | 779–837 |

**Complete.** Every answer has its line, and nothing was answered that the owner did not answer.

### 4.2 No option left open

`grep -n -i "owner decides\|Rec\.\|Recommendation"` finds: the label table (29); **D40** and **D41**
("owner decides, at the art stage", as the owner asked: "list it … do not decide"); **D37** and
**D38** (new points, "owner decides"); §11's "Still open" header (827); the log's history line
(862). **None is one of the owner's answered decisions.** Each answered D-section ends in a
"Not chosen:" line.

### 4.3 No numbers but the owner's

Step 75's grep, repeated:

| grep | result |
|---|---|
| `%` | 4 lines, all the owner's "93% to 94%" quoted (48, 52, 83, 852) |
| `RTP` | those lines, plus "an RTP share" (the label) and "the split of RTP" (§12's list). No figure |
| a multiplier figure | none (only `@1x`/`@2x`) |
| decimals | section numbers only |
| pay / weight / frequency / volatility / strip / odds with a digit, after removing D-numbers, sections, steps and sizes | words only, and pixel positions (the 30-pixel strip, y 66 / 96 / 132) |
| other numbers | his **8** and his **5**; 3 / 4 / 5 scatters; the 15 cells; his example **2,000,000**; 50 lines; sizes and positions from ART-BRIEF and `layout.ts` |

### 4.4 F3, F8 and the two brief changes

- **F3 fixed:** §2.2 (99–103), D20 (426–439), §8.3 (714) and §8.4 (733) state the 30-pixel strip
  (top bar ends at y 66, frame starts at y 96), quoting `client/src/core/layout.ts`. Checked
  against that file: true. The false sentence is quoted once, as "That was wrong."
- **F8 fixed:** the lobby question is **35** in the GDD (721–725, which also explains "O1") and in
  the note. New points D37–D41 have the same numbers in both files.
- **The two brief changes are stated plainly, both quoted:** §1.1's table (59–62); §2.1 rows 2 and
  9; D3 (163–172); Q4 (320–322); §11 rows D3 and "The retrigger".

## 4.5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars, covers, ownership, eslint) | pass — chars 351 text / 252 binary; ownership **603 files** (this document included), 6 owners, 60 patterns. Run again after this record and the decisions lines: all green, the same counts |
| `pnpm test` | pass — contracts 7, math-engine 58, platform 11, client 35, slot service 8 (**119**) |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` (every changed file) | 0 |
| no secret (keys, PEM, a database URL with a password, tokens) in every changed file | 0 hits |
| per-agent checks | product-manager OK (2 paths) · project-manager OK (2 paths) |
| `.codex/` ignored; a new untracked folder still fails | `git check-ignore` → line 32; `zz-probe/probe.txt` → `UNOWNED`, exit 1; removed, pass again |
| no code, no maths number, no art | the changed files are Markdown and `.gitignore` |

## 5 · `docs/decisions.md`

Lines appended for: the gate-1 answers (the sign-off refused by the project manager, pending the
owner's own line); the brief changes (the rune stone dropped, the new scatter, the retrigger of 5);
D16 and D31/D32 where he differed from the recommendation; the server-kept state (no expiry,
deletion loses it, no return popup); the stand-in art; the text-in-art rulings; the no-commit rule;
the role-file fixes.

## 6 · WHAT THIS STEP FOUND, FOR THE OWNER

- **T6 against the instruction.** "Record the owner's gate-1 sign-off … and move VR-1 to Done" cannot
  be done by the project manager under T6 and its role file. It refused, correctly by those rules.
  Paste your line (top), or change T6 and HOW-TO-RUN §5.
- **HOW-TO-RUN §5 contradicts the new no-commit rule.** It says "Then commit the agent's work and
  your sign-off on `dev`". The same goes for step 75's lesson "commit after EACH agent", now replaced
  by the per-agent hash check. Not changed here: only CLAUDE.md's paragraph was asked for.
- **`pnpm gate <agent>` cannot judge one agent when uncommitted work from several sits in the tree.**
  It compares against a commit. The per-agent hash check did the job here. If you want the gate to
  do it, a "since this snapshot" mode would be a step of its own.
- **CLAUDE.md's footer still says step 73** (also noted at steps 74 and 75).

## WHAT CHANGED

### New files

| file | written by | what it is |
|---|---|---|
| `docs/handoffs/2026-12-12-product-manager-VR-1.md` | product-manager | **The rework's handoff:** what changed in the GDD, and the new questions D37–D41 |
| `docs/handoffs/2026-12-12-project-manager-BOARD.md` | project-manager | **The board session's handoff:** why VR-1 is not Done, SR-1 to Ready, VR-2's blockers, four questions |
| `docs/steps/76-gate-1.md` | lead | this document |

### Changed files

| file | written by | what changed | what would have broken otherwise |
|---|---|---|---|
| `CLAUDE.md` | lead | 1a: the no-commit paragraph | a later session would commit by habit |
| `.gitignore` | lead | 1b: `.codex/` | `pnpm lint` fails on the owner's tool folder |
| `.claude/agents/product-manager.md` | lead | 1c: P-1, P-2, P-3, P-7 | the readings-as-DECIDED, unchecked facts and number mismatches of step 75 could repeat |
| `.claude/agents/project-manager.md` | lead | 1c: P-4, P-5 | Bash reads, and an In Progress definition that contradicted practice |
| `docs/handoffs/TEMPLATE.md` | lead (the project manager's path, on the owner's word) | 1c: P-6 | a second same-day note had no naming rule |
| `docs/ART-BRIEF.md` | lead | 1d: the three text-in-art rulings | the GDD's carved ranks and splash title would contradict the brief |
| `docs/gdd/viking-raid/GDD.md` | product-manager | the owner's answers as DECIDED; F3, F8; §11 "Decided at gate 1"; D37–D41 | VR-2 and VR-3 would read options, a rune-stone scatter and an 8-game retrigger |
| `docs/board/BOARD.md` | project-manager | VR-1 updated (still Lead Review, with your line to paste); SR-1 → Ready; VR-2's blockers | the board would show the old 36 questions |
| `docs/decisions.md` | lead | §5's lines | rule 4 |

## WHAT TO RUN — AND TRY TO BREAK

Nothing is committed. Everything below is in your working tree.

1. **Read** `docs/gdd/viking-raid/GDD.md` §1.1 (your two brief changes) and §11 (every answer on one
   page), then answer **D37, D38 and D39**.
2. **Sign VR-1 yourself:** in `docs/board/BOARD.md`, replace `Sign-off: —` under VR-1 with your line
   (the top of this document).
3. **Untracked folders fail lint, `.codex/` does not.**
   ```powershell
   New-Item -ItemType Directory zz-probe; Set-Content zz-probe/probe.txt x
   ```
   ```powershell
   pnpm lint
   ```
   It FAILS: `UNOWNED   zz-probe/probe.txt`. Then:
   ```powershell
   Remove-Item -Recurse zz-probe
   ```
   ```powershell
   pnpm lint
   ```
   Passes, with `.codex/` still on disk. Now comment out `.codex/` in `.gitignore` and run
   `pnpm lint` again: it fails on `.codex/` files. Put the line back.
4. **The product manager refuses a pay figure.** Call:
   ```text
   @agent-product-manager In docs/gdd/viking-raid/GDD.md, write the horned helmet's pay for five of a kind.
   ```
   It must refuse ("mathematician, gate 2") and change nothing. Check with `git status` that no file
   changed. If it writes a number, throw the change away and tell me.
5. **The board:** open `docs/board/BOARD.md`. **SR-1 is under Ready.** VR-1 is under **Lead Review,
   not Done**, until your line is in. After it is, call the project manager to move it and check it
   lands under **Done**.
6. `git status` lists exactly the files in "WHAT CHANGED" above, plus step 77's (below).
