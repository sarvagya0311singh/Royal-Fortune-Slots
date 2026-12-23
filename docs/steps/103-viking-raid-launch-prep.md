# Step 103 — Viking Raid's launch prep (NOTHING deployed)

**What this step did.** When the owner has signed gate 3 and VR-ART is in, Viking Raid can go live by following one page.
This step made the packaging tool work for any game, wrote that page, and made a check that refuses the release while
the art is borrowed. **No AWS call was made, nothing was uploaded, and no production setting changed.** The invoker's key
file was not opened.

## 1 · The deploy tool packages any game

`pnpm deploy games/<id>`. A bare `pnpm deploy` packages nothing now: it lists the games. With two of them, a silent default
would one day package the wrong one. **Two checks that a release made by hand are in the tool:**
- the packaged maths files are the repository's, **byte for byte**, none missing, none extra;
- **the PACKAGE ITSELF plays the game's golden**, in the copy outside the repository: what is hashed is the code and the
  maths that ship. Both hashes must say `same`.

| | files | bytes | golden, played by the package |
|---|---|---|---|
| Synth Run | 19 | 128,576 | same / same |
| Viking Raid | 22 | 108,482 | same / same |

**Able to fail:** a recorded hash changed by one character; a maths file one space longer; a maths file left out. Each REFUSED, and
no package left behind.

**In Docker**, as a release builds it: `--build-arg RFS_GAME=viking-raid`; without it, Synth Run, so `compose.yaml` and the
commands on file are unchanged. Both images were built here, each with its golden
`same / same`; Viking Raid's was run: its config answered, a forced-stops spin was refused, it stopped by itself on SIGTERM. The
runbook's zip boxes were tried on that image (local only). Both test images are removed.

## 2 · The runbook — `docs/runbooks/viking-raid-launch.md`

The gate, the package, the role and log group, the function and its signed address, the invoker's second policy, a trial from the
owner's PC, `main`, Railway's one setting, the live checks, and the way back. **None of it has been run.** What was checked without
running it: all 30 PowerShell boxes parse; the policy it writes is valid and names only the new function; each option exists in the
AWS CLI's own help; each log line it tells him to expect is in the source.

**Three things to know:**
- **THE PLATFORM CANNOT BE ROLLED BACK PAST THIS RELEASE.** It adds migration 009, and the old platform refuses to start on a
  database newer than itself. Railway's Rollback is safe for the client only. Taking Viking Raid's address out of `SLOT_SERVICES`
  is the real way back, and it keeps players' waiting free games.
- **The invoker gets a second policy** instead of a changed one, so Synth Run's cannot be broken by a slip.
- **The order:** the Lambda, then `main`, and the address LAST. Until then no player can see Viking Raid (ARCHITECTURE §19.8).

## 3 · The stand-in guard — `pnpm release:check <game>`

It fails while any picture is a stand-in or a placeholder: by what the manifest says (the `standIn` mark, the licence, the source,
the note), and by the **bytes**, compared with every other game's files, so removing a mark does not fool it.
- **Viking Raid fails today**, as it should: 36 of 36 pictures, and the counter's plate is missing.
- **Six tests on made-up packs** (`pnpm release:test`, part of `pnpm test`): a pack with its own files and real licences passes; each
  way of failing is named. **Able to fail:** seven weakenings of the check on throwaway copies (the mark ignored, the words
  ignored, an empty licence allowed, the bytes ignored, one lane only, a missing file allowed, a missing plate allowed), all caught, and the control passed.
- **Not in `pnpm lint`:** development on stand-in art is allowed.
- **Its limit:** a copied picture that was saved again has other bytes, and only the manifest's words would show it.
- **Found on the way:** it also fails Synth Run, for `jackpot.strip`: a placeholder no screen has used since step 38, shipped but
  never drawn. Not changed here (see the question below).

## 4 · The gate-4 checklist

On a new ticket, **VR-5 · Viking Raid's release**, in Backlog, waiting on VR-3 and VR-ART, written by the project manager.
**Per-agent check:** PASS, 3 paths, all its own (103,417 tokens, 35 tool uses, 92 s). **It found a hole in the guard** by reading it: a pack with no `game.plate`
passed, because only listed pictures were looked at. Closed in this step: a game whose own code writes on the plate must have it.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; 321 tests: 316 pass, 0 fail, 5 skipped (they need a
throwaway Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same; no `w/mixed`, no secret; no
maths, service, platform or client file changed.

## A question for the owner

**Remove `jackpot.strip`, Synth Run's unused placeholder?** a yes, in a small art step: the pack then holds only final art and
`pnpm release:check synth-run` passes · b keep it for a jackpot some day. Recommended: a; it is easy to make again.

## Files

| file | new / changed, and why |
|---|---|
| `tools/slot-deploy/index.ts` | any game; checks 6 and 7 |
| `tools/release-check/pack.ts` | **new**: finds the borrowed pictures. Apart from the command so that tests can run it on made-up packs |
| `tools/release-check/index.ts` | **new**: the command; later, other checks that belong to a release |
| `tools/release-check/test/pack.test.ts` | **new**: its tests |
| `package.json` | `deploy` takes a game; `release:check`; `release:test`, and `test` runs it |
| `Dockerfile` | the `slot` stage packages the game it is told to |
| `tools/lambda-local/index.ts` | one hint names the new command |
| `docs/runbooks/viking-raid-launch.md` | **new**: the page to follow; its own folder because it is done, not read |
| `docs/team/ownership.json` | `tools/release-check/**` and `docs/runbooks/**` are the lead's; lint fails on a file with no owner |
| `docs/board/**`, the project manager's note | the checklist |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm release:check viking-raid` | FAIL: 36 of 36 pictures may not go live, and 1 is not there at all, and why |
| `pnpm deploy games/viking-raid` | `the package plays the game's golden`, then the list of files in `.lambda/viking-raid`. Nothing leaves this PC |
| `pnpm deploy` | it lists the two games and packages neither |
| read `docs/runbooks/viking-raid-launch.md` | you could follow it without asking. If a line is not clear, say which |
| **break it:** change one character of `spinHash` in `games/viking-raid/service/test/golden.json` and run `pnpm deploy games/viking-raid` | REFUSED, and `.lambda/viking-raid` is gone. Put it back |
