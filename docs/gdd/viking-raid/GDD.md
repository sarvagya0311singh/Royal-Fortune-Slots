# Viking Raid: Game Design Document (VR-1, gate 1)

**What this file is.** This is the Game Design Document for Royal Fortune Slots' second slot, Viking
Raid. It describes what the game IS: its symbols, its one feature (free games, which are Viking
Raid's OWN feature, not the platform's), what the player sees and which pictures the artist draws.
**What it does today.** It answers the eight questions in `docs/phase-2/viking-raid-brief.md` with
the owner's own answers, given at gate 1 on 2026-12-12. Every decision D1 to D33 is written as
DECIDED, with a one-line note of the options he did not choose. His later answers of 2026-12-12
(D37 to D41, his principle that free games are Viking Raid's own feature, animated symbols for every
slot, and his answers to step 77's questions 3, 5 and 6) are written in as DECIDED too. The few
points those answers opened (D42 to D47) are set out, with options, in the product manager's
handoff note of 2026-12-12 (`docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`).
**What it does later.** Once the owner signs it off, it is the input to VR-2 (the mathematician's
maths, gate 2) and VR-3 (the frontend's screens, gate 3). Any later change is a new dated line in
§13, and the old answer stays beside it so the reason is kept.
**Why it is its own file.** The brief holds the owner's words and his questions. The board holds the
ticket's state. This file holds the answers, and it is the one file both later agents point at. It
lives under `docs/gdd/` because that folder is the product manager's (`docs/team/ownership.json`).

**Status:** the owner's gate-1 answers and his later answers of 2026-12-12 are written in. Back to
Lead Review for his sign-off line on the board. Written 2026-12-11, reworked twice on 2026-12-12, by
the product manager.

---

## How to read this document

| Label | Meaning |
|---|---|
| **DECIDED (owner, gate 1, 2026-12-12)** | The owner's answer at gate 1. The options he did not choose are kept as one line beside it. |
| **DECIDED (brief)** / **DECIDED (platform)** | The owner's brief, or CLAUDE.md or ARCHITECTURE.md, settled it before gate 1. The source is quoted. |
| **DECIDED (owner, 2026-12-12)** | The owner's answers after gate 1, the same day: D37 to D41, his principle on free games, animated symbols, and his answers to step 77's questions 3, 5 and 6. Quoted. |
| **CHANGED at gate 1** / **CHANGED (owner, 2026-12-12)** | An answer of his changes a sentence of his own brief, or an earlier answer of his. Both are quoted, and the old one stays. |
| **open: D42 to D47** | Points his 2026-12-12 answers opened. Each is named where it arises; its options, costs and recommendation are in the handoff note `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`, under the same number. |
| **mathematician, gate 2** | A number: a pay, an RTP share, a reel strip, a symbol weight, a hit frequency, a volatility figure. The product manager writes none of these. |

The numbers D1 to D33 are the GDD's first draft. Numbers 34, 35 and 36 were the product manager's
handoff note of 2026-12-11 (the two readings, the lobby, sound); the owner answered them under those
numbers, and this document keeps them. D37 to D41 were the first rework's open points; the owner
answered them on 2026-12-12. New points start at **D42**, and the handoff note uses the same numbers.

**Two sets of "Q" numbers.** In this document **Q1 to Q8** are the brief's eight questions, each a
heading below. The owner's 2026-12-12 answers to step 77's open questions (ARCHITECTURE.md §19) are
written **step-77 Q3**, **step-77 Q5** and **step-77 Q6**, so the two are never confused.

---

## 1. The owner's brief, quoted

From `docs/phase-2/viking-raid-brief.md`, recorded word for word on 2026-12-11:

> "Viking Raid (Norse). Symbols: a horned helmet, an axe, a longship, a rune stone and a raven, with
> low-paying symbols carved in wood. Look: cold steel blue, ember orange and weathered wood. Why it
> works: a bold, masculine style with a strong market. Animation: good — the runes glow, the raven
> flaps, and sparks fly off the axe. Feature: free games with a SCATTER symbol. When three scatter
> symbols land, the player gets 8 free games. In the free games, three scatter symbols give 8 more
> free games. RTP target: 93% to 94%. Keep it simple for now."

And his rulings in `docs/decisions.md` (2026-12-11):

> **P5** "GAME 2 IS "VIKING RAID" … **RTP target 93 % – 94 %**."
>
> **P8** "KEEP IT SIMPLE: ONE NEW MECHANIC — free games triggered by a scatter. Anything else waits
> for the owner."

### 1.1 Two sentences of the brief CHANGED by the owner at gate 1

| The brief said | The owner, gate 1, 2026-12-12 | Where |
|---|---|---|
| "Symbols: a horned helmet, an axe, a longship, **a rune stone** and a raven" | "the scatter is NOT the rune stone. It is a NEW, STYLISH scatter symbol" and "**THE RUNE STONE IS DROPPED**" | D3 |
| "In the free games, three scatter symbols give **8 more** free games." | "3 or more scatters DURING free games give **5 MORE** free games, not 8" | Q4, D16 |

A third sentence is affected by the first change: the brief's "**the runes glow**" belonged to the
rune stone. The owner's gate-1 answer: the rune glow "now belongs to the scatter's design or is
dropped". His answer of 2026-12-12 gives the scatter "its OWN trigger animation (the horns sound, an
ember glow), designed with the art" (D41). His words name no runes; that the rune glow is therefore
gone from the game is this document's reading, for him to confirm (**D46**).

A fourth sentence is changed by his 2026-12-12 requirement for every slot: the brief named three
animations; now "EVERY slot's symbols get ANIMATION SPRITE SHEETS, so a winning payline is shown with
its symbols animating" (D7).

## 2. Already decided

### 2.1 By the owner

| # | What | His words | After gate 1 |
|---|---|---|---|
| 1 | The name and the theme | "Viking Raid (Norse)." | kept |
| 2 | The pictures | "a horned helmet, an axe, a longship, a rune stone and a raven" | **CHANGED at gate 1:** the rune stone is dropped. Four pictures: the horned helmet, the axe, the longship and the raven (D3, D5) |
| 3 | The low symbols are wooden | "with low-paying symbols carved in wood" | kept; they are A K Q 10 9 (D6) |
| 4 | The palette | "cold steel blue, ember orange and weathered wood" | kept |
| 5 | The style | "a bold, masculine style with a strong market" | kept |
| 6 | Three animations | "the runes glow, the raven flaps, and sparks fly off the axe" | the raven and the axe kept (D7); **the rune glow goes with the dropped rune stone**; the scatter has its own trigger animation (D41, 2026-12-12). **CHANGED (owner, 2026-12-12): every symbol animates on a win** (D7, row 15) |
| 7 | The one feature | "free games with a SCATTER symbol" and P8: "ONE NEW MECHANIC — free games triggered by a scatter" | kept, and they are **Viking Raid's own feature** (row 14) |
| 8 | The trigger | "When three scatter symbols land, the player gets 8 free games." | kept, as "3 or more scatters in the BASE game give 8 free games" (D12) |
| 9 | The retrigger | "In the free games, three scatter symbols give 8 more free games." | **CHANGED at gate 1:** "3 or more scatters DURING free games give 5 MORE free games, not 8" |
| 10 | The RTP target | "RTP target: 93% to 94%" (P5: "93 % – 94 %"). Quoted only. The product manager does not compute it or adjust it. | kept |
| 11 | Simplicity | "Keep it simple for now." and P8: "Anything else waits for the owner." | kept |
| 12 | Free means free | (a reading of "free games", put to him as question 34) | **confirmed, owner, gate 1, 2026-12-12:** "a free game takes no bet, and pays exactly like the base game. A player who cannot afford a paid spin still plays every free game already won." |
| 13 | A scatter counts anywhere | (a reading of "SCATTER symbol", put to him as question 34) | **confirmed, owner, gate 1, 2026-12-12:** "a scatter counts anywhere in the 15 visible cells." |
| 14 | Free games are Viking Raid's own | **DECIDED (owner, 2026-12-12)**, overruling his earlier S7: "FREE GAMES ARE A SLOT-SPECIFIC FEATURE OF VIKING RAID, NOT a platform capability. Synth Run has NO free games and never will: base game only. Each future game may have its own features, and its own state." | new |
| 15 | Animated symbols, for every slot | **DECIDED (owner, 2026-12-12):** "EVERY slot's symbols get ANIMATION SPRITE SHEETS, so a winning payline is shown with its symbols animating. This applies to Viking Raid, and Synth Run later." How the sheets are produced is his open question, tracked by the lead (QUESTIONS.md Q1); this document does not answer it | new; D7, §8.2 |
| 16 | DELETE ACCOUNT | **DECIDED (owner, 2026-12-12):** "no warning about pending free games. Game states are separate entities and never block account actions." | new; D29 |

### 2.2 By the platform (CLAUDE.md and ARCHITECTURE.md, which win over any design brief)

Viking Raid inherits all of these unchanged. None of them is reopened here.

- **The server decides money. Always.** The client shows a payload. It never scores a line or
  keeps a balance it worked out itself (CLAUDE.md). This applies to every free game too.
- **On a failed request the client asks the server for the balance. It never reverts** (CLAUDE.md;
  ARCHITECTURE §7.5–§7.6). "A dropped connection cannot cost a player a win" (§7.6).
- **One 1180 × 800 stage**, the same 1180 × 66 top bar and the same 1180 × 78 bottom bar at y 722
  (§6.0, §6.3; design brief §1.4–§1.5). The bottom bar keeps `i`, the bet stepper, the one-line
  320 × 50 win box, turbo and the spin button.
- **The reel frame is 988 × 626 at (96, 96)**. It "sits 30px below the 66px top bar, ending at
  96 + 626 = 722 — exactly the top of the 78px bottom bar" (`client/src/core/layout.ts`,
  `REEL_FRAME`). So there **is** a 30-pixel strip between the top bar (it ends at y 66) and the frame
  (it starts at y 96). The frame's border is 36 pixels, so the symbols start at y 132
  (`FRAME_PADDING`, the grid area at (132, 132)). D20 uses these facts.
- **Full comma separators everywhere, no abbreviation**, and **nothing stretches: text shrinks to
  fit a fixed-size box** (CLAUDE.md; §6.4, §9.5). This covers every free-games number: the counter,
  the running total, the combined win and every popup.
- **Every popup sits on the one shared dark cover; the art never bakes in a background behind a
  popup** (§6.5a).
- **No asset is loaded by path, only by manifest id. Nothing an artist will draw is ever a
  `Graphics` call** (CLAUDE.md).
- **`WILD` never appears in reel 1's strip** (CLAUDE.md; §8.3). Viking Raid's wild, Thor's hammer
  (D4), is bound by it.
- **Line wins pay a multiple of the whole total bet, never the bet divided by the lines** (§8.5,
  §9.2). Every multiplier is a whole number.
- **The spin machine** (§10.1) keeps its seven states. **The feature's popups are not states of
  it. DECIDED (owner, 2026-12-12, step-77 Q6):** "the feature's popups are ordinary popups on the
  shared dark cover, not spin-FSM states." (ARCHITECTURE §10.5 still lists `FREE_SPINS_INTRO` and
  `FREE_SPINS_OUTRO` as "real future states"; that line is the lead's to change, and the handoff
  note proposes it.)
- **Reconnect:** a blocking overlay with one RECONNECT button, then a fresh session (§7.3).
- **Turbo is a pure time scale**, presentation and counters included (§11.1, §11.3).
- **Autoplay is a small controller, not a state.** It stops on `REQUEST_FAILED` (§10.4).
- **The paytable** (`i`): PAYS · LINES · RULES, opened only when no round is running (step 58).
- **Text in the art** (`docs/ART-BRIEF.md`, "Text in the art — the owner's rulings (step 76,
  2026-12-12)"): "Card ranks are allowed on a GAME's symbols"; "A game's KEY ART may show the GAME'S
  TITLE: the lobby hero (`lobby.hero.<id>`) and `game.splash`"; "The PLATFORM's UI art never carries
  text".
- **The Lambda stays in ap-southeast-2 (Sydney)** for Viking Raid too (P7).
- **Free games belong to Viking Raid alone** (§2.1 row 14, the owner's principle). They are not a
  platform capability: Synth Run has none and never will, and any future game brings its own
  features and its own state. Where Viking Raid's state is kept is ARCHITECTURE.md §19 (revised in
  step 78); this document says only what the player sees. It designs no interface for the feature
  (CLAUDE.md: no `Feature` interface).

---

## Q1. Grid and paylines

> Brief: "reuse Synth Run's 5 × 3 and its 50 lines?"

### D1. The grid and the lines

**DECIDED (owner, gate 1, 2026-12-12): a.** "5 × 3, 50 lines". Viking Raid reuses Synth Run's
5 × 3 grid and its 50 fixed lines (ARCHITECTURE Appendix A): row 0 at the top, line 1 the middle
row, lines read left to right from reel 1, exactly one combination per line, each line win a
whole-number multiple of the total bet (§8.3–§8.5). The frame size, the 178 × 180 cells, the payline
overlay and the LINES pages are reused unchanged.

Not chosen: b (5 × 3 with a new, smaller set of lines), c (another grid, or "ways").

### D2. The bet ladder

**DECIDED (owner, gate 1, 2026-12-12): a.** "Synth Run's bet ladder": its levels, its default level
and the player level that unlocks each bet (`minPlayerLevels`, step 30).

Not chosen: b (a ladder of Viking Raid's own).

---

## Q2. Symbols, pay tiers and the wild

> Brief: "the full symbol list and its pay tiers. Is there a wild, and which symbol is it?"

The symbol **ids** (the strings in `symbols.json`) belong to the mathematician at gate 2. This
document names symbols by what they show.

### D3. The scatter: a new symbol. The rune stone is dropped. (CHANGED at gate 1)

**DECIDED (owner, gate 1, 2026-12-12), changing his own brief:**

> "the scatter is NOT the rune stone. It is a NEW, STYLISH scatter symbol, its design chosen with
> the owner at the art stage."
> "THE RUNE STONE IS DROPPED."

The brief said: "Symbols: a horned helmet, an axe, a longship, **a rune stone** and a raven". After
gate 1 the rune stone is not in the game at all, neither as the scatter nor as a paying picture.

Not chosen: a (the rune stone as the scatter), b (all five brief pictures pay, plus a new scatter).

The scatter's design: **D40**, decided by the owner on 2026-12-12 (a red shield with two war horns
crossed behind or over it).

### D4. The wild: Thor's hammer

**DECIDED (owner, gate 1, 2026-12-12): a.** "a NEW wild picture, THOR'S HAMMER (Mjölnir), behaving
as Synth Run's wild". It substitutes for every paying symbol, never pays on its own and never appears
on reel 1 (CLAUDE.md; §8.3). It never replaces the scatter (D11).

Not chosen: b (one of the brief's pictures as the wild), c (no wild).

### D5. The pay tiers, by shape only

**DECIDED (owner, gate 1, 2026-12-12): a.** "three tiers — the horned helmet on top; the axe, the
longship and the raven in the middle; the wood symbols low." The pays themselves are
**mathematician, gate 2**.

Not chosen: b (four tiers, each picture its own pays), c (every symbol its own pays).

### D6. The low symbols, carved in wood

**DECIDED (owner, gate 1, 2026-12-12): a.** "A K Q 10 9 carved in wood (card ranks allowed, ruling
F1)." The ruling is in `docs/ART-BRIEF.md`: "Card ranks are allowed on a GAME's symbols. A, K, Q, 10
and 9, carved or drawn, are symbols, not words."

Not chosen: b (A K Q J), c (five carved wooden objects).

### D7. Which symbols animate, and when (CHANGED, owner, 2026-12-12)

**At gate 1 the owner chose a**, "the named animations on trigger and on win": the raven flaps and
sparks fly off the axe when each is part of a winning line, and the scatter has a trigger
animation; "Everything else stays still, Thor's hammer included."

**CHANGED (owner, 2026-12-12), for every slot:**

> "from now on, EVERY slot's symbols get ANIMATION SPRITE SHEETS, so a winning payline is shown with
> its symbols animating. This applies to Viking Raid, and Synth Run later."

So in Viking Raid:

- **every symbol that can be part of a winning line animates when it is**: the horned helmet, the
  axe, the longship, the raven, the five wooden ranks and Thor's hammer (ten sprite sheets). The
  brief's two named animations are the raven's and the axe's: **the raven flaps**, **sparks fly off
  the axe**. What the other eight do is designed with the art;
- **the scatter** is never part of a line (Q3), so it has no line-win animation. It has **its own
  trigger animation**, which plays when the scatters trigger or retrigger free games (**D41**,
  decided);
- **in which win stage** the symbols animate (Stage A, all winning cells at once; Stage B, one line
  at a time; or both) is open: **D47**. It matters here because free games and autoplay play Stage
  A only (§11.2).

How the sprite sheets are produced is the owner's open question, tracked by the lead as
QUESTIONS.md Q1. This document does not answer it.

Not chosen at gate 1: b (idle loops as well), c (every paying picture animates on a win). The
2026-12-12 requirement goes further than c: it covers the wooden ranks and the wild too.

### The symbol list (DECIDED, owner, gate 1, 2026-12-12)

"So ELEVEN symbols: 4 pictures, 5 wood, the wild, the scatter."

| Tier | Symbols | Pays |
|---|---|---|
| Top picture | horned helmet | mathematician, gate 2 |
| Middle pictures | axe · longship · raven | mathematician, gate 2 |
| Low, carved in wood | A · K · Q · 10 · 9 | mathematician, gate 2 |
| Wild | Thor's hammer (Mjölnir). It substitutes for every paying symbol, never pays, never on reel 1, never replaces the scatter | none, by rule |
| Scatter | a red shield with two war horns crossed behind or over it (D40). It counts anywhere in the 15 visible cells; see Q3 | none (D10) |

Nine paying symbols, one wild, one scatter: the same shape as Synth Run's ten symbols (four
pictures, five low, one wild), plus the scatter.

### D40. The scatter's design

**DECIDED (owner, 2026-12-12):**

> "the SCATTER is a RED SHIELD WITH TWO WAR HORNS CROSSED behind or over it. It is a combined design,
> because it is the special symbol."

The first rework offered three single-object directions (a war horn, a signal fire, a raid shield)
with no recommendation. His answer combines two of them, the horn and the shield.

What is still the art stage's, with the owner: whether the horns cross **behind** the shield or
**over** it. His words allow both, so it is not picked here: **D44**.

Two rules the picture still obeys, from what is already decided:

- **It reads, at a glance, as different from every other symbol**, because the player counts
  scatters across the whole window. Its horns must not be mistaken for the horned helmet's horns.
- **No word on it**, such as SCATTER. The step-76 rulings allow card ranks on a game's symbols and
  the title on key art (`docs/ART-BRIEF.md`, "Text in the art"); a word on a symbol is neither.

### D41. The scatter's trigger animation

**DECIDED (owner, 2026-12-12):**

> "the scatter has its OWN trigger animation (the horns sound, an ember glow), designed with the art."

It plays on the scatters when they trigger free games and when they retrigger them (D7, the
sequence steps 3 and 7).

Two points his words open, both in the handoff note:

- **D45.** "The horns sound", while question 36 is "no sound now; sound comes later for BOTH
  games". Whether the horns are shown sounding now and heard later, or the sound waits, is his.
- **D46.** His answer names an ember glow and no runes. This document reads that as: the brief's
  "the runes glow" is gone from the game. A reading, so it is for him to confirm.

At gate 1 he had listed this for the art stage: "The rune-glow now belongs to the scatter's design or
is dropped". The first rework's options (a: runes on the scatter glow; b: an animation of the
scatter's own; c: dropped) are answered by b.

---

## Q3. The scatter

> Brief: "which reels can it land on? Does it also pay? What do 4 or 5 scatters give?"

**DECIDED (brief):** "When three scatter symbols land, the player gets 8 free games."
**Confirmed (owner, gate 1, 2026-12-12):** "a scatter counts anywhere in the 15 visible cells."

**Decided by the platform:** a scatter is never part of a line win. A line whose reel-1 symbol is
the scatter pays nothing, and a run of matching symbols ends at a scatter. This follows from §8.3
(a line is a run of one *paying* symbol), so the evaluator's "exactly one combination per line"
reading stays true.

### D8. Which reels carry the scatter

**DECIDED (owner, gate 1, 2026-12-12): a.** "the scatter can land on ALL FIVE reels." With D9, up to
five scatters can show, so D12 applies.

Not chosen: b (reels 1, 3 and 5 only), c (reels 2, 3 and 4 only).

### D9. At most one scatter showing on a reel

**DECIDED (owner, gate 1, 2026-12-12): a.** "at most one scatter per reel": never more than one
scatter in a reel's three visible cells, so "three scatters" always means three reels. The spacing on
the strips is **mathematician, gate 2**.

Not chosen: b (stacked scatters allowed).

### D10. Does the scatter pay

**DECIDED (owner, gate 1, 2026-12-12): a.** "the scatter does not pay." It only triggers free games.
Every coin a spin pays is still a line win, so the win presentation (§11.2) is unchanged.

Not chosen: b (a scatter pay, anywhere).

### D11. Does the wild stand in for the scatter

**DECIDED (owner, gate 1, 2026-12-12): a.** "the wild never replaces the scatter."

Not chosen: b (the wild counts as a scatter).

### D12. What four or five scatters give

**DECIDED (owner, gate 1, 2026-12-12): a.** "4 or 5 scatters give the same as 3." In the base game,
3 or more scatters give 8 free games. During free games, 3 or more give 5 more (Q4).

Not chosen: b (more free games for four and five).

---

## Q4. The free games

> Brief: "the same bet? A different reel set? A multiplier? A retrigger limit?"

**DECIDED (owner, gate 1, 2026-12-12):** "3 or more scatters in the BASE game give 8 free games (the
owner's brief)."

**The retrigger: CHANGED at gate 1.** The brief said: "In the free games, three scatter symbols give
8 more free games." The owner at gate 1: "**3 or more scatters DURING free games give 5 MORE free
games, not 8** (the owner's change to his own brief)."

**Confirmed (owner, gate 1, 2026-12-12):** "a free game takes no bet, and pays exactly like the base
game. A player who cannot afford a paid spin still plays every free game already won." The game's
out-of-coins check (step 29) must never stop a free game.

### D13. The bet the free games are played at

**DECIDED (owner, gate 1, 2026-12-12): a.** "the free games run at the TRIGGERING spin's bet (a
trigger at 2,000,000 plays every free game at 2,000,000). The bet controls are DISABLED until the
feature ends." This holds after a return too (D29): pending free games play at the bet that
triggered them.

**DECIDED (owner, 2026-12-12, step-77 Q3):**

> "the bet controls are LOCKED during free games, so the player cannot send a different bet. If one
> ever arrives, the server ignores it and plays at the locked bet; that is only a safety net."

What the player sees: the bet stepper does not respond from the trigger until COLLECT (D37), and the
bet box shows the locked bet throughout.

Not chosen: b (whatever bet is selected when each free game plays).

### D14. The reel set

**DECIDED (owner, gate 1, 2026-12-12): a.** The free games spin the base game's reels. One reel set
to design, simulate and show.

Not chosen: b (a free-games reel set of their own).

### D15. A multiplier

**DECIDED (owner, gate 1, 2026-12-12): a.** No multiplier. Every free-game win reads exactly like a
base-game win.

Not chosen: b (a fixed multiplier), c (a growing multiplier).

### D16. A retrigger limit

**DECIDED (owner, gate 1, 2026-12-12): a.** "no cap on retriggers." Every retrigger gives 5 more,
however many there have been.

> "Add to §12 for the mathematician: prove at gate 2 that the expected number of free games per
> trigger is finite, and report it. If gate 2 shows a problem, the owner revisits D16."

**DECIDED (owner, 2026-12-12, step-77 Q5):**

> "NO SAFETY CEILING on free games, ever. The maths keeps them balanced: the mathematician designs
> the scatter frequency so that, within the 93%–94% RTP target, players do not get too many free
> games, and reports the expected and the rare worst-case feature length at gate 2."

So no cap, limit or ceiling on free games appears anywhere in Viking Raid, and none is an open item
of this document. His gate-1 words "If gate 2 shows a problem, the owner revisits D16" stay above as
history; under this ruling the answer to a long feature is the scatter frequency, never a ceiling.
Both gate-2 reports are in §12.

Each free game is one spin, so ARCHITECTURE §9.3's assertion (`maxBet × maxTotalMultiplier`, one
spin's largest win) still holds for every free game; that bounds a spin, not a feature. The first
draft said §9.3 "would have no bound to check" under this option; that overstated it, and is
corrected here.

Not chosen: b (a cap on total free games), c (only one retrigger per feature).

### D17. Experience (XP) during free games

**DECIDED (owner, gate 1, 2026-12-12): a.** Free games earn no XP. The trigger spin earns XP as any
paid spin does. No level-up popup can appear in the middle of a feature.

Not chosen: b (each free game earns XP as if staked).

---

## Q5. What the player sees

> Brief: "the trigger, entering the free games, the counter, the running total, leaving them."

Wording in CAPITALS is suggested on-screen copy; the frontend settles the final words at gate 3. All
of it is live text, never baked into art (`docs/ART-BRIEF.md`: "The PLATFORM's UI art never carries
text"), and all of it shrinks to fit its box.

### The sequence (DECIDED, owner, gate 1, 2026-12-12)

1. **The paid spin lands.** Three or more scatters show, anywhere, at most one per reel.
2. **Its line wins come first**, exactly as today: Stage A lights every winning cell, and the win
   box and the balance roll together (§11.2). Stage B (one line at a time, looping) does **not**
   loop here; the game moves on (D18).
3. **The trigger.** The scatters play their own trigger animation: the horns sound, an ember glow
   (D41; "sound" while there is no sound yet is D45).
4. **Entering.** A START popup on the shared dark cover: **FREE GAMES**, then **8 FREE GAMES**, then
   **AT YOUR BET OF [the trigger's total bet, in full]**, and a **START** button. Nothing happens
   until START is pressed (D19).
5. **During the free games.** The bet controls are locked (D13, step-77 Q3). A separate counter,
   above the symbols, shows the free games remaining, for example **FREE GAMES REMAINING: 7**. It
   reads 8 after START, and drops by one **as each free game starts** (D20, D38). Each free game
   spins by itself (D25).
6. **Each free-game win.** Stage A only, as in autoplay today. The win box shows **FREE GAMES WIN**
   with the free games' running total, and the balance rises by that game's win on the same clock
   (D21). That the running total leaves out the trigger spin's win, as the FEATURE COMPLETED popup
   does, is **D42** (a confirmation). The winning symbols animate (D7); in which stage is **D47**.
7. **A retrigger.** The trigger animation plays, a short popup reads **5 MORE FREE GAMES** and
   closes by itself, and the counter goes up by 5 (D22).
8. **Leaving.** After the last free game, a popup on the shared cover reads **FEATURE COMPLETED**,
   then **TOTAL WIN** with the free games' total in full, and a **COLLECT** button (D37). The total
   is the free games' only: the trigger spin's win is not in it. If it is 0 it shows 0. It never
   suggests that a win is coming next (§11.2's loss-message rule).
9. **Back to the base game.** COLLECT returns to the base game. The counter goes away, the bet
   controls unlock, and the win box shows the **combined win**: the trigger spin's win plus the free
   games' total (D37, THE TOTALS), until the next spin.

### D18. What comes first on the trigger spin

**DECIDED (owner, gate 1, 2026-12-12): a.** The spin's line wins (Stage A), then the trigger.

Not chosen: b (the trigger first, line wins after the free games).

### D19. Entering the free games

**DECIDED (owner, gate 1, 2026-12-12): a.** "a START popup on the trigger." It uses the platform's
own `modal.plate` (560 × 400) and `ui.button.small.primary` (200 × 64), with live text. No new art.
It appears **only on the trigger**: a player who returns to pending free games gets no popup (D29).

Not chosen: b (the same popup, closing by itself), c (a full-screen Viking Raid intro picture).

### D20. The bet controls and the free-games counter

**DECIDED (owner, gate 1, 2026-12-12): a, in his wording:** "the bet controls are DISABLED, and a
SEPARATE on-screen counter shows the free games REMAINING (with F3's correction on where it sits)."

**Where it sits (F3's correction).** The first draft said "The frame fills the space between the
bars exactly (96 + 626 = 722), so there is no empty strip". **That was wrong.** The frame ends at
the bottom bar (96 + 626 = 722), but it starts 30 pixels below the top bar:
`client/src/core/layout.ts` says the frame "sits 30px below the 66px top bar". So the space above
the symbols is:

- the **30-pixel strip** between the top bar (it ends at y 66) and the frame (it starts at y 96); and
- below it, the frame's **36-pixel top border** (y 96 to y 132). The symbols start at y 132.

The counter is a fixed-size plate, drawn as Viking Raid art, with live text, **in that space above
the symbols, never over a symbol**. A plate up to 30 pixels high fits in the strip alone; a taller
one overlaps the frame's top border. (For scale: the old 44-pixel jackpot strip did not fit there,
`layout.ts`: "there is no room for a 44px strip above it".) Its exact size and position are the
frontend's proposal at gate 3; the lead adds them to `docs/ART-BRIEF.md` and `core/layout.ts`.

The counter shows the games **remaining** (the owner's word), so it counts down, and a retrigger
adds 5 to it. It drops by one **as each free game starts** (D38, decided 2026-12-12).

The bet box keeps showing the bet the free games are played at, the triggering bet (D13), with its
controls locked (step-77 Q3).

Not chosen: b (the bet box shows the counter), c (the win box's label line shows the counter).

### D21. The running total and the balance

**DECIDED (owner, gate 1, 2026-12-12): a.** "credited per game". Each free game's win reaches the
balance as it lands. The win box shows **FREE GAMES WIN** with the total so far, and the balance
rolls up by that game's win on the same clock (§9.6: "The win box and the balance roll together").

Not chosen: b (the balance credited once, at the end).

### D22. A retrigger

**DECIDED (owner, gate 1, 2026-12-12): a.** "a retrigger popup": the trigger animation plays, a short
popup reads **5 MORE FREE GAMES** and closes by itself (its length: the frontend's timing config,
gate 3), and the counter goes up by 5.

Not chosen: b (only the counter changes), c (the popup waits for a press).

### D23. Leaving the free games (CHANGED by D37, owner, 2026-12-12)

**At gate 1 the owner chose a**, "an end popup, CONTINUE": FREE GAMES COMPLETE, YOU WON and the
total, and CONTINUE.

**CHANGED (owner, 2026-12-12), D37:** "a FEATURE COMPLETED popup shows the free games' TOTAL WIN,
with a COLLECT button. Pressing COLLECT returns to the base game. This replaces D23's CONTINUE." It
uses the same platform plate and button as D19, on the shared dark cover. What it shows and what
follows are in D37.

Not chosen at gate 1: b (the same popup, closing by itself).

### D24. Does the screen change during free games

**DECIDED (owner, gate 1, 2026-12-12): a.** "the same screen": the same background and frame; only
the counter (D20) appears.

Not chosen: b (a free-games background).

### D38. When the counter drops by one

**DECIDED (owner, 2026-12-12): a.** "the counter drops by one as each free game STARTS."

After a trigger of 8 it reads 8; as the first game's spin starts it reads 7; during the last game it
reads 0. A retrigger during the last game takes it from 0 to 5.

Not chosen: b (as each free game ends).

---

## Q6. Autoplay, turbo, and a disconnect during free games

> Brief: "Autoplay and turbo during free games; what a disconnect during free games must do."

### D25. How each free game starts

**DECIDED (owner, gate 1, 2026-12-12): a.** "the free games play by themselves", one after another,
after START (or, on a return, as soon as the game is shown: D29). Tapping the spin button during a
free game means STOP (all reels slam together, §11.1). Wins play Stage A only, as in autoplay today
(§11.2).

Not chosen: b (the player presses SPIN for each free game).

### D26. Autoplay when free games trigger

**DECIDED (owner, gate 1, 2026-12-12): a.** "autoplay stops on a trigger." The START popup waits for
a press, and after COLLECT (D37, which replaced CONTINUE) autoplay stays off; a hold on the spin
button turns it on again.

Not chosen: b (autoplay carries through), c (autoplay pauses and resumes after CONTINUE).

### D27. Turbo during free games

**DECIDED (owner, gate 1, 2026-12-12): a.** "turbo live": turbo stays as the player set it and can be
toggled during the feature.

Not chosen: b (turbo locked for the feature).

### D28. The other controls during the feature

**DECIDED (owner, gate 1, 2026-12-12): a.** Everything that is disabled while a round runs (the bet
stepper, `i`, the profile and the settings menu) stays disabled from the trigger until COLLECT (D37,
which replaced CONTINUE); the bet stepper is locked (D13, step-77 Q3). Turbo, STOP and home stay
live. Home is never hidden (the top bar "must never change shape", §6.3).

Not chosen: b (home disabled as well).

### D29. Leaving and returning during free games

**DECIDED (owner, gate 1, 2026-12-12):**

> "THE FREE-GAMES STATE IS KEPT ON THE SERVER. A player who wins 8, plays 4 and goes back to the
> lobby plays the remaining 4 FIRST when he returns, before any paid spin."
>
> "PENDING FREE GAMES NEVER EXPIRE: even a year later they play first, in THAT slot only."
>
> "DELETING THE ACCOUNT loses any pending free games."
>
> "NO RETURN POPUP: a player who returns with free games left goes straight into them. They start
> by themselves as soon as the game is shown, with the bet controls disabled and the counter
> visible."

What the player sees, in order:

1. He leaves during the feature, by home (live, D28), by closing the tab, or by losing the
   connection. Every free game already played is already in his balance (D21).
2. In the meantime, his other games are untouched: the pending free games belong to Viking Raid
   only. (Synth Run has no free games at all, and never will: §2.1 row 14.)
3. He comes back into Viking Raid by any way back (the lobby, a reload, a new login, a reconnect:
   D39), an hour or a year later. The game is shown, and with **no popup** the remaining free games
   start by themselves: the bet controls locked, the counter showing the games remaining, each game
   at the bet that triggered them (D13). The running total carries on from where it was (D37).
4. After the last one, the FEATURE COMPLETED popup with the free games' whole total, and COLLECT
   (D37). Then, and only then, a paid spin.
5. If he deletes his account instead, the pending free games are gone with it, and **no warning
   about them is shown**. DECIDED (owner, 2026-12-12): "DELETE ACCOUNT: no warning about pending
   free games. Game states are separate entities and never block account actions."

Where and how the state is kept: ARCHITECTURE.md §19 (revised in step 78). This document does not
design it.

The platform already guarantees the money part (§7.3–§7.6): a free game whose request was lost is
asked about by its round id. If the server settled it, it lands and plays; if the server has no
record of it, it was never played. Either way the balance is the server's.

The two points his gate-1 answer opened, **D37** and **D39**, were answered on 2026-12-12 (below).

Not chosen: b (the server plays the remaining games out itself), c (the remaining games are lost).

### D30. The idle timeout during free games

**DECIDED (owner, gate 1, 2026-12-12): a.** ARCHITECTURE §7.2 is unchanged: the 5-minute idle timer
is reset "only by genuine player input … not by animation", and free games that play themselves are
not input. If the session expires mid-feature, or while the START popup waits, the player sees
*session expired* as today, and D29 brings him straight back into the remaining free games.

Not chosen: b (automatic free games count as activity).

### D37. The end of the feature, the totals, and a return

**DECIDED (owner, 2026-12-12):**

> "when the free games end, a FEATURE COMPLETED popup shows the free games' TOTAL WIN, with a COLLECT
> button. Pressing COLLECT returns to the base game. This replaces D23's CONTINUE. The feature's total
> carries over a return, as if the player never left."

**THE TOTALS, DECIDED (owner, 2026-12-12):**

> "the FEATURE COMPLETED popup shows the free games' total ONLY; the trigger spin's win is NOT in it.
> After COLLECT, back in the base game, the WIN BOX shows the COMBINED win: the trigger spin's win
> PLUS the free games' total."

What the player sees:

| Moment | The win box | The popup |
|---|---|---|
| the trigger spin's line wins (Stage A) | the trigger spin's win, as for any spin | none yet; then START (D19) |
| during the free games | **FREE GAMES WIN** and the free games' running total (D21; D42) | the retrigger popup, if any (D22) |
| after the last free game | unchanged | **FEATURE COMPLETED**, **TOTAL WIN** and the free games' total only, **COLLECT** |
| after COLLECT, back in the base game | the **combined win**: the trigger spin's win plus the free games' total, until the next spin | none |

Every figure is the server's (CLAUDE.md: "The server decides money"); the screen shows it, it never
adds it up. Nothing is paid twice: each free game's win reached the balance as it landed (D21), and
the trigger spin's win with that spin; the combined win is shown, not credited again.

**After a return** the free games' total carries over "as if the player never left": the running
total and the popup's TOTAL WIN include the games played before he left. That the combined win after
COLLECT still adds the trigger spin's win, though that spin was played before he left, is this
document's reading of "as if the player never left", for him to confirm: **D43**.

The win box's label after COLLECT, and the popup's exact words, are the frontend's copy at gate 3
(Q5's rule on wording in CAPITALS); the owner's words FEATURE COMPLETED, TOTAL WIN and COLLECT are
kept.

Not chosen: b (the total restarts at 0 on a return).

### D39. Every way back goes straight into the free games

**CONFIRMED (owner, 2026-12-12):** "every way back (the lobby, a reload, a new login, a reconnect)
goes straight into the remaining free games, with no popup."

The reconnect is the RECONNECT overlay (§7.3, which starts a fresh session). In every case the
remaining free games start by themselves, as in D29.

---

## Q7. The paytable pages

> Brief: "The paytable pages the game needs: a FREE GAMES rules page; the scatter on PAYS."

Today the paytable (`i`) has three tabs: PAYS (five symbols a page, each count's pay in coins at
the player's total bet), LINES (25 lines a page) and RULES (one page: the wild's sentences, built
from the game's data). Step 58 also built a **reserved fourth tab region**, held and not drawn.

### D31. Where the free-games rules go (CHANGED from the brief's question)

The brief's question named "a FREE GAMES rules page". The owner's answer is a section, not a page:

**DECIDED (owner, gate 1, 2026-12-12), changed from option a:** "NO extra pays page for free games
(they pay as the base game). A SHORT free-games section on the existing RULES tab — the scatter's
picture; 3 or more scatters give 8 free games; 3 or more during free games give 5 more; the same bet,
no bet taken — GENERATED from the game's data like the wild's sentences (a second RULES page only if
it does not fit)."

Whether it fits on the one RULES page is the frontend's check at gate 3. The section is Viking Raid's
own, because free games are Viking Raid's own (§2.1 row 14). Synth Run has no free games and never
will, so its RULES page never shows such a section. That must follow from the game's data, not from
an `if` naming a game (CLAUDE.md: "Any `if` in the kernel naming a game or a feature is a bug").

Not chosen: a as drafted (a whole second RULES page titled FREE GAMES), b (a fourth tab).

### D32. The scatter on PAYS

**DECIDED (owner, gate 1, 2026-12-12): c.** "the scatter is NOT on PAYS." It appears only in the
RULES section, by its picture. The brief's question asked about "the scatter on PAYS"; the answer is
no.

So PAYS shows only the nine paying symbols, as it does for Synth Run: page 1 the four pictures, page
2 the five wooden ranks.

Not chosen: a (its own column first on PAYS page 1), b (its own column on the last PAYS page).

### The RULES section: draft copy

Live text, generated from the game's data, so it cannot disagree with the game. Square brackets are
filled in from the data. It holds the owner's four points and nothing else:

> **FREE GAMES**
> [the scatter's picture] 3 or more give 8 FREE GAMES.
> 3 or more during FREE GAMES give 5 MORE FREE GAMES.
> FREE GAMES are played at the same bet, and no bet is taken.

The RULES page's existing wild section stays as it is (step 64): "WILD replaces every paying
symbol", "pays nothing on its own", and which reels it appears on.

LINES is unchanged (D1).

---

## Q8. The art list for the artist route

> Brief: "symbols, background, frame, splash, hero, each sized from `docs/ART-BRIEF.md`."

### 8.0 Art for development: Synth Run's art as stand-ins (DECIDED, owner, gate 1, 2026-12-12)

> "Viking Raid starts with SYNTH RUN'S ART AS STAND-INS (symbols, background, frame, splash), with a
> generated placeholder for any symbol Synth Run lacks. The owner supplies Viking Raid's own art
> later; it replaces every stand-in, and no Synth Run art ships in the final Viking Raid. The
> stand-in mapping is VR-3's job, not decided here."

So this section is the list of Viking Raid's **own** art, which the owner supplies later. Which Synth
Run picture stands in for which Viking Raid symbol is VR-3's, and is not written here.

**The route** (P2): prompts written with Claude, pictures made with ChatGPT image generation,
finished by the art chat, and entered through `tools/assetgen/replace/` as **@2x files only**.
The @1x files are made by downscaling (ART-BRIEF rule 1).

**The rules every picture obeys** (ART-BRIEF's five rules): author at @2x; nothing stretches;
transparent wherever reels or symbols must show through; symbols drawn inside a 180 × 180 square
with about 6 pixels of margin at @1x; and **a licence and a source recorded for every file** (an
empty licence is a launch blocker).

**The look for all of it (DECIDED, brief):** "cold steel blue, ember orange and weathered wood"; "a
bold, masculine style".

### 8.1 Symbols: the game's pack, `games/viking-raid/assets/` (the id: D33)

Every symbol is **180 × 180 at @1x and 360 × 360 at @2x**, on a transparent square, centred into
the 178 × 180 cell by the renderer (ART-BRIEF, "Symbols").

| Symbol | @1x | @2x | What it shows |
|---|---|---|---|
| horned helmet (top, D5) | 180 × 180 | 360 × 360 | a Norse helmet with horns, steel and ember light |
| axe (middle, D5) | 180 × 180 | 360 × 360 | a bearded Viking axe, a steel head on a wooden haft |
| longship (middle, D5) | 180 × 180 | 360 × 360 | a dragon-prowed longship under a striped sail |
| raven (middle, D5) | 180 × 180 | 360 × 360 | a black raven, wings half open |
| Thor's hammer, Mjölnir (wild, D4) | 180 × 180 | 360 × 360 | Thor's hammer. It is a steel head on a short haft, like the axe, so its outline must be told from the axe's at a glance (a squat, square head against the axe's curved blade) |
| the scatter (D3, D40) | 180 × 180 | 360 × 360 | a **red shield with two war horns crossed** behind or over it (which of the two: D44, at the art stage). Its horns must not be mistaken for the horned helmet's. No word on it |
| A · K · Q · 10 · 9 (low, D6) | 180 × 180 each | 360 × 360 each | each rank carved in weathered wood, each with its own shape and stain so a reel can be read at a glance. Card ranks are allowed (ART-BRIEF, step 76) |

That makes eleven symbol pictures.

**Derived, never drawn** (ART-BRIEF): the eleven **motion-blur** variants (180 × 180 / 360 × 360),
made by `pack.py` from the sharp art, and the eleven **paytable thumbs** (120 × 120 / 240 × 240),
also made by `pack.py`.

### 8.2 Animation sprite sheets (D7, D41)

**DECIDED (owner, 2026-12-12), for every slot:** "EVERY slot's symbols get ANIMATION SPRITE SHEETS,
so a winning payline is shown with its symbols animating." So every symbol picture in §8.1 has a
sprite sheet: eleven in all.

| Sprite sheet | Each frame | When it plays | What it shows |
|---|---|---|---|
| horned helmet | 180 × 180 / 360 × 360 | when it is part of a winning line | designed with the art |
| axe | as above | as above | **sparks fly off the axe** (the brief) |
| longship | as above | as above | designed with the art |
| raven | as above | as above | **the raven flaps** (the brief) |
| Thor's hammer (wild) | as above | when it is part of a winning line | designed with the art |
| A · K · Q · 10 · 9 (five sheets) | as above | when each is part of a winning line | designed with the art |
| the scatter | as above | on a trigger and a retrigger (never on a line: Q3) | **its own trigger animation: the horns sound, an ember glow** (D41; "sound" is D45) |

Open here: in which win stage the line-win sheets play (Stage A, Stage B, or both): **D47**.

**Each frame is the symbol's own size**, 180 × 180 at @1x and 360 × 360 at @2x, so an animating
symbol sits in its cell exactly as the still one does (ART-BRIEF, "Symbols"; nothing stretches). That
is a proposal for the lead's ART-BRIEF entry, not an ART-BRIEF fact yet.

**Not settled here, and not this document's:** how the sheets are produced (the owner's open
question, tracked by the lead as QUESTIONS.md Q1), how many frames each has, and how they are laid
out on a sheet. Those follow from the owner's answer to Q1.

**ART-BRIEF has no animation entry yet.** Design brief §2 planned a separate animation atlas "so the
base atlas stays small and loads first", and Synth Run never built one. Adding the entry to
ART-BRIEF is the lead's job; see the handoff note's proposed changes. Synth Run's own sheets, which
the owner's requirement also asks for "later", are outside this ticket.

### 8.3 Backgrounds and large art (sizes from ART-BRIEF, "Backgrounds and large art")

| id (Synth Run's pattern) | @1x | @2x | What it shows |
|---|---|---|---|
| `game.bg` | 1180 × 800 | 2360 × 1600 | a Norse fjord at dusk, cold steel-blue water and sky, ember-orange firelight, a weathered wooden dock. The middle is mostly covered by the frame, so the detail belongs at the edges and in the 30-pixel strip above the frame, which the free-games counter may also use (D20). |
| `game.splash` | 1180 × 800 | 2360 × 1600 | the slot's loading cover, with the title VIKING RAID in the picture (allowed: "A game's KEY ART may show the GAME'S TITLE", ART-BRIEF, step 76). **Keep the loading-bar strip calm**: the bar sits at (290, 720), 600 × 16. |
| `game.frame` | 988 × 626 | 1976 × 1252 | sits at (96, 96). A **36-pixel border** (72 at @2x) of weathered wood bound with steel. **Centre fully transparent.** The **four column dividers painted in**, on the gaps between columns (ART-BRIEF, "Notes: `game.frame`"; `core/layout.ts` refuses a wrong size). |
| `lobby.hero.viking-raid` | 380 × 560 | 760 × 1120 | **later.** The lobby card design comes later (question 35, decided at gate 1, below); this row is the size ART-BRIEF gives a lobby hero, if the design uses one. The title may be in the picture (ART-BRIEF, step 76). |

**Not needed:** `jackpot.strip` (unused since step 38) and a free-games background (D24 a).

### 35. The lobby entry (DECIDED, owner, gate 1, 2026-12-12)

Question 35 of the 2026-12-11 handoff note (the first draft of this section called it "O1 in the
handoff"; the note numbered it 35, and 35 is its number). The owner: "Synth Run stays featured.
Viking Raid gets its OWN placeholder tile next to it; its own lobby card design comes later."

Not chosen: a (Viking Raid featured first), c (a per-game tile picture now).

### 8.4 New pieces with no size in ART-BRIEF yet

| Piece | Why | Size |
|---|---|---|
| the free-games counter plate (D20) | shows the free games remaining as live text | **not in ART-BRIEF.** It sits above the symbols, in the 30-pixel strip and, if taller, over the frame's top border, never over a symbol (D20). The frontend proposes its size and position at gate 3, and the lead adds them to ART-BRIEF and `core/layout.ts`. Fixed size; the text shrinks to fit. |

### 8.5 Platform art reused, nothing new drawn

The START, retrigger and FEATURE COMPLETED popups (D19, D22, D37) use the platform's `modal.plate`
(560 × 400) and `ui.button.small.primary` (200 × 64) on the shared dark cover, as ordinary popups,
not spin-machine states (step-77 Q6). There is no return popup (D29). The
win frame (`overlay.winFrame`, 178 × 180), both bars, every button and the paytable kit are the
shell's and are shared. Viking Raid draws none of them.

### D33. The game's id

**DECIDED (owner, gate 1, 2026-12-12): a.** "the id is `viking-raid`": `games/viking-raid/`,
`lobby.hero.viking-raid`, the route `/viking-raid`.

Not chosen: b (another id).

---

## 9. Not in Viking Raid (P8: "Anything else waits for the owner")

Each of these was considered and left out. None is added without the owner's word.

- **Sound.** Question 36, **DECIDED (owner, gate 1, 2026-12-12):** "no sound now; sound comes later
  for BOTH games." How this meets the scatter's "the horns sound" (D41) is **D45**.
- **Free games in any other game.** Free games are Viking Raid's own (§2.1 row 14): "Synth Run has
  NO free games and never will".
- **Any ceiling on free games**, of any kind: "NO SAFETY CEILING on free games, ever" (step-77 Q5,
  D16).
- **A warning on DELETE ACCOUNT about pending free games** (§2.1 row 16, D29).
- **Anticipation** (slowing the last reels when two scatters have landed). Design brief §1.8 lists
  it as not in v1, and the errata keeps it out.
- **Big-win banners, a gamble, a buy-feature, a jackpot**, and any second bonus.
- **A multiplier inside the free games** (D15), **a scatter pay** (D10), **a second reel set**
  (D14), **a cap on retriggers** (D16): all declined at gate 1.
- **A free-games pays page, and the scatter on PAYS** (D31, D32).
- **A return popup** (D29).
- **Expanding, sticky or stacked wilds; hold & respin** (ARCHITECTURE §17).

## 10. The free-games state

> "Free games need **state between spins**: the games left, and the feature's running total. …
> **Where that state lives is decided with the owner at the maths/backend stage, before any engine
> code is written.**" (the brief)

**DECIDED (owner, gate 1, 2026-12-12):** "THE FREE-GAMES STATE IS KEPT ON THE SERVER."
**DECIDED (owner, 2026-12-12):** free games are Viking Raid's own feature, "NOT a platform
capability", and "Each future game may have its own features, and its own state" (§2.1 row 14).

Where and how the state is kept is designed in ARCHITECTURE.md §19, revised in step 78 (step 77's
design is kept there as superseded). This document does not design it.

This GDD states only what the player sees: D21 (each game credited as it lands), D29 (pending free
games play first on any way back, never expire, belong to Viking Raid only, are lost with a deleted
account, and no warning is shown), D37 (the FEATURE COMPLETED popup, COLLECT, the totals, and the
total carried over a return) and D39 (every way back goes straight into the free games).

## 11. Decided at gate 1, and after it

**The owner, gate 1, 2026-12-12**, and his later answers the same day. Every decision of the first
draft, with his answer, then the decisions that came after gate 1. The options he did not choose are
in each D-section.

| # | Question | Decided | Note |
|---|---|---|---|
| D1 | Grid and lines | a: Synth Run's 5 × 3 and 50 lines | |
| D2 | Bet ladder | a: Synth Run's | |
| D3 | The scatter | **a new, stylish scatter symbol; the rune stone is dropped** | **CHANGED his brief** ("a rune stone"). Design: D40 (decided 2026-12-12) |
| D4 | The wild | a: a new picture, **Thor's hammer (Mjölnir)**, behaving as Synth Run's wild | |
| D5 | Pay tiers | a: helmet top; axe, longship, raven middle; wood low | |
| D6 | Low symbols | a: A K Q 10 9 carved in wood | card ranks allowed (F1 ruling) |
| D7 | Animations | a: the named animations, on trigger and on win | **CHANGED 2026-12-12:** every symbol gets an animation sprite sheet; which win stage: D47. The scatter's trigger animation: D41 |
| D8 | Scatter reels | a: all five reels | |
| D9 | One scatter per reel at most | a: yes | |
| D10 | Scatter pays | a: no | |
| D11 | Wild replaces scatter | a: never | |
| D12 | 4 or 5 scatters | a: the same as 3 | |
| D13 | Free games' bet | a: the triggering spin's bet; bet controls disabled until the feature ends | locked (step-77 Q3, 2026-12-12); a different bet, if one ever arrives, is ignored by the server, only as a safety net |
| D14 | Reel set | a: the base set | |
| D15 | Multiplier | a: none | |
| D16 | Retrigger limit | a: **no cap** | the mathematician proves the expected number of free games per trigger finite at gate 2 (§12). **2026-12-12, step-77 Q5: no safety ceiling, ever**; the maths keeps free games balanced and reports the expected and the rare worst-case feature length |
| D17 | XP in free games | a: none | |
| D18 | Trigger spin order | a: line wins, then the trigger | |
| D19 | Entering | a: a START popup on the trigger | |
| D20 | Counter | a, his wording: bet controls disabled; a separate counter shows the free games remaining | sits above the symbols (F3 corrected). It drops as each free game starts (D38) |
| D21 | Running total and balance | a: credited per game | |
| D22 | Retrigger moment | a: a self-closing popup | it reads 5 MORE FREE GAMES |
| D23 | Leaving | a: an end popup, CONTINUE | **CHANGED 2026-12-12 by D37:** FEATURE COMPLETED, TOTAL WIN, COLLECT |
| D24 | Free-games screen | a: the same screen | |
| D25 | Free games start | a: by themselves | |
| D26 | Autoplay at trigger | a: stops | |
| D27 | Turbo | a: live | |
| D28 | Other controls | a: as while a round runs; home live | |
| D29 | Leaving and returning | **the state is kept on the server; pending free games play first on return, never expire, in that slot only; lost with a deleted account; no return popup** | where and how: ARCHITECTURE §19 (step 78). No warning on DELETE ACCOUNT (2026-12-12). D37, D39 answered |
| D30 | Idle timeout | a: unchanged | |
| D31 | Free-games rules | **a short section on RULES, generated from the data; a second RULES page only if it does not fit** | changed from a (a whole page). No free-games pays page |
| D32 | Scatter on PAYS | c: not on PAYS | |
| D33 | Game id | a: `viking-raid` | |
| 34 | Two readings | **confirmed:** no bet taken, pays like the base game, played even with no coins; a scatter counts anywhere in the 15 cells | |
| 35 | Lobby | Synth Run stays featured; Viking Raid gets its own placeholder tile next to it | its lobby card design comes later |
| 36 | Sound | none now; later, for both games | |
| — | The retrigger | **3 or more during free games give 5 more** | **CHANGED his brief** ("8 more") |
| — | Art for development | Synth Run's art as stand-ins, a generated placeholder for any symbol Synth Run lacks; the owner's own art replaces every stand-in | the mapping is VR-3's |

### Decided after gate 1 (owner, 2026-12-12)

| # | Question | Decided | Note |
|---|---|---|---|
| D37 | The end of the feature and the totals | **a FEATURE COMPLETED popup with the free games' TOTAL WIN, and COLLECT, which returns to the base game; the popup's total is the free games' only; after COLLECT the win box shows the combined win (the trigger spin's win plus the free games' total); the total carries over a return** | replaces D23's CONTINUE. Opens D42, D43 |
| D38 | When the counter drops by one | **a: as each free game starts** | |
| D39 | Every way back | **confirmed:** the lobby, a reload, a new login, a reconnect: straight into the remaining free games, no popup | |
| D40 | The scatter's design | **a red shield with two war horns crossed behind or over it**, a combined design | behind or over: D44 |
| D41 | The scatter's trigger animation | **its own: the horns sound, an ember glow**, designed with the art | opens D45, D46 |
| — | Free games' owner | **Viking Raid's own feature, NOT a platform capability**; Synth Run has none and never will | overrules his earlier S7 |
| — | Animated symbols | **every slot's symbols get animation sprite sheets**; a winning payline shows its symbols animating | how they are produced: the lead's QUESTIONS.md Q1. Which win stage: D47 |
| — | DELETE ACCOUNT | **no warning** about pending free games | |
| — | step-77 Q3 | **the bet controls are locked during free games**; the server ignores a different bet, only as a safety net | D13 |
| — | step-77 Q5 | **no safety ceiling on free games, ever**; the maths keeps them balanced | D16, §12 |
| — | step-77 Q6 | **the feature's popups are ordinary popups on the shared dark cover, not spin-FSM states** | §2.2, §8.5 |

### Still open

No ceiling, cap or limit on free games is an open item: the owner ruled it out (step-77 Q5).

The points his 2026-12-12 answers opened. Each one's options, costs and recommendation are in the
handoff note `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`, under the same number.

| # | Question | Where it arises | Rec. | Who, when |
|---|---|---|---|---|
| D42 | Confirm: the FREE GAMES WIN running total leaves out the trigger spin's win | D37, Q5 step 6 | confirm | owner, at sign-off |
| D43 | Confirm: after a return, the combined win after COLLECT still adds the trigger spin's win | D37 | confirm | owner, at sign-off |
| D44 | The war horns behind the shield, or over it | D40 | none: his choice with the art | owner, at the art stage |
| D45 | "The horns sound" while there is no sound now | D41, §9 | shown now, heard later | owner, at sign-off |
| D46 | Confirm: the brief's "the runes glow" is gone from the game | §1.1, D41 | confirm | owner, at sign-off |
| D47 | In which win stage the symbols animate | D7, §8.2 | both stages | owner, at sign-off |

Also left to later stages, by the owner's answers: where and how the free-games state is kept
(ARCHITECTURE §19, step 78, not this document); how the sprite sheets are produced (the lead's
QUESTIONS.md Q1); the stand-in mapping (VR-3); the counter plate's size and position (frontend,
gate 3); the lobby card design (later); sound (later, both games).

## 12. Every "mathematician, gate 2", on one page

The mathematician (VR-2) owns all of these. The product manager wrote none of them.

- Every pay: the top picture, the middle pictures, the wooden symbols (D5).
- The reel strips: how often each symbol appears per reel, Thor's hammer on reels 2–5 only, the
  scatter on all five reels (D8), never more than one visible per reel (D9).
- **No cap on retriggers (D16 a). The owner: "prove at gate 2 that the expected number of free
  games per trigger is finite, and report it. If gate 2 shows a problem, the owner revisits D16."**
  Each free game is one spin, so §9.3's one-spin ceiling assertion holds unchanged; a whole feature
  has no fixed maximum.
- **No safety ceiling, ever (step-77 Q5, owner, 2026-12-12):** "The maths keeps them balanced: the
  mathematician designs the scatter frequency so that, within the 93%–94% RTP target, players do not
  get too many free games, and reports the expected and the rare worst-case feature length at gate
  2." So gate 2 reports **the expected feature length** and **the rare worst-case feature length**.
  How rare "rare" is: **mathematician, gate 2**.
- How often free games trigger, how often they retrigger, the hit frequency, the volatility, the
  split of RTP between the base game and the free games, and the largest win of one spin (§9.3).
- The measured RTP, inside the owner's target: **"RTP target: 93% to 94%"** (P5), proved by the
  simulator (SR-1) before gate 2.

Not needed after gate 1: a free-games reel set (D14 a), a scatter pay (D10 a), a multiplier (D15 a),
more free games for 4 or 5 scatters (D12 a), a retrigger cap (D16 a), a ladder of Viking Raid's own
(D2 a).

## 13. Log of this document

- **2026-12-11** · VR-1 · First draft for gate 1, by the product manager. Thirty-three open
  decisions, each with options and one recommendation; nothing signed off.
- **2026-12-12** · VR-1 Rework · The owner's gate-1 answers written in as DECIDED, each with a
  one-line note of the options not chosen. Two changes to his own brief stated and quoted: the rune
  stone dropped (D3), the retrigger 5 more, not 8 (Q4). D31 changed to a section on RULES; D32 c; D29
  rewritten from his leaving-and-returning answers; §8.0 the stand-in art; §10 "kept on the server;
  designed in step 77". Finding F3 fixed (there is a 30-pixel strip above the frame: §2.2, D20,
  §8.3, §8.4) and F8 fixed (the lobby question is 35 in both files). §11 is now "Decided at gate 1".
  New points D37 to D41, numbered the same in the handoff note. D16's first-draft claim about §9.3
  corrected.
- **2026-12-12** · VR-1 · The owner's later answers written in as DECIDED (owner, 2026-12-12),
  quoted: D37 and THE TOTALS (FEATURE COMPLETED, TOTAL WIN, COLLECT, replacing D23's CONTINUE; the
  combined win after COLLECT), D38 a, D39 confirmed, D40 (a red shield with two crossed war horns),
  D41 (the scatter's own trigger animation); animated sprite sheets for every symbol (D7 changed,
  §8.2 rewritten); no warning on DELETE ACCOUNT; step-77 Q3 (bet controls locked), Q5 (no safety
  ceiling, ever; §12 gains the feature-length reports) and Q6 (the popups are ordinary popups, not
  spin-machine states). His principle stated in §2.1 row 14 and §2.2: **free games are Viking Raid's
  own feature, not a platform capability**; the §2.2 line calling them "the first real feature" and
  the line pointing at the spin machine's future free-spin states are replaced. §10 now points at
  ARCHITECTURE §19 (step 78). New points D42 to D47 named here; their options are in the handoff note
  `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`, under the same numbers.
