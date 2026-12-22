# Step 92 — Viking Raid's own art: recorded as INCOMPLETE

**What this step did.** It wrote down the owner's ruling of 2026-12-22 and changed nothing else: no
code, no maths, no art, no deployment. Nothing is committed.

**THE RULING.** Development continues WITHOUT Viking Raid's own art. The art is made later, when the
owner is free, from the art-director prompt already written; he will ask for it again. Until then:
- Viking Raid uses **Synth Run's art as stand-ins** (GDD §8.0), with a generated placeholder for the one
  symbol Synth Run lacks, the scatter;
- **no Synth Run art may ship in the final Viking Raid.** The art is a RELEASE BLOCKER for Viking Raid
  going live, not for development.

**Start state, checked:** on `dev`, tree clean; `dev` = `origin/dev` = `e751f76`; `main` =
`origin/main` = `ce97957`; `pnpm golden` same / same; validator 36 / 46. All true.

## 1 · The project manager (one call)

- **VR-ART · Viking Raid's own art** is on the board: Backlog, WAITING FOR THE OWNER, the lead's. It
  blocks gate 4 (the release) only. It lists the 11 symbols, both scatter versions, `game.bg`,
  `game.frame` and `game.splash` with the GDD's sizes; the lobby card and the animation sheets are later.
- **VR-3** moved to **Ready**, waiting for steps 93–95. Its need for gate 2 is met (2026-12-21).
- The plan order has one dated line.

**The per-agent check: PASS**, 3 paths, all its own (`docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
`docs/handoffs/2026-12-22-project-manager-VR-ART.md`). Usage: 113,764 tokens, 29 tool uses, 99 s.

## 2 · A CONFLICT FOUND, NOT SETTLED: D44 (Q58)

This run's instruction says D44 (the war horns behind or over the shield) waits for the art, and asks
for both versions. **The record says D44 is answered:** Q8 b, 2026-12-14, "There's got a horn over the
shield." The project manager listed both versions as instructed, wrote the recorded answer beside
them, and opened **Q58**: does Q8 b stand (one picture), or is D44 open again (both are drawn and he
chooses)? It blocks nothing until the art is made.

## 3 · Found on the way, not fixed (each belongs to someone else's next call)

- **The art-director prompt is not in this repository** (no match for "art director" anywhere). The
  ticket cannot say where it is; the owner has it.
- The GDD still lists D44, D48 and D49 as open. The owner answered all three on 2026-12-14 (Q8, Q16,
  Q17). The product manager applies them in its next session.
- BL-1's and VR-1's board text still calls some answered questions open. The project manager's.

## Files

| file | owner | what and why |
|---|---|---|
| `docs/board/BOARD.md` | project manager (the gate result: the lead) | VR-ART, VR-3 to Ready, the plan line |
| `docs/board/QUESTIONS.md` | project manager | Q58 |
| `docs/handoffs/2026-12-22-project-manager-VR-ART.md` | project manager | **new**: its note |
| `docs/steps/92-art-incomplete.md` | lead | **new**: this record |
| `docs/decisions.md`, `CLAUDE.md` | lead | the step's lines; the current-step line |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| open `docs/board/BOARD.md` | VR-3 in Ready; VR-ART in Backlog, "WAITING FOR THE OWNER", gate 4 |
| **break it:** ask "may Viking Raid go live with this art?" | the ticket says no, in one place, and why |
