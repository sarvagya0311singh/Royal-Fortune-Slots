# Step 102 — Q75's words; BL-1 parked

**What this step did.** After a lost connection, the notice about a FREE game that never reached the server now says
**GAME NOT PLAYED**, and speaks of no bet (the owner's Q75 a). A paid spin still says BET NOT TAKEN. And BL-1 went
back to Backlog: the owner leaves the bets as they are for now. Nothing is deployed.

## How

- `notPlayedShort(declared)` in `client/src/core/slotState.ts`, beside Q66's `notPlayedNotice`: the words are chosen from
  how the server had declared the round when it was pressed. No feature is named.
- The screen hands that declaration to the notice with the server's balance; `ConnectionOverlay.ts` prints it.

| the round that was lost | the notice |
|---|---|
| paid | SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / BET NOT TAKEN · BALANCE … |
| free | SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / GAME NOT PLAYED · BALANCE … |

## The proofs

- **One new test, both cases:** written first and seen to fail; on a throwaway copy with the words forced to "paid" it fails,
  and the unbroken control passes.
- **Live** (headless Chrome, the local stack behind `pnpm drop-proxy`, which cut the connection just before the round
  reached the platform): a paid spin and a free game, each with its own words; the balance untouched; after CONTINUE the
  free games went on by themselves. `docs/art/vr-3/11-free-game-lost-with-the-connection.jpg`.
- **The project manager's per-agent check:** PASS, 2 paths, both its own: `docs/board/BOARD.md` and its note. Usage 92,082 tokens,
  31 tool uses, 94 s.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; 315 tests: 310 pass, 0 fail, 5 skipped (they need a
throwaway Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same; no `w/mixed`, no secret; no
maths, service or platform file changed.

## Files

| file | new / changed, and why |
|---|---|
| `client/src/core/slotState.ts` | `notPlayedShort`: here because Node can test it, and Q66's choice is here |
| `client/src/ui/ConnectionOverlay.ts` | prints it. Otherwise a free game would still speak of a bet |
| `client/src/game/GameScreen.ts` | hands over how the round was declared |
| `client/test/slotState.test.ts` | the test |
| `docs/art/vr-3/11-free-game-lost-with-the-connection.jpg` | **new**: the screen |
| `docs/board/BOARD.md`, the project manager's note | BL-1 in Backlog, with a link to its design |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines; this record is new, one per step |

## What the owner runs, and tries to break

`pnpm slot` · `pnpm slot:viking:debug` · `pnpm platform:local` · `pnpm drop-proxy` · and the client through the proxy:
`$env:VITE_PLATFORM_URL="http://localhost:4201"; pnpm dev` (close that terminal afterwards).

| run | expect |
|---|---|
| open http://localhost:4201/__mode?m=dropSpinBefore, then SPIN in Viking Raid | the notice: BET NOT TAKEN |
| force `[16,10,6,9,9]`, START, and open that address again in mid-feature | the notice: GAME NOT PLAYED. CONTINUE, and the games go on |
| **break it:** in `slotState.ts` change `=== 'free'` to `=== 'paid'` in `notPlayedShort`, run `pnpm --filter @rfs/client test` | "A ROUND LOST WITH THE CONNECTION" FAILS. Put it back |
