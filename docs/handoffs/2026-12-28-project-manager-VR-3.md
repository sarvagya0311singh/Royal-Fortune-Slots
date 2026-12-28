# Handoff — VR-3 · project-manager · 2026-12-28

**Ticket:** VR-3 · Viking Raid's screens on placeholder art
**Agent:** project-manager
**Ready for:** nothing more on VR-3: it is Done, gate 3 passed. VR-ART stays in Lead Review for one new picture.

## What was done

- **VR-3 moved from Lead Review to Done.** Gate 3 = PASS, in the owner's words: "I have played the Viking Ride game
  and it's look quite good." The lead session had already written the sign-off line. I kept it word for word.
- **VR-ART stays in Lead Review, with one open art item:** the cover behind the reels, with the owner's words from
  Q79 and his answers Q81 b and Q82 a. It is not supplied and not built. The 15 installed pictures are signed off.
- **VR-5 stays in Backlog.** Gate 3 is ticked. A line for the cover is added, unticked. "The runbook is followed" is
  now split into the runbook's own parts, each with its section. His acceptance about the rollback is **not** ticked.
- **"Where it stands"** is brought up to 2026-12-28, step 106.
- **Not done:** no ticket was opened or started. I did not change QUESTIONS.md or any sign-off line. I did not open
  the pictures, play the game or run the release check.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** the move, the open art item, the gate-4 checklist and "Where it stands". **Why:** the owner answered on 2026-12-28. **What would have broken otherwise:** the board would still ask him for gate 3, and the cover he wants before the release would be on no list. |
| `docs/handoffs/2026-12-28-project-manager-VR-3.md` | new | **What it is:** this note. **Today:** the record of the move. **Later:** the starting point for the step that adds the cover. **Why its own file:** every session ends with a note (T5). |

`docs/board/QUESTIONS.md` also shows as changed. Those edits are the lead session's, not mine.

## The gate

`pnpm gate project-manager`, run after the board was edited and before this note was written: **PASS**, 2 paths, both
`ok` (the board and QUESTIONS.md). The lead session's per-agent snapshot check is the gate result of record (step 78),
in `docs/steps/106-gate-3.md`.

## Open questions for the owner

None. No question is Open in QUESTIONS.md. The next free id is **Q85**.

## What the next agent needs

- **The lead session:** the board links to `docs/steps/106-gate-3.md` and says this call's gate result is there. That
  file did not exist when I wrote the links.
- **The step that adds the cover** needs the owner's word and a number. It settles the picture's size, position and
  id. Nobody is named yet to make the picture. After it, `pnpm release:check viking-raid` has to know about the
  picture and be run again.

## Proposed changes to lead-owned files

| file | change | why |
|---|---|---|
| `docs/runbooks/viking-raid-launch.md`, § 0 | add a line: "The cover behind the reels is in the game (VR-ART, Q82 a)" | § 0 takes a passing release check as proof that the art is delivered. It passes today without the cover, so someone following only the runbook could release without it |
| `CLAUDE.md`, "Current step" | bring it up to step 106: gate 3 passed; VR-ART waits for the cover only; VR-5 waits for the cover and the rollback acceptance | it still says the owner has to decide gate 3 |
| `docs/ART-BRIEF.md`, in the cover's own step | add the cover once its size and id are settled | that file owns every asset and its exact size |

The product manager's art list (`docs/gdd/viking-raid/GDD.md` § 8.3) does not have the cover either. That file is the
product manager's, to update when the cover's step is called.
