# Handoff — VR-5 · project-manager · 2026-12-23 (gate 4)

**Ticket:** VR-5 · Viking Raid's release (opened in step 103)
**Agent:** project-manager
**Ready for:** nothing yet. VR-5 is in **Backlog**, waiting on VR-3 (gate 3) and VR-ART.

## What was done

- **VR-5 opened in Backlog.** Gate 4 had no ticket. A ticket of its own keeps the release apart from VR-3, which
  is finished at gate 3, and from VR-ART, which delivers only the art.
- **The gate-4 checklist is on it:** eight lines, none ticked, each naming who says it is done. The project manager
  writes the tick, because nobody else writes on the board.
- **The rollback fact stands above the checklist**, and accepting it is one of the lines.
- **VR-3:** eleven screenshots, not nine; Q75 added; a link to VR-5. **VR-ART:** a link to VR-5. The status and
  sign-off of both are unchanged.
- **Q76 copied into QUESTIONS.md**, Open (the lead's: remove `jackpot.strip`).
- **Not done:** nothing in the runbook was run, and nothing was committed.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** VR-5 with the checklist, the links and corrections on VR-3 and VR-ART, and "Where it stands". **Why:** the owner asked for the checklist on the board. **What would have broken otherwise:** gate 4 would have no ticket to sign, and the conditions for the release would be spread over several files. |
| `docs/board/QUESTIONS.md` | changed | **What:** one new row, Q76. **Why:** every question for the owner is in this table. **What would have broken otherwise:** he would not be asked it at the end of the run. |
| `docs/handoffs/2026-12-23-project-manager-gate-4.md` | new | **What it is:** this note. **Today:** the record of VR-5's opening. **Later:** the starting point for whoever takes up the release. **Why its own file:** every session ends with a note (T5). |

## The gate

`pnpm gate project-manager`, run before this note was written: **FAIL, exit 1**, 12 of 14 changed paths outside
mine. All 12 are the lead's uncommitted step 103 work, which I did not touch. The other two, the board and
QUESTIONS.md, are `ok`. By step 78 the lead session's snapshot check is this call's gate result.

## Open questions for the owner

None of mine. **Q76** (the lead's) is the only Open question in QUESTIONS.md. The next free id is **Q77**.

## What the next agent needs

- **The lead session:** record this call's gate result in `docs/steps/103-viking-raid-launch-prep.md`, where VR-5
  points for it.
- **Whoever takes the art in: the release check can pass with the counter's plate missing.** It checks only the
  pictures listed in `games/viking-raid/assets/manifest.json`, and `game.plate` is not listed. That is why the
  plate has its own line on the checklist.
- **Whoever releases: Viking Raid's lobby tile will be the generic placeholder** (`lobby.tile.placeholder`) with the
  game's name on it. I read this in `client/src/lobby/LobbyDomView.ts` and did not look at it on screen. The release
  check does not cover it, because that picture is not in the game's pack. VR-ART already leaves the lobby card for
  later, so it is not on the checklist.
- **VR-ART's list of pictures does not include the plate yet.** The ticket says it is added once its size is
  confirmed at gate 3. I left that as it is.

## Proposed changes to lead-owned files

| file | change | why |
|---|---|---|
| `docs/runbooks/viking-raid-launch.md`, § 0 | "The board's gate-4 checklist (VR-3) holds the same list" → "The board's gate-4 checklist is on VR-5" | the checklist is on VR-5, and the lists differ: the scatter's picture and the plate are only on the board, and the green checks, the push and the plans are only in the runbook |
| `docs/steps/103-viking-raid-launch-prep.md`, § 4 | "On VR-3's place on the board" → "On a new ticket, VR-5, in Backlog" | the same |
