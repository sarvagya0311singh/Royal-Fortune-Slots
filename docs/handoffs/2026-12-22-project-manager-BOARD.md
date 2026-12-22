# Handoff — BOARD · project-manager · 2026-12-22

**Ticket:** BOARD (no single ticket): five Status entries on the board corrected (step 96)
**Agent:** project-manager
**Ready for:** the lead session. No ticket moved.

## What was done

The owner's instruction, through the lead session: PL-1, VR-2, SR-1, SR-2 and SR-3 are signed off and
under Done, but their Status entries still said Lead Review. Each now reads **Done**, with the date from
its own Sign-off line:

| ticket | signed off |
|---|---|
| PL-1 | 2026-12-21 |
| VR-2 (gate 2) | 2026-12-21 |
| SR-1 | 2026-12-20 |
| SR-2 | 2026-12-20 |
| SR-3 | 2026-12-20 |

The history in each entry is kept ("Before that, in Lead Review from …"). "It waits for the owner" and
the "Done only after … / Rework if …" sentences became "It waited there …", because they were no longer
true.

Not done, on the instruction "change nothing else": no question copied, no link to this note added to the
board, and nothing else corrected. What I noticed is listed under "Noticed on the board, not changed".

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | The five Status entries above, and nothing else. Otherwise a reader of the Status line would think five finished tickets still wait for the owner. |
| `docs/handoffs/2026-12-22-project-manager-BOARD.md` | new | This note: the record of this session. Later sessions read it for the list of stale lines below. It is separate from the board because the board holds tickets, not session records. |

## The gate

`pnpm gate project-manager` was not run: the tree holds the lead's uncommitted step-96 edits, which it
would name. The lead session's snapshot check is the gate result, recorded in
`docs/steps/96-commit-rule.md`.

## Open questions for the owner

None new. Q58–Q63 are still Open in `docs/board/QUESTIONS.md`.

### Noticed on the board, not changed

1. **The "Sign-off: by your ruling of step 78 …" paragraphs and the "What needs your word" lists** in the
   same five tickets still read as if the sign-off were awaited. SR-2's "Since SR-2's review" text also says
   "SR-2 still waits for its own sign-off", and SR-1's says it "stays in Lead Review until the owner signs it
   off".
2. **Questions called Open that are Answered** in `QUESTIONS.md`: Q22 (SR-1), Q30 and Q31 (SR-2), Q44
   (SR-3), Q26, Q27 and Q28 (BL-1).
3. **VR-4 says "Nothing is committed, pushed or deployed".** Its work is now in commit `2252d25`. VR-4 also
   says its step record is "being written by the lead"; `docs/steps/95-viking-raid-service.md` exists.
4. **VR-2 says `docs/steps/91-vr-2-rework.md` is "to be written by the lead"**, though its Sign-off line
   already cites it.
5. **The plan order's numbered list** (top of the board) still says D and C have no ticket and that A and B
   wait for the owner. The paragraph above it says it wins over that older text.

## What the next agent needs

- **The lead session:** if the owner signs off VR-4, its Status entry must change to Done together with the
  Sign-off line and the move. Leaving that out is how these five went stale.
- **The project manager, next session:** the list above, if the owner or the lead session asks for it.
- **The frontend:** nothing changed for VR-3. It is still Ready.

## Proposed changes to lead-owned files

None.
