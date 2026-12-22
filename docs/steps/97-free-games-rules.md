# Step 97 — The free-games RULES section (the owner's Q60 a)

**What this step did.** The paytable's RULES page has ONE generic place, after the wild's section, for a
section that a game's own client code supplies. Viking Raid fills it with FREE GAMES, every number read
from the game's data. Synth Run supplies none, and its page is as it was. Nothing is deployed.

## 1 · How it works

- `games/<id>/client/index.ts` now exports two functions: `attach` (step 93) and **`rulesSection(gameData)`**,
  which answers a picture's id, a title and one to three sentences, or null (ARCHITECTURE §6.7).
- The kernel calls it once per entry with `SlotDefinition.gameData`, checks the answer (`suppliedRules`,
  `GameSeam.ts`) and draws it. It knows the shape, never the feature.
- A section that throws, names a picture the pack has not got, or has too many lines is logged and left
  out. The paytable still opens.
- **Why a second function, not a fifth moment of `attach`:** it is about the game, not a round, so it still
  answers when the game's round code has been dropped for a fault.

**On screen** (`docs/art/vr-3/rules/viking-raid-rules.jpg`): the scatter's picture, FREE GAMES, and
- 3 or more SCATTER symbols anywhere give 8 FREE GAMES.
- 3 or more during free games give 5 MORE.
- Free games play at the bet that won them. No bet is taken.

It fits on the one RULES page, so there is no second page.

## 2 · The layout (the frontend's proposal, added by the lead)

`paytableContent.rules.supplied`: the thumb 120 × 120 at (40, 210), the wild's column; the name 496 × 32 at
(184, 222); three sentences 496 × 24 at y 258, 282, 306. Across, 184 + 496 = 680, the content's width. Down,
222 + 32 + 4 + 3 × 24 = 330, the thumb's own bottom, inside 332. `rectsClose` audits it at load with the
wild's rectangles. The sentences start at 16 px: at my provisional 18 px in 456, each line shrank by itself
and the three had three sizes.

## 3 · The proofs

- **10 new client tests** (60 → 70): 3 for the kernel's slot, 7 for Viking Raid's section. The sentences follow
  the data when a fixture's numbers and symbol change.
- **Each can fail:** 7 breaks on throwaway copies, all caught, with an unbroken control that passed: the data
  ignored; a throw let out; the picture unchecked; too many lines; the 8 typed in; the 5 typed in; the word
  `freeGames` in the kernel. (That last break first "failed" only because the copy had no `typescript`
  package: HARNESS FAULT, repaired and run again with its own control.)
- **Live, headless Chrome, the local stack:** Viking Raid shows both sections, the three sentences all at
  16 px. Synth Run shows the wild alone, at the same places and sizes, and asks for no game client code.
- **The frontend's per-agent check: PASS**, 4 paths, all its own. Usage 130,751 tokens, 63 tool uses, 274 s.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; tests 283: 278 pass, 0 fail, 5 skipped (they
need a throwaway Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same; no `w/mixed`,
no secret; nothing changed under `games/synth-run`, `games/viking-raid/math`, its service or `services`.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `client/src/core/gameClient.ts` | lead | the types `RulesSection`, `SupplyRulesSection`, `GameClientModule`: what a game may supply |
| `client/src/game/gameClients.ts`, `gameClients.virtual.d.ts` | lead | hand over both exports; a game's file missing one fails by name |
| `client/src/game/GameSeam.ts` | lead | `suppliedRules`: without the check, a fault in a game's words would break the paytable |
| `client/src/game/GameScreen.ts` | lead | asks once per entry, hands the answer to the paytable |
| `client/src/ui/PaytablePopup.ts` | lead | draws the wild's section, then the supplied one |
| `client/src/core/layout.ts` | lead | the section's places, and its line size |
| `client/test/gameSeam.test.ts`, `fixtures/gameClientStub.ts` | lead | three tests; the stand-in game supplies a section too |
| `ARCHITECTURE.md` | lead | §6.7 and §19.6 said the section was not built |
| `games/viking-raid/client/index.ts` | frontend | **new**: the file the kernel looks for. Today `rulesSection` and an `attach` that does nothing; step 98 fills it |
| `games/viking-raid/client/rulesSection.ts` | frontend | **new**: the words, made from the data; later unchanged. Its own file because it is about the game, not a round |
| `games/viking-raid/client/test/rulesSection.test.ts` | frontend | **new**: its tests; beside the code they test |
| `docs/handoffs/2026-12-22-frontend-Q60-rules.md` | frontend | **new**: its note |
| `docs/art/vr-3/rules/*.jpg` | lead | **new**: the two pages, for the owner to compare |
| `docs/decisions.md`, `CLAUDE.md`, this record | lead | the step's lines |

## What the owner runs, and tries to break

After `pnpm -r build`, four terminals: `pnpm slot` · `pnpm slot:viking` · `pnpm platform:local` · `pnpm dev`.

| run | expect |
|---|---|
| Viking Raid, `i`, RULES | WILD, then FREE GAMES with 8 and 5 |
| Synth Run, `i`, RULES | WILD only |
| **break it:** in `games/viking-raid/client/rulesSection.ts` write 9 in place of `${String(baseAward)}`, run `pnpm --filter @rfs/client test` | two tests FAIL: the number no longer follows the data. Put it back |
| **break it:** there, change `symbol.thumb.` to `symbol.nothing.` and open RULES again | no FREE GAMES section, one warning in the console, and the paytable still works. Put it back |
