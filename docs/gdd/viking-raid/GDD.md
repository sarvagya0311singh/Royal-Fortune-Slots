# Viking Raid: Game Design Document (VR-1, gate 1)

**What this file is.** This is the Game Design Document for Royal Fortune Slots' second slot, Viking
Raid. It describes what the game IS: its symbols, its one feature, what the player sees and which
pictures the artist draws.
**What it does today.** It answers the eight questions in `docs/phase-2/viking-raid-brief.md` for
gate 1 (GDD sign-off). It writes down what the owner has already decided, and it sets out options
and one recommendation for everything he has not.
**What it does later.** Once the owner signs it off, it is the input to VR-2 (the mathematician's
maths, gate 2) and VR-3 (the frontend's screens, gate 3). Each decision the owner makes at gate 1 is
written into it as a new dated line, and the options stay beside it so the reason is kept.
**Why it is its own file.** The brief holds the owner's words and his questions. The board holds the
ticket's state. This file holds the answers, and it is the one file both later agents point at. It
lives under `docs/gdd/` because that folder is the product manager's (`docs/team/ownership.json`).

**Status:** draft for gate 1. Nothing in it is signed off. Written 2026-12-11 by the product manager.

---

## How to read this document

Every point is marked with one of three labels:

| Label | Meaning |
|---|---|
| **DECIDED** | The owner, CLAUDE.md or ARCHITECTURE.md already settled it. The source is quoted. |
| **owner decides at gate 1** | Not decided. Two or three options, each with what it **costs** and what it **gives**, then **one recommendation**. The recommendation is a proposal, not a decision. |
| **mathematician, gate 2** | A number: a pay, an RTP share, a reel strip, a symbol weight, a hit frequency, a volatility figure, a cap. The product manager writes none of these. |

Every open decision has a number, **D1** to **D33**. §11 lists them all on one page so the owner
can answer them as "D8: b", for example.

The architect's open technical question (where the free-games state lives between spins) is **not
answered here**. §10 says why.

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

## 2. Already decided

### 2.1 By the owner

| # | What | His words |
|---|---|---|
| 1 | The name and the theme | "Viking Raid (Norse)." |
| 2 | The five pictures | "a horned helmet, an axe, a longship, a rune stone and a raven" |
| 3 | The low symbols are wooden | "with low-paying symbols carved in wood" |
| 4 | The palette | "cold steel blue, ember orange and weathered wood" |
| 5 | The style | "a bold, masculine style with a strong market" |
| 6 | Three animations | "the runes glow, the raven flaps, and sparks fly off the axe" |
| 7 | The one feature | "free games with a SCATTER symbol" and P8: "ONE NEW MECHANIC — free games triggered by a scatter" |
| 8 | The trigger | "When three scatter symbols land, the player gets 8 free games." |
| 9 | The retrigger | "In the free games, three scatter symbols give 8 more free games." |
| 10 | The RTP target | "RTP target: 93% to 94%" (P5: "93 % – 94 %"). Quoted only. The product manager does not compute it or adjust it. |
| 11 | Simplicity | "Keep it simple for now." and P8: "Anything else waits for the owner." |
| 12 | Free means free | "free games": a free game takes **no bet** from the balance. This is the plain meaning of his word. It is listed here so he can see it and confirm it by signing. |
| 13 | A scatter counts anywhere | "SCATTER symbol": a scatter counts wherever it lands in the 15 visible cells, not along a payline. This is what the word means. It is listed for the same reason as row 12. |

### 2.2 By the platform (CLAUDE.md and ARCHITECTURE.md, which win over any design brief)

Viking Raid inherits all of these unchanged. None of them is reopened here.

- **The server decides money. Always.** The client shows a payload. It never scores a line or
  keeps a balance it worked out itself (CLAUDE.md). This applies to every free game too.
- **On a failed request the client asks the server for the balance. It never reverts** (CLAUDE.md;
  ARCHITECTURE §7.5–§7.6). "A dropped connection cannot cost a player a win" (§7.6).
- **One 1180 × 800 stage**, the same 1180 × 66 top bar and the same 1180 × 78 bottom bar (§6.0,
  §6.3; design brief §1.4–§1.5). The bottom bar keeps `i`, the bet stepper, the one-line 320 × 50
  win box, turbo and the spin button.
- **Full comma separators everywhere, no abbreviation**, and **nothing stretches: text shrinks to
  fit a fixed-size box** (CLAUDE.md; §6.4, §9.5). This covers every free-games number: the counter,
  the running total, the intro and the outro.
- **Every popup sits on the one shared dark cover; the art never bakes in a background behind a
  popup** (§6.5a).
- **No asset is loaded by path, only by manifest id. Nothing an artist will draw is ever a
  `Graphics` call** (CLAUDE.md).
- **`WILD` never appears in reel 1's strip** (CLAUDE.md; §8.3). If Viking Raid has a wild (D4), the
  same rule binds it.
- **Line wins pay a multiple of the whole total bet, never the bet divided by the lines** (§8.5,
  §9.2). Every multiplier is a whole number.
- **The spin machine** (§10.1) keeps its seven states. **"Free spins reuses the same states. Only
  context changes"** (§10.5). §10.5 also names `FREE_SPINS_INTRO` and `FREE_SPINS_OUTRO` as "real
  future states". How the machine grows is the frontend's and the lead's job, not this document's.
- **Reconnect:** a blocking overlay with one RECONNECT button, then a fresh session (§7.3).
- **Turbo is a pure time scale**, presentation and counters included (§11.1, §11.3).
- **Autoplay is a small controller, not a state.** It stops on `REQUEST_FAILED` (§10.4).
- **The paytable** (`i`): PAYS · LINES · RULES, opened only when no round is running (step 58).
- **The Lambda stays in ap-southeast-2 (Sydney)** for Viking Raid too (P7).
- **No `Feature` interface until two real features exist to compare** (CLAUDE.md). Viking Raid's
  free games will be the first real feature. This document describes the feature and does not
  design an interface for it.

---

## Q1. Grid and paylines

> Brief: "reuse Synth Run's 5 × 3 and its 50 lines?"

### D1. The grid and the lines (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Reuse Synth Run's 5 × 3 and its 50 fixed lines** (ARCHITECTURE Appendix A) | Nothing new. Viking Raid looks like Synth Run in shape. | The whole screen is reused: the frame size, the 178 × 180 cells, the payline overlay, the LINES pages and the evaluator's reading (§8.3). The one new thing in the game is the feature, which is what P8 asks for. The mathematician tunes symbols and strips against lines the platform has already proved. |
| b. 5 × 3 with a new, smaller set of lines | A new paylines file, its validation, and new LINES pages. The mathematician starts from nothing on the lines as well as the pays. | Fewer, easier-to-follow wins. A different feel from Synth Run. |
| c. A different grid, or "ways" instead of lines | A new frame size, new cell geometry in `core/layout.ts`, a new evaluator reading and new art sizes. That is a second new mechanic in practice, against P8. | A clearly different game. |

**Recommendation: a.** "Keep it simple for now": the grid and the lines are where Synth Run is
already proved, and the free games are the one new thing.

If **a** is chosen, these come with it unchanged: 50 fixed lines, row 0 at the top, line 1 the
middle row, lines read left to right from reel 1, exactly one combination per line, and each line
win a whole-number multiple of the total bet (ARCHITECTURE §8.3–§8.5).

### D2. The bet ladder (owner decides at gate 1)

The brief does not mention bets. The ladder is in the maths folder (`betLevels.json`), which is the
mathematician's.

| Option | Costs | Gives |
|---|---|---|
| **a. Reuse Synth Run's ladder, its default level and the player level that unlocks each bet** (`minPlayerLevels`, step 30; the owner kept the ladder as "the real ladder", step 29) | Nothing. | One price list across the platform. The player's wallet is shared across games (§9.4), so the same bets in both games are easy to understand. |
| b. Viking Raid gets its own ladder | Values: **mathematician, gate 2**. A second ladder to balance against the level table (§9.7). | The bet range can suit the new maths. |

**Recommendation: a.**

---

## Q2. Symbols, pay tiers and the wild

> Brief: "the full symbol list and its pay tiers. Is there a wild, and which symbol is it?"

The symbol **ids** (the strings in `symbols.json`) belong to the mathematician at gate 2. This
document names symbols by what they show.

### D3. Which picture is the scatter (owner decides at gate 1)

The brief names five pictures and a SCATTER, but does not say whether the scatter is one of the
five.

| Option | Costs | Gives |
|---|---|---|
| **a. The rune stone is the scatter.** The helmet, the axe, the longship and the raven are the four paying pictures. | One of the owner's five pictures stops paying on lines. | The owner's "the runes glow" becomes the trigger moment, the most important animation in the game (Q5). No new subject is invented. Four paying pictures match Synth Run's four, so the PAYS pages group the same way (Q7). |
| b. A new, sixth picture is the scatter (the owner names its subject). All five of the brief's pictures pay. | A subject the brief does not name, and one more symbol for the artist. Five paying pictures plus the scatter take more PAYS room. | All five of the owner's pictures pay. |

**Recommendation: a.** It uses the owner's own picture, and his own animation, for the one moment
the feature depends on.

### D4. The wild (owner decides at gate 1)

The brief does not mention a wild. Synth Run has one, so a wild is existing platform behaviour and
not a new mechanic. It substitutes for every paying symbol, never pays on its own and never appears
on reel 1.

| Option | Costs | Gives |
|---|---|---|
| **a. A wild exactly like Synth Run's, with a new picture the owner names.** Examples only: a round Viking shield, Mjölnir (Thor's hammer), a horned skull. | One subject the brief does not name. | Wins that are easier to complete, and a known behaviour: the evaluator, the validator (rule S4, "exactly one symbol substitutes") and the RULES page's wild sentences all work unchanged. |
| b. One of the brief's pictures is the wild, for example the horned helmet | One fewer paying picture: three if D3 is a, four if D3 is b. | No new subject is invented. |
| c. No wild | The maths validator's rule S4 says "exactly one symbol substitutes", so it would need a change. That file is the lead's (`tools/math-validate/`). | The simplest possible line reading. |

**Recommendation: a.** It costs one new picture and nothing else. **The owner names the subject**
if he picks a.

### D5. The pay tiers, by shape only (owner decides at gate 1)

This decision is about **how many tiers and which picture sits where**. The pays themselves are
**mathematician, gate 2**.

| Option | Costs | Gives |
|---|---|---|
| **a. Synth Run's three tiers:** one top picture, three middle pictures sharing one row of pays, and the wooden low symbols sharing one row | Less variety between the middle pictures. | The same shape as Synth Run, so the PAYS pages group as they already do (step 66's grouping rule). |
| b. Four tiers: each paying picture has its own pays, and the low symbols share one row | One more distinct row for the mathematician to tune. | The picture order means something on the PAYS page. |
| c. Every symbol has its own pays | The most tuning work, and the longest PAYS pages. | The most variety. |

**Recommendation: a**, with the pictures ranked in the order the owner wrote them: **horned helmet
(top), then axe, longship and raven**. If D3 is b, the rune stone also pays and joins the middle
tier. The ranking is also the owner's call.

### D6. The low symbols, "carved in wood" (owner decides at gate 1)

The owner decided the material ("carved in wood"). He did not decide what they show or how many
there are.

| Option | Costs | Gives |
|---|---|---|
| **a. Five card ranks, A K Q 10 9, carved in wood** | Letters and numbers on the reels. Synth Run's gems carry none; that was Synth Run's style, not a platform rule. | Instantly readable. The same five ranks as Synth Run, so the low tier has the same shape and the PAYS page holds them on one page of five. |
| b. Four card ranks, A K Q J, carved in wood | One fewer low symbol, so the strips change shape: **mathematician, gate 2**. | A slightly simpler reel. |
| c. Five carved wooden objects, for example a shield boss, a drinking horn, a mead cup, a coin and a comb | Five subjects the brief does not name, which must be told apart by shape alone. Carved runes are deliberately left out: they would be confused with the rune-stone scatter. | More theme and no letters. |

**Recommendation: a.**

### D7. Which symbols animate, and when (owner decides at gate 1)

**Decided:** "the runes glow, the raven flaps, and sparks fly off the axe."

| Option | Costs | Gives |
|---|---|---|
| **a. Only those three animate.** The runes glow when the scatters trigger (or retrigger) free games. The raven flaps and the axe throws sparks when that symbol is part of a winning line. Everything else stays still. | Three animations for the artist. | Exactly what the brief names. The animations mark the moments that matter. |
| b. As a, plus a slow idle loop for the three while the reels are at rest | Idle loops run all the time: more art frames, more drawing every frame. | A livelier screen. |
| c. Every paying picture animates when it wins, the helmet and the longship included | Two animations the brief does not name. | Every high win feels the same. |

**Recommendation: a.** "Animation: good" names three animations, and P8 asks for nothing extra.

### The symbol list, if every recommendation is taken

| Tier | Symbols | Pays |
|---|---|---|
| Top picture | horned helmet | mathematician, gate 2 |
| Middle pictures | axe · longship · raven | mathematician, gate 2 |
| Low, carved in wood | A · K · Q · 10 · 9 | mathematician, gate 2 |
| Wild | a new picture the owner names. It substitutes for every paying symbol, never pays, never on reel 1 | none, by rule |
| Scatter | rune stone. It counts anywhere; see Q3 | see D10 |

That makes eleven symbols: nine paying, one wild, one scatter.

---

## Q3. The scatter

> Brief: "which reels can it land on? Does it also pay? What do 4 or 5 scatters give?"

**DECIDED:** three scatters trigger 8 free games; three scatters during free games give 8 more
(§2.1, rows 8–9). A scatter counts anywhere in the visible window (row 13).

**Decided by the platform:** a scatter is never part of a line win. A line whose reel-1 symbol is
the scatter pays nothing, and a run of matching symbols ends at a scatter. This follows from §8.3
(a line is a run of one *paying* symbol), so the evaluator's "exactly one combination per line"
reading stays true.

### D8. Which reels carry the scatter (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| a. Every reel | Four or five scatters become possible, so D12 must be answered and the rules page must explain it. | The most ways to trigger. The trigger frequency is **mathematician, gate 2** either way. |
| **b. Reels 1, 3 and 5 only** | Fewer trigger patterns. The mathematician tunes the trigger on three reels, not five. | The simplest rule there is: "a rune stone on reels 1, 3 and 5 gives 8 free games." At most three scatters can show, so the brief's "three scatter symbols" is the only case, and **D12 does not arise**. |
| c. Reels 2, 3 and 4 only | The same as b. | Also at most three. The trigger is decided in the middle of the spin, not on its last reel. |

**Recommendation: b.** "Keep it simple for now": one trigger and nothing to explain about four or
five.

### D9. At most one scatter showing on a reel (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Yes: never more than one scatter in a reel's three visible cells** | The strips must space the scatter out. The spacing is **mathematician, gate 2**. | "Three scatters" always means three reels, which is what the player can see and count. With D8 b it also makes three the true maximum. |
| b. No: stacked scatters are allowed | Three scatters could sit on two reels, which needs explaining. Under D8 b, more than three becomes possible again. | More strip freedom for the mathematician. |

**Recommendation: a.**

### D10. Does the scatter pay (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. No. It only triggers free games.** | Nothing. | No new kind of win. Every coin a spin pays is still a line win, so the win presentation (§11.2), which lights cells along lines, is unchanged. |
| b. Yes: three scatters also pay a multiple of the total bet, anywhere (value: **mathematician, gate 2**) | A win that is not on a line. It needs its own payload event, its own way to be lit on screen without a line, and a PAYS entry in coins. | A small reward on the trigger spin itself. |

**Recommendation: a.** Option b adds a second kind of win and its presentation, which P8 does not ask
for.

### D11. Does the wild stand in for the scatter (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Never** | Nothing. This matches the platform rule that the wild substitutes for *paying* symbols (§8.3); if D10 is a, the scatter is not a paying symbol. | Three real rune stones are needed, and the player can count them. |
| b. Yes, the wild counts as a scatter | A new substitution rule in the evaluator, and a wild on reels 2–5 that could complete a trigger. | More triggers. |

**Recommendation: a.**

### D12. What four or five scatters give (owner decides at gate 1; only if D8 is a)

| Option | Costs | Gives |
|---|---|---|
| a. The same 8 free games as three | Nothing. | One rule: "three or more". |
| b. More free games for four and five (how many: **mathematician, gate 2**, with the owner) | Two more numbers, and two more lines on PAYS and the rules page. | A reason to hope for the fourth and fifth. |

**Recommendation: none needed if D8 is b**, because four or five cannot land. If the owner picks
D8 a, the recommendation is **a**.

---

## Q4. The free games

> Brief: "the same bet? A different reel set? A multiplier? A retrigger limit?"

**DECIDED:** 8 free games on three scatters; 8 more on three scatters inside the free games (his
words, §2.1). A free game takes no bet (row 12).

**This follows from "free" (the owner confirms it by signing):** a player whose balance cannot pay
for another paid spin still plays every free game already won. The game's out-of-coins check (step
29) must never stop a free game.

### D13. The bet the free games are played at (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. The total bet of the spin that triggered them. The bet stepper is locked until the free games end.** | The player cannot change the bet for the length of the feature. | A free game is worth what the trigger paid for. The maths is the same at every bet. |
| b. Whatever bet level is selected when each free game is played | A player could trigger at the lowest bet and raise it to the highest during free spins they did not pay for. The maths cannot hold its target. | Nothing the owner has asked for. Listed so it is rejected on purpose. |

**Recommendation: a.**

### D14. The reel set (owner decides at gate 1)

ARCHITECTURE §8.1 already allows for it: "a free-spins reelset later is a new key, not a new file
format."

| Option | Costs | Gives |
|---|---|---|
| **a. The same reels as the base game** | The free games feel like ordinary spins that cost nothing. The mathematician has one lever fewer for the free games' share of the 93 %–94 %. | One reel set to design, simulate and show. The client spins the same strips in both modes. |
| b. Their own free-games reel set (strips: **mathematician, gate 2**) | A second set to design and simulate. The client must spin the free strips during free games, and the RULES page's wild sentence (built from the base reels today) must say which reels it means. | The free games can be richer than the base game, with more pictures or more wilds, without changing any base pay. |

**Recommendation: a**, because of "Keep it simple for now". If the target cannot be reached without
it, the mathematician can propose b at gate 2. It is a new key in an existing file, not a new
format.

### D15. A multiplier (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. No multiplier** | Nothing. | Every free-game win reads exactly like a base-game win. |
| b. A fixed multiplier on every free-game win (value: **mathematician, gate 2**) | Every win shown during free games must show the multiplied amount and say so. One more rule on the rules page. | Free games that feel bigger. |
| c. A multiplier that grows with each free game | A second mechanic, against P8. | Listed so it is rejected on purpose. |

**Recommendation: a.** The brief names no multiplier, and P8 says "Anything else waits for the
owner."

### D16. A retrigger limit (owner decides at gate 1)

**DECIDED:** each retrigger gives 8 more. **Not decided:** whether there is a limit.

| Option | Costs | Gives |
|---|---|---|
| a. No limit | One feature could in theory go on forever. ARCHITECTURE §9.3's ceiling assertion (`maxBet × maxTotalMultiplier` must stay below JavaScript's largest safe integer, checked when the service starts) would have no bound to check. | The simplest rule. |
| **b. A cap on the total free games in one feature (the cap: mathematician, gate 2).** At the cap, the scatters still glow but no games are added, and the rules page says so. | One sentence on the rules page, and a "no more games" moment to show. | A bounded maximum win, so §9.3's assertion can be written. A feature that always ends. |
| c. Only one retrigger per feature | A rule players find harder to follow ("why didn't it retrigger?"). | Also bounded. |

**Recommendation: b**, because it is the option that keeps §9.3's ceiling assertion true.

### D17. Experience (XP) during free games (owner decides at gate 1)

XP is platform-wide and is decided by the server from the bet (§9.7). A free game takes no bet.

| Option | Costs | Gives |
|---|---|---|
| **a. Free games earn no XP. The trigger spin earns XP as any paid spin does.** | Nothing. | XP still means "coins staked". No level-up popup can appear in the middle of a feature. |
| b. Each free game earns XP as if staked at the trigger's bet | A platform rule changed for one game's feature, and level-ups can land mid-feature. | More XP from lucky features. |

**Recommendation: a.**

---

## Q5. What the player sees

> Brief: "the trigger, entering the free games, the counter, the running total, leaving them."

Wording in CAPITALS is suggested on-screen copy. All of it is live text, never baked into art (the
kit rule, ART-BRIEF kit 3 rule 1), and all of it shrinks to fit its box.

### The sequence, if every recommendation is taken

1. **The paid spin lands.** Three rune stones show on reels 1, 3 and 5.
2. **Its line wins come first**, exactly as today: Stage A lights every winning cell, and the win
   box and the balance roll together (§11.2). Stage B (one line at a time, looping) does **not**
   loop here; the game moves on (D18).
3. **The trigger.** The three rune stones' **runes glow**: the brief's animation.
4. **Entering.** A popup on the shared dark cover: **FREE GAMES**, then **8 FREE GAMES**, then
   **AT YOUR BET OF [the trigger's total bet, in full]**, and a **START** button. Nothing happens until
   START is pressed (D19).
5. **During the free games.** A counter above the reels reads **FREE GAME 1 OF 8** (D20). The bet
   stepper shows the locked bet with − and + disabled. Each free game spins by itself (D25).
6. **Each free-game win.** Stage A only, as in autoplay today. The win box shows **FREE GAMES WIN**
   with the feature's running total, and the balance rises by that game's win on the same clock
   (D21).
7. **A retrigger.** The runes glow, a short popup reads **8 MORE FREE GAMES** and closes by itself,
   and the counter's total grows: **FREE GAME 5 OF 16** (D22).
8. **Leaving.** After the last free game, a popup on the shared cover reads **FREE GAMES COMPLETE**,
   then **YOU WON** with the total in full, and a **CONTINUE** button (D23). If the total is 0 it
   shows 0. It never suggests that a win is coming next (§11.2's loss-message rule).
9. **Back to the base game.** The counter goes away, the bet stepper unlocks, and the win box still
   shows the feature's total until the next spin.

### D18. What comes first on the trigger spin (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. The spin's line wins (Stage A), then the trigger** | A short wait before the glow. | The money from the paid spin finishes moving before anything else starts, which is §11.2's rule for Stage A. |
| b. The trigger first, line wins after the free games | The player waits a whole feature to see what the trigger spin itself paid. | The excitement comes first. |

**Recommendation: a.**

### D19. Entering the free games (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. A popup that waits for START.** It uses the platform's own `modal.plate` (560 × 400) and `ui.button.small.primary` (200 × 64, which ART-BRIEF lists as "for later popups; **unused today**"), with live text. | One press. | No new art at all. The player is in control and cannot miss the moment. |
| b. The same popup, closing by itself after a pause (the pause: the frontend's timing config, gate 3) | The player can miss it if they look away. | No press needed. |
| c. A full-screen Viking Raid intro picture | New art at 1180 × 800, and the platform kit's "no slot imagery" rule means it cannot be the platform plate. | The most theatrical entry. |

**Recommendation: a.**

### D20. The free-games counter (owner decides at gate 1)

The frame fills the space between the bars exactly (96 + 626 = 722, ART-BRIEF), so there is no
empty strip to put a counter in, and the win box holds one line only (design brief §1.7).

| Option | Costs | Gives |
|---|---|---|
| **a. A new, fixed-size counter plate, drawn as Viking Raid art and laid over the top edge of the reel frame, never over a symbol.** Live text: **FREE GAME 3 OF 8**. | One new asset with no size in ART-BRIEF yet. The frontend proposes the size and position at gate 3, and the lead adds them to ART-BRIEF and `core/layout.ts`. | It is always visible, it is clearly part of the feature, and no existing box changes meaning. |
| b. The bet value box (140 × 46) shows the counter during free games | The bet disappears from the bar for the length of the feature (it is still on the intro popup and the rules page). The text shrinks a lot in 140 pixels. | No new art. |
| c. The win box's label line shows the counter and the amount shows the total | Two facts in a box built for one line. | No new art. |

**Recommendation: a.** The copy counts up, "3 OF 8", so a retrigger visibly grows the total ("3 OF
16"). The copy is part of the same decision.

### D21. The running total and the balance (owner decides at gate 1)

This is what the player **sees**. It does not decide where anything is stored (§10). It is an
input to the architect's question.

| Option | Costs | Gives |
|---|---|---|
| **a. Each free game's win reaches the balance as it lands.** The win box shows **FREE GAMES WIN** with the total so far, and the balance rolls up by that game's win on the same clock. | The balance moves many times during one feature. | It keeps §9.6's rule: "The win box and the balance roll together. They are showing the same money." Whatever has landed is already in the balance, which matters on a disconnect (D29). |
| b. The balance is credited once, at the end, with the whole total | For the whole feature the win box shows money the balance does not have yet, which breaks §9.6's pairing. | One big moment at the end. |

**Recommendation: a.**

### D22. A retrigger (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. The runes glow, a short popup reads 8 MORE FREE GAMES and closes by itself, and the counter's total grows** | One short pause (its length: the frontend's timing config, gate 3). | Clear, and the free games keep flowing. |
| b. Only the counter changes, with the runes glowing | It is easy to miss. | The fastest option. |
| c. The same popup, waiting for a press | One press per retrigger. | The player cannot miss it. |

**Recommendation: a.**

### D23. Leaving the free games (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. A popup: FREE GAMES COMPLETE, YOU WON and the total, and CONTINUE** (the same platform plate and button as D19) | One press. | A clear ending that mirrors the entry. No new art. |
| b. The same popup, closing by itself | The total can be missed. | No press. |

**Recommendation: a.**

### D24. Does the screen change during free games (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. No. The same background and frame; only the counter plate (D20) appears.** | Free games look like the base game apart from the counter. | No new large art. |
| b. A free-games background (for example the longship at sea under a storm) | One more 1180 × 800 picture, and a swap on entering and on leaving. | A strong "you are somewhere else" moment. |

**Recommendation: a.** It keeps the art list short (Q8). The owner can add b later without changing
anything else.

---

## Q6. Autoplay, turbo, and a disconnect during free games

> Brief: "Autoplay and turbo during free games; what a disconnect during free games must do."

### D25. How each free game starts (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. The free games play themselves, one after another, after START.** Tapping the spin button during a free game means STOP (all reels slam together, §11.1). Wins play Stage A only, as in autoplay today (§11.2). | The player does not press for each game. | The usual way free games feel, and no way to stall halfway through a feature. |
| b. The player presses SPIN for each free game | Many presses, and a feature that can sit half-played. | The player controls the pace. |

**Recommendation: a.**

### D26. Autoplay when free games trigger (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Autoplay stops at the trigger.** The intro waits for START (D19), and after the outro autoplay stays off; a hold on the spin button turns it on again. | The player must be there to start the feature. | The player never misses their own feature, and the popups always mean a press. |
| b. Autoplay carries through: the intro and outro close by themselves, and base-game autoplay resumes afterwards | Both popups need a self-closing mode, and the player may miss the feature. | The machine never stops. |
| c. Autoplay pauses for the feature and resumes after CONTINUE | A third autoplay behaviour to build and explain. | It feels like a, then continues like b. |

**Recommendation: a.**

### D27. Turbo during free games (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Turbo stays as the player set it, and can be toggled during the feature** | Nothing. Turbo is already a pure time scale (§11.3). | Turbo means the same thing everywhere. |
| b. Turbo is locked for the feature | One more disabled control to explain. | Every feature plays at one speed. |

**Recommendation: a.**

### D28. The other controls during the feature (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. Everything that is disabled while a round runs (the bet stepper, `i`, the profile, and the settings menu) stays disabled from the trigger until CONTINUE. Turbo, STOP and home stay live.** | No paytable during the feature. | The same rule as step 58 ("the paytable never opens over a spin"), applied to the whole feature. |
| b. As a, with home disabled as well | It does not stop a reload or a closed tab, so D29 is needed anyway. | The feature cannot be left from the top bar. |

**Recommendation: a.** The top bar's home is disabled, not hidden (it "must never change shape",
§6.3).

### D29. A disconnect, a reload or leaving during free games: what the player sees (owner decides at gate 1)

**Where the free-games state lives is the architect's question and is not decided here (§10).** This
decision only says what the player must see. Options a and b both need the free games won to
outlive the connection; how is the architect's question.

The platform already guarantees this part (§7.3–§7.6): a free game whose request was lost is asked
about by its round id. If the server settled it, it lands and plays; if the server has no record of
it, it was never played. Either way the balance is the server's.

| Option | Costs | Gives |
|---|---|---|
| **a. Resume.** After RECONNECT, a reload, or coming back from the lobby, the game opens straight into the feature: a popup reads **FREE GAMES**, **5 FREE GAMES LEFT**, **WON SO FAR** with the total, and **START**. Then the free games carry on from where they stopped. | The game must ask, on entry, whether a feature is unfinished. That is the architect's question. | "A dropped connection cannot cost a player a win" (§7.6) stays true for free games. One rule covers every way of leaving. |
| b. The server plays out the remaining free games itself, credits the total, and the next entry shows **YOUR FREE GAMES FINISHED WHILE YOU WERE AWAY** with the total | The slot service is stateless and spins only when asked (§5.2). Playing games with no request is a new kind of server behaviour. | The player never sees a half-finished feature. |
| c. The remaining free games are lost | It breaks §7.6's promise. | Listed so it is rejected on purpose. |

**Recommendation: a.**

### D30. The idle timeout during free games (owner decides at gate 1)

ARCHITECTURE §7.2 says the 5-minute idle timer is reset "only by genuine player input … not by
animation". Free games that play themselves (D25 a) are not input. A long feature, or a player who
walks away from the START popup, can therefore reach the idle timeout.

| Option | Costs | Gives |
|---|---|---|
| **a. Leave §7.2 unchanged. If the session expires mid-feature, the player sees *session expired* as today, and D29's resume brings them back into the feature.** | A rare interruption. | No platform rule changes. The cap (D16) limits how long a feature can run, and the mathematician can check that length at gate 2. |
| b. Automatic free games count as activity | A change to ARCHITECTURE §7.2, which is lead-owned. It would be proposed, not made here. | No interruption. |

**Recommendation: a.**

---

## Q7. The paytable pages

> Brief: "The paytable pages the game needs: a FREE GAMES rules page; the scatter on PAYS."

Today the paytable (`i`) has three tabs: PAYS (five symbols a page, each count's pay in coins at
the player's total bet), LINES (25 lines a page) and RULES (one page: the wild's sentences, built
from the config). Step 58 also built a **reserved fourth tab region**, held and not drawn.

### D31. Where the FREE GAMES page goes (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. A second RULES page, titled FREE GAMES** | RULES' page count must come from the config rather than being fixed at one, and a game with no free games (Synth Run) must still show one page. | No new art: the pager and the arrows exist. It is literally "a FREE GAMES rules page". |
| b. A fourth tab, FREE GAMES, in step 58's reserved region | The tab list must come from the config (CLAUDE.md: "Any `if` in the kernel naming a game or a feature is a bug"), and Synth Run must not show the tab. | One press from the paytable straight to the feature. |

**Recommendation: a.**

### D32. The scatter on PAYS (owner decides at gate 1)

The scatter has no coin pays (if D10 is a), so it shows **free games instead of coins**.

| Option | Costs | Gives |
|---|---|---|
| **a. Its own column, first on PAYS page 1, with a row reading 3 · 8 FREE GAMES** | The PAYS page must show a symbol with no paytable row. Today it lists only symbols that have one. | With D3 a and D5 a, page 1 is the rune stone and the four pictures (five columns, a full page), and page 2 is the five wooden symbols. The feature is the first thing the player sees. |
| b. Its own column, last on the last PAYS page | The same cost. | The coin pays come first. |
| c. Not on PAYS; only on the FREE GAMES page | It does not do what the brief's question asks ("the scatter on PAYS"). | No PAYS change. |

**Recommendation: a.**

### The FREE GAMES page: draft copy (if every recommendation is taken)

The page is live text, built from the config wherever a fact comes from the maths, as RULES' wild
sentences already are, so it cannot disagree with the game. Words in square brackets are filled in
from the config.

> **FREE GAMES**
> 3 RUNE STONES on reels 1, 3 and 5 give 8 FREE GAMES.
> 3 RUNE STONES during FREE GAMES give 8 MORE FREE GAMES, up to [the cap: mathematician, gate 2]
> FREE GAMES in all.
> FREE GAMES are played at the bet that triggered them, and take no coins from your balance.
> The RUNE STONE pays nothing on a line, and WILD does not replace it.
> Every FREE GAMES win is added to your balance as it lands.

The RULES page's existing wild section stays as it is (step 64): "WILD replaces every paying
symbol", "pays nothing on its own", and which reels it appears on.

LINES is unchanged if D1 is a.

---

## Q8. The art list for the artist route

> Brief: "symbols, background, frame, splash, hero, each sized from `docs/ART-BRIEF.md`."

**The route** (P2): prompts written with Claude, pictures made with ChatGPT image generation,
finished by the art chat, and entered through `tools/assetgen/replace/` as **@2x files only**.
The @1x files are made by downscaling (ART-BRIEF rule 1).

**The rules every picture obeys** (ART-BRIEF's five rules): author at @2x; nothing stretches;
transparent wherever reels or symbols must show through; symbols drawn inside a 180 × 180 square
with about 6 pixels of margin at @1x; and **a licence and a source recorded for every file** (an
empty licence is a launch blocker).

**The look for all of it (DECIDED):** "cold steel blue, ember orange and weathered wood"; "a bold,
masculine style".

The list assumes every recommendation (D3 a, D4 a, D6 a, D7 a, D20 a, D24 a). A different answer
changes the rows marked with its D-number.

### 8.1 Symbols: the game's pack, `games/viking-raid/assets/` (the game id: D33)

Every symbol is **180 × 180 at @1x and 360 × 360 at @2x**, on a transparent square, centred into
the 178 × 180 cell by the renderer (ART-BRIEF, "Symbols").

| Symbol | @1x | @2x | What it shows |
|---|---|---|---|
| horned helmet (top picture, D5) | 180 × 180 | 360 × 360 | a Norse helmet with horns, steel and ember light |
| axe (D5) | 180 × 180 | 360 × 360 | a bearded Viking axe, a steel head on a wooden haft |
| longship (D5) | 180 × 180 | 360 × 360 | a dragon-prowed longship under a striped sail |
| raven (D5) | 180 × 180 | 360 × 360 | a black raven, wings half open |
| rune stone (scatter, D3) | 180 × 180 | 360 × 360 | an upright carved stone whose runes can glow ember orange |
| wild (D4) | 180 × 180 | 360 × 360 | **the owner names the subject**. It must read as different from every other symbol at a glance. |
| A · K · Q · 10 · 9 (D6) | 180 × 180 each | 360 × 360 each | each rank carved in weathered wood, each with its own shape and stain so a reel can be read at a glance |

That makes eleven symbol pictures.

**Derived, never drawn** (ART-BRIEF): the eleven **motion-blur** variants (180 × 180 / 360 × 360),
made by `pack.py` from the sharp art, and the eleven **paytable thumbs** (120 × 120 / 240 × 240),
also made by `pack.py`.

### 8.2 Animations (D7)

| Animation | Frame size | Frames | When it plays |
|---|---|---|---|
| the runes glow (rune stone) | 180 × 180 / 360 × 360, each frame | the artist and the frontend agree at gate 3 | on a trigger and a retrigger |
| the raven flaps | 180 × 180 / 360 × 360, each frame | as above | when the raven is part of a win |
| sparks fly off the axe | 180 × 180 / 360 × 360, each frame | as above | when the axe is part of a win |

**ART-BRIEF has no animation entry yet.** Design brief §2 planned a separate animation atlas "so the
base atlas stays small and loads first", and Synth Run never built one. Adding the entry to
ART-BRIEF is the lead's job; see the handoff note's proposed changes.

### 8.3 Backgrounds and large art (sizes from ART-BRIEF, "Backgrounds and large art")

| id (Synth Run's pattern) | @1x | @2x | What it shows |
|---|---|---|---|
| `game.bg` | 1180 × 800 | 2360 × 1600 | a Norse fjord at dusk, cold steel-blue water and sky, ember-orange firelight, a weathered wooden dock. The middle is mostly covered by the frame, so the detail belongs at the edges and in the strip above the frame. |
| `game.splash` | 1180 × 800 | 2360 × 1600 | the slot's loading cover, with the title VIKING RAID in the picture. **Keep the loading-bar strip calm**: the bar sits at (290, 720), 600 × 16. |
| `game.frame` | 988 × 626 | 1976 × 1252 | sits at (96, 96). A **36-pixel border** (72 at @2x) of weathered wood bound with steel. **Centre fully transparent.** The **four column dividers painted in**, on the gaps between columns (ART-BRIEF, "Notes: `game.frame`"; `core/layout.ts` refuses a wrong size). |
| `lobby.hero.viking-raid` | 380 × 560 | 760 × 1120 | the lobby key art, **the title in the picture** ("nothing is printed over the card"). Where it is shown is an open question (O1 in the handoff). |

**Not needed:** `jackpot.strip` (unused since step 38) and a free-games background (D24 a).

### 8.4 New pieces with no size in ART-BRIEF yet

| Piece | Why | Size |
|---|---|---|
| the free-games counter plate (D20 a) | shows FREE GAME 3 OF 8 as live text | **not in ART-BRIEF.** The frontend proposes it at gate 3, and the lead adds it to ART-BRIEF and `core/layout.ts`. It is fixed size; the text shrinks to fit. |
| a free-games background (only if D24 b) | the free-games scene | 1180 × 800 / 2360 × 1600, like `game.bg` |

### 8.5 Platform art reused, nothing new drawn

The intro, retrigger, outro and resume popups (D19, D22, D23, D29) use the platform's `modal.plate`
(560 × 400) and `ui.button.small.primary` (200 × 64) on the shared dark cover. The win frame
(`overlay.winFrame`, 178 × 180), both bars, every button and the paytable kit are the shell's and are
shared. Viking Raid draws none of them.

### D33. The game's id (owner decides at gate 1)

| Option | Costs | Gives |
|---|---|---|
| **a. `viking-raid`** | Nothing. | It matches this folder (`docs/gdd/viking-raid/`), the brief's file name and Synth Run's pattern (`synth-run`): `games/viking-raid/`, `lobby.hero.viking-raid`, the route `/viking-raid`. |
| b. Another id the owner chooses | The paths above change with it. | Whatever name he prefers. |

**Recommendation: a.**

---

## 9. Not in Viking Raid (P8: "Anything else waits for the owner")

Each of these was considered and left out. None is added without the owner's word.

- **Anticipation** (slowing the last reel when two scatters have landed). Design brief §1.8 lists
  it as not in v1, and the errata keeps it out.
- **Sound.** The brief does not mention it.
- **Big-win banners, a gamble, a buy-feature, a jackpot**, and any second bonus.
- **A multiplier inside the free games** (D15 b and c), **a scatter pay** (D10 b) and **a second
  reel set** (D14 b), unless the owner chooses them at gate 1.
- **Expanding, sticky or stacked wilds; hold & respin** (ARCHITECTURE §17).

## 10. Not this document's: the architect's open question

> "Free games need **state between spins**: the games left, and the feature's running total. …
> **Where that state lives is decided with the owner at the maths/backend stage, before any engine
> code is written.**" (the brief)

This GDD does not answer it. D21 (the balance moves per game) and D29 (resume after a disconnect)
say only what the **player sees**. Both are inputs to that question, and neither decides where
anything is kept.

## 11. Every decision for gate 1, on one page

The recommended option is in **bold**. The owner answers each, for example "D8: b" or "D4: a, the
wild is a Viking shield".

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

## 12. Every "mathematician, gate 2", on one page

The mathematician (VR-2) owns all of these. The product manager wrote none of them.

- Every pay: the top picture, the middle pictures, the wooden symbols (D5).
- The reel strips: how often each symbol appears per reel, the wild on reels 2–5 only, the rune
  stone on the reels D8 chooses, and its spacing (D9).
- A free-games reel set, only if D14 is b.
- The cap on total free games in one feature (D16 b).
- A scatter pay (only if D10 is b), a multiplier (only if D15 is b), the free games for 4 or 5
  scatters (only if D12 is b, with the owner), and Viking Raid's own bet ladder (only if D2 is b).
- How often free games trigger, the hit frequency, the volatility, the split of RTP between the
  base game and the free games, the maximum win and §9.3's ceiling figure.
- The measured RTP, inside the owner's target: **"RTP target: 93% to 94%"** (P5), proved by the
  simulator (SR-1) before gate 2.

## 13. Log of this document

- **2026-12-11** · VR-1 · First draft for gate 1, by the product manager. Thirty-three open
  decisions, each with options and one recommendation; nothing signed off.
