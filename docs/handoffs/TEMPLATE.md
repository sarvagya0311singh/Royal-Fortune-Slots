# Handoff — <ticket> · <agent> · <YYYY-MM-DD>

<!-- Copy this file to docs/handoffs/<YYYY-MM-DD>-<agent>-<ticket>.md (for example
     2026-12-12-product-manager-VR-1.md). Every agent session ends with one; no note means the
     session is not done (T5). Fill every section; write "none" where there is nothing.
     A second note for the same ticket on the same day takes a suffix naming the session:
     `<date>-<agent>-<ticket>-<what>.md`. -->

**Ticket:** <ticket id and title, as on docs/board/BOARD.md>
**Agent:** <agent>
**Ready for:** Lead Review / still In Progress (say why)

## What was done

<Three to ten lines: what this session did, and what it deliberately did NOT do, and why.>

## Files changed

<One entry per file. CLAUDE.md rules 2–3: for a NEW file, what it is, what it does today, what it
will do later, and why it exists rather than the content living somewhere else. For a CHANGED file,
what changed, why, and what would have broken otherwise.>

| file | new / changed | explanation |
|---|---|---|
| | | |

## The gate

<The command and its result, pasted: `pnpm gate <agent>` → PASS / FAIL. An agent without a shell
writes: "not run (no shell): the lead session's snapshot check is the gate result". While several
sessions' work is uncommitted, the lead session's per-agent snapshot check IS the gate result
(step 78), recorded on the ticket.>

## Open questions for the owner

<Every question this session could not settle. Never resolved silently. Number them; give EACH
options and a recommendation (step 78). The project manager copies every new one into
docs/board/QUESTIONS.md at the end of its session; the lead session asks the owner at the end of the
run and writes his answers there, verbatim; you apply them in your next session. Never wait silently
on one: carry on with what is clear.>

## What the next agent needs

<Who works next on this, what they must read, and what they can rely on.>

## Proposed changes to lead-owned files

<An agent never edits a lead-owned file (CLAUDE.md, ARCHITECTURE.md, docs/decisions.md, docs/team/,
client/, services/, packages/, tools/ …). Write the change here: the file, the exact text, and why.
The owner decides.>
