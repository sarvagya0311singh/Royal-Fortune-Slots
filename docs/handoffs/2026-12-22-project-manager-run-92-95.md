# Handoff — run 92–95, the close · project-manager · 2026-12-22

**Ticket:** VR-4 · Viking Raid's slot service (local only), opened by this session; also VR-3 and VR-ART
**Agent:** project-manager
**Ready for:** VR-4 is in **Lead Review**, waiting for the owner. VR-3 is **Ready**, with nothing blocking it.

## What was done

The closing call of the owner's run 92–95, from the lead session.

- **VR-4 opened, straight in Lead Review.** The service was decided, built and checked in step 95. The
  ticket says it is local only and not released: the Lambda, production's settings and the release wait for
  gate 4 and VR-ART.
- **VR-3 is unblocked.** Steps 93, 94 and 95 are done and linked. It needs Q60 settled before gate 3.
- **The plan-order line** now says A, B and C are done, VR-4 is in Lead Review, D waits for the owner, and
  VR-3 is next.
- **Q59–Q63 copied** into QUESTIONS.md, all Open. The backend's note holds one question (Q63), so there is
  no Q64.
- **VR-ART** has one new entry: the stand-in pack, and the counter plate's proposed size, 360 × 28.
- **Whose facts these are:** the end-to-end check, the gate results and the usage figures are the lead
  session's. The test, parity and golden figures are the backend's. I measured and re-ran nothing.
- **Not done, on purpose:** no sign-off line, no answer to a question, and no gate result for this call (a
  placeholder is on VR-4 for the lead).

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** VR-4 added in Lead Review; VR-3's status, needs and questions; the plan-order line rewritten (step 92's wording replaced); one entry on VR-ART; links to this note. **Why:** steps 93–95 are done. **What would have broken otherwise:** the owner would have no ticket to review the service on, and VR-3 would still read as waiting. |
| `docs/board/QUESTIONS.md` | changed | **What:** five new rows, Q59–Q63, Open. **Why:** the owner answers every question in one place at the end of the run. **What would have broken otherwise:** ARCHITECTURE §6.7, `docs/decisions.md` and the records of steps 93–94 cite ids that did not exist. |
| `docs/handoffs/2026-12-22-project-manager-run-92-95.md` | new | **What it is:** this note. **Today:** the record of the run's closing board session. **Later:** linked from VR-4, VR-3 and VR-ART. **Why its own file:** every session ends with a note (T5). |

## The gate

`pnpm gate project-manager`, run after the board edits and before this note was written: **FAIL, exit 1**, 95
of 98 changed paths outside my paths. The three it marks `ok` are `docs/board/BOARD.md`,
`docs/board/QUESTIONS.md` and step 92's project-manager note. The 95 are the lead's and the backend's
uncommitted work from steps 92–95; I edited none of them. By step 78 the lead session's snapshot check is
therefore this call's gate result.

## Open questions for the owner

This session raises none of its own. Open in QUESTIONS.md now, from this run:

| id | in a few words | recommendation |
|---|---|---|
| Q58 | the scatter's horns: does "over the shield" still stand? | a: yes |
| Q59 | is the client seam within CLAUDE.md's rule? | a: yes |
| Q60 | how the RULES section about free games is built | a: a small lead step before gate 3 |
| Q61 | FEATURE COMPLETED shows again after COLLECT and a return | a: accept it |
| Q62 | the win box on a triggering spin that won nothing | b: show nothing |
| Q63 | a stored state the service cannot read | a: keep refusing; the lead repairs it by hand |

The next free id is **Q64**.

## What the next agent needs

- **The lead session:**
  - record this call's gate result on VR-4, in the placeholder;
  - finish `docs/steps/95-viking-raid-service.md`; VR-4 names it as being written;
  - ask the owner every Open question, and for VR-4's sign-off or Rework;
  - the backend's note proposes two changes to lead-owned files (the 400 hint in `spinProxy.ts`, and a line
    in ARCHITECTURE §19.6). It also says Q53's text expected a 502 where the platform passes a 400 on. I
    left Q53's row as it is, because it is answered.
- **The frontend (VR-3), when the owner calls it:** its role file, ARCHITECTURE §6.7, the records of steps
  93 and 94, and "The state, exactly" in the backend's note. Read the answers to Q59–Q62 first.

## Proposed changes to lead-owned files

None.
