# Step 93 — How a game's own client code plugs into the kernel (C, part 1)

**What this step did.** It designed and built the one seam between the kernel's game screen and a game's
own client code: **ARCHITECTURE §6.7**. A game may have `games/<id>/client/index.ts`; the build lists
such files, the kernel fetches the one for the game being entered, offers it **six calls** and the
server's data, and tells it **four moments** of each round. **No game has client code yet** (VR-3 writes
the first), so Synth Run runs exactly as before.

Nothing is committed or deployed. No service, platform, contract or maths file changed.

**Why:** Viking Raid's free games need a counter, popups, games that play by themselves and a running
total. All of that is the game's, and the kernel may name no game and no feature (CLAUDE.md; the owner's
A77-1).

## 1 · The design, in short (the whole of it is §6.7)

- **Found without naming a game:** `client/vite.config.ts`, which already walks `games/*/assets`, now
  also generates `virtual:rfs-game-clients`: game id → a lazy import. No file in `client/src` holds a
  game's name or a path into `games/`.
- **Offered:** `setPlate`, `holdControls`, `popup`, `requestFreeRound`, `stopAutoplay`, `showTotal`. Each
  has its GDD line in §6.7's table.
- **Told:** `entered`, `roundStarted`, `landed` (which may answer "Stage A only" and a running figure for
  the win box), `rested`.
- **Not offered:** the balance, the wallet, the spin source, the spin machine.
- **The kernel by itself, from `nextRound` alone** (§19.6; true of any game): a free next round locks the
  stepper and shows the locked bet, predicts no debit, and is never refused for funds.
- **A game that throws is dropped, not trusted:** its controls are released, its plate and popup go, and
  the rounds the server still owes are played with the SPIN button.
- **A failed round** is recovered as before; after "never played" the kernel asks `slot.state` again
  (§19.5), and the game's next request waits 0.5, 1, 2, 4, then 8 s (`timing.recoveryBackoff`).
- **Why it is not the forbidden "Feature interface / hook list / plugin lifecycle":** §6.7, last part.
  The owner confirms that reading in **Q59**.

**`core/layout.ts`'s new region, a proposal until gate 3:** `game.plate`, 360 × 28 at (410, 67), one
pixel clear of the top bar and of the reel frame.

## 2 · The proofs

**Tests: 16 new, all pass** (client 44 → 60): 12 in `gameSeam.test.ts`, 4 in
`kernelNamesNoGame.test.ts`. **15 breaks of the new source, each caught**, among them: a round before
the reveal, under a popup, while disconnected, while PAID; no backoff; a throw not contained; a leaving
screen's timers; the plate over the frame; the word `freeGames` in the kernel.
*One break was NOT caught at first (a round starting under a popup). A test was added for it.*

**The kernel names no game and no feature:** a test parses every file in `client/src` and reads every
identifier and text. It found nothing, and it fails on a planted name. It also holds a game's client code
to `core/gameClient` and `core/money`.

**Synth Run unchanged, live** (headless Chrome, the PRODUCTION build, Synth Run's real local service):
- **the entry, frame by frame** (53 frames): the lobby, the splash with its bar, the whole game. No frame
  shows a part of the game;
- 4 spins, each with the server's balance; the paytable as before (10,000 for every three of a kind at
  100,000);
- `attached: false`; no game-client chunk requested; no plate or popup element made; no console error.

**The seam, live**, with the stand-in client (`client/test/fixtures/gameClientStub.ts`, put in place by
`RFS_GAME_CLIENT_STUB`, a dev-server-only setting) and a throwaway wrapper that declares free rounds on
top of Synth Run's real service:

| moment | what the screen did |
|---|---|
| a trigger | the popup on the dark cover; SPIN pressed under it does nothing; `i`, −, + and SPIN dark |
| START | the plate drops 3 → 2 as the round starts; the balance does not move; STOP works |
| more won | "2 MORE" closes itself; the plate 1 → 3 |
| the page reloaded mid-feature | straight back into the remaining rounds, no popup, the running figure kept |
| the last round | the end popup, TOTAL 710,000; the win box RUNNING 710,000 |
| COLLECT | the plate gone, the controls live, TOTAL 710,000 in the win box until the next spin |
| the service fails three times mid-feature | each round "never played", the state asked again each time, the waits growing, the balance untouched, then the feature goes on |

The platform's log shows every free round "no debit".

## 3 · Defects found, and how they were classified

| what | class | state |
|---|---|---|
| `queueMicrotask` handed over bare throws "Illegal invocation" in a browser (never in Node): the game's code was dropped at START | **PRODUCT DEFECT, mine, never released** | fixed; found only by the live run. The drop itself worked as designed |
| the stand-in showed its "MORE" popup again after a round that was never played, because the state is unchanged; and a game would have waited for ever if another tab had played the last round (found by step 94's dry run) | **PRODUCT DEFECT, mine, never released** | fixed: the kernel tells the game `entered` again, with the server's fresh word |
| my live script waited on a history that stops growing | HARNESS FAULT | fixed |

## 4 · NOT done, NOT measured

- **D31, the RULES section from the game's data** is not in the seam: it was not in this step's needs. It
  is needed by gate 3 (**Q60**).
- **D28, home stays live:** true except while a popup is open, because every popup's cover blocks the
  whole stage (§6.5a). Same as every popup today.
- Step 69's timings were not repeated; the entry's frames were.
- The plate has no picture yet (`game.plate`, part of the art to come); on a bright background the text
  alone is hard to read.

## Files

| file | new / changed, and why |
|---|---|
| `ARCHITECTURE.md` | **§6.7, new**; a pointer from §19.6 |
| `client/src/core/gameClient.ts` | **new**: the seam's types, and all a game may import besides the comma formatter. In `core/` so the dependency points inward |
| `client/src/game/GameSeam.ts` | **new**: the seam's rules, with no DOM, so Node tests them |
| `client/src/game/gameClients.ts`, `gameClients.virtual.d.ts` | **new**: looks a game's client code up in the generated list; its type |
| `client/src/ui/GamePopup.ts`, `GamePlate.ts` | **new**: the one popup and the one line of text a game may show |
| `client/vite.config.ts` | generates the list. Without it the kernel would have to name games |
| `client/src/game/GameScreen.ts` | wires the seam; the generic reading of `nextRound`; `slot.state` asked again after a round never played; `window.gameSeam.read()` |
| `client/src/game/WinPresentation.ts` | the win box can roll a labelled running figure |
| `client/src/ui/Modal.ts` | a popup may have no button |
| `client/src/core/layout.ts`, `client/src/game/gameRegions.ts` | the plate's region, and its debug outline |
| `client/tsconfig.json`, `tsconfig.test.json` | type-check `games/*/client` with the client |
| `client/test/gameSeam.test.ts`, `kernelNamesNoGame.test.ts`, `fixtures/gameClientStub.ts` | **new**: the tests and the stand-in |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

`docs/team/ownership.json` needed no change: `games/*/client/**` was already the frontend's.

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm slot`, `pnpm platform`, `pnpm dev`; open Synth Run | exactly as before. `window.gameSeam.read()` → `attached: false` |
| `pnpm --filter @rfs/client test` | 60 pass |
| `$env:RFS_GAME_CLIENT_STUB="synth-run=test/fixtures/gameClientStub.ts"; pnpm dev`, then `window.gameSeam.read()` in Synth Run | `attached: true`, and the game still plays as before: the server declares no free round. Close that terminal afterwards |
| **break it:** in `client/src/game/GameSeam.ts` write `const freeGames = 1;` | "THE KERNEL NAMES NO GAME AND NO FEATURE" FAILS, naming the line. Remove it |
| **break it:** in `GameSeam.ts` remove `popupOpen ||` from `tryStart` | "a request made WHILE A POPUP IS OPEN waits" FAILS. Put it back |
| **break it:** with the stub on, put `throw new Error('x')` in its `entered` | one warning in the console, and Synth Run plays on. Remove it |
