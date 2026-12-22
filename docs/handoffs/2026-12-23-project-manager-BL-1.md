# Handoff — BL-1 · project-manager · 2026-12-23

**Ticket:** BL-1 · Rebalance the bet ladder against player level AND balance (step 100)
**Agent:** project-manager
**Ready for:** Lead Review, as a **design for the owner's decision**. Nothing is built.

## What was done

- **BL-1 moved from Backlog to Lead Review**, with a plain-words summary, what the owner is deciding, and the
  mathematician's and product manager's gate results. Its sign-off stays "—".
- **Nine questions copied** into QUESTIONS.md, Q67 to Q75, all Open. Each row can be answered without opening
  another file.
- **The order to answer them:** Q67 first. Q68–Q74 matter only if its answer uses the balance; Q68 only for
  designs (c), (d) and (e). Q75 is separate.
- **One thing made plain for the owner:** the recommended design is not the sliding window he described in Q27.
  BL-1's summary and Q67 both say so.
- **VR-3:** only its Q64–Q66 lines changed: all three are answered, and Q66 was built in step 99. It is still in
  Lead Review for gate 3, with its status and sign-off untouched. Q75 is on its ticket in QUESTIONS.md but is not
  listed on the board's VR-3 entry, because the lead limited what could change there.
- **The top of the board** now says two tickets wait for the owner: VR-3 and BL-1.
- **Whose facts these are:** the figures are the mathematician's, the screen behaviour is the product manager's,
  and the gate results and the separate check are the lead's. I compared the figures I quote with the report by
  reading; I ran no simulation.
- **Not done, on purpose:** no sign-off, no answer to a question, no commit.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** the move, VR-3's three answered questions, and where things stand. **Why:** the design is written and waits for the owner. **What would have broken otherwise:** BL-1 would still say "nothing is designed here", and VR-3 would ask him three questions he has answered. |
| `docs/board/QUESTIONS.md` | changed | **What:** nine new rows, Q67–Q75. **Why:** the owner answers every question in one place at the end of the run. **What would have broken otherwise:** the design's choices would stay scattered over three files. |
| `docs/handoffs/2026-12-23-project-manager-BL-1.md` | new | **What it is:** this note. **Today:** the record of the move. **Later:** linked from BL-1. **Why its own file:** every session ends with a note (T5). |

## The gate

`pnpm gate project-manager`, run before this note was written: **FAIL, exit 1**, 11 of 13 changed paths outside
mine. The two marked `ok` are the board and QUESTIONS.md. The 11 are the lead's, the mathematician's and the
product manager's uncommitted work, and I touched none of them. By step 78 the lead session's snapshot check is
this call's gate result; BL-1 points to `docs/steps/100-bl-1-design.md` for it.

**A note on my tools:** at the start I read the board's sources with `cat`, `head`, `tail` and similar commands in
Bash, which my role file does not allow (Bash is for the gate and git only). I then changed to Read and Grep.
Nothing was written from the shell.

## Open questions for the owner

None of my own. Open in QUESTIONS.md now:

| id | from | in a few words | recommendation |
|---|---|---|---|
| Q67 | mathematician | which rule decides the bets a player is offered? | c: a cap, as a share of the balance |
| Q68 | mathematician | what share? | a: 1 % |
| Q69 | mathematician | autoplay, when the bet is no longer allowed? | a: go on at the highest bet still allowed |
| Q70 | mathematician | players with fewer than 20,000,000 coins? | a: leave it for now |
| Q71 | mathematician | change the level table? | a: keep it |
| Q72 (D50) | product manager | how does a closed bet look, and is the reason told? | b: `+` stays lit, and a popup says what is missing |
| Q73 (D51) | product manager | manual spins, when the bet is over the limit? | a: it drops by itself, and the bet box says so |
| Q74 (D52) | product manager | the level-up popup, for a bet out of the balance's reach? | b: name the bet and the balance it needs |
| Q75 | lead | the reconnect notice after a free game: still BET NOT TAKEN? | a: GAME NOT PLAYED |

The next free id is **Q76**.

## What the next agent needs

- **The lead session:** record this call's gate result in the step record; ask the owner Q67 first, then the rest;
  write BL-1's sign-off line only on his word.
- **The mathematician and the product manager:** nothing until he answers. Then each writes his answers into its
  own document.
- **Whoever builds it, if he accepts a design:** § 3 of the step record lists what the build must handle. It needs
  its own step, on his word.

## Proposed changes to lead-owned files

None.
