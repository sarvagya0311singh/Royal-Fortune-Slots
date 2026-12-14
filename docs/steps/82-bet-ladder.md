# Step 82 — The new bet ladder for every slot

**What this step did.** It put the owner's new bet ladder into Synth Run's maths, with the ladder's
default and gates, and moved every test, comment and document that stated the old ladder as a
current fact. It re-recorded the golden hashes, which had to move, and proved that nothing but the
ladder moved. It proved the game end to end on production builds, in both deploy orders. **Nothing
is committed.** No behaviour changed except the values.

**Start state: FALSE, and the owner said "Proceed anyway".**
- **True:** on `dev`; `main` = `origin/main` = `337d3f5`.
- **False:** steps 80–81 were not committed. The last commit was still `d798cb1` (steps 76–79);
  step 80's seven files were uncommitted.
- **False:** another session was writing step 81 (`tools/sim/**`) while this step began. Its last
  write was `CLAUDE.md`'s step line at 09:28:37.

The lead stopped and asked. The owner answered, verbatim: **"Proceed anyway"**. So step 82 sits on
top of uncommitted steps 80–81, and shares four files with them: `docs/decisions.md`,
`docs/board/BOARD.md`, `docs/board/QUESTIONS.md` and `CLAUDE.md`. Every agent's ownership check was a
before/after snapshot of the whole tree (§ 4), so the earlier work was never counted against an agent.

## 1 · THE DECISION (the owner, 2026-12-13)

| | value |
|---|---|
| `betLevels` | 100,000 · 200,000 · 300,000 · 500,000 · 750,000 · 1,000,000 · 2,000,000 · 3,000,000 · 5,000,000 · 10,000,000 |
| `defaultLevel` | 0, so a new player opens at 100,000. 50,000,000 ÷ 100,000 = 500 spins before any win comes back. |
| `minPlayerLevels` | 1 · 1 · 1 · 2 · 3 · 4 · 5 · 6 · 8 · 10. The default is open at level 1 (rule B6). |

- **For every slot.** Viking Raid takes the same ladder when VR-2 writes its maths (GDD D2 a); the
  board says so on VR-2.
- **Evenly balanced from both ends:** about ×1.67 a step (the ninth root of 100), rounded to round
  numbers.
- **FOR NOW.** The owner will rework the ladder separately as **BL-1** (Backlog, owner lead, no gate
  yet). It balances the level gates against the PLAYER'S BALANCE and other factors, so that a
  high-level player with a modest balance is not pushed to bets they cannot sustain. It is not
  designed here.
- **A ONE-TIME RESET**, made by the owner before any game feature is live (no free games exist
  anywhere). It is an explicit exception to step 78's rule that a game's bet ladder only grows.
  **From now on that rule holds again:** a live level's value never changes, and new levels are
  only appended.

## 2 · EACH FILE, AND WHY

| file | by | what changed, and why | what would have broken otherwise |
|---|---|---|---|
| `games/synth-run/math/betLevels.json` | mathematician | The three values above. `provenance` and `gateProvenance` rewritten: the decision, "for now"/BL-1, the reset and its exception, Viking Raid, §9.3's ceiling recomputed (10,000,000 × 2,500 = 25,000,000,000; the top bet may not exceed 3,602,879,701,896), and XP arithmetic only. The step-29 and step-30 texts are kept word for word, marked SUPERSEDED. | — (this is the change) |
| `games/synth-run/service/test/golden.json` | backend | `spinHash` and `mathsHash` re-recorded by hand. One new note key holds both old values and the reason. The step-37 note is unchanged. | `pnpm test`: the golden test fails on both hashes |
| `packages/math-engine/test/realData.test.ts` | lead | The default pin 20,000 → 100,000. Every coin amount of the worked spin [25,23,26,19,18] ×5: lines 40,000 → 200,000, 100,000 → 500,000, 300,000 → 1,500,000; subtotal 340,000 → 1,700,000; total 940,000 → 4,700,000. The top-bet pin 2,000,000 → 10,000,000. The two history comments keep 340,000 as what step 14 found. No multiplier changed. | 4 failures (the default pin, the 3-line spin, the 50-line spin, the ceiling) |
| `packages/math-engine/test/evaluateSpin.test.ts` | lead | The "integer exactness at the largest real bet" case: 2,000,000 → 10,000,000, total 300,000,000 → 1,500,000,000. | nothing would fail. It is a typed number, so it would have gone on testing a bet that is no longer the largest. |
| `client/test/paytable.test.ts` | lead | The two hand-worked checks move to the ladder's new ends: PIC1 × 5 at 100,000 = 5,000,000; 9 × 3 at 10,000,000 = 20,000,000. They were at 1,000 and 2,000,000. | nothing would fail (any bet works); the comment's "the ladder's ends" would be false |
| `packages/contracts/src/index.ts` | lead | Three comment examples: the `SlotConfig` ladder; the `LineWinEvent` win (500,000 at 100,000); the `SlotSpinOutcome` example (index 0, 100,000, total 4,700,000). The old outcome example's `totalWin: 340000` was the 3-line subtotal and wrong even then; the note beside it says so. | wrong documentation only |
| `client/src/game/GameScreen.ts` | lead | Two comments said `defaultLevel` is 2 → 20,000. They now say 0 → 100,000, and what it was. Comments only: the production bundle is byte-identical to main's (`index-BBOkNOLj.js` both). | wrong comments only |
| `services/platform/config/levels.json` | lead | One dated sentence at the end of `provenance`: the gates and bet figures in it are step 30's; the table itself is UNCHANGED. It gives the new pace at the default bet: level 2 in 4 spins, level 5 in 35, level 10 in 410. It points at Q26. No XP cost changed. | a note naming gates that no longer exist |
| `ARCHITECTURE.md` | lead | §9.4: the dated note with the ladder, the owner's reason and "for now". §9.7: a hundred times, not two thousand. §12.1: the example ladder. §12.2: a note on the worked spin. §19's compatibility table: the expected golden hashes. | stale documentation |
| `.claude/agents/backend.md`, `.claude/agents/mathematician.md` | lead | The golden hashes each role file must keep "the same" are now the new ones. | both agents would report the correct new hashes as "live behaviour changed: stop" |
| `docs/board/BOARD.md`, `docs/board/QUESTIONS.md` | project manager | BL-1 opened. VR-2 notes the 2026-12-13 ladder. SR-1 gains a dated line that step 82, not SR-1, moved the hashes. Q26–Q28 added. | — |
| `docs/handoffs/2026-12-13-{mathematician-step-82, backend-step-82, project-manager-BL-1}.md` | each agent | Their handoff notes (new). | — |
| `docs/decisions.md`, this file, `CLAUDE.md`'s step line | lead | The record. | — |

**Not changed, on purpose:**
- the five other maths files;
- `tools/sim/**` (step 81's, under review). Its report records a run at 20,000. RTP does not depend
  on the bet, so every figure stands; the mathematician says so in its note.
- old step, release and run records that quote the old hashes: they were true when written;
- `client/src/core/layout.ts`'s and `tools/assetgen/mock.py`'s "20,000": the design mock's text;
- the slot service's code: it reads the ladder from the file. The backend checked: no service file
  hard-codes a bet.

## 3 · THE GOLDEN HASHES, OLD → NEW

| | old | new |
|---|---|---|
| spin | `1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984` | `f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2` |
| maths | `d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f` | `849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05` |

- **Before the step:** `pnpm golden` said "same" for both.
- **Why the maths hash moved:** it covers every value and note in the maths folder, and
  `betLevels.json` changed.
- **Why the spin hash moved:** each golden line carries the spin's `betLevel` (i mod the ladder's
  length: now 10, was 6), its `totalBet`, and every win in coins.

**Proof that ONLY the ladder moved:**
1. The other five maths files are byte-identical to a copy taken before the mathematician's call
   (`cmp`: `config`, `paylines`, `paytable`, `reelStrips`, `symbols`).
2. The same 100,000 golden spins were rolled with every coin amount DIVIDED BY ITS TOTAL BET and the
   level left out, once on main's service (the old ladder, a scratch worktree of `337d3f5`) and once
   on this one. Both give **`94c752f63dade80dc06445904247260ce4bc0945e9b603946bb1db1f0047d1ab`**:
   45,432 winning spins and 252,547 amounts, each a whole multiple of its bet. The stops, the lines,
   the symbols and the multipliers are identical. Only the coins per multiplier changed.

## 4 · THE AGENTS' CALLS AND THEIR GATE RESULTS (snapshot checks)

| call | result |
|---|---|
| mathematician (the ladder) | **PASS**: `games/synth-run/math/betLevels.json`, `docs/handoffs/2026-12-13-mathematician-step-82.md`. Its own `pnpm math:validate`: 34 rules pass. |
| backend (the golden) | **PASS**: `games/synth-run/service/test/golden.json`, `docs/handoffs/2026-12-13-backend-step-82.md`. Service tests 18/18. |
| project manager (BL-1, the questions) | **PASS**: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-13-project-manager-BL-1.md`. |

- **How each check works:** every file git tracks or would track is hashed before and after the
  call, and each changed path's owner comes from `docs/team/ownership.json`.
- **Why not `pnpm gate <agent>`:** it compares against HEAD, so it also counts steps 80–81's
  uncommitted work. The mathematician and the project manager each saw it fail on that work and said
  so.
- **The backend's own note:** it used `grep`/`tail` to shorten test logs. That was read-only, but it
  goes beyond "Bash only for `pnpm`" (Q25 is open on exactly that).

## 5 · THE PROOFS

**The validator** (`pnpm math:validate`; the copies are outside the repository):

| folder | result |
|---|---|
| the real one | 34 rules checked, all pass, exit 0 (B1–B6, C1 ok) |
| a COPY with the ladder reversed (descending) | **FAIL B2** "bet levels ascend strictly", exit 1 |
| a COPY with `minPlayerLevels[0]` = 2 (the default gated above level 1) | **FAIL B5 and B6**, exit 1 |
| a COPY with `defaultLevel` 3 (500,000, which opens at level 2) | **FAIL B6** alone, exit 1 |

**A local game, on production builds** (`pnpm -r build`; `pnpm slot:debug` so forced stops are
accepted; `pnpm platform` with in-memory storage; `vite preview` of the client build):

*Through the platform's HTTP API* (a scratch script, every number checked):
- **A new player** opens at 100,000 (config `defaultLevel` 0). The ladder and the gates are the
  owner's.
- **At 100,000, forced stops [25,23,26,19,18]:**
  - debit 100,000;
  - nine lines, each `mult × 100,000` (L1 200,000 · L2 1,500,000 · L8 · L12 · L14 · L34 · L38
    200,000 each · L13 500,000 · L49 1,500,000);
  - total **4,700,000** = 47 × the bet;
  - balance = after-bet + win; `xpGained` = 100,000.
- **At 100,000, a random roll:** won 500,000 (PIC2 × 3 = 5 × 100,000).
- **A locked level:** a level-1 player's 500,000 (gate 2) and 10,000,000 (gate 10) were both
  **403 from the platform**, "bet level 3 (500,000 coins) is locked: it opens at player level 2,
  and this player is level 1". The balance was unchanged after both.
- **Levelling to 10:** 15 forced winning spins at the highest open bet each time.
- **At 10,000,000, forced:** total **470,000,000** = 47 × 10,000,000 (L2 and L49 150,000,000 each,
  L13 50,000,000, six lines of 20,000,000).
- **At 10,000,000, three random rolls:** 80,000,000 (PIC1 × 3 = 8×); 330,000,000 (12 lines); 0.
  Every line was `mult × 10,000,000`, and every balance was after-bet + win.

*In the browser* (production client):
- **A new player:** opens at **100,000** with `−` dark, then `+` walks 200,000 → 300,000. At
  300,000 `+` is **dark**, because 500,000 is locked at level 1. Pressing it does nothing.
- **The levelled player** (level 11, balance 2,794,800,000):
  - `+` walks all ten rungs to **10,000,000**, which sits inside its box at its normal size;
    `fitText` did not need to shrink it;
  - `+` is dark at the top;
  - a spin at 10,000,000 showed 2,794,800,000 → 2,784,800,000 (a loss) and moved the XP bar;
  - the paytable at 10,000,000 shows 500,000,000 for five PIC1, every figure inside its box;
  - the console had no errors.

**"Locked levels shown as locked"** is the existing dark `+` (step 30). The stepper never steps onto
a locked rung. No new lock display was built: the brief allowed no behaviour change but the values.

**Both deploy orders.** Nothing outside the slot service holds a ladder: the platform and the client
read it from the slot service's config on every entry (§5.2, step 14). The "old" pieces are a scratch
worktree of `main` (`337d3f5`), built, then removed.

| case | slot service | platform | client | seen |
|---|---|---|---|---|
| **A** — the release order: Lambda redeployed, `main` not yet | **new** ladder (:4100) | **old** (`main`) | **old** (`main`) | All the API proofs above pass. The browser opens at 100,000; at 300,000 `+` is dark; a 300,000 spin won 600,000: 50,000,000 → 50,300,000. XP reads 75% to level 2. |
| **B** — the order violated: `main` merged, Lambda not redeployed | **old** ladder (`main`, :4110) | **new** | **new** | The config is the old ladder (default index 2 = 20,000; gates 1,1,1,3,5,8). A spin at 20,000 debits 20,000; the old 2,000,000 is 403 for level 1. The browser opens at 20,000 with `+` dark; a spin won 100,000: 50,000,000 → 50,080,000. |

Both work, so a slip in the order breaks nothing. Players simply see the ladder that the deployed
slot service serves.

**Classified failures:**
- **PRODUCT DEFECT:** none.
- **WINDOWS / HARNESS FAULT:** stopping a background `pnpm` task stops the `pnpm`/`cmd` wrapper but
  leaves its `node` child listening. The platform stayed on :4000, so the case-B platform failed to
  start (`EADDRINUSE`), and the first case-B run reached the OLD process (it reported the new ladder
  and player #3). The lead stopped its own leftover processes by PID, after matching their start
  times to its own launches, and re-ran. The run then passed.
- **The lead's own slip:** the ×5 script missed two `win:` values followed by a comma. `pnpm test`
  caught it (math-engine 57/58), and it was fixed.
- **Not product failures:** the console's socket errors in cases A and B came from the page load
  while the lead had the platform down to restart it.

## 6 · THE RELEASE NOTE (for the owner, later)

The ladder lives in the slot service's maths, so **the Lambda goes first**:
0. **No round in flight (Q28 a, the lead's choice, 2026-12-14).** An OPEN round is never in the
   database: it lives only in the platform process, for the length of one spin request and its
   retries (`services/platform/src/storage/migrations/001_schema.sql`, the `rounds` table holds
   SETTLED rounds only). So there is nothing to query: close the game in every browser and on every
   device, wait a minute, and check that the platform's last Railway log lines show no spin in
   progress. Then go on.
1. On the Windows PC, run `docs/steps/64-wilds-in-definition.md` §6's PowerShell from the repository
   root, **in a window without the invoker file loaded**. `Status` must read `Successful`.
2. Check the live game. It is then case A: the new Lambda behind the old platform and client.
3. **Only then** merge `dev` to `main` (`git merge --ff-only dev`, `git push origin main`).
   Railway redeploys the platform and the client.

The client bundle is byte-identical to today's, and the platform's code did not change. **Since Q26
(2026-12-14) the merge DOES ship one behaviour: the new level table** (`services/platform/config/levels.json`,
100 levels). Every player keeps the level they have; their progress bar is measured against the new
cost, so it shows a lower percentage than before. A player who was at the old top, level 20 (MAX
LEVEL), can level again. Between step 1 and step 3 the live platform still has the OLD table with the
new bets, so levels come five times faster for that short while.

**What players see in between:**
- **On their next entry into Synth Run,** the new ladder: 100,000 by default, ten rungs, the new
  gates. Their balance and level are unchanged. A player who is already level 2 or higher finds more
  rungs open than before.
- **A game screen already open across the redeploy** still holds the old ladder, and the platform
  charges the new one. Its bet box shows the old price for an index (index 2 shows 20,000 but is
  charged 300,000). The balance shown is the server's, so the money is right, but the label is
  wrong until the player leaves and re-enters.
- **A round in flight across the redeploy** would settle at the new price for its index (Q28).

*Reasoned from the design (the platform holds only an index), NOT tested.* Q28's option a, deploying
with no player in a game, covers both. For this project that means: close the game everywhere
before step 1.

## 7 · QUESTIONS (copied by the project manager)

- **Q26 (lead, BL-1).** XP is the total bet, so levels now come about five times faster. Options:
  a keep the level table until BL-1 · b scale its XP costs ×5 now · c XP as a fraction of the bet.
  **Recommendation: a.**
- **Q27 (mathematician, BL-1).** Does BL-1 change only the gates and append levels, or the values
  too? Changing values would be a second exception to the "ladder only grows" rule.
  **Recommendation: a**, gates and appended levels only.
- **Q28 (mathematician, the release).** A round in flight at the redeploy is priced on the new
  ladder. Options: a deploy with no round open · b accept the window · c refuse a round reserved
  under another ladder. **Recommendation: a.**

## 8 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass (chars, covers, ownership: 634 files, 6 owners, every file one owner); re-run after the answers (2026-12-14), all green with the same counts |
| `pnpm test` | pass: contracts **7**, math-engine **58**, platform **11**, client **35**, Synth Run service **18**, simulator **18** |
| `pnpm math:validate` | 34 rules, all pass |
| `pnpm golden` | spin `f12a8c24…d1d2` and maths `849001ae…4e05`, both **same** as `golden.json` (MOVED from `1f1cf5f8…b984` / `d15b7f71…476f`, on purpose, § 3) |
| no `w/mixed` | 0 files |
| no secret | no AWS-key-shaped string, no `.env` in the change |

## 9 · THE OWNER'S ANSWERS (2026-12-14), AND WHAT THIS STEP DID WITH THEM

The owner answered the Open questions. His words are in `docs/board/QUESTIONS.md`, verbatim, with
the decisions in `docs/decisions.md`. Q8, Q16, Q17, Q18, Q19, Q20, Q24, Q25, Q26 and Q27 are
Answered. He asked what Q21, Q22 and Q28 mean (explained in the session's reply; still Open).
Q23 was not answered. New: **Q29**, Q19's target RTP. **Later the same day** he answered Q21, Q23, Q28 and Q29 too (Q29: 93 %–94 %, step 83 in its own session; Q28 a: step 0 of § 6's release note). Only Q22 is still Open.

This step applied only the answers that are its own, or the lead's: **Q26** and **Q25**. The rest
go to their owning agents' next sessions: the GDD (Q8, Q16, Q17, Q18) to the product manager, the
board (Q19's tuning ticket, BL-1 after Viking Raid, Q27) to the project manager, Q20 to the
mathematician at VR-2, Q24 to its own small step.

**Files changed for the answers:**

| file | change | why | what would have broken otherwise |
|---|---|---|---|
| `services/platform/config/levels.json` | 20 levels → 100; levels 1–19 × 5; levels 20–100 new; `provenance` rewritten, step 30's text and step 82's first note kept, marked SUPERSEDED | Q26 | levels would keep coming five times faster than before step 82 |
| `.claude/agents/mathematician.md`, `.claude/agents/backend.md` | the Bash section: "or `node` on files inside your own paths" | Q25 a | the role files would forbid what both agents had to do in SR-1 |
| `ARCHITECTURE.md` | §9.7: a dated note under step 82's, saying the table was rescaled | Q26 | §9.7 would say the table was left alone |
| `docs/board/QUESTIONS.md` | the owner's answers, verbatim; Q29 | the rule's point 4 | — |
| `docs/decisions.md` | eleven 2026-12-14 lines | rule 4 | — |

**Q26, the level table.** The aim, in the owner's words: levels should come "in the similar manner"
as before the new bets.
- **Levels 1 to 19:** step 30's cost × 5. A default spin earns five times the XP it did (100,000
  against 20,000), so at the default bet every level takes exactly the spins it took before.
- **Levels 20 to 100:** new. No bet opens above level 10, so the old growth (about 58 % a level,
  matched to bets that also grew) cannot go on. Each cost grows by 3 % + 27 % × e^(−(L − 20) ÷ 6):
  about 30 % at level 20, slowing to 3 % from about level 45. Rounded to three significant figures,
  strictly rising.
- **The ceiling:** the sum, 11,996,780,000,000, is below `Number.MAX_SAFE_INTEGER` by a factor of
  about 750. The platform's loader accepts it: "levels: 100 · level 1→2 costs 2,000,000 XP · the
  top is level 100 at 11,996,780,000,000 XP".

The pace, in spins (worked by a script, not played):

| reach level | old table, old ladder, default bet | step 82's first state (table unchanged) | NOW, default bet (100,000) | old ladder, highest open rung | NOW, highest open rung |
|---:|---:|---:|---:|---:|---:|
| 2 | 20 | 4 | **20** | 20 | 7 |
| 5 | 175 | 35 | **175** | 75 | 28 |
| 8 | 800 | 160 | **800** | 100 | 51 |
| 10 | 2,050 | 410 | **2,050** | 113 | 76 |
| 20 | 208,300 | 41,660 | **208,300** | 2,175 | 2,139 |

At 10,000,000 a spin, level 50 is about 153,000 spins and level 100 about 1,200,000. BL-1's
sliding window of bigger bets will shorten that, and will rebalance the table again.

**The 100 levels** (the XP to go from each level to the next):

| level | XP to the next | level | XP to the next | level | XP to the next | level | XP to the next |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2,000,000 | 26 | 27,100,000,000 | 51 | 94,800,000,000 | 76 | 200,000,000,000 |
| 2 | 3,000,000 | 27 | 30,200,000,000 | 52 | 97,800,000,000 | 77 | 206,000,000,000 |
| 3 | 5,000,000 | 28 | 33,300,000,000 | 53 | 101,000,000,000 | 78 | 212,000,000,000 |
| 4 | 7,500,000 | 29 | 36,300,000,000 | 54 | 104,000,000,000 | 79 | 219,000,000,000 |
| 5 | 12,500,000 | 30 | 39,200,000,000 | 55 | 107,000,000,000 | 80 | 225,000,000,000 |
| 6 | 20,000,000 | 31 | 42,100,000,000 | 56 | 110,000,000,000 | 81 | 232,000,000,000 |
| 7 | 30,000,000 | 32 | 44,900,000,000 | 57 | 114,000,000,000 | 82 | 239,000,000,000 |
| 8 | 50,000,000 | 33 | 47,600,000,000 | 58 | 117,000,000,000 | 83 | 246,000,000,000 |
| 9 | 75,000,000 | 34 | 50,300,000,000 | 59 | 121,000,000,000 | 84 | 254,000,000,000 |
| 10 | 125,000,000 | 35 | 52,900,000,000 | 60 | 125,000,000,000 | 85 | 261,000,000,000 |
| 11 | 200,000,000 | 36 | 55,500,000,000 | 61 | 128,000,000,000 | 86 | 269,000,000,000 |
| 12 | 300,000,000 | 37 | 58,100,000,000 | 62 | 132,000,000,000 | 87 | 277,000,000,000 |
| 13 | 500,000,000 | 38 | 60,600,000,000 | 63 | 136,000,000,000 | 88 | 285,000,000,000 |
| 14 | 750,000,000 | 39 | 63,100,000,000 | 64 | 140,000,000,000 | 89 | 294,000,000,000 |
| 15 | 1,250,000,000 | 40 | 65,600,000,000 | 65 | 145,000,000,000 | 90 | 303,000,000,000 |
| 16 | 2,000,000,000 | 41 | 68,100,000,000 | 66 | 149,000,000,000 | 91 | 312,000,000,000 |
| 17 | 3,000,000,000 | 42 | 70,600,000,000 | 67 | 153,000,000,000 | 92 | 321,000,000,000 |
| 18 | 5,000,000,000 | 43 | 73,200,000,000 | 68 | 158,000,000,000 | 93 | 331,000,000,000 |
| 19 | 7,500,000,000 | 44 | 75,700,000,000 | 69 | 163,000,000,000 | 94 | 341,000,000,000 |
| 20 | 9,750,000,000 | 45 | 78,300,000,000 | 70 | 168,000,000,000 | 95 | 351,000,000,000 |
| 21 | 12,300,000,000 | 46 | 80,900,000,000 | 71 | 173,000,000,000 | 96 | 362,000,000,000 |
| 22 | 15,000,000,000 | 47 | 83,600,000,000 | 72 | 178,000,000,000 | 97 | 372,000,000,000 |
| 23 | 17,900,000,000 | 48 | 86,300,000,000 | 73 | 183,000,000,000 | 98 | 384,000,000,000 |
| 24 | 20,900,000,000 | 49 | 89,100,000,000 | 74 | 189,000,000,000 | 99 | 395,000,000,000 |
| 25 | 24,000,000,000 | 50 | 91,900,000,000 | 75 | 194,000,000,000 | 100 | the top |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

After `pnpm -r build`, run `pnpm slot`, `pnpm platform` and
`pnpm --filter @rfs/client exec vite preview --port 5173 --strictPort`, then open Chrome at
http://localhost:5173/ (a private window gives a new player).

| try this | what should happen |
|---|---|
| **Step the bet as a new player** | It opens at 100,000 with `−` dark. `+` goes to 200,000, then 300,000, then turns dark: 500,000 opens at level 2. Spin at 100,000; at level 2 (2,000,000 XP since Q26: exactly 20 spins at 100,000), `+` lights and 500,000 opens, with the level-up popup listing it. Keep going: each rung opens at its gate, up to 10,000,000 at level 10. |
| **Try a locked level** — the platform, not only the screen | As a level-1 player, with the session id from DevTools (Network, `session/open`): `curl.exe -s -X POST http://localhost:4000/slot/synth-run/spin -H "content-type: application/json" -H "x-session-id: <id>" -d '{\"schemaVersion\":1,\"clientRoundId\":\"x1\",\"betLevel\":9}'` returns **403**, "bet level 9 (10,000,000 coins) is locked", and the balance does not move. |
| **Spin at 10,000,000 and check the win** | Reach level 10 (many spins; or use `pnpm slot:debug` and forced stops). At 10,000,000 every line win is the paytable × 10,000,000: PIC1 × 3 = 80,000,000, a royal × 3 = 20,000,000. The paytable popup (**i**) shows the same figures. The bet box shows 10,000,000 inside its box. |
| **Put a descending ladder in a COPY and run the validator** | `Copy-Item -Recurse games\synth-run\math $env:TEMP\ladder-copy`, then reverse `betLevels` in `$env:TEMP\ladder-copy\betLevels.json`, then `pnpm math:validate $env:TEMP\ladder-copy`: **FAIL B2**, exit 1. Set `minPlayerLevels` back to normal and `defaultLevel` to 3: **FAIL B6**. Never edit the real folder for this. |
| **break it:** in `packages/math-engine/test/realData.test.ts`, change `4_700_000` back to `940_000` | `pnpm test` fails, "the SAME spin over all fifty real paylines". Undo it. |
| **break the level table (Q26):** in `services/platform/config/levels.json`, set level 50's `xpToNext` to `9007199254740991`, then `pnpm platform` | The platform REFUSES TO START: "§9.7's CEILING ASSERTION FAILED — level 50 …". Undo it; it starts and logs "levels: 100 … the top is level 100 at 11,996,780,000,000 XP". |
| **break it:** change one word of a note in `games/synth-run/math/betLevels.json`, then run `pnpm golden` | The maths hash MOVES (notes are data, step 37) and `pnpm test` fails the golden. Undo it; `pnpm golden` says same again. |
