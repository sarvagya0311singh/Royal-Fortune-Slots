# Handoff — VR-3 · frontend · 2026-12-22

**Ticket:** VR-3 · Viking Raid's screens on placeholder art (step 98, gate 3)
**Agent:** frontend
**Ready for:** the lead's layout and kernel check, then Lead Review. **One kernel line is needed first**
(proposal 1): without it the owner's Q62 words never stay on screen.

## What was done

- Viking Raid's free games are on screen, through the step-93 seam only: the counter, the held controls,
  the START, retrigger and FEATURE COMPLETED popups, the games that play by themselves, the running win
  and the combined win.
- No coin figure is worked out here. Each is one the server sent (`featureWin`, `combinedWin`, the locked
  bet), printed by the kernel or by `core/money.ts`. The one sum is a count of games: the counter takes
  one off as a game starts (D38).
- **I have not seen it in a browser or against the real seam.** My tests use a fake kernel. The browser
  check is the lead's (below).
- Not done, on purpose: no kernel, layout, art or service change; no scatter animation (D41, later).

## What the player sees, and the choices I made

| moment | what happens |
|---|---|
| the trigger lands | autoplay stops, the controls are held, its own win shows with all symbols together. If it won nothing, the win box says FREE GAMES (Q62) |
| then | the counter appears at 8, and the START popup. Nothing moves until START |
| each free game | the counter drops as the reels start; FREE GAMES WIN stays up and rolls to the new figure; the next game follows by itself |
| a retrigger | the counter goes up as it lands, before the dark cover; the popup closes itself; the next game starts |
| the last game | the counter reads 0, then FEATURE COMPLETED |
| COLLECT | the counter goes, the controls come back, the box shows the combined win until the next spin |
| any return with games left | straight in, no popup, even if START was never pressed |
| a return to a finished feature | FEATURE COMPLETED with the same totals |

- **The popup waits 1 second after a round that won nothing.** Such a round is over the instant its reels
  stop, so without the wait the dark cover would hide the scatters at once, and nobody could read Q62's
  words. After a winning round there is no wait: its symbols have just been lit for 1.5 seconds.
- **No pause between free games.** They follow each other as autoplay's spins do today.
- **After COLLECT, a paid spin that is lost does not bring the popup back** in the same visit, though the
  server still holds the finished feature. After leaving and returning it does (Q61). A different finished
  feature is always shown.
- **A state that is there but cannot be read, or that disagrees with the server's "free" or "paid":** my
  code throws, naming the fault. The kernel logs it, lets go of the controls and plays on, so the
  player is not stranded by the screen. SPIN still plays any games owed. If the service refuses that state
  too, Q63 a applies. Guessing could have held the controls for a feature that never ends.

**The times** (`config.ts`). The spin figures are worked out from `core/timing.ts`, not measured.

| | normal | turbo |
|---|---|---|
| a free game that wins nothing | about 3.75 s | about 2.7 s |
| a free game that wins | about 5.25 s | about 3.7 s |
| the retrigger's popup | 2 s | 2 s |
| the wait before a popup, after no win | 1 s | 1 s |

Turbo does not shorten my two times: they are for reading, and the seam does not tell a game about turbo.

## The copy, for the owner to approve

The numbers come from the server. **FEATURE COMPLETED, TOTAL WIN and COLLECT are his own words.**

| where | words |
|---|---|
| the counter | FREE GAMES REMAINING: 7 |
| win box, a trigger that won nothing | FREE GAMES |
| START popup | **FREE GAMES** / 8 FREE GAMES / AT YOUR BET OF 500,000 / [START] |
| win box during the free games | FREE GAMES WIN 5,150,000 |
| retrigger popup | **5 MORE FREE GAMES** / FREE GAMES REMAINING: 10 |
| end popup | **FEATURE COMPLETED** / TOTAL WIN / 5,050,000 / [COLLECT] |
| win box after COLLECT | COMBINED WIN 5,150,000 |

COMBINED WIN is not called TOTAL WIN because the popup has just used those words for a smaller figure: the
combined one includes the trigger spin's win.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `games/viking-raid/client/freeGames.ts` | new | **Is:** `attach`, the four moments. **Today:** decides when each thing shows. **Later:** the scatter's animation. **Why its own file:** the only place that decides WHEN. |
| `games/viking-raid/client/state.ts` | new | **Is:** the reader of the service's state. **Today:** answers "base game", "games to play" or "all played", or throws. **Later:** new display fields. **Why its own file:** the only code that knows the state's shape. |
| `games/viking-raid/client/config.ts` | new | **Is:** every word and both times. **Later:** the owner's changes to them. **Why its own file:** a word changes in one place. |
| `games/viking-raid/client/index.ts` | changed | It now passes on the real `attach` instead of a do-nothing one. Without this the screens would never run. |
| `games/viking-raid/client/test/freeGames.test.ts` | new | **Is:** 17 tests, by what the player sees. **Later:** a case per new thing shown. **Why here:** the client's test command runs this folder. |
| `games/viking-raid/client/test/fakeKernel.ts` | new | **Is:** the fake kernel, and the service's states written out from the backend's hand-traced cases. **Later:** any call added to the seam. **Why its own file:** the tests then read as the screen does. |
| `games/viking-raid/client/test/breaks.ts` | new | **Is:** the proof that the tests can fail. **Today:** 40 breaks, made in memory, so no file on disk is ever broken. **Later:** a new rule brings its break. **Why its own file:** run by hand, not in `pnpm test`. |
| `games/viking-raid/client/test/rulesSection.test.ts` | changed | The "attach does nothing yet" case is gone, with its imports: it is no longer true and would fail. |
| this note | new | the session's record |

`rulesSection.ts` is untouched.

## The gate

Not run by me: the lead session's snapshot check is the gate result. My checks:

```
pnpm --filter @rfs/client typecheck   exit 0
pnpm --filter @rfs/client test        tests 86 · pass 86 · fail 0
pnpm lint                             exit 0
test/breaks.ts                        40 of 40 caught · tests that never failed: none
```

`breaks.ts` covers `freeGames.test.ts`. The RULES section's tests were proved in step 97.

## Open questions for the owner

1. **Is the copy above right?** (a) Yes. (b) Change named words. **Recommend (a).** The two that are most a
   matter of taste are COMBINED WIN and the retrigger popup's second line.
2. **Is one second right before a popup that follows a round with no win?** (a) Keep 1 second. (b) Another
   length. (c) No wait: the cover hides the scatters the moment they land. **Recommend (a).**

Neither blocks the lead's check.

## What the next agent needs

**The lead, in the browser** (the backend's stops: trigger [16,10,6,9,9], the same with no win
[37,10,6,9,9], nothing [0,0,0,0,0]; a retrigger is the trigger's stops during a free game):

1. **The trigger with no win:** after proposal 1, FREE GAMES is readable in the win box for a second,
   with the scatters in view, before START covers them. No GOOD LUCK or SPIN AGAIN.
2. **The trigger with a win:** its own win rolls, all symbols together, no line by line, then START. The box
   is empty behind the popup, as it is after an autoplay win.
3. **The counter:** its whole line fits the plate, and it reads well over the stand-in background with no
   plate picture. 8 under START, 7 as the first game's reels start.
4. **The win box:** FREE GAMES WIN and COMBINED WIN with a large figure shrink to fit the box and stay readable.
5. **A retrigger**, and one **on the last game:** 0, then 5.
6. **Held controls:** bet, `i`, profile, settings and SPIN dead from the trigger to COLLECT; STOP, turbo and
   home live between popups. An open popup covers home, as every popup does today.
7. **Leave** with START still up, mid-feature, and at FEATURE COMPLETED; come back each time.
8. **LEVEL UP** on a triggering spin waits until COLLECT and never meets START.
9. **Autoplay** on, then a trigger: off, and still off after COLLECT.

**To try to break it:** two tabs on the same feature; pull the network during a free game; press COLLECT,
then lose the next paid spin (no second popup).

## Proposed changes to lead-owned files

### 1. NEEDED · `client/src/game/GameScreen.ts`, `case 'IDLE'`: Q62's words are wiped at once

**A defect in the uncommitted step-98 change, found by reading, not by running it.** On a round that won
nothing, `EVALUATING` writes `insteadOfLoss` with `notice()` and sends `NO_WINS`. Entering `IDLE` then calls
`presentation.end()`, which clears any notice. A loss message survives because it is not a notice, and the
running figure survives because the next line writes it again. Q62's words have no such line. Proposed:

```ts
if (this.#landing?.winBox) this.#presentation?.notice(totalText(this.#landing.winBox.label, this.#landing.winBox.to));
// STEP 98 (Q62): and so do a game's own words, on a round that won nothing.
else if (this.#landing?.insteadOfLoss && this.#wins?.lineWins.length === 0) this.#presentation?.notice(this.#landing.insteadOfLoss);
```

The seam's Node tests cannot catch this, because the win box is not part of them: check it in the browser.

### 2. `client/src/core/layout.ts`: `game.plate` CONFIRMED, no change

360 × 28 at (410, 67), text from 17 px with 14 px each side: 332 px of room. By estimate, FREE GAMES
REMAINING: 8 needs about 260 px at 17 px; I did not measure it. Only the comment "A PROPOSAL until gate 3"
changes once the owner agrees. **No new layout entry is needed:** the popups and the win box use the
kernel's own places.

### 3. `docs/ART-BRIEF.md` and VR-ART's list, after gate 3

`game.plate`, 360 × 28 (720 × 56 at @2x), with a calm middle for live text (GDD §8.4).

### 4. NOT NEEDED NOW · a timer in the seam

The one-second wait is a plain `setTimeout` in `freeGames.ts`, because the seam offers no timer. It is safe:
the popup's words are made before the wait, and after leaving, the kernel ignores the call. If you prefer the
kernel to own it, add `after(ms, then)` to `GameKernel` from the port the seam already has.

### 5. `ARCHITECTURE.md` §6.7, the `landed` row

"`stageAOnly` (D18, D47) the win box's label" lost its comma in the step-98 edit.

### 6. `docs/decisions.md`: proposed lines

- A popup that follows a round with no win waits 1 second. Reason: such a round ends as its reels stop, and
  the cover would hide the scatters and Q62's words at once.
- The win box after COLLECT says COMBINED WIN, not TOTAL WIN. Reason: the popup uses TOTAL WIN for a smaller figure.
- The counter goes up as a retrigger lands, not when its popup closes. Reason: the next game starts as the
  popup closes, so the higher number would never be seen in the light.
- A free-games state the screen cannot read throws. Reason: the kernel then releases the controls and says
  why; a guess could strand the player or show a figure nobody sent.
- After COLLECT, the same finished feature is not shown again in the same visit. Reason: Q61 accepts it after
  leaving and returning, not after a paid spin that was merely lost.
