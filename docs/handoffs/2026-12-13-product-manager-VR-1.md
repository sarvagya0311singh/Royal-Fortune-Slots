# Handoff — VR-1 · product-manager · 2026-12-13

**Ticket:** VR-1 · Viking Raid's Game Design Document (the owner's answers of 2026-12-13 written in)
**Agent:** product-manager
**Ready for:** Lead Review. The project manager moves the ticket; I have not touched the board.

## What was done

- I read `docs/board/QUESTIONS.md` (the owner's answers of 2026-12-13, rows Q1–Q15) and the lead's
  2026-12-13 lines in `docs/decisions.md`, and wrote every answer that touches the GDD into
  `docs/gdd/viking-raid/GDD.md` as **DECIDED (owner, 2026-12-13)**, quoting his words verbatim, his
  spelling kept:
  - **QUESTIONS.md Q1**, "both game sprite symbol to be done in the later phase.": both games'
    symbol sprite sheets come in a later phase, not with Viking Raid's art at gate 3. §1.1, §2.1
    rows 6 and 15, D7, §8.2 (the table kept as the list for that phase), §9, §11. How they are
    produced is still undecided; the GDD says so and does not answer it.
  - **D42 = Q6**, "no it include the the trigger spins win." and, further, "what you have written is
    correct and we will have the same.": the FREE GAMES WIN running total INCLUDES the trigger
    spin's win; the FEATURE COMPLETED popup's TOTAL WIN stays the free games' only. I applied it as
    the lead recorded it (`docs/decisions.md`, "Q6 CONFIRMED": "knowingly, so the last running figure
    is larger than the popup's total"). Q5 sequence steps 6 and 8, D21, D37 (its table and a new D42
    paragraph). I wrote the two arithmetic consequences: the running figure starts at the trigger
    spin's win, and the combined win after COLLECT equals the last running figure.
  - **D43 = Q7**, "a yes as if the player never left." (D37).
  - **D45 = Q9**, "a": the horns drawn blowing now, heard later; question 36 stands (D41, D7, the Q5
    sequence step 3, §8.2, §9).
  - **D46 = Q10**, "a": the brief's "the runes glow" is dropped (§1.1, §2.1 row 6, D41, §9).
  - **D47 = Q11**, with his "Further": free games and a trigger spin show Stage A only (every winning
    symbol together, no line by line), then on a trigger the START popup; a base-game spin otherwise
    behaves as Synth Run's. New §2.1 row 17, a table in D7, the Q5 sequence step 2, D18, D25.
- **D44 = Q8 stays open** for the art stage, as you asked (D40, §11 "Still open"), with his "no
  recommendation" noted.
- §11 gains a "Decided on 2026-12-13" table; "Still open" now holds D44, D48 and D49. The header,
  "How to read" (a new label, the D-to-QUESTIONS.md mapping, and "three sets of Q numbers") and §13's
  log are updated.
- **Not written into the GDD, deliberately:** Q2, Q3, Q5, Q12–Q15 (platform, storage, process and
  simulation: none is the GDD's). Q4 is about the packets and where the state is fetched, which is
  ARCHITECTURE §19's, not the GDD's; one point about it is for the lead (below, "What the next agent
  needs"). No maths number, no choice of horns behind or over, no design of where the state lives.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | changed | **What changed:** the owner's 2026-12-13 answers (QUESTIONS.md Q1, Q6, Q7, Q9, Q10, Q11 = D42, D43, D45, D46, D47) written in as DECIDED (owner, 2026-12-13), quoted, in the header, "How to read", §1.1, §2.1 (rows 6, 15, new 17), D7, D18, D21, D25, D40, D41, the Q5 sequence, D37, §8.2, §9, §11 and §13. D44 kept open. New open points D48 and D49 named where they arise and in §11. **Why:** the owner answered the GDD's open points on 2026-12-13 and the lead asked for them to be applied. **What would have broken otherwise:** VR-2's service and VR-3's screens would have kept the running total without the trigger spin's win (the opposite of his answer), planned ten line-win sprite sheets at gate 3 (he moved them to a later phase), looped Stage B on a trigger spin, and kept treating the rune glow and "the horns sound" as open. |
| `docs/handoffs/2026-12-13-product-manager-VR-1.md` | new | **What it is:** this note. **Today:** it tells the owner what this session changed in the GDD and sets out D48 and D49 with options. **Later:** the record of this session, beside the 2026-12-12 notes. **Why its own file:** every session ends with a note (T5); this is the first product-manager note dated 2026-12-13, so it needs no suffix (TEMPLATE.md). |

No other file was changed. Both paths are under `docs/gdd/` or are this agent's own handoff note.

**Facts cited, checked against their files:** Stage A, Stage B "looping forever until the player
presses spin", and "In autoplay there is no Stage B" (`ARCHITECTURE.md` §11.2, lines 1417–1432);
`overlay.winFrame` "drawn over a winning cell during the win presentation", 178 × 180
(`docs/ART-BRIEF.md`, lines 161 and 316); the owner's answers and the lead's readings of Q1, Q4,
Q6 and Q11 (`docs/board/QUESTIONS.md` rows Q1–Q11; `docs/decisions.md`, 2026-12-13 lines);
`ARCHITECTURE.md` §10.5 already carries the note that the popups are not spin states (line 1381), so
my 2026-12-12 proposal 2 is not repeated.

## The gate

not run (no shell): the lead session's snapshot check is the gate result

## Open questions for the owner

Numbered to continue the GDD's numbers; the same numbers are in GDD §11, "Still open". D44 (your
QUESTIONS.md Q8, the horns behind or over the shield) stays open for the art stage and is not
repeated here.

**D48. The scatter's trigger animation: now, or in the later phase?** (GDD D7, D41, §8.2.) Your Q9
answer "a" says the horns are "drawn blowing now", heard later. Your Q1 answer puts "both game
sprite symbol" in "the later phase". The scatter's trigger animation is not a line-win animation, so
each answer fits one reading.
- **a. The scatter's trigger animation now; every line-win animation later.** Viking Raid's first
  build has one animation: the scatters' horns blowing with an ember glow on a trigger and a
  retrigger. The raven's flap and the axe's sparks (both line-win animations) come with the sprite
  sheets in the later phase. Costs: one animation to make now, at the art stage, though how
  animations are produced is not decided yet; the brief's raven and axe wait. Gives: Q9's "now" and
  Q1's "later" each kept in their own words; the trigger moment is not still.
- b. Nothing animates now; the scatter's animation also waits for the later phase. Until then the
  trigger is the line wins, then the START popup. Costs: undoes Q9's "now"; the trigger moment is
  still. Gives: one production job, in one phase, for every animation in both games.
- c. The three animations named at gate 1 now (the raven, the axe, the scatter); the rest later.
  Costs: undoes Q1 for two symbols; three animations to make now. Gives: the brief's named
  animations from the first build.
- **Recommendation: a.** Owner decides at sign-off.

**D49. When the sprite sheets arrive: do each line's symbols also animate in the base game's Stage
B?** (GDD D7, §8.2.) **No answer needed now; it is for the later phase.** Your Q11 answer settles
which stages are shown: Stage A only in free games and on a trigger spin; a base-game spin otherwise
as Synth Run (Stage A, then Stage B one line at a time). It does not say whether the symbols animate
in Stage B, and Synth Run has no symbol animation today to copy.
- **a. In every stage that is shown:** all winning symbols animate in Stage A; in the base game's
  Stage B each line's symbols animate in turn. Costs: the most animation on screen in Stage A.
  Gives: "a winning payline is shown with its symbols animating" (your 2026-12-12 words) in both
  stages.
- b. Stage A only: Stage B's line cycle stays still. Costs: the line-by-line view never animates.
  Gives: one animation moment per spin, the same in every case.
- **Recommendation: a.** Owner decides in the later phase, with the sprite sheets.

## What the next agent needs

- **Next:** the project manager moves VR-1 to **Lead Review** and copies D48 and D49 into
  `docs/board/QUESTIONS.md`. D48 is for sign-off; D49 and D44 wait for the later phase and the art
  stage.
- **The lead (ARCHITECTURE §19, when it is revised for Q4):** your Q4 "Further" says the user-state
  packet is "for when the user is entering from the lobby into the slot", while D39 (confirmed
  2026-12-12) says every way back, "the lobby, a reload, a new login, a reconnect", goes straight into
  the remaining free games with no popup. The GDD keeps D39 as the owner's word. Whether a reload and
  a reconnect reach the pending free games through that packet or another route is §19's design, not
  mine; if the two answers cannot both hold, it is a question for the owner.
- **Viking Raid's service (VR-2 and its backend):** the running total it reports during the free
  games includes the trigger spin's win (D42); the popup's TOTAL WIN is the free games' only; the
  trigger spin's win is kept with the feature until COLLECT, across a return (D43).
- **The frontend (VR-3):** D7's new table (Stage A only on a trigger spin and in free games; Stage B
  only on a base-game spin with no trigger, outside autoplay); no line-win sprite sheets at gate 3
  (QUESTIONS.md Q1); the scatter's trigger animation depends on D48; the label FREE GAMES WIN is
  suggested copy, now for a figure that includes the trigger spin's win (D42), and its final words
  are the frontend's at gate 3.
- **The mathematician:** nothing new for gate 2.

## Proposed changes to lead-owned files

The owner decides each.

1. **`docs/ART-BRIEF.md`:** this replaces proposal 1 of my 2026-12-12 note. The "Viking Raid"
   section (once the GDD is signed) needs no animation row for gate 3. The animation row I proposed
   moves to the later phase, reading:
   `| symbol animation sprite sheets (every slot, the owner 2026-12-12; a later phase for both games, the owner 2026-12-13, QUESTIONS.md Q1) | 180 × 180 per frame | 360 × 360 per frame | a separate animation atlas (design brief §2); production, frame counts and layout decided in that phase |`
   If D48 is answered a, one row for gate 3: the scatter's trigger animation, 180 × 180 / 360 × 360
   per frame, its production settled with the art. **Why:** ART-BRIEF owns every asset's size, and
   the owner moved the sheets out of gate 3.
2. **`ARCHITECTURE.md` §19.6** (Viking Raid's client code), the win-box bullet: add "the running
   total includes the trigger spin's win (D42, the owner 2026-12-13); the FEATURE COMPLETED popup's
   total is the free games' only", and one bullet: "on a trigger spin, Stage A only, no Stage B, then
   the START popup; in free games, Stage A only (D47, the owner 2026-12-13); a base-game spin
   otherwise as §11.2". **Why:** §11.2 loops Stage B after every non-autoplay win, and a trigger spin
   that is not in autoplay would otherwise loop it instead of moving on to the START popup.
3. **`docs/decisions.md`:** the lead's 2026-12-13 lines already record every answer applied here. If
   wanted, one line: "2026-12-13 · VR-1 · GDD updated with the owner's 2026-12-13 answers (Q1, and
   D42/D43/D45/D46/D47 = Q6/Q7/Q9/Q10/Q11); D44 = Q8 open for the art stage; new D48 (the scatter's
   trigger animation now or later) and D49 (Stage B animation, later phase)." **Why:** CLAUDE.md
   rule 4.
