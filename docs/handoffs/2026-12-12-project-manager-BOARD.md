# Handoff — BOARD · project-manager · 2026-12-12

<!-- Ticket "BOARD": this job touched three tickets (VR-1, SR-1, VR-2), so it serves no single one
     (the role file's rule). -->

**Ticket:** BOARD (VR-1 · Viking Raid's Game Design Document; SR-1 · The RTP simulator, checked
against Synth Run's real engine; VR-2 · Viking Raid's maths)
**Agent:** project-manager
**Ready for:** the owner. **VR-1 is still in Lead Review**: it waits for his own sign-off line
(see "What was done", point 1).

## What was done

The lead session asked for three moves. Two are done; one is refused, and the owner is told here.

1. **VR-1 → Done: REFUSED. VR-1 stays in Lead Review.** I was asked to write "Signed off at gate 1
   by the owner, 2026-12-12; answers in docs/steps/76-gate-1.md" as the owner's sign-off and move
   VR-1 to Done. My rules say a ticket leaves Lead Review only with the owner's written sign-off in
   it, and that the owner writes that line himself (T6; HOW-TO-RUN §5; the board's own header).
   Here the line would come from another session, not from him, and the file it points to,
   `docs/steps/76-gate-1.md`, does not exist yet (it is being written). So I wrote it in the ticket
   as **reported by the lead**, not as his sign-off, and wrote the exact line he can paste. Once
   his line is in the ticket, my next run moves VR-1 to Done.
2. **VR-1's ticket is brought up to date.** The old checklist D1–D36 for the owner is replaced by
   where things stand now: answered on 2026-12-12, sent back for a rework the board never showed,
   reworked by the product manager, with D37–D39 still open and D40–D41 for the art stage. The
   rework note and step 76's file are linked. The commission is unchanged.
3. **SR-1 → Ready**, as asked, marked "cannot be called yet: waits for the mathematician's and
   backend's role files". Said once: the column rules put a ticket whose role file is missing in
   Backlog, so I wrote the wait plainly in the ticket so that nobody calls an agent that does not
   exist yet.
4. **VR-2 stays in Backlog**, its blockers rewritten: SR-1 Done; step 77's free-games-state design
   (the owner's ruling as passed on: on the server, in Postgres); and VR-1's sign-off.
5. **Not done:** no game decision, no commission for SR-1 (its agents' role files do not exist),
   nothing outside my paths, no git command that changes the working tree.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** VR-1 stays in Lead Review. Its "for the owner" section now gives the state of 2026-12-12 (gate-1 answers in the GDD, D37–D41 still open), the sign-off the lead reported, marked as reported, and the line the owner pastes to sign. The 2026-12-12 rework note, this note and `docs/steps/76-gate-1.md` are linked. SR-1 moves from Backlog to Ready, with its wait for the role files stated. VR-2's needs become a numbered "Blocked by" list (SR-1 Done; step 77, the state on the server in Postgres; VR-1's sign-off). **Why:** the lead's instructions for this session, except the move to Done, which my rules forbid without the owner's own line. **What would have broken otherwise:** the board would still list 36 questions the owner has answered, would not show the rework, and SR-1 and VR-2 would not show what the owner has ruled. If I had written his sign-off, a ticket would have reached Done with no line written by him, which T6 forbids. |
| `docs/handoffs/2026-12-12-project-manager-BOARD.md` | new | **What it is:** this note. **Today:** it says what changed on the board, and why VR-1 is not Done. **Later:** the record of this session for the owner's review. **Why its own file:** every session ends with a note (T5), and my notes are my own path. It is named `BOARD` because the job touched three tickets. |

## The gate

`pnpm gate project-manager` → see the result pasted below. It compares against HEAD, so it also
lists the uncommitted files of other sessions: the lead's (`CLAUDE.md`, `.gitignore`,
`docs/ART-BRIEF.md`, `.claude/agents/product-manager.md`, `.claude/agents/project-manager.md`,
`docs/handoffs/TEMPLATE.md`) and the product manager's (`docs/gdd/viking-raid/GDD.md`,
`docs/handoffs/2026-12-12-product-manager-VR-1.md`). I did not touch any of them. This session
changed only `docs/board/BOARD.md` and this note.

Printed (2026-12-12), **FAIL, as expected**: 10 changed paths. `ok` for `docs/board/BOARD.md`,
`docs/handoffs/2026-12-12-project-manager-BOARD.md` (mine) and `docs/handoffs/TEMPLATE.md`. That
path is mine, but the change in it is the lead's (the suffix rule), not this session's. 7 FAIL, every
one another owner's uncommitted change, not mine:
`.claude/agents/product-manager.md`, `.claude/agents/project-manager.md`, `.gitignore`, `CLAUDE.md`,
`docs/ART-BRIEF.md` (owned by lead), `docs/gdd/viking-raid/GDD.md`,
`docs/handoffs/2026-12-12-product-manager-VR-1.md` (owned by product-manager). Under the owner's
rule that nothing is committed, the gate against HEAD cannot separate sessions. The lead checks
which files this session changed separately. In this run, both of this session's paths are `ok`.

## Open questions for the owner

1. **Your gate-1 sign-off for VR-1.** Please write it yourself, in VR-1's ticket, in place of
   `Sign-off: —`, for example
   `Sign-off: gate 1 signed off by the owner, 2026-12-12: answers in docs/steps/76-gate-1.md`.
   Or tell me you want the project manager to be allowed to write a sign-off you dictate. That would
   change T6 and HOW-TO-RUN §5, which are yours (see the proposals below).
2. **D37, D38 and D39** (product manager's note of 2026-12-12) are not yet answered on the board.
   Are they answered in `docs/steps/76-gate-1.md`? If not, they stay open in the GDD after sign-off,
   and D37 is an input to step 77.
3. **The product manager's rework has no gate result recorded.** Its note says the owner runs
   `pnpm gate product-manager` (it has no shell). Please run it, or tell me its result, so the
   ticket records it.
4. **SR-1 in Ready before its role files exist.** Keep it in Ready (as now), or should it go back
   to Backlog until the files exist? It makes no difference to the work, only to what the board
   shows.

## What the next agent needs

- **The owner, next:** write the VR-1 sign-off line, and the mathematician's and backend's role
  files (P3 pair b) when he chooses.
- **The project manager, next run:** if VR-1 has the owner's line, move it to Done. If the role
  files exist, write SR-1's commission and move it to In Progress.
- **Step 77 (the lead / architect, with the owner):** the free-games-state design, on the server in
  Postgres. The GDD's D29 and §10 (and D37, if answered) say what the player must see.
- **VR-2** cannot start before SR-1 is Done and step 77 is done.

## Proposed changes to lead-owned files

1. **`docs/decisions.md`** (if the owner agrees): one line recording that the free-games state lives
   on the server, in Postgres (the owner's ruling for step 77). The board now cites it as "passed on
   by the lead" and has nothing written by him to link to.
2. **Only if the owner answers yes to open question 1:** `docs/team/HOW-TO-RUN.md` §5 and the T6
   rule would say that the project manager may write a sign-off the owner dictates through the lead
   session, and how that line is marked. I do not recommend it. The point of the gate is that the
   line is written by him.
