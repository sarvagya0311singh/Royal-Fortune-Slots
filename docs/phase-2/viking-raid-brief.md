# Viking Raid — the owner's brief (phase 2's first game)

**What this is.** The owner's brief for game 2, recorded word for word on 2026-12-11 (step 73), and the
questions its Game Design Document must answer at gate 1. **Today** it is the input the
product-manager agent will be given; **later** the GDD (`docs/gdd/`, the product manager's) answers it,
and this file stays as the brief it answered. It is its own file rather than a line in
`docs/decisions.md` because the GDD, the mathematician and the board will all point at it.

## THE BRIEF — the owner's words, verbatim

> "Viking Raid (Norse). Symbols: a horned helmet, an axe, a longship, a rune stone and a raven, with
> low-paying symbols carved in wood. Look: cold steel blue, ember orange and weathered wood. Why it
> works: a bold, masculine style with a strong market. Animation: good — the runes glow, the raven
> flaps, and sparks fly off the axe. Feature: free games with a SCATTER symbol. When three scatter
> symbols land, the player gets 8 free games. In the free games, three scatter symbols give 8 more
> free games. RTP target: 93% to 94%. Keep it simple for now."

## QUESTIONS THE GDD MUST ANSWER (for gate 1)

Listed, not answered: answering them is the product manager's job, signed off by the owner.

1. **Grid and paylines:** reuse Synth Run's 5 × 3 and its 50 lines?
2. **Symbols:** the full symbol list and its pay tiers. Is there a wild, and which symbol is it?
3. **The scatter:** which reels can it land on? Does it also pay? What do 4 or 5 scatters give?
4. **Free games:** the same bet? A different reel set? A multiplier? A retrigger limit?
5. **What the player sees:** the trigger, entering the free games, the counter, the running total,
   leaving them.
6. **Autoplay and turbo during free games;** what a disconnect during free games must do.
7. **The paytable pages the game needs:** a FREE GAMES rules page; the scatter on PAYS.
8. **The art list for the artist route** (symbols, background, frame, splash, hero), each sized from
   `docs/ART-BRIEF.md`.

## THE ARCHITECT'S OPEN TECHNICAL QUESTION (not for the product manager)

Free games need **state between spins**: the games left, and the feature's running total. Today the
slot service is **stateless** (a spin in, a result out), and the platform holds the sessions, the
wallet and the rounds. **Where that state lives is decided with the owner at the maths/backend stage,
before any engine code is written.** CLAUDE.md's rule applies: *no `Feature` interface until two real
features exist to compare* — Viking Raid's free games will be the first.
