# Step 87 — Housekeeping: SR-1, SR-2 and SR-3 signed off; VR-2 and PL-1 In Progress

**What this step did.** It ran the board's housekeeping that opens the owner's run 87–90. The lead
session wrote the owner's sign-off on the three Synth Run tickets and moved them to Done. The
project manager set VR-2 (Viking Raid's maths) to In Progress, opened **PL-1** (the game-state
storage of ARCHITECTURE §19), and wrote the owner's plan order onto the board. **No code, maths,
contract or deployment changed.** Nothing is committed.

**Why:** the owner's instruction of 2026-12-20, at the start of run 87–90: "sign off SR-1, SR-2 and
SR-3". VR-2 had two blockers, SR-1 Done and the state design. Both are now met. The owner's plan runs
VR-2 (A) and the state storage (B) side by side.

## START STATE (checked before anything was written)

| condition | found |
|---|---|
| branch | `dev` |
| tree | clean (only ignored paths: `.codex/`, build output, `node_modules`) |
| `dev` = `origin/dev` | `fcb7689` "Release record 2026-12-15", by the owner, 2026-12-20 15:31 +0530 |
| `main` = `origin/main` | `ce97957`, an ancestor of `dev` |

**The first check FAILED, and the lead stopped.** `dev` was one commit ahead of `origin/dev`. The
release record had been committed but not pushed. The lead reported it and changed nothing. The owner
pushed it ("I'll push it", then "start the step"). The lead then checked GitHub again with
`git ls-remote`: `refs/heads/dev` = `fcb7689`. Only then did the step begin. Class: not a defect, a
start-state mismatch.

## 1 · The sign-offs (the lead session; step 78's exception to "only the project manager writes the board")

| ticket | the line written | its record |
|---|---|---|
| SR-1 · the RTP simulator | "Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/81-sr-1-rtp-simulator.md" | step 81 |
| SR-2 · tune to 93 %–94 % | the same, with docs/steps/83-synth-run-rtp-tuning.md | step 83 |
| SR-3 · every three of a kind 0.1× | the same, with docs/steps/86-sr-3-decimal-retune.md and its prerequisite docs/steps/85-decimal-pays.md | steps 85–86 |

Each ticket moved from **Lead Review** to **Done** with its whole text kept, plus one line: "Done:
2026-12-20, moved from Lead Review by the lead session with the sign-off line below". Lead Review is
now empty.

## 2 · The project manager (one call)

The project manager changed:
- **VR-2: Backlog → In Progress.** The mathematician owns it; the backend reviews feasibility only.
  The ticket says it was commissioned in step 88 by the lead session. Its three blockers are struck
  through and kept, each marked met.
- **PL-1, new, In Progress, owned by the lead.** It is the build of §19: step 89 the server side,
  step 90 the client side. The project manager added the prefix `PL-<n>` for platform work that serves
  every game and names none (the "Ticket ids" line).
- **The owner's plan order, at the top of the board.** First A (VR-2) and B (PL-1) side by side. Then
  D (Viking Raid's art prompts). Then C (the frontend agent and the game-client hook). Then E (BL-1)
  and F (the phase-1 extras). D, C and F are written "planned, no ticket yet". No owner or scope was
  invented for them.
- **No new question.** QUESTIONS.md is unchanged; every row was Answered and the next free id is Q45.
- **It pointed at one thing for step 89.** `docs/decisions.md` (2026-12-13) records the owner's Q4
  answer, and its addition, as superseding §19.4–§19.6. ARCHITECTURE §19 still reads `null` for "no
  state" and still routes a game's own events. The lead takes this up in step 89.

**The per-agent check (the gate result, step 78):** a throwaway script outside the repository
(`snap.ts` in the session's scratchpad) recorded `git status --porcelain=v1 -uall` and a sha256 of
every changed file before the call. After the call it looked up every new or changed path with
`tools/team-gate/ownership.ts`'s `ownersOf`:

```
ok   docs/board/BOARD.md  (project-manager)
ok   docs/handoffs/2026-12-20-project-manager-VR-2.md  (project-manager)
2 path(s) changed by the call; PASS for project-manager
```

**The check can fail.** Before the call, a probe file `docs/board/zz-probe.md` was checked as if the
mathematician had written it. Result: `FAIL docs/board/zz-probe.md (project-manager) … FAIL for
mathematician`, exit 1. The probe was then deleted. The project manager also ran `pnpm gate
project-manager` itself: PASS. **Usage:** 74,264 tokens, 23 tool uses, 147 s.

The lead recorded the gate result on VR-2 and on PL-1. As for SR-1, the lead writes gate results on
the board.

## Files

| file | what changed, and why |
|---|---|
| `docs/board/BOARD.md` | **lead:** the three sign-off lines and the moves to Done; the gate result of the project manager's call on VR-2 and PL-1. **project manager:** VR-2 to In Progress, PL-1, the `PL-` prefix, the plan order, BL-1's place in it (E) |
| `docs/handoffs/2026-12-20-project-manager-VR-2.md` | **new, project manager:** its handoff note (what it did, what the mathematician and the backend must read) |
| `docs/steps/87-housekeeping.md` | **new, lead:** this record. It exists so the sign-offs have a place to point to |
| `docs/decisions.md` | the step's lines |
| `CLAUDE.md` | the current-step line (Q5: updated at every step) |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| open `docs/board/BOARD.md` | Lead Review `*(none)*`; In Progress VR-2 and PL-1; Done SR-1, SR-2, SR-3 (each with its sign-off line), then VR-1 |
| `pnpm gate project-manager` | PASS (the board and the note are the project manager's) |
| **break it:** add a line to `docs/board/BOARD.md` and run `pnpm gate mathematician` | FAIL, naming `docs/board/BOARD.md`: the board is not the mathematician's. Then remove your line |
| **break it:** delete a ticket's "Sign-off" line and ask: is it still Done? | By T6 and step 78 a ticket is Done only with the owner's sign-off line. The board would then contradict itself; restore the line |
