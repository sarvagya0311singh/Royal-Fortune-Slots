# Handoff — VR-1 · product-manager · 2026-12-12 (the owner's later answers)

**Ticket:** VR-1 · Viking Raid's Game Design Document (the owner's answers of 2026-12-12 written in)
**Agent:** product-manager
**Ready for:** Lead Review. The project manager moves the ticket; I have not touched the board.

This is my second note for VR-1 today, so it carries a suffix (TEMPLATE.md). The first,
`docs/handoffs/2026-12-12-product-manager-VR-1.md`, recorded the gate-1 rework and is unchanged.

## What was done

- I wrote the owner's answers of 2026-12-12 into `docs/gdd/viking-raid/GDD.md` as **DECIDED
  (owner, 2026-12-12)**, quoting his words:
  - **D37 and THE TOTALS.** A FEATURE COMPLETED popup with the free games' TOTAL WIN and a COLLECT
    button, replacing D23's CONTINUE. The popup's total is the free games' only. After COLLECT the
    win box shows the combined win (the trigger spin's win plus the free games' total). The total
    carries over a return. D37 gets a table of what the win box and the popup show at each moment;
    D23 is marked CHANGED, with the gate-1 answer kept; CONTINUE becomes COLLECT in D26, D28, D29
    and the Q5 sequence (steps 8 and 9).
  - **D38 a** (the counter drops as each free game starts). **D39 confirmed** (every way back goes
    straight into the free games, no popup).
  - **D40**: the scatter is a red shield with two war horns crossed behind or over it. **D41**: its
    own trigger animation (the horns sound, an ember glow). The first rework's three directions and
    three options are kept as one line each.
  - **Animated symbols for every slot.** D7 is marked CHANGED: every symbol gets an animation sprite
    sheet. §8.2 is rewritten as eleven sheets, with how they are produced left to the owner's
    QUESTIONS.md Q1 (not answered).
  - **No warning on DELETE ACCOUNT** (§2.1 row 16, D29, §9).
  - **Step 77's Q3** (bet controls locked; the server ignores a different bet, only as a safety net:
    D13, D20, D28), **Q5** (no safety ceiling, ever; §12 gains the expected and rare worst-case
    feature-length reports; D16, §9) and **Q6** (the popups are ordinary popups on the shared dark
    cover, not spin-machine states: §2.2, §8.5). The GDD now says "step-77 Q3/Q5/Q6", so they are
    never confused with its own Q1–Q8 headings.
- **Free games are Viking Raid's own feature.** His principle is §2.1 row 14, quoted, and is stated in
  the file header, §2.2, D29, D31, §9 and §10. Two lines that treated free games as the platform's
  are gone: §2.2's "Viking Raid's free games will be the first real feature", and §2.2's spin-machine
  line pointing at `FREE_SPINS_INTRO` and `FREE_SPINS_OUTRO` as future states. §10 now points at
  ARCHITECTURE.md §19 (revised in step 78) for where the state lives, and designs nothing.
- **No ceiling is an open item.** The GDD's "Still open" table opens with that sentence.
- The new points the answers opened, **D42 to D47**, are below with options and recommendations.
  The GDD names each where it arises and lists them in §11's "Still open" table (one line each,
  no options), pointing here.
- **Deliberately not done:** no maths number (the rare worst case's "how rare" is written
  "mathematician, gate 2"); no answer to QUESTIONS.md Q1 (how sprite sheets are produced); no frame
  counts; no design of where the state lives; no choice between horns behind or over the shield;
  no board change; no lead-owned file touched.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | changed | **What changed:** the owner's 2026-12-12 answers written in as DECIDED, quoted (header, "How to read", §1.1, §2.1 rows 6, 7, 14–16, §2.2, D3, D7, the symbol table, D13, D16, the Q5 sequence, D20, D23, D26, D28, D29, D37, D38, D39, D40, D41, D31, §8.1, §8.2, §8.5, §9, §10, §11, §12, §13). His principle that free games are Viking Raid's own replaces the two §2.2 lines that framed them as a platform feature. D42–D47 named where they arise. **Why:** the owner answered D37–D41 and step 77's questions and sent VR-1 back with these instructions. **What would have broken otherwise:** VR-2 and VR-3 would have read D37–D41 as still open, built a CONTINUE popup instead of FEATURE COMPLETED / COLLECT, shown the wrong figure in the win box after the feature, drawn a scatter from three superseded directions, animated only two symbols, and read free games as a platform capability that Synth Run could share. |
| `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md` | new | **What it is:** this note. **Today:** it tells the owner what this session changed in the GDD and sets out D42–D47 with options. **Later:** the record of this session, beside the morning's rework note. **Why its own file:** every session ends with a note (T5); a second note for the same ticket on the same day takes a suffix (TEMPLATE.md), so the morning's note stays as it was. |

No other file was changed. The two paths are under `docs/gdd/` or are this agent's own handoff note.

**Platform facts cited, checked against their files:** `modal.plate` 560 × 400 and
`ui.button.small.primary` 200 × 64 (`docs/ART-BRIEF.md`, lines 191 and 193); symbols 180 × 180, @2x
360 × 360 (`docs/ART-BRIEF.md`, "Symbols"); Stage A, Stage B, and "Autoplay plays Stage A only"
(`ARCHITECTURE.md` §11.2 and its summary); `FREE_SPINS_INTRO` / `FREE_SPINS_OUTRO` as "Real future
states" (`ARCHITECTURE.md` §10.5); step 77's questions answered as Q1–Q10 on 2026-12-12
(`ARCHITECTURE.md` §19.10); the opaque per-game state and Viking Raid's own client code
(`ARCHITECTURE.md` §19 and §19.6).

## The gate

not run (no shell): the owner runs `pnpm gate product-manager`

## Open questions for the owner

Numbered to continue the GDD's numbers; the same numbers are in GDD §11, "Still open". None of them
is a ceiling or cap on free games: you ruled that out (step-77 Q5).

**D42. Confirm: the FREE GAMES WIN running total leaves out the trigger spin's win** (GDD D37, Q5
step 6). You said the FEATURE COMPLETED popup shows the free games' total only. You did not say
whether the running total in the win box during the free games also leaves the trigger win out.
- **a. Free games only.** Costs: the trigger spin's win is off the screen from the first free game
  until COLLECT. Gives: the last running figure is exactly the popup's TOTAL WIN, so the two never
  disagree.
- b. The trigger spin's win included. Costs: the running figure just before the popup is larger than
  the popup's TOTAL WIN, which looks like money went missing. Gives: the player sees the whole
  win so far throughout.
- **Recommendation: a.** Owner decides at sign-off.

**D43. Confirm: after a return, the combined win after COLLECT still adds the trigger spin's win**
(GDD D37). You said the total carries over "as if the player never left". I read that as: a player
who triggered, left and came back still sees, after COLLECT, the trigger spin's win plus the free
games' total. That is a reading, so it is not written as decided.
- **a. Yes, the same as if he never left.** Costs: the trigger spin's win must be kept with the
  feature until COLLECT, even across a year's absence (where it is kept is ARCHITECTURE §19's, not
  the GDD's). Gives: one rule for the screen, whatever happened in between.
- b. After a return the win box shows the free games' total only. Costs: two rules for one screen;
  the same feature ends with a different figure depending on whether he left. Gives: nothing from
  before the return needs to be kept except what the popup already shows.
- **Recommendation: a.** Owner confirms at sign-off.

**D44. The war horns behind the shield, or over it** (GDD D40). Your words, "crossed behind or over
it", allow both.
- a. Behind: the shield's face stays clear, and the horns frame it. Costs: the horns show only at the
  edges, so less of the "horn" reads.
- b. Over: the horns are in front, crossed on the shield's face. Costs: they cover the shield's
  painted face.
- **No recommendation**: like D40, it is your choice with the art in front of you, at the art stage.

**D45. "The horns sound" while there is no sound yet** (GDD D41, §9). Your D41 answer says "the
horns sound"; your answer to question 36 is "no sound now; sound comes later for BOTH games".
- **a. Shown now, heard later.** The animation shows the horns blowing (with the ember glow) now;
  the horn's actual sound arrives when sound comes to both games. Costs: none now; the animation is
  drawn so a sound can be laid on it later. Gives: question 36 stands, and the trigger looks like
  your description today.
- b. A horn sound now, for this one moment. Costs: it reverses question 36 for one effect, and
  Viking Raid would need sound loading and a mute setting before Synth Run has either. Gives: the
  moment is heard from day one.
- c. Only the ember glow now; the horns' part waits for sound. Costs: the trigger is less than you
  described until sound arrives. Gives: the smallest art job now.
- **Recommendation: a.** Owner decides at sign-off.

**D46. Confirm: the brief's "the runes glow" is gone from the game** (GDD §1.1, D41). At gate 1 you
said the rune glow "belongs to the scatter's design or is dropped". Your D41 answer names an ember
glow and no runes, so I read it as dropped. That is a reading, so it is not written as decided.
- **a. Dropped.** Costs: one of the brief's three named animations does not appear. Gives: the art
  follows your D41 words exactly.
- b. Kept on the shield: runes carved on its rim glow with the embers. Costs: one more element on a
  symbol that already combines two objects. Gives: the brief's animation survives.
- **Recommendation: a**, because it is closest to your D41 words. Owner confirms at sign-off.

**D47. In which win stage the symbols animate** (GDD D7, §8.2). You said "a winning payline is shown
with its symbols animating". Today a win plays Stage A (every winning cell at once) and then Stage B
(one line at a time, looping); free games and autoplay play Stage A only (ARCHITECTURE §11.2).
- **a. Both stages.** In Stage A every winning symbol animates; in Stage B each line's symbols
  animate in turn. Costs: the most animation playing at once in Stage A. Gives: every win animates,
  free-game and autoplay wins included.
- b. Stage B only, the line on show. Costs: free-game and autoplay wins, which have no Stage B, never
  animate, so the feature shows no symbol animation at all. Gives: the closest reading of "a winning
  payline is shown".
- c. Stage A only. Costs: Stage B's line-by-line cycle stays still. Gives: one animation moment per
  spin.
- **Recommendation: a.** Owner decides at sign-off.

## What the next agent needs

- **Next:** the project manager moves VR-1 to **Lead Review**. The owner answers D42, D43, D45, D46
  and D47 with his sign-off line; D44 waits for the art stage.
- **The mathematician (VR-2)** reads GDD Q1 to Q4 and §12. New since the morning: no safety
  ceiling, ever (step-77 Q5); the scatter frequency keeps free games balanced inside "93% to 94%";
  gate 2 reports the expected and the rare worst-case feature length.
- **The backend (Viking Raid's slot service)** reads D37 and D29: the free games' total, the
  combined win after COLLECT, the totals carried over a return (D43 pending), pending free games
  never expiring, no warning on DELETE ACCOUNT. Where it is all kept is ARCHITECTURE §19.
- **The frontend (VR-3)** reads Q5 to Q8: the FEATURE COMPLETED / TOTAL WIN / COLLECT popup as an
  ordinary popup on the shared cover (step-77 Q6); the bet controls locked; the counter dropping as
  each game starts; the combined win after COLLECT; eleven sprite sheets (§8.2), whose production
  waits for the owner's QUESTIONS.md Q1; the win stage is D47.

## Proposed changes to lead-owned files

The owner decides each.

1. **`docs/ART-BRIEF.md`:** this replaces my morning note's proposal 1. A "Viking Raid" section
   copying GDD Q8 once signed, with the scatter row reading "a red shield with two war horns crossed
   behind or over it (D40; which of the two is D44)", and one animation row, exactly:
   `| symbol animation sprite sheets (every slot, the owner 2026-12-12; Viking Raid: one per symbol, eleven, the scatter's being its trigger animation) | 180 × 180 per frame | 360 × 360 per frame | a separate animation atlas (design brief §2) so the base atlas loads first; how the sheets are produced, their frame counts and layout: QUESTIONS.md Q1 |`
   **Why:** ART-BRIEF owns every asset's exact size, and today it has no animation entry; the owner's
   new requirement makes sheets part of every slot.
2. **`ARCHITECTURE.md` §10.5:** its lines "**Real future states:** `FREE_SPINS_INTRO`,
   `FREE_SPINS_OUTRO`, `BONUS_PICK`." and "**Free spins reuses the same states.** Only context
   changes: `{ mode: 'base'|'free', spinsLeft: 0, multiplier: 1 }`." now disagree with step-77 Q6
   ("ordinary popups on the shared dark cover, not spin-FSM states") and with the owner's principle
   (free games are Viking Raid's own; the kernel holds no `spinsLeft`). Proposed text: "**Real future
   states:** `BONUS_PICK`. **Free games are not spin states** (the owner, 2026-12-12, step-77 Q6):
   Viking Raid's popups are ordinary popups on the shared cover, and its free-games state is the
   game's own (§19)." **Why:** the next reader of §10.5 would otherwise build free-spin states and a
   kernel `spinsLeft` that §19 and the owner rule out. §9.7's sentence "one is a game-owned feature
   such as §10.5's `BONUS_PICK` or free spins" may need the same check.
3. **`docs/decisions.md`:** if the lead has not already recorded them, one line, for example:
   "2026-12-12 · VR-1 · GDD updated with the owner's answers: D37 FEATURE COMPLETED / TOTAL WIN /
   COLLECT (replaces CONTINUE), the totals (popup = free games only; win box after COLLECT = trigger
   win + free games' total); D38 a; D39 confirmed; D40 a red shield with two crossed war horns; D41
   the scatter's own trigger animation; sprite sheets for every symbol; no DELETE ACCOUNT warning;
   step-77 Q3, Q5, Q6 in the GDD. Open: D42–D47." **Why:** CLAUDE.md rule 4.
4. **`docs/phase-2/viking-raid-brief.md`:** no change to the owner's words. My morning note's
   proposal 3 (one line under the brief naming the changed sentences) can now also name: "the
   scatter is a red shield with two crossed war horns; every symbol animates on a win (2026-12-12).
   See GDD §1.1." **Why:** so a reader of the brief alone is not misled.
