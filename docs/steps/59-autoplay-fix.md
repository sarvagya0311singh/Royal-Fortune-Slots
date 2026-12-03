# Step 59 — A hold in PRESENTING turns autoplay on

**§14 row 59** (the owner's bug report, 2026-12-03: *"autoplay does not work"*), built to **the
owner's ruling of 2026-12-03, option (a)**: *a hold in PRESENTING means autoplay.*

**Branch:** `dev`, committed as "Step 59: a hold in PRESENTING turns autoplay on". **Not pushed;
`main` untouched.** No server, contract or migration changed. The money path is unchanged: the
first autoplay spin from PRESENTING is the same `SPIN_PRESSED`, asked through the same `mayPress`,
that a tap there sends.

---

## 1 · THE CAUSE, AND WHY THERE IS NO BISECT

Found by the first session's reproduction (`docs/run-59-62-close.md` §2). After a MANUAL win the
machine stays in `PRESENTING`: Stage B cycles the lines "until the player presses spin" (§11.2).
§10.4 gave a hold a meaning only in `IDLE` (`SPIN_BUTTON_INTENTS.hold.PRESENTING` was `null`), so a
hold there swept the fill to full and did nothing, with SPIN still showing. From `IDLE` a hold
always worked.

**No bisect, because there is no bad commit.** The `null` dates from `92a17f3` (2026-09-26), and
`e0ec44f` behaves the same as `dev` did. Classified **PRODUCT DEFECT** (a gap in §10.4's table),
not a regression. The brief's suspect, step 56 disabling the sprite mid-hold, was **rejected**: SPIN
stays enabled through SPINNING and STOPPING (close §2).

## 2 · THE RULING, AND WHAT FOLLOWED FROM IT

| file | what changed | why | what would have broken otherwise |
|---|---|---|---|
| `client/src/game/SpinButtonIntents.ts` | `hold.PRESENTING`: `null` → `'AUTOPLAY'`; the comment table's row 4 reads "IDLE or PRESENTING", with the old words, the date and the ruling beside it | the ruling | the bug: a hold on a win did nothing |
| `client/src/game/Autoplay.ts` | `start()` fires from `PRESENTING` as well as `IDLE` (`fire()`, so `mayPress` is still asked) | the autoplay start path the ruling names. Turned on in `PRESENTING`, autoplay used to wait for an `IDLE` that Stage B never reaches, so the hold's cell alone would have changed nothing on screen. `PRESENTING → SPIN_PRESSED → SPINNING` is an existing row of the machine; nothing assigns `state` | autoplay "on" with nothing spinning, until the player tapped. That tap then turns autoplay OFF (§10.4 row 5), so autoplay would never run |
| `ARCHITECTURE.md` | §10.4 row 4 amended, with the old words, the date and the ruling beside it; the summary line "hold 600 ms = auto (IDLE or PRESENTING)"; §14 row 59 | the ruling: keep the old words beside the new, as the 2026-09-25 `STOPPING` amendment did | — |
| `ERRATA-design-brief.md` | an entry: the brief's §7 says "hold 600 ms (in `IDLE`)", and the architecture now says otherwise | the errata lists every place the architecture supersedes the brief | a conflict nobody recorded |

**What did not change, checked rather than assumed:**
- `faceFor` reads the TAP row (`intentFor('tap', …)`). The face becomes AUTO the moment autoplay
  is on, as it always has.
- The enablement reads the tap row and autoplay's boolean, so SPIN is already live in PRESENTING,
  and `i` goes grey while autoplay runs.
- The subscription in `Autoplay.ts` still fires on `IDLE` only. During a run the machine reaches
  `PRESENTING` on every win and must play the autoplay variant, not be cut short.

## 3 · THE CLIENT'S FIRST TESTS — NEW FILES

| file | what it is |
|---|---|
| `client/test/spinButton.test.ts` | §10.4's hold and the autoplay start. Seven tests: the ruling's cell and `intentFor('hold', 'PRESENTING')`; the rest of the hold row unchanged; a tap unchanged (in PRESENTING it spins once; during autoplay any gesture turns it off); the machine's `PRESENTING → SPIN_PRESSED` row; autoplay started in PRESENTING fires once; started in IDLE fires, started mid-round waits; started in PRESENTING with an unaffordable bet fires nothing and turns off. Later: every new §10.4 row gets its cases here first. |
| `client/test/extensionless.mjs` | A resolve hook (`node:module`'s `registerHooks`): the client's source imports its own files without an extension, which Vite resolves and Node does not. Exists so the client can use Node's own test runner, like the other four packages, with **no runner added** (debt 127 left a runner, a dependency, to the owner). |
| `client/tsconfig.test.json` | The tests, typechecked and never emitted, as `packages/contracts` does. It extends the client's own config, so the source is checked as the build checks it. |

`client/package.json` gains `typecheck` and `test` (with notes), and **`@types/node` as a
devDependency**: types only, the same `^22.10.2` the other packages use (it resolves to the
22.20.1 already in the lockfile, so nothing new was downloaded). It replaces nothing and adds no
runtime code. The client's own `tsconfig.json` still names only `vite/client`, so its source cannot
use Node's types by accident. The root's `pnpm -r test` picks the client up with no root edit.

**Debt 127 stays open for the reels:** `ReelSpin.ts` reads `import.meta.env.DEV`, which only Vite
provides. These two files read nothing of the kind, and the machine in the test is a fake for the
same reason (`SpinFsm`'s log reads it).

## 4 · THE PROOFS

```
THE TEST, BEFORE THE CHANGE (table and Autoplay.ts as on dc4ae3d):
  not ok 1 - the ruling: a hold in PRESENTING means autoplay (intentFor('hold', 'PRESENTING'))
  not ok 5 - autoplay turned on in PRESENTING fires its first SPIN_PRESSED at once
  not ok 7 - autoplay turned on in PRESENTING with a bet the player cannot afford fires nothing and turns off
  # pass 4  # fail 3
AFTER:  # pass 7  # fail 0

IN THE BROWSER (local: pnpm slot, the platform in memory, pnpm dev; pointer events on the canvas)
  a tap in IDLE (mouse)                  → 1 spin, autoplay off, back to IDLE
  a tap in PRESENTING after a win (touch)→ PRESENTING->SPINNING, 1 spin, autoplay off
  a HOLD in PRESENTING after a win (mouse, 900 ms):
      before: PRESENTING, face SPIN, i = bar.info
      first transition PRESENTING->SPINNING (SPIN_PRESSED); at 1 s: autoplay on, face AUTO, i = bar.info.disabled
      16 s: 5 spins; i = bar.info.disabled at every transition
      a tap (during STOPPING) → autoplay off, the reels stop; 0 spins after it; IDLE, face SPIN, i = bar.info
  a HOLD in IDLE (touch, 900 ms):
      IDLE->SPINNING, autoplay on; turbo tapped ON (mouse) at 6 s → true; OFF (touch) at 14 s → false
      5 spins; i grey throughout; a tap → autoplay off; 0 spins after it; IDLE, i live
```

**Not covered:** a real long press with a real mouse or finger. The browser tools cannot hold a
button, so the holds were pointer events dispatched on the canvas, through Pixi's own hit-testing
and the recogniser's own listeners. The owner's proof below is the real one.

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (7, 8, 58, **7**, 3: the client's 7 are new) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same |
| no `w/mixed` · no secret | yes |

## 6 · WHAT TO RUN AND TRY TO BREAK

```powershell
pnpm -r build
```
```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| # | try this | what should happen |
|---|---|---|
| 1 | spin by hand until a spin WINS; while the lines cycle, hold SPIN | the fill sweeps; at 600 ms the button reads AUTO and the reels start; it keeps spinning, wins included |
| 2 | while autoplay runs, try `i` | grey, does nothing |
| 3 | tap the button during autoplay | the reels stop and no next spin starts; SPIN comes back, `i` lights |
| 4 | after a win, TAP (do not hold) | exactly one spin, no autoplay |
| 5 | hold from a quiet IDLE (the last spin lost), with a mouse and in DevTools' touch mode | autoplay, as before |
| 6 | during autoplay, toggle turbo on and off | the reels speed up and slow down; autoplay carries on |
| 7 | `pnpm --filter @rfs/client test` | `# pass 7` |
| 8 | in `client/src/game/SpinButtonIntents.ts` put `PRESENTING: null` back in the hold row; run #7, then #1 | test 1 fails ("a hold in PRESENTING means autoplay"), and the hold on a win does nothing again. Undo it |
| 9 | in `client/src/game/Autoplay.ts` make `start` fire on `IDLE` only; run #7, then #1 | tests 5 and 7 fail; in the game, AUTO shows but nothing spins until you tap, and that tap turns autoplay off. Undo it |
