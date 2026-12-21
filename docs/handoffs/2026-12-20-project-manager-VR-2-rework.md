# Handoff — VR-2 · project-manager · 2026-12-20 (rework)

**Ticket:** VR-2 · Viking Raid's maths (and PL-1 · The game-state storage, moved in the same call)
**Agent:** project-manager
**Ready for:** VR-2 is in **Rework** and waits for the mathematician's retune, commissioned in step 91
by the lead session. PL-1 is in **Lead Review** and waits for the owner's sign-off. Nothing is
committed or pushed.

## What was done

This is step 91 (the VR-2 rework), part 2: one call from the lead session.

- **VR-2 moved from Lead Review to Rework.** The ticket quotes the owner's Q45 answer, word for word
  from `docs/board/QUESTIONS.md`: "Basically, go for all the recommended option except for the uh,
  Q45. We will go with the C option, like the feature should be a little bit more often provided to
  the user." That is (c): free games about one base spin in 90. It also cites the decisions line
  "2026-12-20 · End of run 87–90 · Owner · Q45 c". That line says step 88's pays give 95.95 % at this
  frequency, outside 93 %–94 % (P5), so the mathematician retunes. That is why VR-2 is in Rework and
  not at gate 2. The ticket now says:
  - the rework is commissioned in step 91 by the lead session, for the mathematician;
  - the owner's answers that bind it: Q45 c, Q46 a, Q47 a, Q48 a (the strips may change with the
    rework). The unchanged rules are also listed: the awards 8 / +5, no cap (A77-5), the ladder, and
    the band.
- **Step 88's figures stay on VR-2 as history.** Its gate results, the lead's independent check and
  the plain-words summary are all marked "superseded by the rework (step 91)". The summary's heading
  was renamed, and a short "History" paragraph opens it. Its figures are unchanged. Its "What needs
  your word" gains one line recording the owner's 2026-12-20 answers. The questions list records that
  Q45–Q57 are now all Answered. The step-88 record link no longer says "being written". Step 91's
  record and the run close are linked.
- **PL-1 moved from In Progress to Lead Review.** It links `docs/steps/89-game-state-server.md`,
  `docs/steps/90-game-state-client.md` and `docs/run-87-90-close.md`, and it says the ticket waits for
  the owner's sign-off. Its gate result records that no agent was called in steps 89–90. The lead's
  checks are quoted from the two step records (build, lint, test counts, math:validate, golden). A
  short "For the owner, in plain words" summary was added. It is quoted from those records and the
  decisions lines, and I measured nothing.
- **"Next", on both tickets, not part of either review:** a later lead step, before Viking Raid's slot
  service, applies Q49 (the engine option), Q54 (skipping the level gate on free rounds) and the
  §19.4–§19.6 text for Q51.
- **The plan order** at the top of the board gains one dated line for step 91.
- **Not done, on purpose:**
  - I decided no game rule and no number.
  - I answered no question and wrote no answer.
  - I wrote no sign-off line and moved nothing to Done (step 78).
  - I did not change VR-3, BL-1 or any Done ticket.
  - `docs/board/QUESTIONS.md` is unchanged. No new question was raised since my last session: the
    lead's step-91 work wrote no handoff note, and my own note raises none.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** (1) The plan order's item 1 gains a dated step-91 line: VR-2 is in Rework, PL-1 is in Lead Review. (2) VR-2 moved under **## Rework**. Its status names the owner's Q45 c, verbatim, and the decisions line. It also has the step-91 commission for the mathematician and the binding answers (Q45 c, Q46 a, Q47 a, Q48 a, with 8 / +5, no cap, the ladder and the band unchanged). The earlier statuses are kept as "Before the rework (history)". The step-87/88 gate results, the lead's step-88 independent check and the step-88 plain-words summary are marked "superseded by the rework (step 91)". A placeholder is added for the lead to record this call's snapshot check. The questions list notes that Q45–Q57 were answered on 2026-12-20. A "Next, not this rework" line names Q49, Q54 and the §19.4–§19.6 text. The step-record and handoff links are updated. (3) PL-1 moved under **## Lead Review**. It has a new status (both steps done, three records linked, waiting for sign-off) and the earlier status as history. Q51 is marked answered, with Q54 and the no-XP ruling noted. The "Next, not part of PL-1's review" line was added. The gate result records that no agent was called in steps 89–90, with the lead's checks quoted from the step records. It also gains a plain-words summary, the sign-off paragraph and a link to this note. (4) **## In Progress** now reads *(none)*. **Why:** the lead session's step-91 instruction and the owner's 2026-12-20 answers: Q45 c sends VR-2 back, and steps 89–90 finish PL-1. **What would have broken otherwise:** the board would still show VR-2 waiting for a gate-2 decision the owner has already declined, and the mathematician's rework would have no ticket. PL-1 would read as In Progress, so its finished work would never come to the owner for sign-off. |
| `docs/handoffs/2026-12-20-project-manager-VR-2-rework.md` | new | **What it is:** this note. **Today:** the record of this call (VR-2 to Rework, PL-1 to Lead Review). **Later:** linked from both tickets' handoff lists. **Why its own file, with a suffix:** every session ends with a note (T5). My other two VR-2 notes from today take the plain name and `-gate-2`, so the template's rule gives this one a suffix naming the session. |

No other file was touched. `docs/board/QUESTIONS.md` is unchanged.

## The gate

`pnpm gate project-manager`, run after the board edit and before this note was written:

```
team-gate · agent project-manager · base HEAD · 4 changed path(s)
  FAIL  .claude/agents/backend.md  — owned by lead
  FAIL  .claude/agents/mathematician.md  — owned by lead
  ok    docs/board/BOARD.md
  FAIL  docs/run-87-90-close.md  — owned by lead
team-gate · FAIL: 3 path(s) outside project-manager's paths
```

**All three FAILs are the lead's step-91 part-1 work** (the run close, and Q57's role-file hash
correction). They were in the tree when this session began, and I touched none of them. The one path
I changed is `ok`. By step 78, **the lead session's per-agent snapshot check is my gate result.** My
files for that check: `docs/board/BOARD.md` and this note, both project-manager's.

One thing to record about my own conduct: at the start, besides `git status` and `git log`, I used
Bash for read-only `tail` and `ls` (the tail of `docs/decisions.md` and the newest notes and step
records). My role file allows Bash only for `pnpm gate` and `git status`/`git log`. Those commands
changed nothing, and every later read used Read and Grep.

## Open questions for the owner

None. The next free id is **Q58**.

## What the next agent needs

- **The mathematician (VR-2 rework, step 91):** VR-2 on the board lists the owner's binding answers.
  The answers themselves, word for word, are in `docs/board/QUESTIONS.md` (Q45–Q48), and the decisions
  lines "End of run 87–90" are in `docs/decisions.md`. The lead session's prompt carries the full
  brief. The board adds no rule.
- **The lead session:**
  - record this call's snapshot check on VR-2, where the placeholder is;
  - write `docs/steps/91-vr-2-rework.md`, which the board already links as "to be written";
  - after the mathematician's call (and the backend's, if you decide it is needed), call me again to
    move VR-2 from Rework to Lead Review for gate 2, with a new plain-words summary and any new
    questions copied from Q58 on;
  - when the owner signs PL-1 off, write its sign-off line and move it to Done (step 78).
- **The owner:** PL-1 waits for your sign-off; what to run and break is in `docs/run-87-90-close.md`
  §8. VR-2 comes back to you for gate 2 after the rework.

## Proposed changes to lead-owned files

None.
