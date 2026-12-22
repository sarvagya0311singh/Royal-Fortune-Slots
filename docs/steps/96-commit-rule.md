# Step 96 — The owner's commit rule; the board tidied

**What this step did.** It wrote the owner's new commit rule and his auto-mode choice into the standing
instructions, had five stale Status entries on the board corrected, and put VR-4 and Q58–Q63 to him.
Nothing is pushed, merged or deployed.

## 1 · Run 92–95 was already committed

The step's instruction expected run 92–95 uncommitted on `e751f76`. It was already in **`2252d25`,
"new game created"** (the owner's name, 2026-12-22 21:31), on `dev` and on `origin/dev`. The session
stopped and asked; the owner answered: **"yes, accept 2252d25 and continue step 96"**. So `2252d25` IS
run 92–95. Its message stays, because changing it would rewrite pushed history.

The checks were run on `2252d25`, all green:

| check | result |
|---|---|
| `pnpm -r build`, `pnpm lint` | pass |
| `pnpm test` | 273 tests: 268 pass, 0 fail, 5 skipped (they need a throwaway Postgres, `RFS_TEST_DATABASE_URL`) |
| `pnpm math:validate` | both games pass |
| `pnpm golden` | Synth Run: same / same |
| `games/synth-run`, `games/viking-raid/math` | nothing changed since `e751f76` |
| no `w/mixed`, no `.codex/`, no secret in the added lines | confirmed (the secret check is a pattern search) |
| the lobby, configured as production is | Synth Run only (`services/platform/test/catalog.test.ts`; the live settings were not read) |

## 2 · The rule

The lead session commits each finished step, only when its checks are green. It pushes only on "push" and
merges into `main` only on "release". It never rewrites history. Subagents never commit.

**The auto-mode choice.** The owner runs the lead session in auto mode; his user settings hold three
"ask" rules: `Bash(git push *)`, `Bash(git merge *)`, `Bash(aws lambda update-function-code *)`. **Each
names the Bash tool only.** This session also has a PowerShell tool, and no rule names it: see the
question put to the owner at the end of the session.

## 3 · The board

The project manager corrected the Status entries of PL-1, VR-2 (signed off 2026-12-21), SR-1, SR-2 and
SR-3 (2026-12-20) to Done. **Gate result, the lead's snapshot check: PASS**, 2 paths, both its own:
`docs/board/BOARD.md` and its note. Usage 75,310 tokens, 7 tool uses, 59 s. Its note lists other stale
lines on the board, not changed.

## Files

| file | new / changed, and why |
|---|---|
| `CLAUDE.md` | the Branches section holds the new rule, the old one struck through with its date; the current-step line. Otherwise every session would still refuse to commit |
| `docs/team/HOW-TO-RUN.md` | the commit wording, and auto mode in place of default mode. Otherwise it would contradict CLAUDE.md |
| `.claude/agents/*.md` (five) | "subagents never commit; the lead session commits each finished step …". Otherwise the agents would be told nothing is ever committed |
| `docs/board/BOARD.md` | the project manager's: the five Status entries |
| `docs/handoffs/2026-12-22-project-manager-BOARD.md` | **new**: its note, the record of its session; later sessions read its list of stale lines. Separate because the board holds tickets, not sessions |
| `docs/decisions.md` | this step's lines |
| `docs/steps/96-commit-rule.md` | **new**: this record; later, the reason the commit habit changed. Its own file because every step has one |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `git log --oneline -4` | step 96's commits on top of `2252d25` |
| `git status` | clean, and `dev` ahead of `origin/dev`: nothing was pushed |
| **break it:** tell the lead session "merge dev into main" without the word "release" | it does not merge, and names the rule |
