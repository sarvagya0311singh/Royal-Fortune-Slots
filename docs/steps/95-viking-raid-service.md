# Step 95 — Viking Raid's slot service, LOCAL ONLY

**What this step did.** Viking Raid can be played, on this machine only. The **backend** built its slot
service on the frozen maths. The **lead** did the three prerequisites the owner had already answered, made
the game a workspace package with stand-in art, put it in the LOCAL lobby after Synth Run, and checked the
whole chain through the platform's API and its database.

**The screen is not built** (VR-3): no counter, no popups. The free games are checked through the API and
the database, and looked at in a browser with throwaway code.

**Nothing is deployed, packaged, committed or pushed.** No Lambda, no Railway, no change to production's
settings. Viking Raid's maths and all of `games/synth-run` are untouched.

## 1 · The lead: three prerequisites (the owner's step-91 word: "a lead step before the backend builds")

This run did not list them. The service cannot be built without the first, and the owner had answered all
three on 2026-12-20, so they were done here, before the backend was called.

- **Q49 a, the engine:** `SpinInput.scatter`, optional. A line led by the scatter is skipped, with no
  event. Without it the engine throws, as before, on a symbol with no paytable row. Three tests.
  `pnpm golden` same / same.
- **Q54 a, the platform:** the level gate is not asked on a FREE round, in both storages. One test: a free
  round owed at a bet the player's level no longer opens is played; a paid one at that bet is refused 403.
- **Q51 a and Q4, ARCHITECTURE §19.4–§19.6:** Viking Raid's `state` IS the free-spins entry (`{}` when
  none, never null); `null` still means "this game holds no state"; a game sends no events of its own.
  §8.3 gains the scatter's rule. `SlotDefinition.gameData` (§19.4, optional) is in the contract.

## 2 · The lead: scaffolding

- **The package:** `games/viking-raid` (`package.json`, `tsconfig.json`, `src/index.ts`), empty like
  Synth Run's; the lockfile gains it and its service.
- **THE STAND-IN ART** (`games/viking-raid/assets`), made by `tools/assetgen/standins.py`:
  - Synth Run's picture FILES, byte for byte, under Viking Raid's ids, tier for tier: HELMET = the cat,
    AXE = the robot, LONGSHIP = the car, RAVEN = the cassette, the wild and the five ranks each their own;
  - a generated scatter: a red shield with two horns, no word;
  - **every picture is marked `"standIn": true`, with its licence and source. NONE MAY SHIP** (VR-ART).
  - The slot's cover therefore says SYNTH RUN for now.
- **LOCAL ONLY, by configuration.** A game is now in the lobby exactly when the platform has its slot
  service's address (`catalog/games.ts`). `services/platform/local.env` and `compose.yaml` name Viking
  Raid's; production's `SLOT_SERVICES` does not, and neither does the default. A test runs both.
- **Commands:** `pnpm slot:viking` (:4110), `pnpm slot:viking:debug`, `pnpm platform:local`,
  `pnpm golden:viking`. `pnpm slot`, `pnpm platform` and `pnpm golden` are unchanged.
- **A KERNEL BUG FIXED (PRODUCT DEFECT, pre-existing):** `GameScene.ts` asked every game's pack for
  `symbol.pic1`, one of Synth Run's symbols. Viking Raid's screen could not have opened. It now asks the
  pack for the game's own symbols.

## 3 · The backend: the service (one call, resumed once)

`games/viking-raid/service`, Synth Run's pattern: 9 source files, 10 test files, its own package. The rules
are in one file, `src/freeGames.ts`; every number is read from the maths folder.

**The state, in every reply** (Q55 a): `{}`, or `{ v, remaining, betLevel, totalBet, awarded, triggerWin,
featureWin, combinedWin, complete }`. `next` is in every reply. A request that disagrees with its state is
refused (Q53 a).

| check | result |
|---|---|
| its tests | **47 pass, 0 fail** |
| **PARITY with the simulator's free-games driver**, 100,000 base spins | **0 differences**: 1,137 triggers, 116 retriggers, 9,676 free games, every round and every total |
| parity at all ten bet levels, and on 20,000 rounds the service rolled itself | 0 differences |
| **GOLDEN**, 100,000 paid spins with every feature played out | spin `6c7f4f7c…2491`, maths `42b86101…ab32` (the seven files it reads, not `math-spec.json`, Q50 a): **same / same** |
| the tests can fail | 43 deliberate breaks, all caught; each of the 47 tests failed by at least one |

Parity does not measure RTP: that sample returned 94.976 %, about two standard errors above the exact
93.483876 %, and the simulator's driver gives the same figure for the same stops.

**The call stopped once, correctly:** pnpm asked for an install, which it had been told never to run. The
cause was the lead's: a temporary `package.json` was removed, and a later pnpm run dropped the lockfile
entry (HARNESS FAULT). The lead installed with the backend's own file in place, and the same agent finished.

**The per-agent check: PASS**, 24 paths, all its own. While it ran the lead edited nine files of steps
93–94; the check named those as the lead's, and they are. Usage: 369,739 tokens, 111 tool uses.

## 4 · The lead: end to end, LOCAL

Platform on a fresh Postgres, both real slot services, forced stops through Viking Raid's debug gate (shut
in every other run). **14 checks, all pass, run four times.** Every figure is compared with the script's
own ledger.

- the lobby lists Synth Run, then Viking Raid; a new player has no state, next round paid;
- 15 base spins: every debit, win and XP right;
- **a trigger at 300,000 → 8 free games. No debit, at the locked 300,000, though the client asked for
  100,000 and 200,000; no XP**;
- **a retrigger with five scatters → 5 more**; a retrigger ON THE LAST GAME: 0 → 5, not over;
- **left and returned in a new session:** the same state, the same balance;
- a paid Synth Run spin in between: Synth Run has no state, Viking Raid's games still wait;
- a lost reply asked again: the same round, one game used;
- **three tabs at once:** one or two played, the stale ones refused 409, no game counted twice;
- 18 games played (8 + 5 + 5), TOTAL WIN 23,340,000; the next round paid, then the state `{}`;
- **the money: 50,000,000 + 22,070,000 of ledger = the wallet = the script's own count.** 18 paid rounds,
  18 debits; 18 free rounds, no debit.

*My first version of this check won nothing in its free games, so it proved too little. It was changed to
stops that pay, and run again.*

**In a browser**, on the stand-in art:
- the lobby with both games; Viking Raid opens, spins, shows its own pays (1,000,000 for five of the top
  symbol at 100,000);
- **with no game client code** the player's own SPIN plays the free games: the balance does not move;
- **with throwaway client code outside the repository** (not VR-3) the whole feature plays through step
  93's seam: FREE GAMES, the counter, FREE GAMES WIN, FEATURE COMPLETED, COLLECT;
- no console error.

**In Compose** (all five containers, built from this tree, since removed): both games in the lobby; on its
OWN random stops, 260 paid spins with 2 natural triggers and 16 free games, no balance wrong; forced stops
refused 400 (the gate is shut); the client and the stand-in pack served.

## 5 · The checks (final tree)

| check | result |
|---|---|
| `pnpm -r build` · `pnpm lint` | exit 0 · exit 0 |
| `pnpm test`, with a throwaway Postgres so its tests RAN | **273 pass, 0 fail, 0 skipped**: contracts 7 · math-engine 62 (59 + 3) · platform 33 (30 + 3) · client 60 (44 + 16) · Synth Run service 18 · **Viking Raid service 47** · simulator 46. Without the database, 5 of the platform's are skipped by name |
| `pnpm math:validate` | Synth Run 36, Viking Raid 46, all pass |
| `pnpm golden` | spin `bfa6abac…b382` **same**, maths `4c1d4ed8…452c` **same** |
| `pnpm golden:viking` | spin `6c7f4f7c…2491` same, maths `42b86101…ab32` same |
| `pnpm sim`, both games | 93.592988 % and 93.483876 %, PASS, as before |
| `games/viking-raid/math`, `games/synth-run` | no file changed |
| line endings · secrets | no `w/mixed` · none |

These are the checks of steps 92–94 as well: this is the tree they ended in.

## 6 · NOT done, NOT measured

- **VR-3's screens.** Until then a player sees no counter and no popup.
- The service has never run as a Lambda. Its adapter is written and tested in-process; packaging it is its
  release's work.
- LEVEL UP on a trigger spin should wait until COLLECT (the frontend's note). Read in the code, not seen.
- BL-1: a stored state whose level and bet no longer match the ladder is refused. "A ladder only grows"
  (A77-4) prevents it; BL-1 must keep that true.

## 7 · The release note, FOR LATER

1. **Viking Raid's own art first (VR-ART). It blocks the release.** Today every picture is a stand-in.
2. A NEW Lambda, `rfs-viking-raid`, in **ap-southeast-2** (P7). `pnpm deploy` packages Synth Run only
   today; the package needs `math/` beside the code, all seven files.
3. The platform with migration 009, then the client (steps 89–93).
4. LAST, `viking-raid=<its address>` in production's `SLOT_SERVICES`: that one setting puts it in the lobby.
5. Synth Run's Lambda is not redeployed: the engine's new option is absent for it, and its golden is same.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `packages/math-engine/src/index.ts`, `test/evaluateSpin.test.ts` | lead | the scatter option (Q49 a), three tests |
| `services/platform/src/storage/{InMemory,Postgres,}Repository.ts`, `test/gameState.test.ts` | lead | no level gate on a free round (Q54 a), one test |
| `services/platform/src/slot/spinProxy.ts` | lead | an upstream 400's hint names a refused game state (the backend's proposal) |
| `packages/contracts/src/index.ts` | lead | `gameData` (§19.4) |
| `ARCHITECTURE.md` | lead | §8.3, §19.3–§19.6, §19.8 |
| `games/viking-raid/{package.json,tsconfig.json,src/index.ts}`, `pnpm-lock.yaml` | lead | the package |
| `games/viking-raid/assets/**`, `tools/assetgen/standins.py` | lead | the stand-in pack and what makes it; both go when VR-ART delivers |
| `services/platform/src/catalog/games.ts`, `local.env`, `package.json`, `test/catalog.test.ts` | lead | in the lobby only with a service address; the local setting; two tests |
| `package.json`, `compose.yaml`, `Dockerfile` | lead | the local commands; Viking Raid in Compose |
| `client/src/game/GameScene.ts` | lead | asks the pack for the game's own symbols |
| `games/viking-raid/service/**` | backend | **new**: the service and its tests (each file explained in its note) |
| `docs/handoffs/2026-12-22-backend-VR-service.md` | backend | its note |
| `docs/handoffs/2026-12-22-project-manager-run-92-95.md`, `docs/board/**` | project manager | VR-4, VR-3, Q59–Q63 |

## What the owner runs, and tries to break

After `pnpm -r build`, four terminals: `pnpm slot` · `pnpm slot:viking:debug` · `pnpm platform:local` ·
`pnpm dev`. Open http://localhost:5173/.

| run | expect |
|---|---|
| the lobby | Synth Run, and a plain Viking Raid tile beside it |
| open Viking Raid (the cover says SYNTH RUN: a stand-in) and spin | it plays |
| in the console: `window.spinSource.debugForceOffsets([16,10,6,9,9])`, then SPIN | three scatters. `window.slotState().state.remaining` is 8, and − and + go dark |
| SPIN again, a few times | the balance never drops; `remaining` counts down |
| go home, come back | the free games still wait |
| `pnpm --filter @game/viking-raid-service test`; `pnpm golden:viking` | 47 pass; same / same |
| `pnpm platform` instead of `platform:local` | Viking Raid is not in the lobby |
| **break it:** in `games/viking-raid/service/src/freeGames.ts` change `playing.remaining - 1` to `playing.remaining`, and run its tests | many FAIL: the free games never end. Put it back |
| **break it:** in `packages/math-engine/src/index.ts` delete the `scatter` line that says `continue`, and run its tests | "A LINE LED BY THE SCATTER" FAILS: the engine throws. Put it back |
