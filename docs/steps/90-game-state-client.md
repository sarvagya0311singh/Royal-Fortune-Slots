# Step 90 — The slot cover waits for the player's state (PL-1, client side)

**What this step did.**
- **On entering a slot, the client now asks `slot.state`** (step 89's new read), side by side with
  the renderer chunk, the asset pack and the config.
- **The slot cover (step 69) builds nothing and reveals nothing until all four have arrived.** L1–L8
  are unchanged: the pictures, the GPU upload, the 0.8 s hold and the one-frame reveal all come after.
- **For Synth Run the answer is always "no state, next round paid"**, and the game behaves exactly as
  before.
- **An OLDER platform answers 404**: the client reads that as "no state", and says so once per page
  (C77-21).
- **What arrives is KEPT, not acted on:** the state on entry, then the state and declaration from every
  spin result. It is for the game's own client code later (VR-3). No feature screen was added, and
  nothing in the kernel names a feature.

Nothing is committed, deployed or released.

**Why:** the owner's plan item B (PL-1), the client half of ARCHITECTURE §19.6, after step 89's server
half.

---

## 1 · What was built

| piece | what it does |
|---|---|
| `SpinSource.state(gameId)` | new on the interface; the HTTP source asks `GET /slot/:gameId/state`, the socket source sends the frame `slot.state`. Neither needs `join` first |
| `core/slotState.ts`, `readSlotState` | **new**, shared by both sources: checks the answer (schemaVersion, the same `gameId`, a readable `nextRound`) and returns it as sent. **A 404 → "no state, next round paid"**, with one warning per page. Any other refusal rejects, so the screen's existing error box shows it, as it does for the config |
| `core/slotState.ts`, `entryStateAfter` | the state and declaration after a spin, read from the result. An older platform's reply has neither, which reads as none / paid (D64-2). The client computes nothing |
| `core/coverSequence.ts`, `slotEntryArrived` | **the one wait before anything of the game is built**: the chunk, the pack, the config AND the state. The state is a REQUIRED part of its input, so a caller cannot leave it out |
| `GameScreen.#boot` | uses `slotEntryArrived` in place of step 69's `Promise.all` of three; keeps the answer in `#entryState`, and updates it from every spin result and recovered round |
| `window.slotState()` | a debug handle, in the family of `window.slot`: what the server last said. Null when no game screen is up |
| `core/netSummary.ts` | the dev network log names the answer: `SlotState  synth-run · no state · next round paid` (it printed "UNRECOGNISED payload"). It never prints the state's contents |

**The net layer passes a spin reply's new fields through untouched.** Both sources return the reply's
body as it came. They did already, and nothing was changed there. It is proved live below, because
`window.slotState()` after a spin is read from those fields.

## 2 · The proofs

**`client/test/slotState.test.ts`: 8 tests, 8 pass.**
- **THE COVER CANNOT REVEAL BEFORE THE STATE ARRIVES.** With the chunk, the pack and the config all in
  and the state pending, `slotEntryArrived` stays pending. Releasing the state releases it.
- The config is still awaited (L1–L8 unchanged).
- A refused `slot.state` fails the entry like a refused config does.
- **An older platform's 404**, in both transports' message forms: "no state, next round paid", warned
  ONCE for three entries.
- Any other refusal rejects (401, 500, no reply).
- An answer for another game, a wrong schema, or an unreadable next round is refused.
- An old spin result reads as none / paid; a new one is taken as sent.

**Each test shown able to fail.** One thing was broken at a time in the new source, then the file was
restored byte for byte:

```
FAILS  the cover no longer waits for the state      -> 1 (THE COVER WAITS FOR THE STATE), 3
FAILS  an old platform's 404 not read as no state   -> 4
FAILS  the 404 warning said on every entry          -> 4
FAILS  every refusal read as no state               -> 5
FAILS  another game's answer accepted               -> 6
FAILS  an unreadable next round accepted            -> 6
FAILS  a spin result's fields ignored               -> 8
every break was caught
```

**Live, in the browser** (the desktop app's browser pane, the dev server, Synth Run's real slot
service):
- **The new client against the new platform (step 89):**
  - lobby → Synth Run: the cover showed the splash, then the game in one frame;
  - the console shows `→ WS slot.config #2` and `→ WS slot.state #3` sent together, then
    `← 200 WS slot.state #3 … SlotState  synth-run · no state · next round paid`, then `all four
    arrived … state none, next round paid · building the scene`;
  - `window.slotState()` = `{"schemaVersion":1,"gameId":"synth-run","state":null,"nextRound":{"kind":"paid"}}`
    on entry, and the same after three spins (read from the spin results);
  - the paytable reads as before (10,000 for every three of a kind at 100,000);
  - no console error from this page load. The only errors listed were from an earlier load, when the
    step-89 platform was stopped with the tab open.
  - A hard refresh onto `/synth-run` held the cover while every picture downloaded cold under the dev
    server, then revealed the game (step 69's L1, unchanged).
- **The new client against the OLD platform** (`HEAD`, built in a throwaway git worktree outside the
  repository, since removed):
  - `curl` of the route answered `404 no route for GET /slot/synth-run/state`;
  - in the browser, `← 404 WS slot.state #4 … no frame type 'slot.state'`, then ONE warning: "the
    platform answered 404: it is older than step 89 … Read as "no state, next round paid" … said once
    per page";
  - the game revealed, and two spins played; `window.slotState()` = no state, paid;
  - back to the lobby and in again: `← 404 WS slot.state #9`, and **no second warning**.
- Only the socket transport was driven live; it is the client's default. The HTTP source's 404 is the
  same rule in the same function, proved in the tests with the HTTP message form.

**Not measured in this step:** step 69's DevTools frame captures and timings, so the cover's extra
wait was not timed. The state is asked side by side with the config and answered in 3–26 ms locally,
against the config's 12 ms, so it is not the slowest of the four. That is reasoned from those logs,
not measured frame by frame.

## 3 · The checks

| check | result |
|---|---|
| `pnpm -r build` | exit 0 |
| `pnpm lint` | exit 0 |
| `pnpm test` | **199 pass, 5 skipped, 0 fail**: contracts 7 · math-engine 59 · platform 25 + 5 skipped (the Postgres tests, skipped by name without `RFS_TEST_DATABASE_URL`; all 30 ran and passed in step 89) · **client 44** (36 + 8) · Synth Run service 18 · simulator 46 |
| `pnpm math:validate` | both games pass (36, 46 rules) |
| `pnpm golden` | same / same |
| line endings, secrets | no file `w/mixed`; no secret |

## 4 · Files

| file | new / changed, and why |
|---|---|
| `client/src/core/slotState.ts` | **new**: reading `slot.state` and a result's state, and the 404 rule, in ONE place for both transports. Kernel, because it names no game or feature. It imports nothing that reads Vite's env, so Node can test it |
| `client/src/core/SpinSource.ts` | **changed**: `state(gameId)`. Without it neither transport could ask |
| `client/src/core/net/HttpSpinSource.ts`, `SocketSpinSource.ts` | **changed**: `state()` through `readSlotState`, and the HTTP path |
| `client/src/core/coverSequence.ts` | **changed**: `slotEntryArrived`, the cover's wait, with the state required |
| `client/src/game/GameScreen.ts` | **changed**: the wait, `#entryState` (kept from entry and from each result), `window.slotState`, two dev log lines. Without it the cover would reveal regardless of the state |
| `client/src/core/netSummary.ts` | **changed**: the `SlotState` summary line |
| `client/test/slotState.test.ts` | **new**: 8 tests |
| `ARCHITECTURE.md` | §19's note: §19.6's generic first part built |
| `docs/steps/90-game-state-client.md`, `docs/decisions.md`, `CLAUDE.md` | this record, the lines, the current-step line |

## 5 · Release note (later; nothing is released)

The client goes after step 89's platform (`docs/steps/89-game-state-server.md` §5). If it went first,
every entry would meet the old platform's 404, read it as "no state", and warn once per page. That
works, so the order is a preference, not a hazard.

## 6 · What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm slot`, `pnpm platform`, `pnpm dev`; open Synth Run | the cover, then the game as before. In the console (`log net,scene`): `slot.state` beside `slot.config`, and `all four arrived` |
| in the console: `window.slotState()` | `{ schemaVersion: 1, gameId: 'synth-run', state: null, nextRound: { kind: 'paid' } }`; after a few spins, the same |
| `pnpm --filter @rfs/client test` | 44 pass (8 new) |
| **break it:** in `core/coverSequence.ts` replace `parts.state` in `slotEntryArrived` with `Promise.resolve(null as S)` | test 1 FAILS: the cover would reveal before the state arrives. Put it back |
| **break it:** in `core/slotState.ts` change `!== 404` to `=== 404` | test 4 FAILS, and against an old platform the game would not open at all. Put it back |
| **break it:** stop `pnpm platform` and run a step-88 (`HEAD`) platform instead, then open Synth Run | the game opens; ONE warning "older than step 89"; leaving and coming back does not warn again |
