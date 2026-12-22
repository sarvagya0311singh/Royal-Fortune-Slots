# Handoff — Q60 a (VR-3's prerequisite) · frontend · 2026-12-22

**Ticket:** VR-3 · Viking Raid's screens on placeholder art: only its prerequisite, step 97, the RULES section (GDD D31, QUESTIONS.md Q60 a)
**Agent:** frontend
**Ready for:** the lead's check of step 97. VR-3 itself is not started and stays where the board has it.

## What was done

- Viking Raid now supplies its FREE GAMES section for the paytable's RULES page. Every number, the
  symbol's name and the picture's id are made from `SlotDefinition.gameData`.
- `attach` exists because the build requires it, and does nothing. No counter, popup or automatic round
  was built: that is VR-3, the next step.
- I judged the provisional layout. **It fits on one page**, so no second RULES page is needed, but as it
  stands the three sentences would come out at three different sizes. New rectangles are proposed below.
- I have not seen it on a screen. The widths below are calculated from the font file, not from a browser.

**The copy, for the owner to approve** (the numbers and SCATTER come from the data):

> **FREE GAMES**
> 3 or more SCATTER symbols anywhere give 8 FREE GAMES.
> 3 or more during free games give 5 MORE.
> Free games play at the bet that won them. No bet is taken.

**What missing or malformed `gameData` gives:**

| `gameData` | result | why |
|---|---|---|
| missing (`undefined`) | no section, nothing logged | an older service sends none; that is not a fault |
| there but wrong (not an object; no scatter name; a count missing, not whole, or below the service's own bound) | it throws, naming the field; the kernel logs it, shows no section and still opens the paytable | it is a real fault and must be seen. A guessed number would be a false promise about the game |
| `freeAward` is 0 (the service allows it) | the "MORE" sentence is left out | "give 0 MORE" says nothing |

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `games/viking-raid/client/rulesSection.ts` | new | **Is:** the FREE GAMES section made from data. **Today:** checks `gameData` and returns the picture's id, the title and the sentences. **Later:** unchanged unless the rule or the words change. **Why its own file:** it is about the game, not a round, and must still answer if the round code is dropped for a throw. |
| `games/viking-raid/client/index.ts` | new | **Is:** the file the build looks for. **Today:** exports `rulesSection` and a do-nothing `attach`. **Later:** VR-3 fills `attach` in. **Why its own file:** the kernel looks for exactly this path and these two names. |
| `games/viking-raid/client/test/rulesSection.test.ts` | new | **Is:** seven tests. **Today:** they read the real numbers from `math/freeGames.json` and the real pack from `assets/manifest.json`. **Later:** VR-3 replaces the `attach` test. **Why here:** the client's test command runs `games/*/client/test`. |
| this note | new | the session's record |

No existing file was changed.

## The gate

Not run by me: the lead session's snapshot check is the gate result. My checks:

- `pnpm --filter @rfs/client typecheck`: passes.
- `pnpm --filter @rfs/client test`: 70 tests, 70 pass, 0 fail (7 are new).
- `pnpm lint`: passes.

**Each test was seen to fail**, by breaking the source and then restoring it:

| break | tests that failed |
|---|---|
| 3, SCATTER, 8 and 5 typed in instead of read | "FOLLOW THE DATA" only; the real-data test still passed, which is why the changed fixture is needed |
| the picture made as `symbol.` instead of `symbol.thumb.` | the real-data test, "FOLLOW THE DATA", the picture test (180 × 180, not 120 × 120) |
| the "MORE" sentence kept at 0 | "free games that never add more" |
| the quiet answer for missing data removed | "no gameData" |
| the lower bound on the counts removed | "there but wrong throws" |
| `attach` asks for a free round | "attach does nothing yet" |

The last four were broken together in one run; each one belongs to a different test.

## Open questions for the owner

None.

## What the next agent needs

**The lead**, in the browser, with Viking Raid on the local stack: `i`, then RULES.
1. The wild's section has not moved. The scatter's thumb and FREE GAMES are below it, on one page (PAGE 1 / 1).
2. The three FREE GAMES sentences are all the same size, and none is cut off.
3. The two sections read as two groups, not as six lines in a row.
4. Synth Run's RULES page is as before.
5. Viking Raid plays as it did before this step: after a trigger, the player's own presses play the free games.

**To try to break it:** change `baseAward` in a throwaway copy of the data, or in the test's fixture, and
the sentence follows. Do not edit `math/freeGames.json`: the maths is frozen.

**VR-3 (the frontend):** fill in `attach` in `index.ts`; leave `rulesSection.ts` alone.

## Proposed changes to lead-owned files

### 1. `client/src/core/layout.ts`: the final `paytableContent.rules.supplied` (GDD D31)

**Why the provisional entry changes.** Widths are the sums of the letter advances in `Poppins-Medium.ttf`,
without kerning:

| sentence | width at 18 px | size it ends at in 456 px | width at 16 px |
|---|---|---|---|
| 3 or more SCATTER symbols anywhere give 8 FREE GAMES. | 521.1 | 15.75 | 463.2 |
| 3 or more during free games give 5 MORE. | 378.2 | 18 | 336.2 |
| Free games play at the bet that won them. No bet is taken. | 529.1 | 15.51 | 470.3 |

The middle line would be visibly bigger than its neighbours. If all three START at 16 px in 496 px,
none shrinks (470.3 ≤ 496, with 25.7 to spare), so all three are 16 px.

| region | x | y | width | height | ends at |
|---|---|---|---|---|---|
| thumb (confirmed) | 40 | 210 | 120 | 120 | x 160, y 330 |
| name | 184 | 222 | 496 | 32 | x 680, y 254 |
| sentence 1 | 184 | 258 | 496 | 24 | y 282 |
| sentence 2 | 184 | 282 | 496 | 24 | y 306 |
| sentence 3 | 184 | 306 | 496 | 24 | x 680, y 330 |

- **Across:** 40 + 120 + 24 = 184, as in the wild's section; 184 + 496 = 680, the content's full width.
  The text is left-aligned and ends by 184 + 470.3 = 654.3, and the well has 20 px of padding beyond 680.
- **Down:** the wild's last sentence ends at 208; 208 + 2 = 210 for the thumb; 210 + 120 = 330 ≤ 332.
  The text ends level with the thumb: 222 + 32 + 4 + 3 × 24 = 330.
- **The two sections stay apart:** from the middle of the wild's last line (192) to the middle of the name
  (238) is 46, more than the 40 between the wild's own lines. The provisional name (middle 226) gave 34, so
  it would have sat closer to the wild's text than the wild's own lines sit to each other.
- By `rectsClose`'s rule, nothing overlaps and nothing leaves the 680 × 332 box.

The code:

```ts
const SUPPLIED_LINE = (y: number): Rect => ({ x: 184, y, width: 496, height: 24 });
// in paytableContent.rules:
supplied: {
  thumb: { x: 40, y: 210, width: 120, height: 120 },
  name: { x: 184, y: 222, width: 496, height: 32 },
  sentences: [SUPPLIED_LINE(258), SUPPLIED_LINE(282), SUPPLIED_LINE(306)] as readonly Rect[],
},
// in paytableContent.type, one new size:
suppliedSentence: 16,
```

### 2. `client/src/ui/PaytablePopup.ts`, `drawSupplied`: one word

`t.sentence` becomes `t.suppliedSentence` in the supplied sentences' `createLine`. Without it they still
start at 18 px, and the first and third shrink while the second does not. The wild's section keeps
`t.sentence` (18), so Synth Run does not change.

### 3. `ARCHITECTURE.md`

§6.7 says a game's `index.ts` "exports one function", and lists the RULES section under "Not in the seam,
on purpose". §19 (its hooks) says H6 is not built. All three are out of date after this step.

### 4. `docs/decisions.md`: proposed lines

- Viking Raid's RULES section: missing `gameData` gives no section quietly (an older service); wrong
  `gameData` throws, so the kernel logs it and shows no section. Never a guessed number.
- The supplied section's sentences start at 16 px in 496 px, not 18 in 456, so that all three are the same
  size. It fits on the one RULES page, so there is no second page (D31).
