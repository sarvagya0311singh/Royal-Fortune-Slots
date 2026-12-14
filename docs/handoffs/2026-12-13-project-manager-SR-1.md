# Handoff — SR-1 · project-manager · 2026-12-13

**Ticket:** SR-1 · The RTP simulator, checked against Synth Run's real engine
**Agent:** project-manager
**Ready for:** Lead Review: SR-1 is now in **Lead Review** and waits for the owner. This note is the
board session that put it there.

## What was done

- **Moved SR-1 from Ready to Lead Review, straight from Ready.** It never sat in In Progress: the lead
  session called the mathematician and the backend itself on 2026-12-13, and no project-manager
  commission note was written for it. The ticket says so.
- **Recorded both gate results on SR-1**, as the lead session gave them (the owner's ruling, step 78,
  PM-3): mathematician (the simulator) **PASS**, 12 files, all its own; backend (the parity test)
  **PASS**, 3 files, all its own. I also noted the lead's root `package.json` scripts (`pnpm sim`,
  `pnpm sim:test`, `pnpm test` running the simulator's tests). I did not repeat the lead's own check.
- **Wrote "For the owner, in plain words" on SR-1:** the RTP (A) exact 639.288066 % and (B) 639.3489 %
  over 10,000,000 spins with its 99 % interval (PASS), hit frequency 45.3222 %, volatility 12.8769, the
  can-fail proof, the parity result (0 differences), and the gate results. The figures are copied from
  the two agents' notes and the mathematician's report. I judged none of them.
- **Copied five new questions into `docs/board/QUESTIONS.md`** as Q19–Q23, all Open: the
  mathematician's M1–M3 (Q19–Q21) and the backend's B1–B2 (Q22–Q23), with their options and
  recommendations as written. No other note has been written since my last session.
- **On VR-2 (Backlog), two blocker lines:** blocker 1 now says SR-1 is in Lead Review. Blocker 3,
  "VR-1 signed off (its line is not yet in VR-1)", was stale since 2026-12-12. My last note said I
  would correct it at my next board session unless the owner said otherwise, so it now reads "met".
- **Not done, on purpose:** I did not move SR-1 to Done. That needs the owner's sign-off line,
  written by the lead session (step 78). I answered no question. Q19 asks whether to tune Synth Run's
  RTP, which is a game decision, so it is the owner's. I opened no ticket for tuning or for a JSON
  Lines printer: each waits for his answer (Q19, Q22).

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** SR-1 moved from Ready to Lead Review. It gets a status line (straight from Ready, never In Progress), the two gate results, its open questions (Q19–Q23), a plain-words summary for the owner, a link to the report and links to the three new notes. Ready now reads "(none)". On VR-2, blocker 1 notes SR-1's state and blocker 3 is marked met. **Why:** this was the lead's instruction, and the board must show what waits for the owner (my mission). **What would have broken otherwise:** SR-1 would still show as Ready with "next: the project manager writes its commission", which is false. The owner would find no summary of the RTP to review, and VR-2 would still list a blocker that was cleared on 2026-12-12. |
| `docs/board/QUESTIONS.md` | changed | **What changed:** five rows were added: Q19 (M1, tune Synth Run's 639 %?), Q20 (M2, how Viking Raid's RTP is shown at gate 2), Q21 (M3, the stale notes in Synth Run's maths files), Q22 (B1, is Q15 "a"'s JSON Lines printer still wanted?) and Q23 (B2, the parity test opening the debug gate in its own process). All are Open and dated 2026-12-13, with the agents' options and recommendations. **Why:** step 78's rule says the project manager copies every new question at the end of its session. **What would have broken otherwise:** the lead session prints only this table at the end of the run, so none of the five would reach the owner. |
| `docs/handoffs/2026-12-13-project-manager-SR-1.md` | new | **What it is:** this note. **Today:** it records the move to Lead Review, the copied questions and the two VR-2 lines. **Later:** it is the record of this session, linked from SR-1. **Why its own file:** every session ends with a note (T5). This is my first SR-1 note, so it needs no suffix. |

## The gate

`pnpm gate project-manager` → **FAIL**, on other sessions' files only:

```
team-gate · agent project-manager · base HEAD · 23 changed path(s)
  ok    docs/board/BOARD.md
  ok    docs/board/QUESTIONS.md
  FAIL  docs/decisions.md  — owned by lead
  FAIL  docs/gdd/viking-raid/GDD.md  — owned by product-manager
  FAIL  docs/handoffs/2026-12-13-backend-SR-1.md  — owned by backend
  FAIL  docs/handoffs/2026-12-13-mathematician-SR-1.md  — owned by mathematician
  FAIL  docs/handoffs/2026-12-13-product-manager-VR-1.md  — owned by product-manager
  ok    docs/handoffs/2026-12-13-project-manager-VR-1.md
  FAIL  docs/steps/80-gdd-answers-applied.md  — owned by lead
  FAIL  games/synth-run/service/test/parity.test.ts  — owned by backend
  FAIL  games/synth-run/service/tsconfig.test.json  — owned by backend
  FAIL  package.json  — owned by lead
  FAIL  tools/sim/{exact,index,maths,montecarlo,prng,stats}.ts, tools/sim/reports/synth-run-rtp.md,
        tools/sim/test/{crosscheck,exact,prng}.test.ts, tools/sim/tsconfig.json  — owned by mathematician
team-gate · FAIL: 20 path(s) outside project-manager's paths
```

(The mathematician's eleven `tools/sim/` lines are collapsed into one here.) Every failing path is
another session's uncommitted work (the owner's no-commit rule). I touched none of them. I wrote this
note after the run, inside my own paths. By step 78, **the lead session's per-agent snapshot check of
this call is my gate result.** My files for that check: `docs/board/BOARD.md`,
`docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-13-project-manager-SR-1.md`, all project-manager's.

## Open questions for the owner

None of my own. Q19–Q23 belong to the mathematician and the backend and are now in
`docs/board/QUESTIONS.md`.

## What the next agent needs

- **The lead session:** at the end of the run, print every Open question in QUESTIONS.md. These are
  now Q8, Q16, Q17, Q18 and **Q19–Q23**. Q19 (tune Synth Run?) is the one that decides whether new
  work follows SR-1. Record this call's snapshot check on SR-1. If the owner signs SR-1 off, write the
  sign-off line and move it to Done (step 78). That unblocks VR-2's first blocker. VR-2 still waits
  for the free-games-state design (blocker 2).
- **The mathematician and the backend:** nothing until the owner answers. Q19–Q23 are applied in
  your next sessions, once he has answered them.

## Proposed changes to lead-owned files

None. The mathematician's proposal 2 (`@types/node` in the root devDependencies, so
`tools/sim/tsconfig.json` can drop the `typeRoots` line that borrows another package's copy) was not
among the changes the lead reported. It still stands in the mathematician's note for the lead and the
owner to decide.
