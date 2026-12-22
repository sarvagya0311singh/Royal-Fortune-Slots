# Handoff — VR-service (step 95) · backend · 2026-12-22

**Ticket:** Viking Raid's slot service, LOCAL ONLY (step 95 of the owner's run 92–95)
**Agent:** backend
**Ready for:** Lead Review. Nothing is committed, pushed, packaged or deployed.

## What was done

- **`games/viking-raid/service/` is built and plays the whole game:** the base game, the scatter, the free
  games, the opaque state, `next` in every reply, and `gameData` in the config. Every number is read from
  the frozen maths files. None is typed in the code.
- **It agrees with the simulator exactly.** On 100,000 base spins and the 9,676 free games they won, every
  round and every total is the same: 0 differences.
- **47 tests pass.** 43 deliberate breaks were each caught, and every one of the 47 tests was failed by at
  least one of them.
- **Synth Run is untouched:** `pnpm golden` is same / same, and nothing under `games/synth-run` or
  `games/viking-raid/math` changed.
- **The session stopped once.** The lockfile had no entry for this package, so pnpm asked for an install.
  I reported it, the lead ran the install, and I went on. I ran no install.
- **Not done, on purpose:** no packaging, no deploy, no screen (VR-3), no end-to-end run through the
  platform (the lead's part 3 of this step).

## How a round works

| this round | scatters | free games left after it | `next` |
|---|---|---|---|
| paid | fewer than 3 | none: the state is `{}` | paid |
| paid | 3 or more | 8 | free, at this spin's bet |
| free, R left | fewer than 3 | R − 1 | free, or paid at 0 |
| free, R left | 3 or more | R − 1 + 5 | free |

3, 8 and 5 come from `freeGames.json`. `totalWin` is always that round's own line wins. The totals in the
state are for the screen, and the platform never credits them.

## The state, exactly (for the frontend, VR-3)

Present in every reply. Never null, never absent (Q51 a, Q55 a).

```jsonc
{}                         // nothing pending and nothing uncollected

{
  "v": 1,                  // the format's version
  "remaining": 7,          // free games left after this round
  "betLevel": 3,           // the locked bet: its index ...
  "totalBet": 500000,      // ... and its coins
  "awarded": 0,            // what THIS round awarded: 8 = trigger, 5 = retrigger, 0 = neither
  "triggerWin": 100000,    // the trigger spin's own line wins
  "featureWin": 5050000,   // the free games so far: FEATURE COMPLETED's TOTAL WIN (D37)
  "combinedWin": 5150000,  // the two together: FREE GAMES WIN during the feature (D42), and after COLLECT
  "complete": false        // true from the last free game until the next PAID spin (Q52 a)
}
```

- **Tell a trigger from a retrigger** by `awarded > 0` together with the result's `free` (false: a trigger;
  true: a retrigger). Do not compare with 8 or 5: those can be retuned.
- **After a return**, `slot.state` gives the state of the last settled round, so `awarded` may still say 8
  or 5 for a popup already seen. D39 says no START popup on a return, so act on `awarded` only when a round
  lands, never on entry.
- `remaining` counts games left AFTER the round. D38 wants the counter to drop as a game STARTS, so the
  screen takes one off when a free round starts, and the reply confirms it (or adds 5).
- A player's first-ever visit has `state: null` from the platform, not `{}`.
- 158 bytes at the top bet after 1,000 free games. The platform's limit is 16,384.
- **`gameData` in the config:** `{ "scatter": "SCATTER", "minScatters": 3, "baseAward": 8, "freeAward": 5 }`.

## What is refused

Each is a 400 with its reason, and nothing is rolled (Q53 a): a free round with no games left; a paid round
while games are waiting; a free game at another level than the locked one; a state that is not whole and
consistent (16 broken forms are tested, on free and paid rounds); a malformed request; forced stops with
the gate shut. A state of absent, `null` or `{}` means "no feature".

One case answers 500: a feature total past JavaScript's exact integers. It is not a cap (Q5); no real
feature can get near it.

## The tests

- **Parity.** The driver returns totals, not spins. So the test draws the driver's own stops (its
  generator, its seed), forces them through the built `spin()`, and carries `state` and `next` from each
  reply to the next request. Each round is compared with `scoreStops`, with the simulator's engine-free
  scorer, and with a separate counter of the feature. Then every total the driver returns is compared:
  triggers, retriggers, free games, the length of each feature, base and free wins, all four histograms.
  It also runs 5,000 base spins at each of the ten bet levels, and 20,000 rounds rolled by the service itself.
- **The one allowed difference:** the simulator scores a scatter-led line through a zero row and so returns
  an event worth 0. The service sends none. Those events are removed from the simulator's side, counted
  (4,277), and the count matches the driver's own.
- **Parity is not an RTP measurement.** This sample returned 94.976 %, about two standard errors above the
  exact 93.483876 % (one is about 0.75 points at 100,000 spins). The driver gets the same on the same stops.
- **Golden.** 100,000 paid spins with every feature played out: 1,070 triggers, 92 retriggers, 9,020 free
  games. The seed is that of the first real spin this service rolled on 4110.

| golden | hash |
|---|---|
| seed | `0ad7adb605d2bcc9da89a33a767d3aa6` |
| spin | `6c7f4f7c6e891cdd55757b0cef40fdd13cbf6a54fafcb7c650f908a943352491` |
| maths (seven files, not `math-spec.json`, Q50 a) | `42b86101b7eee39bcc1e92c263d7633285e7f1a3c14e11765fbdc007210eab32` |

- **Edge cases.** Stops found by hand and traced in comments; the test checks the screen before the result:
  trigger [16,10,6,9,9]; trigger from reel 1's second scatter [37,10,6,9,9]; 4 scatters [16,17,6,9,9]; 5 on
  each row; scatter-led line [16,3,3,0,0]; a wild beside a scatter [16,3,3,10,0]; a retrigger; the last
  game; a retrigger on the last game; 200 retriggers in a row; the clearing paid spin; a replayed request.

## The breaks

`test/breaks.ts` breaks the built service in memory while Node loads it, so nothing on disk is ever broken.
Result: 43 of 43 caught.

- **config:** port · gate-open · gate-stuck
- **maths loading:** zero-row · game-data · ceiling · spacing · spacing-wrap · rule-changed · two-names ·
  bad-count · default-level · one-copy (reel 1's second scatter removed) · spec-hashed
- **free games:** needs-four · needs-two · exactly-three · wild (counted as a scatter) · null-state ·
  trigger-uses-one · eight-more · last-game-ends · cap · win-not-added · complete-dropped · state-grows ·
  null-refused · sum-unchecked
- **the round:** not-cleared · bet-kept · bet-ignored · gate-misstated · scatter-scored · remembers ·
  seed-lost · free-unowed · paid-while-owed · bet-unlocked · shared-length · unsafe-total · reaches-out
- **others:** rng · base64

## The checks (pasted)

```
pnpm --filter @game/viking-raid-service test     # tests 47  # pass 47  # fail 0
  100,000 base spins · 1,137 triggers · 116 retriggers · 9,676 free games · longest feature 18 · 4,277 scatter-led lines, none sent
  won, in hundredths of the total bet: base 8,674,950 · free 822,650 · all 9,497,600 · 0 differences
  20,000 rolled rounds, 1,583 of them free · 0 differences
  started on 4110

pnpm golden            spin bfa6abac…b382 same · maths 4c1d4ed8…452c same
pnpm golden:viking     spin 6c7f4f7c…2491 same · maths 42b86101…ab32 same
pnpm math:validate     synth-run 36 rules, viking-raid 46 rules, all pass
pnpm lint              exit 0 (every file has exactly one owner)
test/breaks.ts         43 caught · every one of the 47 tests was failed by at least one break
```

The service was started on 4110 by its own test, twice (gate shut, then with `debug.env`), and stopped.

## Files changed

All new, all under `games/viking-raid/service/` except this note.

| file | explanation |
|---|---|
| `package.json` | The package `@game/viking-raid-service`: Synth Run's script names, three workspace dependencies. Its own package because a game's service is deployed by itself. |
| `tsconfig.json`, `tsconfig.test.json` | The build (src to dist), and the typecheck of the tests, which Node runs without checking. |
| `debug.env` | The one variable that opens the forced-stops gate. Read only by `pnpm slot:viking:debug`. |
| `src/config.ts` | Game id, math folder, port 4110, the gate. One place for each fact. |
| `src/math.ts` | Reads the seven files once at load, checks what the scoring depends on, builds the config, holds §9.3's ceiling (500 × the bet). Later: unchanged; a retune is a file edit. |
| `src/freeGames.ts` | The feature: counts scatters, checks the state handed back, works out the next state and `next`. The only file that knows what a free game is. Later: new display fields. |
| `src/spin.ts` | One round: check the request against its state, roll, score, answer. |
| `src/rng.ts` | The seed and the generator, the same algorithm as Synth Run's. A copy because no game may import another, and it cannot go in a package the browser loads. |
| `src/handler.ts` | The two routes, knowing no socket, so both wrappers share it. |
| `src/gate.ts` | Refuses to start on maths the validator rejects. |
| `src/index.ts` | The process on a port. |
| `src/lambda.ts` | The adapter AWS will call. Tested today; packaged by nothing. |
| `test/player.ts` | Plays the platform's part for every test: carries `state` and `next` as `spinProxy.ts` does. |
| `test/golden.ts`, `golden.test.ts`, `print-golden.ts`, `golden.json` | The hashes: computed, checked, printed, recorded. |
| `test/parity.test.ts` | Service against simulator. |
| `test/freeGames.test.ts` | The hand-traced cases and every refusal. |
| `test/definition.test.ts` | The config, and what the service refuses to start on. |
| `test/process.test.ts` | The real process and the Lambda adapter. Uses another port if 4110 is taken. |
| `test/breaks.ts` | Proof that the tests can fail. Run by hand (about 50 s); not in `pnpm test`. |
| `docs/handoffs/2026-12-22-backend-VR-service.md` | This note. |

## What the owner runs, and tries to break

1. `pnpm -r build`, then `pnpm slot:viking`. The banner shows 46 rules, port 4110, "3+ SCATTER give 8, then
   5 more", and the gate SHUT. Open http://localhost:4110/slot/viking-raid/config and find `gameData`.
2. Stop it and run `pnpm slot:viking:debug`: it shouts that the gate is open. In PowerShell:
   ```powershell
   $u = 'http://localhost:4110/slot/viking-raid/spin'
   $r = Invoke-RestMethod $u -Method Post -ContentType 'application/json' -Body '{"schemaVersion":1,"betLevel":3,"forcedOffsets":[16,10,6,9,9]}'
   $r.state      # remaining 8, awarded 8, triggerWin 100000
   $b = @{ schemaVersion = 1; betLevel = 3; free = $true; state = $r.state; forcedOffsets = @(16,3,3,0,0) } | ConvertTo-Json -Depth 5
   (Invoke-RestMethod $u -Method Post -ContentType 'application/json' -Body $b).state   # remaining 7, featureWin 5050000
   ```
   **Break it:** set `betLevel = 4` in `$b`, or remove `free = $true`. Each is refused with a 400 saying why.
3. `pnpm golden:viking`: both `same`. **Break it:** in `games/viking-raid/math/freeGames.json` set
   `"freeAward": 6`. `pnpm golden:viking` says MOVED twice, and `pnpm slot:viking` refuses to start (FG3).
   Put it back.
4. In `games/viking-raid/service`, run the breaks:
   `node --disable-warning=ExperimentalWarning --experimental-strip-types test/breaks.ts`

## The gate

`pnpm gate backend` not run: the tree holds the lead's and other agents' uncommitted work, so by step 78 the
lead session's snapshot check is the gate result. My paths are the ones in the table above.

## Open questions for the owner

1. **A stored state the service cannot read blocks that player in Viking Raid until someone repairs it.** By
   Q53 a, a broken state is refused and never repaired. The same state is sent on every spin, so every spin
   is refused. It can happen only through a defect or a hand edit of the database; no money moves.
   - (a) Keep it. The service's reason is in the platform's log, and the lead repairs the row by hand.
   - (b) The service drops a broken state and plays a paid spin. The player may silently lose free games.
   - (c) Build an admin tool to repair a state.
   - **Recommend (a):** it is loud and loses nothing. (c) can wait until it has happened once.

## What the next agent needs

- **The lead (the end-to-end check):** `pnpm slot:viking:debug` and `pnpm platform:local`. Trigger with
  [16,10,6,9,9], blank with [0,0,0,0,0], and retrigger with the trigger's stops. At level 3 a new player is
  under the player-level gate (level 2), so use levels 0 to 2 there: the trigger pays 0.2 × the bet.
- **The frontend (VR-3):** "The state, exactly" above.
- **The mathematician:** nothing. `tools/sim` was read only.
- **The release, later:** the Lambda `rfs-viking-raid` needs `math/` beside the code (all seven files). The
  root's `pnpm deploy` names Synth Run only.

## Proposed changes to lead-owned files

1. **`services/platform/src/slot/spinProxy.ts`, the hint on an upstream 400.** It says the maths refused "a
   bet level it does not have, or forced offsets with its debug gate shut". A refused state now arrives
   there too, so the hint can name the wrong cause. Proposed: add "or a game state that does not match the
   round". Also, Q53's text said the client would see 502; the code passes a 400 on as 400. I think the code
   is right (nothing moved either way), so only the record needs the correction.
2. **`ARCHITECTURE.md` §19.6:** "the counter … dropping as each free game starts" could say that the state's
   `remaining` is the count AFTER the round, so the screen takes one off at the start.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- 2026-12-22 · Step 95 · Backend · VIKING RAID'S SLOT SERVICE IS BUILT, LOCAL ONLY. Parity with the
  simulator's free-games driver: 0 differences over 100,000 base spins and 9,676 free games. Golden: spin
  `6c7f4f7c…2491`, maths `42b86101…ab32`. Why both: the golden says the service has not changed, the parity
  says the measured RTP is this service's.
- 2026-12-22 · Step 95 · Backend · THE GOLDEN'S 100,000 ARE PAID SPINS, WITH EVERY FEATURE PLAYED OUT, by one
  player whose state is carried throughout. Why: the free games, their clearing and `next` are then inside
  the hash.
- 2026-12-22 · Step 95 · Backend · THE LIST OF MATHS FILES IS ONE CONSTANT (`MATH_FILES`), used by the loader
  and by the maths hash (Q50 a). Why: a file the service starts reading cannot be left out of the hash.
- 2026-12-22 · Step 95 · Backend · A STATE'S AWARDS ARE NOT CHECKED AGAINST TODAY'S 8 AND 5, and a field the
  service does not know is ignored. Why: a pending feature outlives a retune (Q56 a) and a later display
  field.
- 2026-12-22 · Step 95 · Backend · THE CAN-FAIL PROOF IS A FILE (`test/breaks.ts`), breaking modules in
  memory. Why: it can be repeated, and an interrupted run cannot leave the service broken.
