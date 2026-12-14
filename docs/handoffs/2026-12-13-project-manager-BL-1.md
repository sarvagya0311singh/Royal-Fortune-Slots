# Handoff — BL-1 · project-manager · 2026-12-13

**Ticket:** BL-1 · Rebalance the bet ladder against player level AND balance (opened this session,
step 82, the lead's call)
**Agent:** project-manager
**Ready for:** Lead Review of this board session. BL-1 itself sits in **Backlog**. Its owner is the
lead (the owner's own future work), it has no gate yet, and the owner has not scheduled it.

## What was done

- **Opened BL-1 in Backlog**, as the lead asked. Owner: lead. Gate: none yet. Slots: Synth Run and
  Viking Raid. It holds the owner's aim in his words as the lead passed them on: a higher-level
  player with a modest balance should not be pushed to unsustainable bets; consider the level gates,
  the balance and other factors. It records the 2026-12-13 ladder it starts from. I designed nothing
  in it, because what the rework is belongs to the owner.
- **Added `BL-<n>` to the board's ticket-id line.** It is a third prefix, for the bet ladder of every
  slot, and BL-1 is the first ticket to use it.
- **On VR-2 (Backlog), one line:** Viking Raid starts on the 2026-12-13 ladder, the same as Synth
  Run's (GDD D2 a). Its `betLevels.json` is VR-2's to write. The later rework is BL-1.
- **On SR-1 (Lead Review), one dated paragraph, "Since SR-1's review":** step 82 has since moved both
  golden hashes (spin `1f1cf5f8…b984` → `f12a8c24…d1d2`, maths `d15b7f71…476f` → `849001ae…4e05`)
  because of the ladder, not because of anything SR-1 did. SR-1's own lines ("still
  `d15b7f71…476f`", `pnpm golden` "same") are left exactly as written, because they were true for its
  review. The paragraph also says the parity test passes on the new ladder at all 10 bet levels (the
  backend's step-82 note), and that SR-1's figures do not change (the mathematician's step-82 note).
- **Linked the mathematician's and the backend's step-82 notes on BL-1**, together with
  `docs/steps/82-bet-ladder.md`. That file did not exist when I looked (the lead is writing it), so
  its link stays dead until the lead finishes it.
- **Copied three questions into `docs/board/QUESTIONS.md`.** I checked the next free id: the table
  ended at Q25, so these are **Q26–Q28**, all Open, dated 2026-12-13:
  - Q26 is the lead's XP/level-table question, copied as given.
  - Q27 and Q28 are the mathematician's two step-82 questions, taken from its note, with its options
    and recommendations.
  - The backend's step-82 note has none.
- **Not done, on purpose:** I answered no question. I opened no ticket for the level table (Q26) or
  for a deploy check (Q28): each waits for the owner's answer. I did not move SR-1. It waits for his
  sign-off, written by the lead session (step 78).

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** (1) the ticket-id line gains `BL-<n>`. (2) BL-1 is new in Backlog, with its owner, gate, slots, aim, starting ladder, status, open questions (Q26, Q27; Q28 as related), the step-82 record and three handoff links. (3) VR-2 gains a "bet ladder" line. (4) SR-1 gains the dated "Since SR-1's review" paragraph. SR-1's own results are untouched. **Why:** the lead's call for step 82, and the board must stay true. **What would have broken otherwise:** the owner's future ladder work would exist nowhere on the board. VR-2 would not say which ladder Viking Raid starts on. SR-1 would quote a maths hash that `pnpm golden` no longer reports, with no word on why, and a reader could take the move for an engine change. |
| `docs/board/QUESTIONS.md` | changed | **What changed:** three rows: Q26 (lead, BL-1: what to do with the level table now that levels come about five times faster), Q27 (mathematician, BL-1: gates only, or the values too?), Q28 (mathematician, step 82's release: rounds in flight at the Lambda redeploy). All are Open, dated 2026-12-13, with their options and recommendations. **Why:** step 78's rule: the project manager copies every new question. **What would have broken otherwise:** the lead session prints only this table at the end of the run, so none of the three would reach the owner. |
| `docs/handoffs/2026-12-13-project-manager-BL-1.md` | new | **What it is:** this note. **Today:** it records BL-1's opening, the VR-2 and SR-1 lines and the copied questions. **Later:** it is the record of this session, linked from BL-1. **Why its own file:** every session ends with a note (T5). This is the first BL-1 note, so it needs no suffix. |

## The gate

`pnpm gate project-manager` → **FAIL**, on other sessions' files only:

```
team-gate · agent project-manager · base HEAD · 39 changed path(s)
  ok    docs/board/BOARD.md
  ok    docs/board/QUESTIONS.md
  ok    docs/handoffs/2026-12-13-project-manager-SR-1.md
  ok    docs/handoffs/2026-12-13-project-manager-VR-1.md
  FAIL  (35 paths: the lead's, the product manager's, the mathematician's and the backend's
        uncommitted work, including step 82's betLevels.json, golden.json, realData.test.ts,
        evaluateSpin.test.ts, levels.json and both step-82 notes)
team-gate · FAIL: 35 path(s) outside project-manager's paths
```

(The 35 FAIL lines are collapsed into one here.) Every failing path is another session's uncommitted
work (the owner's no-commit rule). I touched none of them. I wrote this note after the run, inside my
own paths. By step 78, **the lead session's per-agent snapshot check of this call is my gate result.**
My files for that check: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
`docs/handoffs/2026-12-13-project-manager-BL-1.md`, all project-manager's.

## Open questions for the owner

None of my own. Q26 (the lead's) and Q27–Q28 (the mathematician's) are now in
`docs/board/QUESTIONS.md`.

## What the next agent needs

- **The lead session:**
  - **Finish `docs/steps/82-bet-ladder.md`.** BL-1 already links to it.
  - **Record this call's snapshot check.** Where it goes is the lead's to choose. Step 82 is not a
    board ticket, so I opened no gate-result list on BL-1 for it.
  - **Print every Open question at the end of the run:** Q8, Q16–Q28.
  - **Check Q26's premise.** The gate shows `services/platform/config/levels.json` as modified. If
    this step changed its XP costs, and not only its `provenance`, Q26's spin counts need checking.
- **The mathematician:** Q27's answer shapes BL-1 whenever the owner schedules it. VR-2 copies the
  2026-12-13 ladder (GDD D2 a), as the board now says.
- **The backend or the lead:** Q28's answer decides whether the step-82 Lambda redeploy needs a
  "no open rounds" check first.

## Proposed changes to lead-owned files

None.
