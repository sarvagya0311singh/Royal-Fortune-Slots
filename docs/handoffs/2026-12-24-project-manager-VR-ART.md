# Handoff — VR-ART · project-manager · 2026-12-24

**Ticket:** VR-ART · Viking Raid's own art
**Agent:** project-manager
**Ready for:** Lead Review. VR-ART waits for the owner's sign-off.

## What was done

- **VR-ART moved from Backlog to Lead Review.** It opens with a plain-words summary for the owner. `game.plate` is
  now in its list of pictures, and lines about waiting for art or using stand-ins are gone or marked as history.
- **VR-5's gate-4 checklist:** the three art lines are ticked (the art and the release check, the scatter, the
  counter's plate). VR-5 stays in Backlog, and its other five lines are unticked.
- **VR-3** says gate 3 can now be played on the real art. Its status and sign-off are unchanged.
- **Q77–Q80 copied into QUESTIONS.md**, Open, from the lead (step 105).
- **Not checked by me:** the facts about the art are the lead session's. I did not open the pictures or run the
  release check. I did confirm that Viking Raid's manifest marks no picture as a stand-in and lists `game.plate`.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** the move, the three ticks, the lines on VR-3, and "Where it stands". **Why:** the art is installed. **What would have broken otherwise:** the board would still say the art is awaited, and the owner would not see it waiting for his sign-off. |
| `docs/board/QUESTIONS.md` | changed | **What:** four new rows, Q77–Q80. **Why:** every question for the owner is in this table. **What would have broken otherwise:** he would not be asked them at the end of the step. |
| `docs/handoffs/2026-12-24-project-manager-VR-ART.md` | new | **What it is:** this note. **Today:** the record of the move. **Later:** the starting point for whoever acts on his answer. **Why its own file:** every session ends with a note (T5). |

## The gate

`pnpm gate project-manager`, run before this note was written: **FAIL, exit 1**, 70 paths outside mine. They are the
lead's uncommitted step 105 work, which I did not touch. The board and QUESTIONS.md are `ok`. By step 78 the lead
session's snapshot check is this call's gate result.

My role file limits Bash to the gate and `git status` / `git log`. I also used it once to read QUESTIONS.md and the
template and to list the newest notes. Nothing was written that way.

## Open questions for the owner

None of mine. **Q77–Q80** (the lead's) are Open. The next free id is **Q81**.

## What the next agent needs

- **The lead session:** record this call's gate result in `docs/steps/105-vr-art.md`. The board already links to that
  file, and it did not exist yet when I wrote the link.
- **If the owner asks for a new `game.splash` (Q78 a) or `game.bg` (Q79):** `pnpm release:check viking-raid` has to be
  run again after it is installed, because the tick on VR-5 rests on today's pictures.
- **VR-ART's sign-off is not a line on VR-5's checklist.** It is in VR-5's status instead, because I was asked to
  change only the three art lines.

## Proposed changes to lead-owned files

| file | change | why |
|---|---|---|
| `CLAUDE.md`, "Current step" | bring it up to step 105: `pnpm release:check` no longer "fails for Viking Raid until VR-ART", and VR-ART is in Lead Review | it still says the release waits for the art |
| `docs/runbooks/viking-raid-launch.md`, § 0 | tick "VR-ART delivered", if you keep ticks in that file | the board's matching line is ticked |
