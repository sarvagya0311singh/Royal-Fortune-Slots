# Step 80 — The product manager applies the owner's 2026-12-13 answers

**What this step did.** The product manager wrote into `docs/gdd/viking-raid/GDD.md`, as **DECIDED
(owner, 2026-12-13)**, every QUESTIONS.md answer of 2026-12-13 that touches the GDD. It left Q8
open for the art stage. The project manager copied its two new questions into QUESTIONS.md and
linked the update on VR-1. **Nothing is committed.** No code, no maths number, no art.

**Start state, true:** on `dev`. Steps 76–79 were **committed by the owner as `d798cb1` "GDD
created"** (22 files; 3,590 insertions, 599 deletions), and `origin/dev` = `d798cb1`, so it was also
pushed. The tree was clean apart from the ignored `.codex/`, and `main` = `origin/main` = `337d3f5`.

## 1 · WHAT THE GDD NOW SAYS (the product manager's call)

The call, word for word: "Apply every QUESTIONS.md answer of 2026-12-13 that touches the GDD
(including Q1 …; Q10; Q11 …) into docs/gdd/viking-raid/GDD.md as DECIDED (owner, 2026-12-13). Leave
Q8 … open, for the art stage. Then your handoff note, with any new question." A context note gave
the date, and said where the answers are.

- **Q1:** the sprite sheets for both games come in a **later phase**, not with Viking Raid's art at
  gate 3. §8.2's table is kept as the list for that phase. How they are produced is still
  undecided, and the GDD says so.
- **Q6 = D42:** the FREE GAMES WIN running total **includes** the trigger spin's win. FEATURE
  COMPLETED's TOTAL WIN is the free games only. Written in: the running figure starts at the trigger
  spin's win, and the combined win after COLLECT equals the last running figure. (The product manager
  noted that his first answer and his "Further" read differently, and followed the decisions line
  "Q6 CONFIRMED".)
- **Q7 = D43** a · **Q9 = D45** a (the horns drawn blowing now, the sound later) · **Q10 = D46** a
  (the rune glow is dropped).
- **Q11 = D47**, with his "Further": a new table in D7.
  - Free games, and a spin that triggers them: all winning symbols together, no line by line, then
    START on a trigger.
  - Any other base-game spin: exactly as Synth Run today.
- **Q8 = D44:** left open for the art stage.
- Not in the GDD: Q2, Q3, Q5, Q12–Q15 (not the GDD's), and Q4 (the packets, which ARCHITECTURE §19
  owns).
- Supporting edits: §2.1 row 17; a "Decided on 2026-12-13" table in §11; "Still open" holds D44,
  D48 and D49; the header, "How to read" (D42–D47 mapped to Q6–Q11) and the §13 log.

**New questions:**
- **D48:** is the scatter's trigger animation made now or later? Q9 says "now", but Q1 puts the
  sheets "in the later phase".
- **D49:** when the sheets arrive, do a line's symbols also animate during the base game's line by
  line display?

The project manager copied both into QUESTIONS.md (§2).

**Also flagged for the lead** (not an owner question in its note): Q4's "Further" says the user-state
packet is for "entering from the lobby into the slot", while D39 sends every way back (a reload, a
new login, a reconnect) straight into the free games. The lead adds this to QUESTIONS.md (§3).

**Proposed lead-file changes (not applied in this step):**
- ART-BRIEF: the animation row moves to the later phase, plus a scatter-animation row if D48 is a.
- ARCHITECTURE §19.6: two lines (the running total including the trigger win, and the trigger
  spin's presentation).
- An optional decisions line.

All three wait for §19's revision (QUESTIONS.md Q4's answer) and D48.

## 2 · THE BOARD (the project manager's call)

The call, word for word: "Copy any new question into QUESTIONS.md, and note the GDD update on VR-1's
links. Then your handoff note." A context note gave the date, the new note's path, said VR-1 stays
in Done, and gave the product manager's snapshot result to record.

- QUESTIONS.md: **Q16** (D48) and **Q17** (D49), both Open. Q8 was not copied twice.
- VR-1 (still **Done**): the GDD update and its gate result recorded beside the earlier ones, its
  open questions listed (Q8, Q16, Q17), and two Handoffs links added.
- It did **not** move VR-1, although the product manager's note said "Ready for: Lead Review". It
  followed the lead's instruction instead and said so.
- Two stale board lines were left for its next board session: VR-2's third blocker ("VR-1 not yet
  signed off"), and SR-1's status.

## 3 · THE LEAD

- **Q18** added to QUESTIONS.md: the Q4-against-D39 conflict both agents flagged, with options and
  a recommendation.

## 4 · THE CALLS, THEIR GATE RESULTS AND USAGE

| call | snapshot check = gate result | usage |
|---|---|---|
| product-manager (the answers) | **PASS**: `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-13-product-manager-VR-1.md`, both its own | **112,191 tokens · 53 tool calls · 317 s**: Read 9, Grep 8, Glob 1, Edit 34, Write 1; no shell |
| project-manager (the board) | **PASS**: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-13-project-manager-VR-1.md`, all its own | **40,880 tokens · 14 tool calls · 73 s**: Read 4, Edit 7, Write 1, Glob 1, Bash 1 (`pnpm gate` only) |

No number was added to the GDD: a scan of its added lines for `%`, a multiplier, "RTP", "ceiling" and
"weight" found nothing.

## 5 · CHECKS

Run once for steps 80 and 81 together, at the end of the run: all green (see `docs/steps/81-sr-1-rtp-simulator.md`
§ 6 · CHECKS).

## WHAT CHANGED

| file | new / changed | by | what, and why |
|---|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | changed | product-manager | the 2026-12-13 answers as DECIDED (§1). *Otherwise:* VR-2 and VR-3 would read the questions instead of the answers |
| `docs/handoffs/2026-12-13-product-manager-VR-1.md` | new | product-manager | **its note for this session**: today, what changed and D48 and D49; later, the record of the session |
| `docs/board/QUESTIONS.md` | changed | project-manager, then the lead | Q16 and Q17 (project manager); Q18 (lead) |
| `docs/board/BOARD.md` | changed | project-manager | VR-1's update, gate result, open questions and links |
| `docs/handoffs/2026-12-13-project-manager-VR-1.md` | new | project-manager | **its note for this session**: the copy and the board update |
| `docs/decisions.md` | changed | lead | the step-80 lines |
| `docs/steps/80-gdd-answers-applied.md` | new | lead | this record |

## WHAT TO RUN — AND TRY TO BREAK

1. Open `docs/gdd/viking-raid/GDD.md` §11 "Decided on 2026-12-13" and check every row against your
   words in `docs/board/QUESTIONS.md`.
2. Search the GDD for "CONTINUE": it should appear only as history, never as the live button.
3. Check that Q8 is still open in both files: GDD §11 "Still open" and QUESTIONS.md.
