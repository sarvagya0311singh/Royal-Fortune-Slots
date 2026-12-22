# Handoff — BL-1 · product-manager · 2026-12-22

**Ticket:** BL-1 · Rebalance the bet ladder against player level AND balance (step 100)
**Agent:** product-manager
**Ready for:** Lead Review, as a proposal. The owner decides; nothing is built.

## What was done

- Wrote `docs/gdd/bl-1-bet-ladder.md`: how each of the mathematician's designs looks on the bet stepper, and
  how the recommended one behaves when the balance falls or rises, at a level-up, around free games and on
  entering a game.
- **Recommendation: design (c) at 1 %, as the mathematician's.** To the player: "your balance must be 100
  times the bet."
- Gave the player's view of the mathematician's five questions, without asking them again. I agree with all five.
- Raised three new questions, D50 to D52, below.
- **Not done, on purpose:** no maths number of my own, no code, no board change. How the rule is built is the
  lead's and the backend's.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/gdd/bl-1-bet-ladder.md` | new | **What it is:** the player's side of BL-1. **Today:** for the owner's decision. **Later:** what the build follows, once his answers are written in. **Why its own file:** the ladder belongs to both games, so it cannot sit in Viking Raid's GDD. |
| `docs/handoffs/2026-12-22-product-manager-BL-1.md` | new | This note. |

## The gate

Not run (no shell): the lead session's snapshot check is the gate result. Both files are under the product
manager's paths.

**Facts checked in the code, by reading only:**

| fact | where |
|---|---|
| A closed-by-level bet darkens `+`; balance darkens nothing | `client/src/game/GameScreen.ts`, `enablementFor` |
| Every entry opens on the default bet, and it is not remembered | the same file, "THE BET LEVEL. Step 22" |
| A locked bet moves the stepper with it, so it is still selected when the free games end | the same file, `applyEnablement` |
| OUT OF COINS shows only when the bet is more than the whole balance | the same file, `mayPress` |
| The level-up popup lists bets by level only, and waits for autoplay to end | the same file, `unlockedBets`; `client/src/ui/LevelUpPopup.ts` |
| A popup holds up to two lines of text | `client/src/ui/Modal.ts`, `lines` |
| After COLLECT the win box shows COMBINED WIN | `games/viking-raid/client/freeGames.ts` |
| A new player starts with 50,000,000 | `services/platform/src/config.ts`, `STARTING_BANKROLL` |

## Open questions for the owner

The full text, with examples, is in `docs/gdd/bl-1-bet-ladder.md` § 8, under the same numbers. All three assume
design (c).

**D50. How does a bet that is closed, by level or by balance, look on the stepper?** (a) `+` goes dark and no
reason is told, as today for a level · (b) `+` stays lit, and pressing it opens a small popup with what the
next bet needs (for example OPENS AT LEVEL 3 / NEEDS A BALANCE OF 75,000,000) · (c) a small line by the stepper
always shows it. **Recommendation: (b).** It needs no new art and always gives the reason.

**D51. A player on manual spins has a bet that is now over the limit. What happens?** (a) the bet drops by
itself, once the spin is over, to the highest bet still allowed, and the bet box's caption reads BET LOWERED ·
(b) the bet stays, and pressing SPIN opens a popup that lowers it · (c) it drops as in (a), with a popup each
time. **Recommendation: (a).** One losing spin is enough to cross the limit, so a popup would interrupt often.

**D52. What does the level-up popup say about a new bet the balance cannot reach yet?** (a) "New bet unlocked:
500,000", as today · (b) "New bet: 500,000, with a balance of 50,000,000" · (c) leave that bet out.
**Recommendation: (b).** A new player who is behind by even one coin meets this at level 2.

## What the next agent needs

- **Project manager:** copy the mathematician's five questions and D50 to D52 into `docs/board/QUESTIONS.md`.
  The mathematician's come first, because D50 to D52 are needed only if he chooses a design that uses the
  balance.
- **If the owner chooses (c), whoever builds it:**
  - The mathematician's note has the server's side. The server decides; the screen only predicts.
  - The bet must not drop until COLLECT is pressed. The next round is already a paid one while FEATURE
    COMPLETED is open, so a rule that looks only at "the next round is paid" would lower it too early.
  - D50 (b) reverses step 30's dark `+` for a level-closed bet (kept in step 82), so it needs a line in
    `docs/decisions.md`. It fits step 30's other half: a bet he cannot afford is answered on the press.
  - D51's caption is 9-pixel text in a box with 100 pixels of room (`client/src/game/GameScene.ts`,
    `client/src/core/layout.ts`). Check that BET LOWERED can be read there.
  - D52 (b) must fit the popup's two lines, and "You reached level N" is already one of them.

## Proposed changes to lead-owned files

- **`docs/decisions.md`**, proposed line: 2026-12-22 · Step 100 · PROPOSED, for the owner: BL-1's player side is
  `docs/gdd/bl-1-bet-ladder.md`. The game may lower a bet the balance no longer allows, never during a round and
  never before COLLECT, and it never raises one.
