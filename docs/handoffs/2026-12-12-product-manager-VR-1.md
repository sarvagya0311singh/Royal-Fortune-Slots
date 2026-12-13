# Handoff — VR-1 · product-manager · 2026-12-12

**Ticket:** VR-1 · Viking Raid's Game Design Document (Rework after gate 1)
**Agent:** product-manager
**Ready for:** Lead Review. The project manager moves the ticket; I have not touched the board.

## What was done

- I wrote the owner's gate-1 answers (2026-12-12) into `docs/gdd/viking-raid/GDD.md`. Every
  decision D1 to D33, and questions 34 to 36, now reads **DECIDED (owner, gate 1, 2026-12-12)**,
  quoting his words. Each keeps one line, "Not chosen: …", naming the options he did not choose.
- **His two changes to his own brief are stated plainly, both sentences quoted** (GDD §1.1, D3, Q4):
  the brief's "a rune stone" against "THE RUNE STONE IS DROPPED" (the scatter is a new, stylish
  symbol); and the brief's "three scatter symbols give 8 more free games" against "3 or more
  scatters DURING free games give 5 MORE free games, not 8". The knock-on to the brief's "the runes
  glow" is stated too, and listed for the art stage (D41) as he asked, not decided.
- **F3 fixed.** The false sentence "there is no empty strip" is gone. GDD §2.2, D20, §8.3 and §8.4
  now say there is a 30-pixel strip between the top bar (ends at y 66) and the frame (starts at
  y 96), quoting `client/src/core/layout.ts` ("sits 30px below the 66px top bar"), with the frame's
  36-pixel top border below it and the symbols from y 132. The counter sits in that space, never
  over a symbol; its exact size and position stay the frontend's at gate 3.
- **F8 fixed.** The lobby question is **35** in both files (GDD §8.3 and its own "35" section), and
  the GDD says the first draft called it "O1". New points continue the numbers: **D37 to D41**, the
  same numbers here and in the GDD.
- **§11 is now "Decided at gate 1"**: one table of every answer, then a short "Still open after
  gate 1" table (D37 to D41).
- D16 a (no cap) is in §12 for the mathematician in the owner's words: prove the expected number of
  free games per trigger is finite at gate 2 and report it; the owner revisits D16 if it shows a
  problem. I also corrected my first draft's claim that §9.3 "would have no bound to check": §9.3
  bounds one spin, and each free game is one spin, so it still holds; only a whole feature has no
  fixed maximum.
- D29 and §10 say only "kept on the server; designed in step 77" about the state, as instructed,
  plus what the player sees.
- **Deliberately not done:** no maths number; no stand-in mapping (VR-3's); no choice of scatter
  design or trigger animation (the owner's, at the art stage); no pixel size for the counter plate;
  no board change; no lead-owned file touched.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | changed | **What changed:** rewritten from the gate-1 draft into the gate-1 answers. Every D1 to D33 is DECIDED with the owner's words and a "Not chosen" line; §1.1 and §2.1 state his two changes to his brief, both quoted; F3 is corrected in §2.2, D20, §8.3 and §8.4; F8 in §8.3 and the "35" section; §8.0 adds the stand-in art ruling; §9 adds sound (36); §10 says "kept on the server; designed in step 77"; §11 is the "Decided at gate 1" table plus the still-open list; §12 drops what gate 1 removed and adds the D16 proof; §13 logs the rework. New sections D37 to D41. **Why:** the owner answered gate 1 and sent VR-1 to Rework with these instructions. **What would have broken otherwise:** VR-2 and VR-3 would read options instead of answers, and would build on two wrong facts: a rune-stone scatter with an 8-game retrigger, and a counter with "no empty strip" to sit in. |
| `docs/handoffs/2026-12-12-product-manager-VR-1.md` | new | **What it is:** this note. **Today:** it tells the owner what the Rework changed and what is still his to decide. **Later:** the record of this session, beside the 2026-12-11 note. **Why its own file:** every agent session ends with a note (T5), and this agent's notes are its own path (A74-2). It is a new day, so no suffix is needed. |

No other file was changed. Both paths are under `docs/gdd/` or are this agent's own handoff note.

## The gate

not run (no shell): the owner runs `pnpm gate product-manager`

## Open questions for the owner

Numbered to continue the GDD's numbers; the same numbers are in GDD §11, "Still open after gate 1".

**D37. The win box and the end total after a return** (GDD D37). Each game is already in the
balance (D21); this is only what the screen shows.
- **a. The feature's total carries over**: the win box shows the total so far and the end popup's
  YOU WON is the whole feature's total, as if he never left. Costs: the server keeps the running
  total with the games remaining (the brief already names both as the state; step 77's scope).
  Gives: one feature, one total.
- b. The total restarts at 0 on a return. Costs: the end popup understates the feature. Gives: the
  server keeps only the games remaining.
- **Recommendation: a.** Owner decides.

**D38. When the counter drops by one** (GDD D38).
- **a. As each free game starts** (after a trigger of 8 it reads 8, then 7 as the first spin
  starts; 0 during the last game). Gives: "remaining" means games not yet started.
- b. As each free game ends (it reads 1 during the last game). Gives: never 0 while a game plays.
- **Recommendation: a**, because it matches your word "REMAINING". Owner decides.

**D39. "Returns" covers RECONNECT and a reload too** (GDD D39). Your words describe going back to
the lobby and returning. I read them as covering every way back (the lobby, a reload, a new login,
the RECONNECT overlay): no popup, the remaining free games start by themselves. This is my reading,
so it is not written as decided. Please confirm by signing, or say which cases differ.

**D40. The scatter's design** (GDD D40): three Norse directions (a war horn, a signal fire, a raid
shield), each with what it costs and gives. **No recommendation**: you said the choice is yours, at
the art stage.

**D41. The trigger animation, which was "the runes glow"** (GDD D41): a runes on the scatter glow,
b an animation of the scatter's own, c dropped. **Not decided or recommended**, as you asked; it
depends on D40.

## What the next agent needs

- **Next:** the project manager moves VR-1 to **Lead Review**. The owner answers D37 to D39 with his
  sign-off line (D40 and D41 wait for the art stage).
- **The mathematician (VR-2)** reads GDD Q1 to Q4 and §12. Rely on: eleven symbols (four pictures,
  five wooden ranks, the wild Thor's hammer, a non-paying scatter); the scatter on all five reels,
  at most one visible per reel, counted anywhere, never replaced by the wild; 3 or more in the base
  game give 8, 3 or more during free games give 5 more, no cap; the base reel set, no multiplier,
  the trigger's bet, Synth Run's ladder. The D16 proof is the owner's explicit request.
- **The backend / architect (step 77)** designs where and how the state is kept. The GDD's D29 and
  D37 say what the player must see: pending free games play first, never expire, belong to one slot,
  are lost with a deleted account, and (if D37 a) carry the running total.
- **The frontend (VR-3)** reads Q5 to Q8: the stand-in mapping is VR-3's (§8.0); the counter
  plate's size and position (D20, §8.4) are its proposal; whether the RULES section fits on one page
  (D31) is its check. PAYS is unchanged in shape from Synth Run's (D32 c), so no PAYS change is
  needed; the RULES section must come from the game's data.

## Proposed changes to lead-owned files

The owner decides each.

1. **`docs/ART-BRIEF.md`:** a "Viking Raid" section copying GDD Q8 once signed (the eleven symbols at
   180 × 180 / 360 × 360 with the scatter's subject left to the art stage, `game.bg`, `game.splash`,
   `game.frame` at 988 × 626 with its 36-pixel border; `lobby.hero.viking-raid` only when the lobby
   card design is decided). Add one row for the animation frames, with this exact text:
   `| symbol animation frames (Viking Raid: raven flap, axe sparks, the scatter's trigger animation if D41 keeps one) | 180 × 180 per frame | 360 × 360 per frame | a separate animation atlas (design brief §2) so the base atlas loads first; frame counts agreed at gate 3 |`
   **Why:** ART-BRIEF owns every asset's exact size; today it has no animation entry and no Viking
   Raid section. (This replaces the 2026-12-11 note's proposal 1, which named the rune glow.)
2. **`docs/decisions.md`:** a line recording the gate-1 answers, including the two changes to the
   brief, for example: "2026-12-12 · VR-1 · GATE 1 answered: D1–D33 as GDD §11; the rune stone
   dropped (new scatter, design at the art stage); retrigger 5 more, not 8; no cap, the
   mathematician proves the expected free games finite at gate 2; free-games state kept on the
   server (step 77)." **Why:** CLAUDE.md rule 4; the history of why the brief changed belongs there.
3. **`docs/phase-2/viking-raid-brief.md`:** no change to the owner's words (they are verbatim and
   should stay so). Optionally, one line under the brief: "Changed at gate 1 (2026-12-12): the rune
   stone dropped; the retrigger is 5 more, not 8. See GDD §1.1." **Why:** so a reader of the brief
   alone is not misled.
4. The 2026-12-11 note's proposal 3 (only if D4 c, D30 b or D31 b) is no longer needed: none was
   chosen.
