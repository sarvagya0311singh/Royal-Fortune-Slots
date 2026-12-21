# Handoff — VR-2 · project-manager · 2026-12-20 (back to gate 2 after the rework)

**Ticket:** VR-2 · Viking Raid's maths
**Agent:** project-manager
**Ready for:** the owner's gate-2 decision. VR-2 is in **Lead Review** and waits for him to approve
gate 2 (the maths freeze) or send it back to Rework. Nothing is committed or pushed.

## What was done

This is step 91 (the VR-2 rework), part 5: one call from the lead session. The session was cut off
partway by an API usage limit and finished after it reset. Before going on, I re-read the board's
headings and step-91 lines and found every edit made before the cut present once. Nothing is
duplicated.

- **VR-2 moved from Rework to Lead Review for gate 2.** The `## Rework` column now reads *(none)*.
  VR-2 sits under `## Lead Review`, ahead of PL-1. Its new status says the rework is done and that it
  waits for the owner. The Rework status is kept, marked "In Rework (history)". The commission bullet
  says what step 91 did: the mathematician's retune, and the backend's second look with the reason the
  lead session gave for it.
- **Gate results recorded, as the lead session gave them:** the mathematician's rework is **PASS**
  (7 paths, all its own, with usage). The backend's re-review is **PASS** (1 path, usage, the reason it
  was called and its verdict). A placeholder is left for the lead to record this call's check.
- **The lead's independent check of the rework is recorded**, as its own bullet above step 88's,
  which stays as history:
  - the four fractions reproduced by a script outside the repository;
  - that script failing on the AXE × 4 = 2 copy (95.598455 %);
  - the lead's Monte Carlo: 10,000,000 spins, seed 424242, 93.5764 %, [93.3818 %, 93.7709 %], PASS
    −1.22, one in 89.5, longest 33;
  - `pnpm math:validate` (36, 46) and `pnpm golden` same / same.
- **A new summary, "The rework's gate-2 candidate, for the owner, in plain words", sits above step
  88's.** It covers:
  - the RTP, (A) exact and (B) Monte Carlo, with the lead's run;
  - the can-fail proof;
  - the trigger, one in 89.5 (step 88: 121.3);
  - free games per feature: mean, median, 99th, 99.9th, one in a million, one in a billion and the
    longest seen;
  - a feature's worth, the line hit frequency, the volatility, and the largest win against 500×;
  - the full pays table and the strips, with the copies per reel;
  - what changed and why, and the cost the mathematician stated;
  - the backend's verdict, and that Synth Run is untouched;
  - a short side-by-side table against step 88;
  - what the owner runs and tries to break (a pointer to both agents' lists and the step record);
  - what needs his word: approve gate 2 or send it back.

  Every figure is quoted from the mathematician's rework note, its report's top section, the backend's
  rework note or the lead session's facts. I computed none.
- **Step 88's summary stays** as part 2 left it, marked superseded. One sentence was added to its
  History paragraph, pointing to the new summary above it.
- **Smaller edits:**
  - the plan order's item 1 gains a line: VR-2 is back in Lead Review, so A and B both wait for the
    owner;
  - the "Before the rework (history)" bullet now ends at "step 91's move to Rework (part 2)", not
    "this move", which had become ambiguous. Its repeated Done sentence was removed, because the new
    status carries it;
  - the questions list says the rework raised no new question;
  - three handoff links were added: the mathematician's rework note, the backend's and this note;
  - PL-1's gate-result line now says its step-91 move is **PASS**, recorded on VR-2 by the lead
    session.
- **Not done, on purpose:**
  - I decided no game rule and no number, and answered no question.
  - I wrote no sign-off line and moved nothing to Done (step 78).
  - I did not touch VR-3, BL-1, PL-1's status or summary, or any Done ticket.
  - `docs/board/QUESTIONS.md` is **unchanged**. The mathematician's and the backend's rework notes both
    say "None new", and I found no question in either.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** VR-2 moved from `## Rework` (now *(none)*) to `## Lead Review`. It has a new status, with the Rework status kept as history. The step-91 gate results for the mathematician and the backend are recorded, plus a placeholder for this call. The lead's independent check of the rework is recorded. The new plain-words summary for gate 2 sits above step 88's superseded one, with a side-by-side table. The plan-order line, the questions note and three handoff links were added. PL-1's step-91 check line was updated. **Why:** the lead session's step-91 part-5 instruction. The rework is done and checked, so it returns to the owner for gate 2. **What would have broken otherwise:** the board would show VR-2 still in Rework, with no gate-2 decision asked of the owner. The only summary on it would quote step 88's superseded figures (one in 121.3, 93.729893 %). |
| `docs/handoffs/2026-12-20-project-manager-VR-2-gate-2-rework.md` | new | **What it is:** this note. **Today:** the record of VR-2's return to Lead Review for gate 2. **Later:** linked from VR-2's handoff list. **Why its own file, with this name:** every session ends with a note (T5). The lead session named it. My earlier VR-2 notes today take the plain name, `-gate-2` and `-rework`. |

No other file was touched.

## The gate

`pnpm gate project-manager`, run after the board edits and before this note was written:

```
team-gate · agent project-manager · base HEAD · 13 changed path(s)
  FAIL  .claude/agents/backend.md  — owned by lead
  FAIL  .claude/agents/mathematician.md  — owned by lead
  ok    docs/board/BOARD.md
  FAIL  docs/handoffs/2026-12-20-backend-VR-2-rework.md  — owned by backend
  FAIL  docs/handoffs/2026-12-20-mathematician-VR-2-rework.md  — owned by mathematician
  ok    docs/handoffs/2026-12-20-project-manager-VR-2-rework.md
  FAIL  docs/run-87-90-close.md  — owned by lead
  FAIL  games/viking-raid/math/freeGames.json  — owned by mathematician
  FAIL  games/viking-raid/math/math-spec.json  — owned by mathematician
  FAIL  games/viking-raid/math/paytable.json  — owned by mathematician
  FAIL  games/viking-raid/math/reelStrips.json  — owned by mathematician
  FAIL  tools/sim/reports/viking-raid-rtp.md  — owned by mathematician
  FAIL  tools/sim/test/viking-raid.test.ts  — owned by mathematician
team-gate · FAIL: 11 path(s) outside project-manager's paths
```

**All 11 FAILs are earlier step-91 work by other sessions:** the lead's part 1, the mathematician's
part 3 and the backend's part 4. They were in the tree when this session began (the git status at its
start shows them), and I touched none of them. `docs/handoffs/2026-12-20-project-manager-VR-2-rework.md`
is my part-2 note, unchanged today. By step 78, **the lead session's per-agent snapshot check is my
gate result.** My files for that check: `docs/board/BOARD.md` and this note, both project-manager's.

## Open questions for the owner

None. The next free id is still **Q58**.

## What the next agent needs

- **The lead session:**
  - record this call's snapshot check on VR-2, where the placeholder is;
  - write `docs/steps/91-vr-2-rework.md`, which the board links as "to be written". The summary's
    "what you run and try to break" points to it;
  - when the owner rules on gate 2 or PL-1, write the sign-off line and move the ticket to Done, or
    tell me to move it to Rework (step 78).
- **The owner:** two tickets wait for you in Lead Review:
  - **VR-2, gate 2:** read "The rework's gate-2 candidate, for the owner, in plain words" on the board,
    then approve the maths freeze or send it back;
  - **PL-1:** its sign-off.

  No question is open from the rework.

## Proposed changes to lead-owned files

None.
