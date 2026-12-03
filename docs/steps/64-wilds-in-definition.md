# Step 64 — `wilds` in the slot definition (contract, slot service, platform)

**§14 row 64**, unit 1 of the run 64–66 (the paytable's content), built to **the owner's ruling R3
(2026-12-03): the wild is said by the server.**

**Branch:** `dev`, committed as "Step 64: wilds in the slot definition". **Not pushed; `main`
untouched.** No maths, money or migration changed. **The contract and the slot service changed, so
the release order matters: the LAMBDA FIRST (§5).**

---

## 1 · WHAT CHANGED

| file | what changed | why | what would have broken otherwise |
|---|---|---|---|
| `packages/contracts/src/index.ts` | `SlotDefinition` gains `wilds: readonly string[]`, documented: which symbols substitute, for the paytable's RULES page; the evaluator still reads `symbols.json` itself; an older slot service sends none. The `symbols` note that said "`pays` and `substitutes` are deliberately NOT sent" is **rewritten to say what changed and why, with the old words quoted in it** | R3 | — (a new field) |
| `games/synth-run/service/src/math.ts` | `projectWildIds()`: the `symbols.json` ids whose `substitutes` is true, in file order; `DEFINITION.wilds` from it. The step-11 note on `projectSymbolIds` is kept as written; the new function says why `substitutes` now crosses the wire | R3; from the same parsed file as `WILD`, so the two cannot disagree | the build: the contract now requires the field (measured: `TS2741: Property 'wilds' is missing`) |
| `services/platform/src/slot/configProxy.ts` | **A comment only.** `wilds` travels by the existing `{ ...definition, balance }` spread; an older definition is forwarded with no `wilds` invented | the pass-through needed no code, so the line says it is deliberate | — |
| `ARCHITECTURE.md` | §12.1's example gains `wilds`, with a note (R1: an information screen, not §12.3's presentation; an old slot service sends none); §14 row 64 | the contract's documentation | §12.1 would no longer match the wire |

**New files:**

| file | what it is |
|---|---|
| `games/synth-run/service/test/definition.test.ts` | What the slot service puts on the wire about its symbols: `DEFINITION.wilds` is `['WILD']`; it equals `symbols.json`'s substituting ids read independently; it equals the evaluator's `WILD`; a wild is in `symbols` and has no paytable row. Beside the golden, not inside it: the golden pins the roll, this pins the payload, and each test file runs in its own process. Later: any projected field gets its case here when something starts reading it. |
| `services/platform/test/configProxy.test.ts` | The real `proxySlotConfig` with in-memory storage, a real player and session, and `fetch` standing in for the slot service: `wilds` arrives exactly as sent with the balance added, and a definition without `wilds` is forwarded unchanged (200, no field invented). No game is named: its definition is a made-up `test-game`. |

**`services/platform/package.json` and `tsconfig.test.json`:** the platform's `test` now **builds
the platform and its workspace dependencies first**, like the slot service's. The new test reads the
BUILT `proxySlotConfig`: its `.js` imports and `@rfs/server-log` exist only after `tsc`. Until now
the platform's only test (the signer) needed no build. **Decided without the owner** (§4).

## 2 · COMPATIBILITY — BOTH ORDERS, PROVED

Run locally. The "old" pieces are a git worktree of `main` (`cf32591`, the code live today), built
in the scratch folder and removed afterwards.

| case | slot service | platform | client | config the client held | a round |
|---|---|---|---|---|---|
| **A** — after the Lambda redeploy, before the merge (THE RELEASE ORDER) | **new** (:4100) | **old** (`main`) | **old** (`main`, :5174) | `wilds: ['WILD']`, forwarded by the old platform's spread and ignored by the old client | `SPIN_PRESSED READY_TO_STOP REELS_LANDED WINS_FOUND`, no console error |
| **B** — the order violated: merged with the Lambda NOT redeployed | **old** (:4110, no `wilds`, checked with `curl`) | **new** | **new** | no `wilds` field | `SPIN_PRESSED READY_TO_STOP REELS_LANDED WINS_FOUND`, no error but my own blocked fetch (the slot service has no CORS, as designed) |
| **C** — everything new | **new** | **new** | **new** | `wilds: ['WILD']` | `SPIN_PRESSED READY_TO_STOP REELS_LANDED NO_WINS` |

**The brief's "the RULES page then shows no wild section and logs once" is STEP 66's to build and
prove.** There is no RULES page yet, and no client code reads `wilds` (`grep -rn wilds client/src`
finds nothing). So the client CANNOT break on its absence today, which case B shows. Step 66, the
first reader, must treat an absent `wilds` as "no wild named": no wild section, one log line. This
is written into the handover (`docs/handover-run-64-66.md`).

**The packaged Lambda** (`pnpm deploy`, local only; no AWS): validated, packaged, and its handler
invoked from outside the repository with a Function URL event for `GET /slot/synth-run/config`, which
answered `status 200 wilds ["WILD"]`.

## 3 · THE PROOFS

```
SLOT SERVICE (pnpm --filter @game/synth-run-service test)
  without the projection (contract requires it):  build fails — TS2741: Property 'wilds' is missing … 'SlotDefinition'
  projection mutated to return []:                 not ok 1, 2, 3 (# pass 5 # fail 3)
  restored:                                        # pass 8 # fail 0   (5 new + the golden's 3; the golden still passes)

PLATFORM (pnpm --filter @rfs/platform test)
  as written:                                      # pass 10 # fail 0  (2 new + the signer's 8)
  mutation A — the proxy drops wilds:              not ok 1 - wilds reaches the SlotConfig exactly as the slot service sent it
  mutation B — the proxy invents wilds: []:        not ok 2 - an OLDER slot service (no wilds): forwarded as it came
  both mutations undone (`git diff` of the file empty before the comment was added)

GOLDEN — no maths changed:  spin 1f1cf5f8…b984 same · maths d15b7f71…476f same
```

## 4 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D64-1 | `wilds` is REQUIRED in the type (`readonly string[]`, as the brief writes it), and its note says an older slot service omits it | the type describes what this code sends. A reader must guard the wire (step 66) | make it optional |
| D64-2 | The platform forwards an absent `wilds` as absent, never `[]` | `[]` would mean "this game has no wild", which is a different fact from "this slot service is too old to say" | — |
| D64-3 | The platform's `test` builds first (`pnpm --filter @rfs/platform... build`) | the real `proxySlotConfig` is tested, not a copy; the slot service's golden already does the same | test a pure function in a file of its own |
| D64-4 | No client change in this step; "no wild section, logs once" moves to step 66 | there is no RULES page and no reader of `wilds` yet | — |

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (contracts 7, math-engine 58, platform **10**, client 7, slot service **8**) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** (no maths changed) |
| no `w/mixed` · no secret | yes |

## 6 · THE RELEASE — THE LAMBDA FIRST

The slot service changed, so **the Lambda is redeployed BEFORE `main` moves**. Then the merge
redeploys the platform and the client together. Case A above is the moment in between: the new
Lambda with the old platform and client, which works. The reverse (case B) also works, so a slip in
the order breaks nothing; the RULES page would simply have no wild to show.

On the Windows PC, PowerShell, from the repository root, **in a window WITHOUT the invoker file
loaded** (the `aws` CLI must be `rfs-admin`). These are step 37's commands, unchanged:

```powershell
git checkout dev
```
```powershell
docker build --target slot -t rfs-lambda-build .
```
```powershell
Remove-Item -Recurse -Force "$env:TEMP\rfs-lambda" -ErrorAction SilentlyContinue; New-Item -ItemType Directory "$env:TEMP\rfs-lambda" | Out-Null
```
```powershell
$c = docker create rfs-lambda-build; docker cp "${c}:/repo/.lambda/synth-run" "$env:TEMP\rfs-lambda\pkg"; docker rm $c
```
```powershell
tar.exe -a -c -f "$env:TEMP\rfs-lambda\synth-run.zip" -C "$env:TEMP\rfs-lambda\pkg" synth-run LAMBDA.json
```
```powershell
aws lambda update-function-code --function-name rfs-synth-run --zip-file "fileb://$env:TEMP\rfs-lambda\synth-run.zip" --region ap-southeast-2
```
```powershell
aws lambda wait function-updated-v2 --function-name rfs-synth-run --region ap-southeast-2
```
```powershell
aws lambda get-function-configuration --function-name rfs-synth-run --region ap-southeast-2 --query "{Status:LastUpdateStatus,Sha:CodeSha256}"
```

`Status` must be `Successful`. Then check the live game still plays: open
https://client-production-d98bf824.up.railway.app/, enter Synth Run and spin. It runs the OLD
platform and client against the NEW Lambda (case A), and must play exactly as before. **Only then**
merge `dev` to `main` (`git checkout main`, `git merge --ff-only dev`, `git push origin main`),
which redeploys the platform and the client.

## 7 · WHAT TO RUN AND TRY TO BREAK

| # | try this | what should happen |
|---|---|---|
| 1 | `pnpm test` | five packages pass: 7, 58, 10, 7, 8 |
| 2 | `pnpm slot`, then `curl.exe -s http://localhost:4100/slot/synth-run/config` and look for `wilds` | `"wilds":["WILD"]` |
| 3 | in `games\synth-run\math\symbols.json` set `"substitutes": true` on `9` as well; run `pnpm math:validate`, then `pnpm --filter @game/synth-run-service test` | `FAIL S4 · exactly one symbol substitutes`; the service refuses at load ("symbols.json declares 2 substituting symbols"), so a second wild never reaches the wire. Undo it: `git checkout -- games/synth-run/math/symbols.json` |
| 4 | in `games\synth-run\service\src\math.ts` make `projectWildIds` return `[]`; run #1 | three of the slot service's tests fail. Undo it |
| 5 | in `services\platform\src\slot\configProxy.ts` change the spread to `{ ...definition, wilds: [], balance }`; `pnpm --filter @rfs/platform test` | both new platform tests fail. Undo it |
| 6 | `pnpm golden` | both hashes `same` |
