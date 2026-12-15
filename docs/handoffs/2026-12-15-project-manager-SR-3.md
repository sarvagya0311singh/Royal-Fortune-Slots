# Handoff — SR-3 · project-manager · 2026-12-15

**Ticket:** SR-3 · Retune Synth Run: every three of a kind 0.1×, RTP 93 %–94 % (step 86; opened this
session, directly in Lead Review, on the lead session's instruction)
**Agent:** project-manager
**Ready for:** Lead Review. SR-3 itself waits for the owner's sign-off, which the lead session writes
when he says so (step 78).

## What was done

- **Opened SR-3 directly in Lead Review**, modelled on SR-2 (step 83). It never sat in Backlog, Ready
  or In Progress: it was decided, done and checked in one step (step 86). The ticket says so. Owner:
  the mathematician, with the backend and the lead. Source: the owner's Q36 b, Q38, Q39 b, Q40 a and
  Q29 a, quoted where he gave words, and his "Both here, as 85 then 86" from step 85's session.
- **Step 85 is named on SR-3 as its prerequisite**, not opened as a ticket (the lead's instruction):
  the pay unit alone, proven pure before SR-3 changed a number, with links to
  `docs/steps/85-decimal-pays.md` and the mathematician's step-85 note.
- **Recorded both gate results exactly as the lead session gave them:** mathematician **PASS**,
  backend **PASS** (service `src/` comments only, checked by the lead), and "the project manager's call
  (this board update) is the lead session's to record".
- **Wrote "For the owner, in plain words"** from the two agents' notes: the exact RTP 695,000 /
  742,577 = 93.592988 %, both Monte Carlo runs PASS (−1.43 and −0.15 standard errors), the can-fail
  proof, hit frequency 33.4854 %, volatility 2.3167, largest win 53.3×, the new pays and reels and
  their accepted cost, the `betLevels.json` sentence, both golden hashes, parity, a link to the lead's
  own check in the step record, and the release line (redeploy the Lambda with nobody playing, Q28 a
  and Q31 a; steps 85 and 86 ship together). Sign-off: —.
- **On SR-2, one dated paragraph, nothing rewritten:** "Since SR-2's review (2026-12-15, step 86):
  SR-3 supersedes its maths"; SR-2's figures stay as its record and it still waits for its own
  sign-off.
- **Copied four new questions** into `docs/board/QUESTIONS.md`: **Q41, Q42, Q43** (the
  mathematician's open questions 1–3), each with its options and recommendation from the SR-3 note,
  status **Answered**, 2026-12-15, with the owner's answers verbatim as the lead session gave them
  ("33.5 % (Recommended)", "Accept (Recommended)", "Fix it now (Recommended)"); and **Q44** (the
  backend's open question 1), status **Open**.
- **Not done, on purpose:** no existing row (D37–Q40) edited, Q30 included (see below); no question
  answered by me (the three answers are the owner's, passed on verbatim by the lead session); SR-1,
  SR-2 and SR-3 not moved; SR-1 and BL-1 not touched. The step-85 note asks no question; the
  mathematician's SR-3 addendum asks none beyond 1–3.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** (1) SR-3 is new in Lead Review, after SR-2: owner, gate, source (the owner's words), the step-85 prerequisite, what it delivers, status (opened directly in Lead Review), both gate results as the lead recorded them, its open questions (Q41–Q43 Answered, Q44 Open), the plain-words summary, the release line, the sign-off rule, the links (report, steps 85 and 86, four handoff notes). (2) SR-2 gains one dated paragraph saying SR-3 supersedes its maths; none of its own lines changed. **Why:** the lead session's instruction for step 86; the board must say where SR-3 stands and must not present SR-2's 93.426852 % maths as Synth Run's current maths. **What would have broken otherwise:** the retune would exist nowhere on the board, the owner would have no ticket to sign off, and SR-2 would read as the current maths. The file's working copy is CRLF throughout (470 of 470 lines), as it was before this session; `git diff --stat` shows insertions only. |
| `docs/board/QUESTIONS.md` | changed | **What changed:** four new rows at the end, Q41–Q43 (mathematician, SR-3, Answered 2026-12-15, the owner's words verbatim) and Q44 (backend, SR-3, Open, asked 2026-12-15), in the table's existing format. No existing row touched. LF only, as before. **Why:** step 78's rule: the project manager copies every new question at the end of its session, and the lead session's answers go in verbatim. **What would have broken otherwise:** the three answers would be recorded only in agents' notes, and Q44 would never be printed for the owner. |
| `docs/handoffs/2026-12-15-project-manager-SR-3.md` | new | **What it is:** this note. **Today:** the record of SR-3's opening, the SR-2 line and the copied questions. **Later:** linked from SR-3, the record of this session. **Why its own file:** every session ends with a note (T5); this is the first project-manager note for SR-3, so it needs no suffix. |

**Q44's options, and why they read as they do.** The lead asked for two options (a the backend updates
the comment in a later session, b leave it; recommendation a). The backend's note gave three: (a)
after §9.3 moves, in its next session; (b) change it now, in a follow-up; (c) leave it. I kept the
lead's two letters, so that the owner's "a" or "b" means what the lead session will print, and added
the backend's "change it now" as a parenthesis so it is not lost. I also wrote into the question, as a
fact, that ARCHITECTURE §9.3 already reads "50 lines × 8 (PIC1 five of a kind) = 400 ← step 86" (the
lead's, uncommitted; ARCHITECTURE.md line 1088), so option a's precondition is met.

## The gate

`pnpm gate project-manager` → **FAIL**, on other sessions' files only:

```
team-gate · agent project-manager · base HEAD · 42 changed path(s)
  ok    docs/board/BOARD.md
  ok    docs/board/QUESTIONS.md
team-gate · FAIL: 40 path(s) outside project-manager's paths (docs/board/**, docs/handoffs/TEMPLATE.md, docs/handoffs/????-??-??-project-manager-*.md).
```

(The 40 FAIL lines are left out here.) Every failing path is another session's uncommitted work from
steps 84–86 (the owner's no-commit rule): the lead's, the mathematician's and the backend's. I touched
none of them. This note was written after the run, inside my own paths. By step 78, **the lead
session's per-agent snapshot check of this call is my gate result**. My files for that check:
`docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-15-project-manager-SR-3.md`,
all project-manager's.

## Open questions for the owner

None of my own. Q41–Q43 (Answered) and Q44 (Open) are now in `docs/board/QUESTIONS.md`.

## What the next agent needs

- **The lead session:**
  - Record this call's snapshot check on SR-3 (the ticket says it is the lead session's to record).
  - Finish `docs/steps/86-sr-3-decimal-retune.md`; SR-3 already links to it and to step 85's record.
  - Print every Open question at the end of the run. By the table today there is one: **Q44**
    (Q22 now reads Answered, "All as recommended").
  - **Q30 may be moot; the owner decides.** Q30 (SR-2, Answered a on 2026-12-14: accept step 83's
    uneven-looking reels) was about step 83's strips. SR-3's reels are even (17 / 19 / 19 / 11 / 11,
    every paying symbol the same number of copies, PIC1 half on reels 1–3), and its option b (pays
    below the stake) is now the rule (Q36 b, Q39 b). I did not change Q30's row or status. If the owner
    wants it marked, that is his word, written by the lead session as a dated addition.
  - **Stale lines I left, outside SR-3:** SR-2's ticket still says Q30 and Q31 are "both **Open**"
    (both Answered 2026-12-14), and BL-1 still says Q26–Q28 are "all **Open**" (all Answered
    2026-12-14; flagged in my SR-2 note too). SR-1 still says Q22 is Open (now Answered), and its "Since
    SR-1's review" paragraphs stop at SR-2. The
    lead asked for one line on SR-2 only, so I added nothing more. Each is one dated line in a later
    project-manager session, if the lead wants them.
- **The owner:** review SR-3 (and SR-1 and SR-2, still in Lead Review), answer Q44, and say when to sign
  off. The Synth Run Lambda redeploy, steps 85 and 86 together, waits for his word, with nobody playing
  (Q28 a, Q31 a).
- **The backend:** Q44 a, if the owner chooses it, in its next session.
- **The mathematician:** the backend's note says `tools/sim/reports/synth-run-rtp.md` line 267 can now
  quote the recorded spin hash `bfa6abac…b382` (its own file, its own choice).

## Proposed changes to lead-owned files

None.
