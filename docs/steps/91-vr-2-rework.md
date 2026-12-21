# Step 91 — VR-2 REWORK: Viking Raid's free games about one base spin in 90, back to gate 2

**What this step did.**
- **The owner's Q45 c ("the feature should be a little bit more often provided to the user")** sent
  VR-2 back. The mathematician retuned Viking Raid so free games trigger **one base spin in 89.5**,
  with the RTP still inside 93 %–94 %. Only reel 1 and one pay changed.
- **The lead checked it independently;** the backend re-reviewed it (no code).
- **The project manager** moved VR-2 Lead Review → Rework → **Lead Review for gate 2**, and PL-1 to
  **Lead Review**.
- **Housekeeping:** the lead wrote the close of run 87–90 and corrected the golden hashes in the two
  role files (Q57 a).

No service, platform, contract, client or migration code changed; nothing was deployed. Synth Run did
not change. Nothing is committed.

**Start state, checked:**
- on `dev`, tree clean;
- `dev` = `origin/dev` = `b297065` (the owner's commit of run 87–90, "viking raid math created");
- `main` = `origin/main` = `ce97957`;
- `pnpm golden` same / same;
- `pnpm math:validate` 36 / 46.

All true.

---

## THE RESULT: step 88 against the rework

| | step 88 (superseded) | **step 91, the rework** |
|---|---|---|
| **RTP, exact (A), the figure of record** | 565,623,134,488 / 603,460,773,045 = 93.729893 % | **2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %** |
| of it: base-game line wins / free games | 87.695763 % / 6.034130 % (6.44 % of the RTP) | 85.400191 % / 8.083686 % (**8.65 %** of the RTP) |
| **Monte Carlo (B), 10,000,000 base spins, seed 20261213** | 93.6652 %, [93.4701 %, 93.8604 %], PASS +0.85 | **93.4707 %, [93.2764 %, 93.6650 %], PASS +0.17** |
| the same, 1,000,000 base spins | 93.7815 %, PASS −0.22 | 93.5738 %, [92.9583 %, 94.1892 %], PASS −0.38 |
| **the lead's Monte Carlo, seed 424242, 10,000,000** | 93.7443 %, PASS −0.19 | **93.5764 %, [93.3818 %, 93.7709 %], PASS −1.22** |
| **free games trigger** | one base spin in 121.3 (25,803 / 3,129,035) | **one in 89.5** (6,991 / 625,807 = 1.117118 %); measured one in 89.5 |
| **free games per feature**, mean | 8.344038 | **8.473283** (1,251,614 / 147,713) |
| median · 99th · 99.9th percentile | 8 · 13 · 18 | 8 · 13 · 18 |
| one feature in a million reaches (Q46 a) · one in a billion | 33 · 48 | **33** · 53 |
| longest seen in 10,000,000 spins | 28 | 33 (the lead's run: 33) |
| a feature is worth | 7.317368 × the bet | 7.236200 × the bet |
| a base spin wins on a line | 31.5582 % | 32.4348 % (1,480 / 4,563) |
| volatility | 2.3953 | 2.3866 |
| largest one-spin win · ceiling | 53.8× · 500× | 54× · 500× (unchanged: HELMET × 5 = 10) |
| strips | 35 / 39 / 39 / 23 / 23 | **42** / 39 / 39 / 23 / 23 |
| pays (3 / 4 / 5) | HELMET 0.5 / 3 / 10 · AXE = LONGSHIP = RAVEN 0.2 / 1.5 / 4 · royals 0.1 / 0.4 / 0.9 | the same, except royals **0.1 / 0.5 / 0.9** |

**What changed, and why (the mathematician's reasoning, checked by the lead):**
- **The trigger depends only on how many stops of each reel show a scatter**, against the reel's
  length.
- **Reel 1 gained a second scatter**, at positions 18 and 39 of 42 (21 apart, so a window never shows
  both; FG4 passes). On its own that would give one in 80.7, so reel 1 also gained one HELMET and one
  of each royal (42 stops), which brings it to one in 89.5.
- **Why reel 1:** it already differs from the others (no wild), so the reel pairs 2/3 and 4/5 keep the
  layout the owner accepted (Q48 a).
- **The pay change:** the new reel 1 at step 88's pays gives 90.84 %. One pay, a royal's four of a kind
  0.4 → 0.5, lands 93.48 %.
- **Still true:**
  - the tiers (Q47 a);
  - every royal pay below the bet;
  - awards 8 / +5, no cap (Q5);
  - one scatter per window;
  - no wild on reel 1;
  - the ladder (B7);
  - C2.
- **The cost:** a spin with exactly two scatters is more common (8.68 % of spins, against 7.26 %), and a
  scatter-led line (Q49) now comes once per 25.5 spins (step 88: once per 42).

**The can-fail proofs** (10,000,000 spins, in memory only):
- AXE × 4 = 2: exact 95.598455 %, FAIL +28.21 against the real run (the changed run agrees, +0.15).
- Retrigger award 20: exact 95.228153 %, FAIL +23.30 (agrees, +0.09).

## 1 · Part 1, the lead: housekeeping

- **`docs/run-87-90-close.md`**, in the shape of `docs/run-67-69-close.md`. It covers:
  - the four steps and their checks;
  - what was proved, and what was NOT measured;
  - every decision taken without the owner;
  - his answers Q45–Q57 and the "no XP from free games" ruling;
  - the defects and how each was classified;
  - what is open;
  - what he runs and tries to break;
  - the release note.
- **Q57 a:** `.claude/agents/backend.md` and `.claude/agents/mathematician.md` now quote step 86's
  golden hashes (spin `bfa6abac…b382`, maths `4c1d4ed8…452c`), with step 83's kept as history. The edit
  went through with no permission refusal this time (in step 86 the auto-mode check had refused it).

## 2 · The agents and their gate results (the lead's per-agent snapshot check, `ownersOf`, step 78)

| call | what | gate | usage |
|---|---|---|---|
| project-manager (part 2) | VR-2 Lead Review → Rework (Q45 c cited verbatim, step 88's figures kept as history); PL-1 In Progress → Lead Review | **PASS**, 2 paths: `docs/board/BOARD.md`, its note `…-project-manager-VR-2-rework.md` | 100,138 tokens, 28 tool uses, 183 s |
| mathematician (part 3) | the rework | **PASS**, 7 paths: `games/viking-raid/math/{freeGames,math-spec,paytable,reelStrips}.json`, `tools/sim/reports/viking-raid-rtp.md`, `tools/sim/test/viking-raid.test.ts`, its note | 218,998 tokens, 65 tool uses, 1,034 s |
| backend (part 4) | re-review, no code | **PASS**, 1 path: its note `…-backend-VR-2-rework.md` | 80,667 tokens, 16 tool uses, 197 s |
| project-manager (part 5) | VR-2 Rework → Lead Review for gate 2 | **PASS**, 2 paths: `docs/board/BOARD.md`, its note `…-project-manager-VR-2-gate-2-rework.md` | resumed half: 102,698 tokens, 4 tool uses, 53 s (first half unreported, 429) |

**Agents' own notes on their rules:**
- The project manager ran read-only `tail` and `ls` in Bash once (its role file allows only `pnpm gate`
  and `git status`/`git log`); it changed nothing that way.
- The mathematician ran throwaway `node` scripts in the lead session's scratchpad, outside the
  repository, to search for the design. Every figure of record was re-measured with `pnpm sim`.

**Found by the lead:** the lead's own step-88 check script, `vr_check.py`, was missing from the
scratchpad, where the agents also write throwaway scripts. It was recreated, byte for byte as recorded
in this session, before part 4. The cause is not known. Class: HARNESS, no repository effect.

## 3 · Part 4, the lead's independent check

- **`pnpm math:validate`:** both games pass (Synth Run 36, Viking Raid 46).
- **The exact figures.** The script outside the repository, reading only the JSON files, has its own
  derivation (per-line symbol frequencies × 50; a reel shows the scatter with probability
  3 × copies ÷ length, valid because FG4 holds; the Poisson-binomial sum). It gave the mathematician's
  four fractions exactly:
  ```
  base line RTP  14429890/16896789                   85.400191 %
  P(3+ scatters) 6991/625807   one in 89.516
  E[free games]  1251614/147713  8.473283
  RTP            2333241063550/2495875393557          93.483876 %
  ```
  It moves with the data: on a copy with AXE × 4 = 2 it gives 95.598455 %, the mathematician's figure
  for the same change.
- **The Monte Carlo, another seed:** `pnpm sim games/viking-raid/math --spins 10000000 --seed 424242`
  gave 93.5764 %, standard error 0.0755 %, 99 % interval [93.3818 %, 93.7709 %]: **PASS** at −1.22
  standard errors. Also: 111,699 triggers (one in 89.5), 8.4857 free games per feature, longest 33.
- **Synth Run:** `pnpm golden` same / same; `git status` shows nothing under `games/synth-run` or
  `packages`.

**The backend: called, review only.** Why: the owner's criterion names "the number of scatters per
reel", and reel 1 now holds two. Its verdict:
- nothing in its step-88 review changes in substance;
- the plan counts reels whose WINDOW shows a scatter, and never assumed one copy per strip;
- its load checks (S6, FG2, FG4) pass;
- the free-games logic and the state's shape (Q55 a) are unchanged, and the ceiling is still 500×;
- Q49's design is unchanged. Without the engine option at most one spin in 25.5 would fail, and the
  build waits for that lead step anyway.

It corrected two stale facts in its own step-88 note ("every reel holds exactly one SCATTER"; the FG
rules "only proposed"). No new question.

## 3b · The checks (final tree)

| check | result |
|---|---|
| `pnpm -r build` · `pnpm lint` | exit 0 · exit 0 |
| `pnpm test` | **199 pass, 5 skipped, 0 fail**: contracts 7 · math-engine 59 · platform 25 + 5 skipped (the Postgres tests, no database URL) · client 44 · Synth Run service 18 · simulator 46 |
| `pnpm math:validate` | Synth Run 36, Viking Raid 46, all pass |
| `pnpm golden` | spin `bfa6abac…b382` **same**, maths `4c1d4ed8…452c` **same** |
| `pnpm sim` (Synth Run) | 93.5930 % (A = 695,000 / 742,577 = 93.592988 %), PASS −1.43, as before |
| Synth Run, the engine | nothing changed under `games/synth-run` or `packages` |
| line endings · secrets | no `w/mixed` · none |

## 4 · NOT MEASURED

- The simulator's printout still says a one-in-a-million feature "lasts at least 33". The precise
  reading (the mathematician's report): 33 is the one-in-a-million cut-off; a feature reaches 33 once
  in about 122,029 features, and 38 or more once in about 1.13 million. Wording only; the figures are
  exact.
- No Viking Raid service exists, so no free game has been played through a real service. The backend's
  expected counts for a future golden are estimates.
- The step-88 hit-frequency target question was not reopened; the owner did not set one.

## 5 · Part 5, the project manager

VR-2 is in **Lead Review for gate 2**, with a new "For the owner, in plain words" summary (every figure
quoted from the notes, the report and the lead's check), above step 88's, which stays as history. No
new question (QUESTIONS.md unchanged; the next id is Q58). **Its per-agent check: PASS**, 2 paths
(`docs/board/BOARD.md`, its note `…-project-manager-VR-2-gate-2-rework.md`).

**Interrupted once:** the call stopped partway on the account's usage limit (HTTP 429). Its partial
board edit was checked at once (PASS, its own path only). After the reset the SAME agent was resumed;
it re-read the board, found every earlier edit once, and finished. Usage of the resumed half: 102,698
tokens, 4 tool uses, 53 s; the first half's was not reported. The agent noted it ran one read-only
`git status` with a `tail` in Bash, outside its role file's allowance; nothing changed.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `games/viking-raid/math/reelStrips.json` | mathematician | reel 1: 42 stops, a second scatter, one more HELMET and royal each; a `rework` note; step 88's notes kept, marked superseded |
| `games/viking-raid/math/paytable.json` | mathematician | a royal's four of a kind 0.4 → 0.5; a `rework` note |
| `games/viking-raid/math/freeGames.json` | mathematician | text only; 3 / 8 / 5 unchanged |
| `games/viking-raid/math/math-spec.json` | mathematician | the new results; step 88's under `supersededResults` |
| `tools/sim/reports/viking-raid-rtp.md` | mathematician | a new top section for the rework; step 88's kept below, superseded |
| `tools/sim/test/viking-raid.test.ts` | mathematician | pins the new fractions; checks the trigger is between one in 85 and one in 95 |
| `docs/handoffs/2026-12-20-{project-manager-VR-2-rework, mathematician-VR-2-rework, backend-VR-2-rework, project-manager-VR-2-gate-2-rework}.md` | each agent | their notes |
| `docs/board/BOARD.md` | project manager (gate results: the lead) | VR-2 → Rework → Lead Review; PL-1 → Lead Review |
| `.claude/agents/backend.md`, `mathematician.md` | lead | Q57 a: the current golden hashes |
| `docs/run-87-90-close.md` | lead | **new**: the run's close |
| `docs/steps/91-vr-2-rework.md` | lead | **new**: this record |
| `docs/decisions.md`, `CLAUDE.md` | lead | the step's lines; the current-step line |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm sim games/viking-raid/math` | (A3) **93.483876 %**, trigger one in 89.5, E 8.473283, PASS, target "inside". About 10 s |
| `pnpm sim games/viking-raid/math --spins 10000000` | 93.4707 %, [93.2764 %, 93.6650 %], PASS +0.17. About a minute |
| `pnpm math:validate` | two folders, 36 and 46 rules, all pass |
| `pnpm golden`; `pnpm sim` | same / same; 93.592988 % (Synth Run untouched) |
| **break it:** in `reelStrips.json` swap reel 1's second SCATTER (position 39) with the Q at position 20 (the copies 2 apart) | `pnpm math:validate` FAILS FG4 (both could show in one window). Put it back |
| **break it:** in `freeGames.json` set `"baseAward": 10` | FAILS FG3 (decided: 3, 8, 5). Put it back |
| **break it:** in `paytable.json` set the "4" of A, K, Q, 10 and 9 back to 0.4 | `pnpm sim` (A3) 90.840653 %: the target line says OUTSIDE (checked by the lead's script). Put them back |
| **break it:** replace reel 1's second SCATTER (position 39) with a Q | `pnpm sim`: the trigger one in 133.1 and (A3) 91.967419 %, OUTSIDE (the lead's script); `pnpm sim:test`'s Viking Raid tests FAIL (they pin the fractions). Put it back |

## After the step: GATE 2 PASSED (2026-12-21)

The owner: "Approve gate 2". The lead session wrote VR-2's sign-off line and moved it to Done (step 78).
Viking Raid's maths is frozen at this record's figures. PL-1's sign-off was not given and it stays in Lead Review.
PL-1 was signed off the same day ("Sign off PL-1") and moved to Done; nothing is released.
