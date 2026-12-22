# Step 98 — VR-3: Viking Raid's screens on stand-in art, to GATE 3

**What this step did.** Viking Raid's free games are on the screen: the counter, the popups, the games that
play by themselves, the totals. The frontend built them through the step-93 seam only. VR-3 is in **Lead
Review for GATE 3**: the owner plays it and decides. **Local only; nothing is deployed.** Every picture is
still a stand-in.

## 1 · What the player sees

| moment | on screen |
|---|---|
| the trigger lands | autoplay off, the controls held, its own win with all symbols together (no line by line). If it won nothing, the win box says **FREE GAMES** (Q62) for a second before the popup |
| START popup | FREE GAMES · 8 FREE GAMES · AT YOUR BET OF 300,000 · START |
| each free game | starts by itself; the counter drops as its reels start; no bet is taken; FREE GAMES WIN rolls up |
| a retrigger | the counter goes up by 5; 5 MORE FREE GAMES closes itself after 2 seconds |
| the end | FEATURE COMPLETED · TOTAL WIN (the free games' only) · COLLECT |
| after COLLECT | COMBINED WIN: the trigger spin's win plus the free games' total; the counter gone, the controls back |
| any return | straight into the games left, no popup; a finished feature shows FEATURE COMPLETED again (Q61) |

## 2 · The lead's kernel change, and a defect in it

- **`Landing.insteadOfLoss`** (Q62): the game's own words in place of a loss message, on a round that won
  nothing. One field and two lines in `GameScreen.ts`. The seam had no way to say it.
- **PRODUCT DEFECT, mine, never released:** the words were wiped as soon as they were written, because
  entering IDLE clears a notice. The frontend found it by reading. Seen live before the fix (an empty box) and
  after it (FREE GAMES). No Node test covers this: the win box is drawn only in a browser.
- **No layout entry was added:** the frontend confirms `game.plate`, 360 × 28 at (410, 67).

## 3 · The live check (headless Chrome, the LOCAL stack, a throwaway Postgres, forced stops)

Six scenarios, each with its own new player. **All pass; no console error** except, as it should, while the slot service was stopped on purpose.

- base spins; then a trigger at 300,000: the bet locked, no debit, the counter 7 as the first game starts;
- a retrigger in the third game: 5 more, 10 left; one **on the last game**: 0, then 5, not over;
- a trigger that **won nothing**, during autoplay: autoplay stops, the box says FREE GAMES, no loss message;
- left through the lobby, by a reload in mid-feature, and with START still up: straight in, no popup, the
  counter right; left at FEATURE COMPLETED: it shows on the return;
- FEATURE COMPLETED 4,590,000, then COLLECT: COMBINED WIN 4,650,000 = 60,000 + 4,590,000;
- collected, left, returned: the popup again (Q61); the next paid spin clears it;
- `i` and the bet dead during the feature, live after COLLECT; turbo live;
- **the money:** for every round of every player, balance = before − debit + credit in the database, no debit
  on any free game, and the balance on the screen is the wallet;
- **the slot service stopped in mid-feature and started again:** the games waited, then went on by themselves;
  exactly 8 played, nothing charged. While it was down the win box said YOUR BET WAS NOT TAKEN, which reads
  oddly on a free game (Q66);
- **Synth Run:** 5 spins, balances right, no game client code asked for.

The paytable's RULES with its FREE GAMES section is step 97's (`docs/art/vr-3/rules/`).

**HARNESS FAULTS, mine, all in the throwaway script:** it waited for IDLE after a win (a win stays up until the
next press); read `awarded` as a running total (it is the latest round's); matched an older loss message; kept
its record across a visit; and ran too many software-drawn browsers for this machine's memory. Each was
corrected and the scenario run again.

## 4 · The tests

- **17 new tests** for the screens, 1 step-97 case removed (the do-nothing `attach`): client 70 → 86. The
  frontend's `test/breaks.ts` breaks its source in memory: 40 of 40 caught, and every test failed at least once.
- **The frontend's per-agent check: PASS**, 9 paths, all its own. The snapshot also named
  `docs/art/vr-3/09-synth-run-unchanged.jpg`: the lead's, saved while the agent worked. Usage 266,021 tokens, 63
  tool uses, 454 s.
- **The project manager's per-agent check:** PASS, 3 paths, all its own: `docs/board/BOARD.md`,
  `docs/board/QUESTIONS.md`, its note. Usage 110,822 tokens, 14 tool uses, 162 s. VR-3 is in Lead Review for gate 3; Q64–Q66
  are open. It also corrected two stale lines on VR-ART and BL-1.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; **299 tests, 299 pass, 0 skipped** (a throwaway
Postgres was given, so the platform's five database tests ran); `pnpm math:validate`, both games; `pnpm golden`, Synth
Run same / same; no `w/mixed`, no secret; nothing changed under `games/synth-run`, `games/viking-raid/math`,
its service or `services`.

## 5 · NOT done, NOT measured

- The counter has no picture of its own (VR-ART). On the stand-in background its middle crosses the sun and is
  harder to read there.
- After a trigger that WON, the win box is empty behind the START popup, as it is after any autoplay win. Its
  win comes back in FREE GAMES WIN when the first game starts.
- The scatter's own animation (D41) is the later phase.
- LEVEL UP on a trigger spin was not forced live. By the code it waits until COLLECT.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `games/viking-raid/client/freeGames.ts` | frontend | **new**: decides WHEN each thing shows; later, the scatter's animation |
| `games/viking-raid/client/state.ts` | frontend | **new**: reads the service's state; the only file that knows its shape |
| `games/viking-raid/client/config.ts` | frontend | **new**: every word and time, so the owner's changes are made in one place |
| `games/viking-raid/client/index.ts` | frontend | passes on the real `attach`; without it the screens never run |
| `games/viking-raid/client/test/{freeGames.test,fakeKernel,breaks}.ts` | frontend | **new**: the tests, the fake kernel they drive, and the proof they can fail |
| `games/viking-raid/client/test/rulesSection.test.ts` | frontend | its "attach does nothing" case is no longer true |
| `client/src/core/gameClient.ts`, `client/src/game/GameScreen.ts` | lead | `insteadOfLoss`, and keeping it on screen |
| `client/test/fixtures/gameClientStub.ts`, `client/test/gameSeam.test.ts` | lead | the stand-in game uses the new field |
| `ARCHITECTURE.md` | lead | §6.7's `landed` row |
| `docs/art/vr-3/*.jpg` | lead | **new**: nine screens, for gate 3 |
| `docs/handoffs/2026-12-22-frontend-VR-3.md` | frontend | **new**: its note, with the copy to approve |
| `docs/board/**`, the project manager's note | project manager | VR-3 in Lead Review; the new questions |
| `docs/decisions.md`, `CLAUDE.md`, this record | lead | the step's lines |

## What the owner runs, and tries to break (GATE 3)

`pnpm -r build`, then four terminals: `pnpm slot` · `pnpm slot:viking:debug` · `pnpm platform:local` ·
`pnpm dev`. Open http://localhost:5173/ and press Viking Raid. To force a trigger, in the browser's console
(F12): `window.spinSource.debugForceOffsets([16,10,6,9,9])`, then SPIN.

| try | expect |
|---|---|
| the forced trigger, then START | 8 free games by themselves, the balance never dropping |
| `[17,19,18,21,6]` instead | a trigger that wins nothing: FREE GAMES in the win box |
| force `[16,10,6,9,9]` again during a free game | 5 MORE FREE GAMES |
| press the bet, `i`, SPIN during the games | nothing; STOP, turbo and home work |
| reload the page in mid-feature, or close it with START still up | straight back in, no popup |
| stop `pnpm slot:viking:debug` in mid-feature, then start it again | the games go on; none is lost and nothing is charged |
| **break it:** in `games/viking-raid/client/freeGames.ts` change `playing.remaining - 1` to `playing.remaining`, run `pnpm --filter @rfs/client test` | tests FAIL: the counter no longer drops as a game starts. Put it back |
| **break it:** in `client/src/game/GameScreen.ts` delete the `else if (this.#landing?.insteadOfLoss …` line and force `[17,19,18,21,6]` | the win box is empty before START. Put it back |
