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
"ask" rules: `Bash(git push *)`, `Bash(git merge *)`, `Bash(aws lambda update-function-code *)`. Each
named the Bash tool only, and this session also has a PowerShell tool. With his yes, the same three rules
were added for `PowerShell(...)`. That file is outside the repository, so it is in no commit.

## 3 · The board

The project manager corrected the Status entries of PL-1, VR-2 (signed off 2026-12-21), SR-1, SR-2 and
SR-3 (2026-12-20) to Done. **Gate result, the lead's snapshot check: PASS**, 2 paths, both its own:
`docs/board/BOARD.md` and its note. Usage 75,310 tokens, 7 tool uses, 59 s. Its note lists other stale
lines on the board, not changed.

## 4 · The owner's answers

| | his answer |
|---|---|
| VR-4 | "Sign off VR-4": its sign-off line is written, its Status reads Done, and it is under Done |
| Q58, Q59, Q60, Q61, Q63 | a, as recommended |
| Q62 | his own: "is should say about the feature name" |

**Q62, as the lead reads it:** on a triggering spin that won nothing, the win box shows the feature's name,
FREE GAMES, in place of a loss message. The words come from the game's own client code, never from the
kernel. He approves the exact copy at gate 3.

**Owed before gate 3:** Q60's small lead step (a RULES section the game supplies). **Not changed here:** the
GDD still lists D44 as open (Q58), and the board's "Where it stands" paragraph still says VR-4 is in Lead
Review; they are the product manager's and the project manager's to write.

## Files

| file | new / changed, and why |
|---|---|
| `CLAUDE.md` | the Branches section holds the new rule, the old one struck through with its date; the current-step line. Otherwise every session would still refuse to commit |
| `docs/team/HOW-TO-RUN.md` | the commit wording, and auto mode in place of default mode. Otherwise it would contradict CLAUDE.md |
| `.claude/agents/*.md` (five) | "subagents never commit; the lead session commits each finished step …". Otherwise the agents would be told nothing is ever committed |
| `docs/board/BOARD.md` | the project manager's: the five Status entries. The lead's: VR-4's sign-off, its Status and its move to Done |
| `docs/board/QUESTIONS.md` | the owner's answers to Q58–Q63, verbatim. Otherwise VR-3 would start on open questions |
| `docs/handoffs/2026-12-22-project-manager-BOARD.md` | **new**: its note, the record of its session; later sessions read its list of stale lines. Separate because the board holds tickets, not sessions |
| `docs/decisions.md` | this step's lines |
| `docs/steps/96-commit-rule.md` | **new**: this record; later, the reason the commit habit changed. Its own file because every step has one |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `git log --oneline -4` | step 96's commits on top of `2252d25` |
| `git status` | clean, and `dev` ahead of `origin/dev`: nothing was pushed |
| **break it:** tell the lead session "merge dev into main" without the word "release" | it does not merge, and names the rule |
