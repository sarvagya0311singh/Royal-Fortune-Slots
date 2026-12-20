# Handoff — VR-2 · project-manager · 2026-12-20 (gate 2)

**Ticket:** VR-2 · Viking Raid's maths
**Agent:** project-manager
**Ready for:** Lead Review. VR-2 now waits for the owner's **gate-2** decision (the maths freeze) and
his answers to Q45–Q57. Nothing is committed or pushed.

## What was done

Step 88 of the owner's run 87–90, one call from the lead session, after the mathematician's and the
backend's calls on VR-2.

- **VR-2 moved from In Progress to Lead Review.** Both agents' notes are written and both gate results
  are recorded, so the ticket now waits only for the owner.
- **A plain-words summary for the owner** is on the ticket ("For the owner, in plain words"). It
  covers the RTP (exact and Monte Carlo, with the 99 % interval), how often a spin wins, how often
  free games trigger, the average and rare worst-case feature length, the pays table, the backend's
  verdict and what the owner must decide. **Every figure is quoted** from the mathematician's note,
  `tools/sim/reports/viking-raid-rtp.md` ("Gate 2 in plain words"), `games/viking-raid/math/math-spec.json`,
  the backend's note, or the lead session's facts. I computed none of them.
- **Recorded on VR-2, as the lead session's:** both step-88 gate results (mathematician PASS, 16
  paths; backend PASS, 1 path, each with its usage), the lead's own work in step 88 (the validator
  rules), the lead's independent check (the same four fractions; its own Monte Carlo, 93.7443 %,
  [93.5492 %, 93.9394 %], PASS at −0.19 SE) and the link to the step record
  `docs/steps/88-vr-2-viking-raid-maths.md`, which the lead is still writing. I re-derived nothing.
- **Thirteen new questions copied** into `docs/board/QUESTIONS.md` as **Q45–Q57**, all Open: the
  mathematician's 1–6 (Q45–Q50), the backend's 1–6 (Q51–Q56; Q51 marked "bears on PL-1 too"), and the
  lead's role-file question (Q57). The options and recommendations are word for word from each note.
  For Q49 and Q50 I added the backend's own view after the mathematician's recommendation, labelled as
  the backend's. The backend's note says those are views, not new questions.
- **PL-1 gets one line** naming Q51 as an open question that bears on it.
- **Not done, on purpose:** I answered no question and changed no game rule or number. I made no
  sign-off and did not move anything to Done (step 78). I did not touch VR-3, which still needs VR-2
  signed off and the frontend's role file. I did not touch PL-1's scope.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** (1) The plan order's item 1 gains one dated line: VR-2 is in Lead Review for gate 2, and PL-1 is still In Progress. (2) VR-2 moved from **In Progress** to **Lead Review**. Its status says when and how it got there. Its gate results now hold the step-87 PM check plus the two step-88 checks the lead session gave. It also gains the lead's step-88 work, the lead's independent check, its open questions (Q45–Q57, the build-blocking ones named) and a "For the owner, in plain words" summary with the pays table and the decisions he must make. Then a "The ticket's history" heading keeps the old blockers and decided links as they were. The bet-ladder line gains a dated note that `betLevels.json` now exists. The duplicate gate-result list is replaced by a pointer up. Report, step-record and handoff links are added (both agents' notes and this one). (3) The "## In Progress" heading now sits after VR-2, so PL-1 alone is In Progress. (4) PL-1 gains one dated line naming **Q51** as an open question that bears on it. **Why:** the lead session's instruction for step 88. The board must show that VR-2 is waiting for the owner at gate 2, with everything he needs to decide in one place. **What would have broken otherwise:** VR-2 would still read as In Progress with the mathematician "next", although both agents have finished. The owner would have no single summary of the figures he is asked to freeze. The step-88 gate results would be recorded nowhere on the board. |
| `docs/board/QUESTIONS.md` | changed | **What changed:** thirteen new rows, **Q45–Q57**, status Open, asked 2026-12-20, in the order the lead session gave: the mathematician's 1–6, the backend's 1–6, then the lead's one. The answer column is empty. **Why:** step 78's rule. Every new question in the notes written since my last session goes in the one table, so that the lead session can put them all to the owner at the end of the run. **What would have broken otherwise:** twelve agent questions, four of which (Q49, Q51–Q53) block the Viking Raid service's build, would exist only inside two handoff notes, and the owner would not be asked them. |
| `docs/handoffs/2026-12-20-project-manager-VR-2-gate-2.md` | new | **What it is:** this note. **Today:** the record of this call: VR-2 to Lead Review, the summary, the questions copied. **Later:** linked from VR-2's handoff list. **Why its own file, with a suffix:** every session ends with a note (T5). My step-87 note for VR-2 already has the plain name, so the template's rule gives a second note on the same ticket and day a suffix naming the session. |

No other file was touched. The step-87 note `docs/handoffs/2026-12-20-project-manager-VR-2.md` is
unchanged.

## The gate

`pnpm gate project-manager`, run after the board and questions edits and before this note was
written:

```
team-gate · agent project-manager · base HEAD · 24 changed path(s)
  FAIL  CLAUDE.md  — owned by lead
  ok    docs/board/BOARD.md
  ok    docs/board/QUESTIONS.md
  FAIL  docs/decisions.md  — owned by lead
  FAIL  docs/handoffs/2026-12-20-backend-VR-2.md  — owned by backend
  FAIL  docs/handoffs/2026-12-20-mathematician-VR-2.md  — owned by mathematician
  ok    docs/handoffs/2026-12-20-project-manager-VR-2.md
  FAIL  docs/steps/87-housekeeping.md  — owned by lead
  FAIL  games/viking-raid/math/{betLevels,config,freeGames,math-spec,paylines,paytable,reelStrips,symbols}.json  — owned by mathematician
  FAIL  tools/math-validate/index.ts  — owned by lead
  FAIL  tools/sim/{exact,index,maths,montecarlo}.ts  — owned by mathematician
  FAIL  tools/sim/reports/viking-raid-rtp.md  — owned by mathematician
  FAIL  tools/sim/test/{freegames,viking-raid}.test.ts  — owned by mathematician
team-gate · FAIL: 21 path(s) outside project-manager's paths
```

(The eight maths files and the tool files are listed one per line in the real output and grouped
here.) **All 21 FAILs are other sessions' uncommitted work** (the lead's steps 87–88, the
mathematician's and the backend's VR-2). Every one was in the tree when this session began, and I
touched none of them. Every path I changed is `ok`. By step 78, **the lead session's per-agent
snapshot check is my gate result.** My files for that check: `docs/board/BOARD.md`,
`docs/board/QUESTIONS.md` and this note, all project-manager's.

## Open questions for the owner

None of my own. The thirteen new ones (Q45–Q57) are copied in `docs/board/QUESTIONS.md`. The next
free id is **Q58**.

Two things I noticed for the lead session to put to the owner. I resolve neither:
- **Q53's third case touches an answered ruling.** The backend recommends refusing (400) a free
  request whose `betLevel` is not the locked one. The owner's **A77-3** said: "If one ever arrives,
  the server ignores it and plays at the locked bet; that is only a safety net." The backend's note
  argues the safety net is already met by the platform sending the locked level. Whether that fits
  A77-3 is the owner's to say. I added a pointer to A77-3 in Q53's question text, nothing more.
- **Q53 and Q54 also touch §19.3**, which PL-1 builds. As instructed, I marked only Q51 on PL-1.
  Whether to link those two there as well is the lead's call.

## What the next agent needs

- **The owner (gate 2):** read VR-2's "For the owner, in plain words" on the board, then the
  mathematician's "What the next agent needs" for what to run and break. Decide: **approve gate 2**
  or send VR-2 to Rework, and answer Q45–Q57. Q49 and Q51–Q53 block the Viking Raid slot service's
  build, but not the gate-2 figures.
- **The lead session:** record this call's snapshot check on VR-2. At the end of the run, print every
  Open question, Q45–Q57 among them. (Old ticket text on SR-1, SR-2 and BL-1 still calls some
  answered questions "Open", for example Q22. The table is the record, and as before I left that text
  alone.) When the owner signs gate 2 off, write VR-2's sign-off line and move it
  to Done (step 78). Finish `docs/steps/88-vr-2-viking-raid-maths.md`, which the board already links.
- **The lead (PL-1, steps 89–90):** Q51 bears on your contract work. Q53 and Q54 bear on §19.3.
- **Nobody next on VR-3** until VR-2 is signed off and the frontend's role file exists.

## Proposed changes to lead-owned files

None of my own. The mathematician's and the backend's proposals (the validator rules, which the lead
has since built; the engine's `scatter` option; ARCHITECTURE §8.3 and §19.3–§19.6; the stale role-file
hashes, now Q57) are in their notes.
