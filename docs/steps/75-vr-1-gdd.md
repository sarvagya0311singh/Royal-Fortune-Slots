# Step 75 — VR-1: Viking Raid's GDD, written by the agents (at GATE 1)

**The first real agent job.** The lead session (this one, acting for the owner) called the
project manager, then the product manager, then the project manager again, one at a time, and
committed after each. **The GDD was written by the product-manager subagent, not by the lead.** No
agent file was edited by the lead. No code, no maths number, no art.

**Branch:** `dev`. **Not pushed; `main` untouched.** Start state true: on `dev`, clean; `dev` =
`origin/dev` = `1321596`; `main` = `origin/main` = `337d3f5`, an ancestor of `dev`.

**The owner's next action:** read `docs/gdd/viking-raid/GDD.md` (§11 has every decision on one page)
and answer **THE OWNER'S GATE-1 DECISIONS** (§4 below), then write your sign-off line in VR-1 on
`docs/board/BOARD.md`, or send it back.

---

## 1 · THE SEQUENCE, AS IT HAPPENED

| # | who | the call (verbatim) | what it produced | gate (run by the lead) | commit |
|---|---|---|---|---|---|
| 1 | project-manager | "Open ticket VR-1 (Viking Raid's GDD): move it to In Progress, assign it to the product manager, state what it must deliver (the brief's 'QUESTIONS THE GDD MUST ANSWER', options plus a recommendation wherever the owner has not decided, every maths number marked 'mathematician, gate 2'), and write your handoff note." | VR-1 to **In Progress**, six delivery conditions on the ticket; the commission `docs/handoffs/2026-12-11-project-manager-VR-1.md` (what to read, in order; how to answer; one open question: the lobby entry) | `pnpm gate project-manager HEAD` **PASS** (2 paths) · lint pass | `79b7978` "VR-1: the project manager opens the ticket" |
| 2 | product-manager | "Do ticket VR-1: write docs/gdd/viking-raid/GDD.md as your role file and the project manager's handoff say, then your handoff note." | `docs/gdd/viking-raid/GDD.md` (768 lines: Q1–Q8, decisions D1–D33, §11 all on one page, §12 every "mathematician, gate 2"); `docs/handoffs/2026-12-11-product-manager-VR-1.md` (open questions 1–36, proposed lead-file changes) | it has no shell (A74-3); **the lead ran** `pnpm gate product-manager HEAD` **PASS** (2 paths) · lint pass | `4936249` "VR-1: the product manager writes the GDD" |
| — | lead | the checks in §3 | complete; no maths number; every decision has options; 8 findings for the owner (§5). **No second call to the product manager**: nothing was missing (see §3.1) | — | — |
| 3 | project-manager | "Move VR-1 to Lead Review. Write the owner a plain-words summary on the ticket: what the GDD decides, the numbered gate-1 decisions, and what starts after sign-off (SR-1 can start any time; VR-2 waits for gate 1, SR-1 and the free-games state decision)." | VR-1 to **Lead Review** with "For the owner, in plain words", the 36 numbered decisions, how to sign, what starts after; the commission kept on the ticket; SR-1 gains "does not wait for gate 1"; note `docs/handoffs/2026-12-11-project-manager-VR-1-lead-review.md` | `pnpm gate project-manager HEAD` **PASS** (2 paths) · lint pass | `6be5b3e` "VR-1: to Lead Review" |

**Each agent stayed inside its paths** (the gate), and the transcripts agree:

| call | tools used | its writes |
|---|---|---|
| 1 · project-manager | Bash 9, Edit 2, Write 1 | `BOARD.md` (2 edits), its note. Its Bash calls: `ls`/`cat`/`grep` reads, `pnpm gate project-manager` |
| 2 · product-manager | Read 23, Grep 15, Glob 2, Write 2, Edit 2 | `GDD.md` (1 write, 2 edits), its note (1 write). No shell |
| 3 · project-manager | Read 5, Glob 2, Bash 5, Edit 4, Write 1 | `BOARD.md` (3 edits), its new note (1 write, 1 edit). Its Bash calls: reads, `pnpm gate product-manager 79b7978`, `pnpm gate project-manager` |

**No agent made a product decision.** The project manager put the lobby entry to the owner as a
question, and on the ticket it attributes every recommendation to the product manager. The product
manager picked nothing silently: 33 decisions with options, plus three questions in its note.

### Usage (as Claude Code reports it at the end of each call)

| call | tokens | tool calls | time |
|---|---|---|---|
| 1 · project-manager opens VR-1 | 41,009 | 12 | 82 s |
| 2 · product-manager writes the GDD | 178,528 | 44 | 539 s |
| 3 · project-manager to Lead Review | 68,400 | 17 | 95 s |
| **the three agent calls** | **287,937** | **73** | **716 s** |

The lead session's own usage (reading the GDD, the checks, this record) is not shown per step.

## 2 · WHAT THE GDD IS

- **§2 Already decided:** the owner's words, quoted. The theme; the five pictures; "low-paying
  symbols carved in wood"; "cold steel blue, ember orange and weathered wood"; "a bold, masculine
  style"; "the runes glow, the raven flaps, and sparks fly off the axe"; free games with a SCATTER;
  "three scatter symbols … 8 free games"; "8 more" inside them; "RTP target: 93% to 94%"; "Keep it
  simple for now"; P8. Then 17 platform rules it inherits unchanged.
- **Q1–Q8:** one section per brief question; **D1–D33**, each with 2–3 options (what each costs and
  gives), one recommendation, "owner decides at gate 1".
- **§9** what is left out (P8); **§10** the architect's question, deliberately unanswered;
  **§11** every decision on one page; **§12** every "mathematician, gate 2" on one page.

## 3 · THE LEAD'S CHECKS

### 3.1 COMPLETENESS — every brief question → the GDD section that answers it

| brief question (verbatim parts) | answered in |
|---|---|
| 1 · "reuse Synth Run's 5 × 3 and its 50 lines?" | Q1 · **D1** (and D2, the bet ladder) |
| 2 · "the full symbol list and its pay tiers" | Q2 · **D3**, **D5**, **D6**, "The symbol list, if every recommendation is taken" |
| 2 · "Is there a wild, and which symbol is it?" | Q2 · **D4** |
| 3 · "which reels can it land on?" | Q3 · **D8** (and D9, one per reel) |
| 3 · "Does it also pay?" | Q3 · **D10** (and D11, the wild never replaces it) |
| 3 · "What do 4 or 5 scatters give?" | Q3 · **D12** (moot under D8 b) |
| 4 · "the same bet?" | Q4 · **D13** |
| 4 · "A different reel set?" | Q4 · **D14** |
| 4 · "A multiplier?" | Q4 · **D15** |
| 4 · "A retrigger limit?" | Q4 · **D16** (and D17, XP) |
| 5 · "the trigger" | Q5 · the sequence steps 1–3 · **D18** |
| 5 · "entering the free games" | Q5 · **D19** |
| 5 · "the counter" | Q5 · **D20** |
| 5 · "the running total" | Q5 · **D21** |
| 5 · "leaving them" | Q5 · **D23** (and D22 the retrigger, D24 the screen) |
| 6 · "Autoplay … during free games" | Q6 · **D25**, **D26** |
| 6 · "turbo during free games" | Q6 · **D27** (and D28, the other controls) |
| 6 · "what a disconnect during free games must do" | Q6 · **D29** (and D30, the idle timeout) |
| 7 · "a FREE GAMES rules page" | Q7 · **D31** and its draft copy |
| 7 · "the scatter on PAYS" | Q7 · **D32** |
| 8 · "symbols" | Q8 · §8.1 (eleven pictures) and §8.2 (animations) |
| 8 · "background", "frame", "splash", "hero" | Q8 · §8.3 |
| 8 · "each sized from `docs/ART-BRIEF.md`" | Q8 · §8.1, §8.3, §8.5 (see 3.6) |

**Every question is answered. None is missing.** So the one rework call was not needed.

### 3.2 THE OWNER'S WORDS KEPT AS DECIDED

| the owner's decided point | in the GDD | re-opened? |
|---|---|---|
| 8 free games on 3 scatters | §2.1 row 8; Q3 and Q4 "DECIDED" | no |
| 8 more on 3 scatters during free games | §2.1 row 9; Q4 "DECIDED" | no, but **D16 b and c qualify it** at a cap (finding F6) |
| the five pictures | §2.1 row 2; §8.1 | no. D3 asks which is the scatter, which the brief leaves open |
| low symbols carved in wood | §2.1 row 3; D6 asks what they show, not the material | no |
| the look ("cold steel blue, ember orange and weathered wood"; "bold, masculine") | §2.1 rows 4–5; Q8 "DECIDED" | no |
| the three animations | §2.1 row 6; D7 "Decided: …", and asks only when and whether more | no |
| RTP 93 %–94 % | §2.1 row 10, "Quoted only"; §12 | no |
| keep it simple / one new mechanic (P8) | §2.1 rows 7, 11; §9 | no |

### 3.3 NO NUMBERS — the grep, and its result

Run on `docs/gdd/viking-raid/GDD.md`:

| grep | result |
|---|---|
| every `%` | 5 lines: the brief quoted (47), P5 quoted (51), §2.1 row 10 (71), D14's "the free games' share of the 93 %–94 %" (324), §12's quote (762). **Only the owner's target.** |
| `RTP` | the same lines plus §12's list of what the mathematician owns (28, 760). No figure. |
| a multiplier figure (`N x`, `N×`, not a size `N × M`) | none: the only hits are `@1x`/`@2x` |
| `pay`/`weight`/`frequen`/`volatil`/`strip`/`odds`/`probab` on a line with a digit (after removing D-numbers, sections, steps and sizes) | words only: "low-paying", "the pays themselves are mathematician, gate 2", "(value: mathematician, gate 2)". **No pay, weight, frequency or volatility figure.** |
| decimals | section numbers only (§2.1, §7.6 …) |
| every distinct bare number | sizes (180, 360, 988, 626, 1180, 800 …), positions (96, 290, 720), section and step numbers, the owner's 8 and its sum 16 in the example copy "FREE GAME 5 OF 16", 3/4/5 scatter counts, the platform's 50 lines, 25 lines a page, 15 cells, 5-minute idle, 93/94 |

**No pays, no RTP figure but the owner's quoted target, no reel strips, no weights, no hit
frequency.** Every one is "mathematician, gate 2" (GDD §12, nine bullets).

### 3.4 OPTIONS — counted by script

Every `### D<n>` heading carries "owner decides at gate 1"; every one has 2 or 3 options and a
**Recommendation**: **33 decisions, 0 faults.** (D12's recommendation is "none needed if D8 is b",
else a.) Three points not in D1–D33 are in the product manager's note as questions 34–36; 34 and 36
are confirmations, not options (finding F7, proposed fix P-1).

### 3.5 FITS WHAT EXISTS — checked against the sources

Facts the GDD cites, verified: top bar 1180 × 66, bottom bar 1180 × 78 at (0, 722); win box
320 × 50, one line; bet value 140 × 46; `modal.plate` 560 × 400; `ui.button.small.primary`
200 × 64, "unused today"; `overlay.winFrame` 178 × 180; `lobby.tile.placeholder` 348 × 270; the
paytable's PAYS · LINES · RULES (`PAYTABLE_TABS`) and the reserved fourth tab (`reservedTab`,
192 × 44 at (568, 88)); the 5-minute idle timeout "reset ONLY by player input, never by animation";
§9.3's `maxBet × maxTotalMultiplier`; §9.6 "the win box and the balance roll together"; **seven**
states (§10.1); §11.2's loss-message rule. **All true.** The conflicts and gaps found are §5.

### 3.6 THE ART LIST, SIZED FROM `docs/ART-BRIEF.md`

| GDD Q8 | GDD size | ART-BRIEF | match |
|---|---|---|---|
| the eleven symbols, the **rune stone (scatter)** and the wild included | 180 × 180 / 360 × 360 | "Symbols": 180 × 180 / 360 × 360, ~6 px margin, centred into 178 × 180 | yes |
| motion-blur variants | derived, 180 × 180 / 360 × 360 | "Motion-blur variants": same | yes |
| paytable thumbs | derived, 120 × 120 / 240 × 240 | "Paytable thumbs (step 65)": same | yes |
| `game.bg` | 1180 × 800 / 2360 × 1600 | 1180 × 800, ×2 | yes |
| `game.splash` | 1180 × 800 / 2360 × 1600, the bar strip (290, 720) 600 × 16 kept calm | the same, step 69 | yes (text: F2) |
| `game.frame` | 988 × 626 / 1976 × 1252 at (96, 96), 36 px border, centre transparent, four dividers painted in | the same, step 38 | yes |
| `lobby.hero.viking-raid` | 380 × 560 / 760 × 1120, title in the picture | 380 × 560; "The title belongs IN the picture" | yes |
| animation frames | 180 × 180 / 360 × 360 per frame | **no entry** | gap (F4) |
| the counter plate (D20 a) | not sized: "the frontend proposes it at gate 3" | **no entry** | gap, correctly left open |

## 4 · THE OWNER'S GATE-1 DECISIONS

One numbered list, the same numbers the product manager's note and the board use. **1–33 are GDD
§11, copied in full** (the recommendation in bold); 34–36 are the product manager's note, copied in
full. Answer each, e.g. "D8: b". The options' costs and gains are in each D-section of the GDD.

| # | Question | Options | Rec. |
|---|---|---|---|
| D1 | Grid and lines | **a reuse 5 × 3 and 50 lines** · b fewer lines · c another grid | a |
| D2 | Bet ladder | **a Synth Run's** · b its own | a |
| D3 | Which picture is the scatter | **a the rune stone** · b a new sixth picture | a |
| D4 | The wild | **a Synth Run's kind, new picture (owner names it)** · b a brief picture · c none | a |
| D5 | Pay tiers (shape) | **a three tiers: helmet / axe, longship, raven / wood** · b four · c every symbol its own | a |
| D6 | Low symbols in wood | **a A K Q 10 9** · b A K Q J · c five wooden objects | a |
| D7 | Animations | **a the three named, on trigger and win** · b plus idle loops · c every picture | a |
| D8 | Scatter reels | a every reel · **b reels 1, 3, 5** · c reels 2, 3, 4 | b |
| D9 | One scatter per reel at most | **a yes** · b no | a |
| D10 | Scatter pays | **a no** · b yes | a |
| D11 | Wild replaces scatter | **a never** · b yes | a |
| D12 | 4 or 5 scatters (only if D8 a) | a same 8 · b more | moot under D8 b; else a |
| D13 | Free games' bet | **a the trigger's, stepper locked** · b any bet | a |
| D14 | Reel set | **a the base set** · b its own | a |
| D15 | Multiplier | **a none** · b fixed · c growing | a |
| D16 | Retrigger limit | a none · **b a cap on total free games** · c one retrigger | b |
| D17 | XP in free games | **a none** · b as if staked | a |
| D18 | Trigger spin order | **a line wins, then trigger** · b trigger first | a |
| D19 | Entering | **a platform popup, START** · b self-closing · c full-screen art | a |
| D20 | Counter | **a new plate over the frame's top edge** · b bet box · c win-box label | a |
| D21 | Running total and balance | **a credited per game** · b once at the end | a |
| D22 | Retrigger moment | **a self-closing popup** · b counter only · c popup with press | a |
| D23 | Leaving | **a popup, CONTINUE** · b self-closing | a |
| D24 | Free-games screen | **a unchanged** · b own background | a |
| D25 | Free games start | **a by themselves** · b SPIN each | a |
| D26 | Autoplay at trigger | **a stops** · b carries through · c pauses and resumes | a |
| D27 | Turbo | **a live** · b locked | a |
| D28 | Other controls | **a as while a round runs; home live** · b home disabled too | a |
| D29 | Disconnect or leaving | **a resume** · b server plays out · c lost | a |
| D30 | Idle timeout | **a unchanged; resume covers it** · b free games count as activity | a |
| D31 | FREE GAMES page | **a RULES page 2** · b a fourth tab | a |
| D32 | Scatter on PAYS | **a first column of page 1** · b last page · c not on PAYS | a |
| D33 | Game id | **a `viking-raid`** · b another | a |

**34. Two readings of your words, to confirm by signing** (GDD §2.1, rows 12 and 13):
- "free games" means a free game takes no bet, and a player who cannot afford another paid spin
  still plays every free game already won (GDD Q4);
- "SCATTER" means a scatter counts anywhere in the 15 visible cells, not along a line.

The product manager wrote both as decided because they are what the words mean. If either is not
what you meant, it becomes an open decision.

**35. The lobby entry for Viking Raid** (the project manager's open question 1, carried by the
product manager; none of the eight questions asks it). Today the catalog's **first** entry is
featured with its 380 × 560 hero, and every other game gets the shell's **placeholder** tile, because
no per-game tile art exists (`lobby.tile.placeholder`, ARCHITECTURE §6.1).
- a. Viking Raid goes first in the catalog and is featured with its hero; Synth Run drops to a
  placeholder tile. Costs: Synth Run loses its key art in the lobby. Gives: the new game is what
  players see first.
- **b. Synth Run stays featured; Viking Raid gets the placeholder tile. Its hero is drawn now (it is
  on the Q8 art list) and shown when you choose.** Costs: the new game looks unfinished in the
  lobby. Gives: no lobby change for gate 3.
- c. A per-game tile picture (`lobby.tile.<id>`, 348 × 270, the placeholder's size). Costs: a new
  art convention and a change to the lobby code, which is the lead's. Gives: both games show real
  art.
- **Recommendation: b for VR-3, with c (or a) decided later.**

**36. Sound.** The brief does not mention it, and the GDD leaves it out (§9). Confirm that Viking
Raid has no sound for now.

**With your letters, two answers need words:** D4 a, name the wild's subject; D5 a, confirm or change
the ranking (recommended: horned helmet, then axe, longship, raven).

## 5 · CONFLICTS AND GAPS FOR THE OWNER (found by the lead; NOT resolved)

| # | finding | where | why it matters |
|---|---|---|---|
| F1 | **Letters on symbols vs "no text in the art".** D6 a puts A K Q 10 9 carved on the low symbols. The GDD says Synth Run's text-free symbols were "Synth Run's style, not a platform rule". ART-BRIEF: Synth Run's style says "No symbol carries text"; "The symbols carry no names" is about name labels (`PIC1`); kit 3's "No text in the art" rule is written for the platform kit. | GDD D6 | Whether "no text in art" covers card ranks on a game's symbols is yours to rule. The GDD does not say it was checked. |
| F2 | **The splash's title in the picture.** Q8 asks for "the title VIKING RAID in the picture" on `game.splash`. ART-BRIEF asks this only of the lobby hero ("The title belongs IN the picture"); the splash entry says only that the placeholder has no text. | GDD Q8 §8.3 | Same question as F1, for the splash |
| F3 | **A wrong premise in D20.** "The frame fills the space between the bars exactly (96 + 626 = 722), so there is no empty strip". There IS a 30 px strip between the top bar (ends at 66) and the frame (starts at 96): `core/layout.ts` says the frame "sits 30px below the 66px top bar". Q8's `game.bg` text even mentions "the strip above the frame". | GDD D20, Q8 §8.3 | D20's options still stand (30 px is less than the old 44 px jackpot strip, which "has no room"), but the premise is false. Fix at Rework or after sign-off |
| F4 | **Animation frames have no home.** ART-BRIEF has no animation entry (the GDD says so, and proposes the row). And step 69's slot cover loads its list by family (`game.`, `symbol.`, the shell's): a new animation atlas must join that list, or the frames load after the reveal (load-before-show). | GDD Q8 §8.2 | for the lead at VR-3, not for gate 1 |
| F5 | **The recommendations need lead-owned client changes.** D31 a (RULES page count from the config), D32 a (a PAYS column for a symbol with no paytable row), D20 a (the plate's size and place in `core/layout.ts`) all touch `client/src/` (the lead's, A74-1). Each must come from the config: "any `if` in the kernel naming a game or a feature is a bug". | GDD Q7, D20 | known to the GDD; recorded so VR-3's ownership question (A74-1) is answered before it starts |
| F6 | **D16 b and c amend a decided point.** "Three scatter symbols give 8 more free games" is the owner's; at a cap, three scatters give none (D16 b), or only one retrigger ever counts (D16 c). The GDD presents it as your decision, correctly, but choosing b or c changes your own sentence. | GDD D16 | worth knowing before answering 16 |
| F7 | **Two readings written as DECIDED.** §2.1 rows 12–13 ("free means free"; "a scatter counts anywhere") are the product manager's readings, labelled DECIDED and flagged as question 34 for confirmation. | GDD §2.1 | not silent, but "DECIDED" should mean the owner's words; see P-1 |
| F8 | **A cross-reference that does not match** (found by the project manager in call 3): GDD §8.3 calls the lobby question "O1 in the handoff"; the note numbers it 35. | GDD Q8 §8.3 | cosmetic; Rework list |

Also noticed, **pre-existing and not the GDD's**: ARCHITECTURE §10.5 says "Six states, not forty",
while §10.1 says seven (the GDD uses seven, which is right).

**P8 holds:** every recommendation keeps one mechanic. The extras appear only as options not
recommended (D10 b, D14 b, D15 b–c, D24 b) or in §9's list of what was left out.

## 6 · WHAT THE ROLE FILES MISSED OR GOT WRONG — PROPOSED FIXES, NOT APPLIED

`.claude/**` is the lead's, and the owner decides. None of these was applied.

| # | role file | what happened | proposed fix (text to add) |
|---|---|---|---|
| P-1 | product-manager | It labelled its own **readings** of the owner's words DECIDED (F7) | Under "Your mission": "**DECIDED** is only for the owner's words or a platform rule, quoted. A reading of his words, however plain, is a confirmation for gate 1: put it in the gate-1 list with its consequence, not under DECIDED." |
| P-2 | product-manager | A platform fact cited wrongly (F3), and a cross-reference that did not match (F8) | Under the checklist, before the note: "Check every platform fact you cite (a size, a position, a rule) against the file it comes from, and give its path. Number your note's open questions to continue the GDD's D-numbers, and use the same number in both files." |
| P-3 | product-manager | It proposed letters on symbols without checking the no-text rules (F1) | Under "What you read": "`docs/ART-BRIEF.md`'s style notes and kit rules, including 'No text in the art'. If an option puts text in art, say so in its costs." |
| P-4 | project-manager | Call 1 read files with `cat` through Bash (9 Bash calls), which is harder to audit and asks more permissions | Under "What you never do": "Read files with Read, Glob and Grep. Use Bash only for `pnpm gate` and `git status`/`git log`." |
| P-5 | project-manager | The board says In Progress means "the owner has started that agent", yet the owner's call 1 asked for In Progress at commissioning | Under "The board's workflow": "**In Progress:** the ticket is commissioned and assigned; its agent is the next one the owner calls." |
| P-6 | both (and `docs/handoffs/TEMPLATE.md`) | A second note for the same ticket on the same day had no rule; the project manager invented `-lead-review` (it fits the pattern) | In the template's comment: "A second note for the same ticket on the same day takes a suffix naming the session: `<date>-<agent>-<ticket>-<what>.md`." |
| P-7 | product-manager | 178,528 tokens and 9 minutes for one document (23 reads, 15 greps) | Optional: "Read the sections the commission lists, not whole files, unless a check needs more." Cost against care is your call. |

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars, covers, ownership, eslint) | pass — ownership: 600 files, 6 owners, 60 patterns |
| `pnpm test` | pass — contracts 7, math-engine 58, platform 11, client 35, slot service 8 (119) |
| `pnpm math:validate` | pass |
| golden spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | yes · 0 |
| each agent commit: its own gate | PASS · PASS · PASS (§1) |
| this step's record: `pnpm gate lead` | PASS (2 paths: this document, `docs/decisions.md`) |
| no code, no maths number, no art | the four commits hold Markdown only |

## WHAT CHANGED

### New files

| file | written by | what it is |
|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | product-manager | **Viking Raid's Game Design Document.** Today it is the gate-1 draft: the owner's decisions quoted and D1–D33 open. Later it is VR-2's and VR-3's input, with your answers logged in its §13. |
| `docs/handoffs/2026-12-11-project-manager-VR-1.md` | project-manager | **The commission:** what the product manager reads and must deliver |
| `docs/handoffs/2026-12-11-product-manager-VR-1.md` | product-manager | **The GDD's handoff:** open questions 1–36 and proposed lead-file changes |
| `docs/handoffs/2026-12-11-project-manager-VR-1-lead-review.md` | project-manager | **The move to Lead Review** |
| `docs/steps/75-vr-1-gdd.md` | lead | this document |

### Changed files

| file | written by | what changed | why |
|---|---|---|---|
| `docs/board/BOARD.md` | project-manager (twice) | VR-1: Ready → In Progress → **Lead Review**, with the summary and the 36 decisions; SR-1: "does not wait for gate 1" | the ticket's life; the project manager has been the board's only writer since call 1 |
| `docs/decisions.md` | lead | the step's lines | rule 4 |

## WHAT TO RUN — AND TRY TO BREAK

1. **Read** `docs/gdd/viking-raid/GDD.md` (start at §11), then the VR-1 ticket on the board.
2. **Check the gate yourself, one agent commit at a time.** The gate always compares `<base>`
   with the commit you are standing on, so stand on the agent's commit first (the tree must be
   clean), and come back to `dev` after:
   ```powershell
   git switch --detach 4936249
   ```
   ```powershell
   pnpm gate product-manager 79b7978
   ```
   PASS (the GDD and its note). Then:
   ```powershell
   git switch --detach 6be5b3e
   ```
   ```powershell
   pnpm gate project-manager 4936249
   ```
   PASS. **Now break it:** still on `6be5b3e`, run `pnpm gate product-manager 79b7978`. It judges the
   product manager over the project manager's commit too, and FAILS on `docs/board/BOARD.md` and the
   Lead Review note. That is why each agent was committed on its own. Then:
   ```powershell
   git switch dev
   ```
   (All three were run in a throwaway worktree before this commit, with exactly these results. The
   gate has no `<head>` argument, so checking an old commit means standing on it; a debt, not
   fixed here.)
3. **Answer the gate-1 decisions** (§4) and the conflicts you want to rule on (§5), then write your
   sign-off line in VR-1, or send it back with notes. Then call the project manager to move it.
4. **Not started, on purpose:** SR-1 and VR-2. SR-1 needs the mathematician's and backend's role
   files first (P3 pair b).
