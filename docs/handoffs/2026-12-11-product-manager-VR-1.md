# Handoff — VR-1 · product-manager · 2026-12-11

**Ticket:** VR-1 · Viking Raid's Game Design Document
**Agent:** product-manager
**Ready for:** Lead Review. The project manager moves the ticket; I have not touched the board.

## What was done

- I wrote `docs/gdd/viking-raid/GDD.md`, the first draft for gate 1. It answers all eight of the
  brief's questions, each under its own heading and number (Q1 to Q8).
- §2 lists everything the owner has already decided, quoting his words (the brief, P5 and P8), and
  what the platform has decided (CLAUDE.md, ARCHITECTURE.md).
- Everything the owner has not decided is one of **33 numbered decisions, D1 to D33**. Each has two
  or three options, what each costs and gives, and one recommendation marked "owner decides at
  gate 1". GDD §11 puts all 33 on one page.
- I wrote **no maths number.** Every pay, strip, frequency, cap, RTP share and volatility figure says
  "mathematician, gate 2", and GDD §12 lists them all for VR-2. The RTP target is quoted as the
  owner's ("RTP target: 93% to 94%") and is never computed.
- **Deliberately not done:**
  - The architect's question (where free-games state lives) is not answered. D21 and D29 describe
    only what the player sees, and GDD §10 says so.
  - No second mechanic. Every extra (a multiplier, a scatter pay, a second reel set, anticipation,
    sound) is either an option that is not recommended or listed as left out (GDD §9).
  - The lobby entry is not decided. It is open question 1 below, as the commission asked.
  - I did not move the ticket, write the board or edit any lead-owned file.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/gdd/viking-raid/GDD.md` | new | **What it is:** Viking Raid's Game Design Document. **Today:** it answers the brief's eight questions for gate 1, with the owner's decisions quoted and 33 open decisions set out as options with one recommendation each. **Later:** once signed off, it is the input to VR-2 (maths) and VR-3 (screens). Each gate-1 answer is added as a dated line in its §13 log, and the options stay beside it. **Why its own file:** the brief holds the owner's words and the board holds the ticket's state. The answers need one place both later agents point at, and `docs/gdd/**` is the product manager's only folder. The `viking-raid/` folder did not exist and is created by this file. |
| `docs/handoffs/2026-12-11-product-manager-VR-1.md` | new | **What it is:** this note. **Today:** it tells the owner what VR-1 produced and what he must decide. **Later:** it is the record of the session, kept beside the project manager's commission. **Why its own file:** T5 requires every agent session to end with a note, and A74-2 makes this agent's own notes its own path. |

No other file was changed. Both paths are under `docs/gdd/` or are this agent's own handoff note.

## The gate

not run (no shell): the owner runs `pnpm gate product-manager`

## Open questions for the owner

**1 to 33. The gate-1 decisions, D1 to D33.** All of them are in GDD §11, on one page, with the
recommended option in bold. They are not repeated here, so there is one copy. Three of them need
more than a letter from you:
- **D4 a:** you name the wild's subject (the GDD gives examples only).
- **D5 a:** you confirm or change the ranking of the pictures (recommended: horned helmet at the
  top, then the axe, the longship and the raven, in the order your brief names them).
- **D12** only matters if you choose D8 a.

**34. Two readings of your words, to confirm by signing** (GDD §2.1, rows 12 and 13):
- "free games" means a free game takes no bet, and a player who cannot afford another paid spin
  still plays every free game already won (GDD Q4);
- "SCATTER" means a scatter counts anywhere in the 15 visible cells, not along a line.

I have written both as decided because they are what the words mean. If either is not what you
meant, they become open decisions.

**35. The lobby entry for Viking Raid** (the project manager's open question 1, carried here; none
of the eight questions asks it). Today the catalog's **first** entry is featured with its 380 × 560
hero, and every other game gets the shell's **placeholder** tile, because no per-game tile art
exists (`lobby.tile.placeholder`, ARCHITECTURE §6.1).
- a. Viking Raid goes first in the catalog and is featured with its hero; Synth Run drops to a
  placeholder tile. Costs: Synth Run loses its key art in the lobby. Gives: the new game is what
  players see first.
- **b. Synth Run stays featured; Viking Raid gets the placeholder tile. Its hero is drawn now (it is
  on the Q8 art list) and shown when you choose.** Costs: the new game looks unfinished in the
  lobby. Gives: no lobby change for gate 3.
- c. A per-game tile picture (`lobby.tile.<id>`, 348 × 270, the placeholder's size). Costs: a new
  art convention and a change to the lobby code, which is the lead's. Gives: both games show real
  art.
- **Recommendation: b for VR-3, with c (or a) decided later.** Owner decides. It is left out of the
  GDD as decided, as the commission said.

**36. Sound.** The brief does not mention it, and the GDD leaves it out (§9). Please confirm that
Viking Raid has no sound for now.

## What the next agent needs

- **Next:** the project manager moves VR-1 to **Lead Review** after you have checked `git status`
  against this note and run `pnpm gate product-manager`. At Lead Review you answer D1 to D33 and
  questions 34 to 36. If you send it back, I apply your notes in a Rework session.
- **After sign-off, the mathematician (VR-2)** reads GDD Q1 to Q4 and §12. Things to rely on:
  - The scatter is a **non-paying, non-substituting** symbol. The maths validator today checks
    "exactly one symbol substitutes" (S4) and that no non-paying symbol has a paytable row. Its
    messages name Synth Run, and its default folder is `games/synth-run/math`. Pointing it at a
    second game is the lead's file (`tools/math-validate/`).
  - With D16 b there is a cap on free games, so §9.3's ceiling assertion has a bound.
  - VR-2 also needs SR-1 done and the architect's question decided with you first (the board).
- **The frontend (VR-3)** reads Q5 to Q8. These things have no size or home yet:
  - the counter plate (D20 a);
  - the animation frames (D7);
  - RULES page 2 (D31 a) and a PAYS column for a symbol with no paytable row (D32 a). Both touch
    `client/src/ui/paytablePages.ts` and `PaytablePopup.ts`, which are the lead's (A74-1: where
    Viking Raid's screens live is decided when the frontend's role is written).
  - The RULES page's wild sentence reads `reelset.base` only. That is fine under D14 a.
- **Not mine, flagged:** the 5-minute idle timeout against automatic free games (D30), and the
  placeholder pack for VR-3 (`tools/assetgen/` is the lead's), which will need Viking Raid's ids.

## Proposed changes to lead-owned files

None are needed for gate 1. After sign-off, these follow from the answers; the owner decides:

1. **`docs/ART-BRIEF.md`:** add a "Viking Raid" section that copies the GDD's Q8 tables once gate
   1 is signed (the eleven symbols at 180 × 180 / 360 × 360, `game.bg`, `game.splash`,
   `game.frame` at 988 × 626 with its 36-pixel border, and `lobby.hero.viking-raid` at 380 × 560).
   Add one new row for the animation frames, with this exact text:
   `| symbol animation frames (Viking Raid: rune glow, raven flap, axe sparks) | 180 × 180 per frame | 360 × 360 per frame | a separate animation atlas (design brief §2) so the base atlas loads first; frame counts agreed at gate 3 |`
   **Why:** ART-BRIEF "owns every asset, its exact size". Today it has no animation entry and no
   Viking Raid section, so Q8's sizes exist only in the GDD.
2. **`docs/decisions.md`:** one line recording the owner's gate-1 answers, for example "2026-12-xx ·
   VR-1 · GATE 1 SIGNED: D1 a, D2 a, …". **Why:** CLAUDE.md rule 4. The GDD's §13 log keeps its own
   copy for the agents.
3. **Only if the owner chooses them:** D4 c (no wild) needs `tools/math-validate/` rule S4
   changed; D30 b needs ARCHITECTURE §7.2's idle rule changed; D31 b needs the paytable's tab list
   to come from the config (`client/src/core/layout.ts`, `PAYTABLE_TABS`).
