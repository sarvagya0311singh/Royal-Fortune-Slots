# Step 84 — Is Synth Run's live RTP right? GUEST27's session of 2026-12-14 (investigation only)

**What this step did.** It read production's database and the platform's logs, READ ONLY, for player
number 27 (GUEST27), recomputed every one of his rounds from its stored stops, followed every coin of
his wallet, and measured how likely his result is under the true maths. **No code, no maths and no
deployment changed.** The only files written are this record, four new questions in
`docs/board/QUESTIONS.md` (Q32 to Q35), one `docs/decisions.md` line and `CLAUDE.md`'s current-step
line.

**Why:** the owner's report after the 2026-12-14 release (`docs/releases/2026-12-14.md`): playing as
GUEST27 on production for "10–15 minutes", his balance went from about 50,000,000 to about
190,000,000, which felt like an RTP of 200 %–300 %, not 93.43 %. Nothing moves forward until this is
resolved.

**Nothing is committed. Nothing was deployed. Nothing was written to production.**

## THE RESULT

> **NOT A DEFECT: VARIANCE, about a 1-in-27 session, with no fault anywhere.** Production ran the new
> maths for every one of GUEST27's 79 spins after the release: every win recomputed from its stored
> stops matches, with the simulator's independent scorer AND the real engine. Every coin of the gain
> is a spin's win, debited and credited exactly once: 50,000,000 + 285,700,000 won − 145,640,000
> staked = **190,060,000**, the wallet's balance. His 79 spins returned 196.2 %; under the true maths
> (93.426852 %) **3.7 % of sessions with his exact bets end this far up or further** (100,000
> replays). Most of it is one spin: **PIC2 × 5 at 5,000,000, a 20× win of 100,000,000** (round 74).

| | value |
|---|---|
| player | number 27, guest (no name chosen), created 2026-12-12 10:51:42 UTC, now level 9 |
| rounds, all time | 81 (2 before the release on the old maths, 79 after on the new) |
| after the release | 79 spins, 2026-12-14 **17:57:53 → 18:02:42 UTC** (4 min 49 s of spinning, about 3.7 s a spin), one socket session |
| staked / won (after the release) | 145,600,000 / 285,700,000 → **realised RTP 196.22 %**, net **+140,100,000** |
| expected net for his bets | −9,570,503, SD 71,685,953 → **z = +2.09** |
| probability of doing at least this well | **3.70 %** (Monte Carlo, 3,697 of 100,000; ±0.06 %); the normal approximation says 1.84 %, too low for this skewed game |
| the money trail | **clean**: no credit without a round, no round credited twice, no free round, no other kind of entry |
| the recomputation | **81 of 81 match** (independent scorer, real engine, every line event) |
| the logs | 82 rounds SETTLED in the window (79 his, 3 the release's check guest), each matching the database; **no error, refusal, recovery, retry or duplicate** |

## 1 · THE DATA'S SOURCE (read only)

- **The database**: production's Postgres, through `railway.cmd connect Postgres` over the SSH tunnel
  step 40 set up (the key `rfs-step40-pc` already registered; no public proxy exists and none was
  added; no setting changed). Railway CLI 5.75.0, psql 15 from `C:\Program Files\PostgreSQL\15\bin`.
  Every script was `BEGIN READ ONLY;` … `ROLLBACK;`, with `ON_ERROR_STOP`, and the first query
  printed `transaction_read_only = on`. The player was found by `number = 27`; his id was held in a
  query and never printed. The export (`\copy (SELECT …) TO` a local CSV, which writes nothing on the
  server) went to Claude's scratch folder, outside the repository. **Masking** (as
  `docs/logging-conventions.md` does): round ids and clientRoundIds to their first 8 characters,
  session ids and the player id to their first 4. No connection string or password was printed (the
  output was filtered for both).
- **The logs**: `railway logs --service platform --since 2026-12-14T17:45:00Z --until
  2026-12-14T18:10:00Z --json`, read only: 184 lines, the new platform's boot at 17:49:28 UTC to the
  last round at 18:02:42 UTC.
- **The maths**: after the release, `games/synth-run/math/*.json` on `dev` (`5cc31d6`, byte for byte
  the Lambda's package, release § 6); before it, the same files from `337d3f5` (`git show`, into the
  scratch folder).
- **The tools**: `tools/sim` imported by path from scratch scripts, **not edited**:
  `loadGameMaths`, `independentScorer` (the simulator's own scorer, path A), `scoreStops` (the real
  `@rfs/math-engine`, path B), `enumerate` (the exact distribution) and `Xoshiro128StarStar`.

**What the database stores, and why it is enough** (migrations 001 and 002,
`services/platform/src/storage/PostgresRepository.ts` `settle`):
- `rounds`: one row per settled round, with the bet level, the total bet, the seed and the whole
  reply (`result`, JSON), **which holds the reel stops**, the win, both balances, the events and the
  level after. Stops ARE stored.
- `wallet_entries`: only two kinds exist, `debit` and `credit`, at most one of each per round
  (`wallet_entries_once`), and each must name a round settled in the same transaction
  (`wallet_entries_round`).
- `wallets`: `opening` and `balance`; the database refuses, at every commit, a balance that is not
  `opening` + the ledger (`wallet_matches_ledger`), and refuses to edit or delete a round or an entry
  (`ledger_is_append_only`).
- **The only code that credits a wallet** is `settle`, one transaction: the guarded `UPDATE wallets
  SET balance = balance - bet + win`, the round, its debit and (if it won) its credit. The only other
  wallet write is `create`, the 50,000,000 opening. There is no refill, bonus, level reward, recovery
  credit or manual adjustment anywhere in `services/platform/src` (searched: `UPDATE wallets`,
  `INSERT INTO wallet`, `'credit'`, refill, bonus, reward). A level-up adds no coins.

**The release moment.** Lambda updated **17:47:31 UTC**; the new platform booted 17:49:28 and the old
one was stopped at 17:49:34–17:49:43. GUEST27's rounds 1–2 (2026-12-12 and 2026-12-13) are before
it; rounds 3–81 began at 17:57:53, eight minutes after the switch, so none of them falls in the
two-minute window when the old platform ran against the new Lambda.

## 2 · THE ROUND TABLE (masked)

Every round, oldest first. "checks" = the eleven checks of §§ 3–4 below. The bet level is the index
into `betLevels.json` (after the release: 0 = 100,000 … 9 = 10,000,000).

| # | settled (UTC) | round | clientRoundId | sess | lvl idx | total bet | stops | win | × bet | lines | balance before → after | player level after | checks |
|---:|---|---|---|---|---:|---:|---|---:|---:|---:|---|---:|---|
| 1 | 2026-12-12 10:51:59 | `r_aa31a2…` | `92dd2c26…` | `6870…` | 2 | 20,000 | `[27,7,28,19,24]` | 0 | 0 | 0 | 50,000,000 → 49,980,000 | 1 | all pass |
| 2 | 2026-12-13 02:39:35 | `r_5d55ae…` | `6200b6f9…` | `bfa5…` | 2 | 20,000 | `[26,18,4,12,17]` | 0 | 0 | 0 | 49,980,000 → 49,960,000 | 1 | all pass |
| | **RELEASE** | Lambda updated 17:47:31 UTC; platform switched about 17:49:40 UTC | | | | | | | | | | | |
| 3 | 2026-12-14 17:57:53 | `r_828984…` | `862797cd…` | `890f…` | 2 | 300,000 | `[9,1,59,22,4]` | 600,000 | 2 | 2 | 49,960,000 → 50,260,000 | 1 | all pass |
| 4 | 2026-12-14 17:57:57 | `r_b26b12…` | `2d095870…` | `890f…` | 2 | 300,000 | `[2,24,54,16,7]` | 600,000 | 2 | 1 | 50,260,000 → 50,560,000 | 1 | all pass |
| 5 | 2026-12-14 17:58:02 | `r_3c48d7…` | `55b0d3ca…` | `890f…` | 2 | 300,000 | `[8,51,55,5,23]` | 0 | 0 | 0 | 50,560,000 → 50,260,000 | 1 | all pass |
| 6 | 2026-12-14 17:58:07 | `r_dd6e5e…` | `1d22ee0b…` | `890f…` | 2 | 300,000 | `[29,59,27,29,13]` | 0 | 0 | 0 | 50,260,000 → 49,960,000 | 1 | all pass |
| 7 | 2026-12-14 17:58:16 | `r_314b1c…` | `6c228497…` | `890f…` | 2 | 300,000 | `[16,7,11,18,22]` | 0 | 0 | 0 | 49,960,000 → 49,660,000 | 1 | all pass |
| 8 | 2026-12-14 17:58:24 | `r_f0bc8d…` | `ad10f86c…` | `890f…` | 2 | 300,000 | `[29,49,8,32,11]` | 0 | 0 | 0 | 49,660,000 → 49,360,000 | 1 | all pass |
| 9 | 2026-12-14 17:58:30 | `r_5c6f28…` | `b6678bd0…` | `890f…` | 2 | 300,000 | `[14,17,40,33,21]` | 0 | 0 | 0 | 49,360,000 → 49,060,000 | 2 | all pass |
| 10 | 2026-12-14 17:58:41 | `r_6cd2d4…` | `2ceed907…` | `890f…` | 3 | 500,000 | `[17,39,56,9,15]` | 0 | 0 | 0 | 49,060,000 → 48,560,000 | 2 | all pass |
| 11 | 2026-12-14 17:58:46 | `r_5c8840…` | `efd2a391…` | `890f…` | 3 | 500,000 | `[26,54,20,30,21]` | 0 | 0 | 0 | 48,560,000 → 48,060,000 | 2 | all pass |
| 12 | 2026-12-14 17:58:49 | `r_7ef73c…` | `1c3b2f53…` | `890f…` | 3 | 500,000 | `[23,23,2,2,36]` | 500,000 | 1 | 1 | 48,060,000 → 48,060,000 | 2 | all pass |
| 13 | 2026-12-14 17:58:55 | `r_74676e…` | `838ce355…` | `890f…` | 3 | 500,000 | `[27,33,21,39,25]` | 2,000,000 | 4 | 2 | 48,060,000 → 49,560,000 | 2 | all pass |
| 14 | 2026-12-14 17:59:00 | `r_2ed6a6…` | `b26e2c47…` | `890f…` | 3 | 500,000 | `[16,18,37,0,15]` | 0 | 0 | 0 | 49,560,000 → 49,060,000 | 2 | all pass |
| 15 | 2026-12-14 17:59:03 | `r_8ba1ac…` | `79d49c85…` | `890f…` | 3 | 500,000 | `[6,14,49,11,29]` | 500,000 | 1 | 1 | 49,060,000 → 49,060,000 | 3 | all pass |
| 16 | 2026-12-14 17:59:08 | `r_18d4a9…` | `0ae5045a…` | `890f…` | 3 | 500,000 | `[3,12,20,0,18]` | 0 | 0 | 0 | 49,060,000 → 48,560,000 | 3 | all pass |
| 17 | 2026-12-14 17:59:12 | `r_731c84…` | `69ff7a69…` | `890f…` | 3 | 500,000 | `[28,30,30,20,0]` | 0 | 0 | 0 | 48,560,000 → 48,060,000 | 3 | all pass |
| 18 | 2026-12-14 17:59:15 | `r_989190…` | `69813f06…` | `890f…` | 3 | 500,000 | `[0,17,46,20,26]` | 0 | 0 | 0 | 48,060,000 → 47,560,000 | 3 | all pass |
| 19 | 2026-12-14 17:59:19 | `r_451e70…` | `eb66ae81…` | `890f…` | 3 | 500,000 | `[20,23,8,36,28]` | 0 | 0 | 0 | 47,560,000 → 47,060,000 | 3 | all pass |
| 20 | 2026-12-14 17:59:22 | `r_81bd46…` | `0dd08f3a…` | `890f…` | 3 | 500,000 | `[5,59,3,5,6]` | 5,500,000 | 11 | 3 | 47,060,000 → 52,060,000 | 3 | all pass |
| 21 | 2026-12-14 17:59:27 | `r_a2e2a5…` | `5c1b2cc3…` | `890f…` | 3 | 500,000 | `[0,26,6,24,34]` | 0 | 0 | 0 | 52,060,000 → 51,560,000 | 3 | all pass |
| 22 | 2026-12-14 17:59:31 | `r_ee920f…` | `2200ce48…` | `890f…` | 3 | 500,000 | `[7,26,55,26,7]` | 0 | 0 | 0 | 51,560,000 → 51,060,000 | 3 | all pass |
| 23 | 2026-12-14 17:59:34 | `r_fd7c76…` | `3632af8d…` | `890f…` | 3 | 500,000 | `[28,42,4,35,23]` | 0 | 0 | 0 | 51,060,000 → 50,560,000 | 3 | all pass |
| 24 | 2026-12-14 17:59:38 | `r_6182f0…` | `99c9460a…` | `890f…` | 3 | 500,000 | `[14,36,27,33,15]` | 0 | 0 | 0 | 50,560,000 → 50,060,000 | 3 | all pass |
| 25 | 2026-12-14 17:59:41 | `r_f0cdc3…` | `242b2a64…` | `890f…` | 3 | 500,000 | `[22,40,10,22,31]` | 1,000,000 | 2 | 2 | 50,060,000 → 50,560,000 | 4 | all pass |
| 26 | 2026-12-14 17:59:46 | `r_398e23…` | `4c095530…` | `890f…` | 3 | 500,000 | `[4,27,43,39,13]` | 0 | 0 | 0 | 50,560,000 → 50,060,000 | 4 | all pass |
| 27 | 2026-12-14 17:59:49 | `r_ea696f…` | `883d3620…` | `890f…` | 3 | 500,000 | `[11,16,40,11,7]` | 1,500,000 | 3 | 3 | 50,060,000 → 51,060,000 | 4 | all pass |
| 28 | 2026-12-14 17:59:55 | `r_85abee…` | `9f6e4b27…` | `890f…` | 3 | 500,000 | `[27,56,36,29,34]` | 0 | 0 | 0 | 51,060,000 → 50,560,000 | 4 | all pass |
| 29 | 2026-12-14 17:59:58 | `r_a3644f…` | `fb105d15…` | `890f…` | 3 | 500,000 | `[9,36,48,33,14]` | 0 | 0 | 0 | 50,560,000 → 50,060,000 | 4 | all pass |
| 30 | 2026-12-14 18:00:02 | `r_d3baf6…` | `b8e8c123…` | `890f…` | 3 | 500,000 | `[0,19,54,0,31]` | 0 | 0 | 0 | 50,060,000 → 49,560,000 | 4 | all pass |
| 31 | 2026-12-14 18:00:05 | `r_091f4a…` | `ac28086c…` | `890f…` | 3 | 500,000 | `[10,52,56,30,23]` | 0 | 0 | 0 | 49,560,000 → 49,060,000 | 4 | all pass |
| 32 | 2026-12-14 18:00:08 | `r_7f3afc…` | `207c467f…` | `890f…` | 3 | 500,000 | `[22,21,5,9,15]` | 0 | 0 | 0 | 49,060,000 → 48,560,000 | 4 | all pass |
| 33 | 2026-12-14 18:00:12 | `r_c75537…` | `7f76feb0…` | `890f…` | 3 | 500,000 | `[8,9,28,9,0]` | 0 | 0 | 0 | 48,560,000 → 48,060,000 | 4 | all pass |
| 34 | 2026-12-14 18:00:15 | `r_3ac90a…` | `ec1457de…` | `890f…` | 3 | 500,000 | `[29,16,51,5,35]` | 0 | 0 | 0 | 48,060,000 → 47,560,000 | 4 | all pass |
| 35 | 2026-12-14 18:00:19 | `r_5a4118…` | `55e5dd03…` | `890f…` | 3 | 500,000 | `[14,22,30,10,33]` | 0 | 0 | 0 | 47,560,000 → 47,060,000 | 4 | all pass |
| 36 | 2026-12-14 18:00:22 | `r_1a2b76…` | `0ae98d9f…` | `890f…` | 3 | 500,000 | `[6,32,5,29,17]` | 0 | 0 | 0 | 47,060,000 → 46,560,000 | 4 | all pass |
| 37 | 2026-12-14 18:00:25 | `r_229db2…` | `9e182f8e…` | `890f…` | 3 | 500,000 | `[1,53,33,12,39]` | 4,500,000 | 9 | 5 | 46,560,000 → 50,560,000 | 4 | all pass |
| 38 | 2026-12-14 18:00:31 | `r_b90249…` | `0fb5ee44…` | `890f…` | 3 | 500,000 | `[1,52,41,5,5]` | 0 | 0 | 0 | 50,560,000 → 50,060,000 | 4 | all pass |
| 39 | 2026-12-14 18:00:34 | `r_c23db5…` | `61ba87dc…` | `890f…` | 3 | 500,000 | `[10,32,17,25,11]` | 20,000,000 | 40 | 6 | 50,060,000 → 69,560,000 | 4 | all pass |
| 40 | 2026-12-14 18:00:39 | `r_4b4e27…` | `9670434a…` | `890f…` | 3 | 500,000 | `[19,58,3,7,21]` | 1,000,000 | 2 | 2 | 69,560,000 → 70,060,000 | 5 | all pass |
| 41 | 2026-12-14 18:00:44 | `r_e61b8f…` | `a59f0270…` | `890f…` | 3 | 500,000 | `[3,44,16,1,20]` | 0 | 0 | 0 | 70,060,000 → 69,560,000 | 5 | all pass |
| 42 | 2026-12-14 18:00:48 | `r_6a9398…` | `d20ecb90…` | `890f…` | 3 | 500,000 | `[21,46,15,15,5]` | 0 | 0 | 0 | 69,560,000 → 69,060,000 | 5 | all pass |
| 43 | 2026-12-14 18:00:51 | `r_d4a2c6…` | `87b3430f…` | `890f…` | 3 | 500,000 | `[10,13,28,26,22]` | 0 | 0 | 0 | 69,060,000 → 68,560,000 | 5 | all pass |
| 44 | 2026-12-14 18:00:55 | `r_ebf6ce…` | `d5bc0fea…` | `890f…` | 3 | 500,000 | `[21,43,49,10,26]` | 0 | 0 | 0 | 68,560,000 → 68,060,000 | 5 | all pass |
| 45 | 2026-12-14 18:00:58 | `r_02ae22…` | `8bba3532…` | `890f…` | 3 | 500,000 | `[18,4,24,28,3]` | 0 | 0 | 0 | 68,060,000 → 67,560,000 | 5 | all pass |
| 46 | 2026-12-14 18:01:01 | `r_bf6a28…` | `944681d1…` | `890f…` | 3 | 500,000 | `[19,1,52,32,27]` | 0 | 0 | 0 | 67,560,000 → 67,060,000 | 5 | all pass |
| 47 | 2026-12-14 18:01:10 | `r_4ba721…` | `2b7657a8…` | `890f…` | 6 | 2,000,000 | `[13,26,18,24,36]` | 0 | 0 | 0 | 67,060,000 → 65,060,000 | 5 | all pass |
| 48 | 2026-12-14 18:01:13 | `r_e0339e…` | `17d7540a…` | `890f…` | 6 | 2,000,000 | `[5,17,11,34,31]` | 0 | 0 | 0 | 65,060,000 → 63,060,000 | 5 | all pass |
| 49 | 2026-12-14 18:01:17 | `r_cfa4b8…` | `3c083ecb…` | `890f…` | 6 | 2,000,000 | `[11,26,20,32,35]` | 0 | 0 | 0 | 63,060,000 → 61,060,000 | 5 | all pass |
| 50 | 2026-12-14 18:01:20 | `r_e22ff7…` | `9bd3a4e3…` | `890f…` | 6 | 2,000,000 | `[23,29,15,25,39]` | 0 | 0 | 0 | 61,060,000 → 59,060,000 | 5 | all pass |
| 51 | 2026-12-14 18:01:23 | `r_c8738d…` | `1fbc1291…` | `890f…` | 6 | 2,000,000 | `[24,40,18,12,19]` | 6,000,000 | 3 | 3 | 59,060,000 → 63,060,000 | 6 | all pass |
| 52 | 2026-12-14 18:01:29 | `r_e901b2…` | `f0a3d984…` | `890f…` | 6 | 2,000,000 | `[20,43,41,10,24]` | 0 | 0 | 0 | 63,060,000 → 61,060,000 | 6 | all pass |
| 53 | 2026-12-14 18:01:34 | `r_acf72c…` | `a9551321…` | `890f…` | 7 | 3,000,000 | `[24,58,53,27,36]` | 0 | 0 | 0 | 61,060,000 → 58,060,000 | 6 | all pass |
| 54 | 2026-12-14 18:01:35 | `r_bb0ef2…` | `959352ca…` | `890f…` | 7 | 3,000,000 | `[13,38,43,29,27]` | 0 | 0 | 0 | 58,060,000 → 55,060,000 | 6 | all pass |
| 55 | 2026-12-14 18:01:36 | `r_07399c…` | `a9d14a95…` | `890f…` | 7 | 3,000,000 | `[18,13,50,30,26]` | 0 | 0 | 0 | 55,060,000 → 52,060,000 | 6 | all pass |
| 56 | 2026-12-14 18:01:38 | `r_127665…` | `03823204…` | `890f…` | 7 | 3,000,000 | `[2,27,15,19,28]` | 21,000,000 | 7 | 1 | 52,060,000 → 70,060,000 | 6 | all pass |
| 57 | 2026-12-14 18:01:39 | `r_cc265d…` | `8ee39181…` | `890f…` | 7 | 3,000,000 | `[1,38,29,23,21]` | 0 | 0 | 0 | 70,060,000 → 67,060,000 | 6 | all pass |
| 58 | 2026-12-14 18:01:40 | `r_91f679…` | `3a0479d3…` | `890f…` | 7 | 3,000,000 | `[28,32,33,34,17]` | 33,000,000 | 11 | 7 | 67,060,000 → 97,060,000 | 7 | all pass |
| 59 | 2026-12-14 18:01:44 | `r_2a2687…` | `3cddd4e2…` | `890f…` | 7 | 3,000,000 | `[16,45,48,17,36]` | 0 | 0 | 0 | 97,060,000 → 94,060,000 | 7 | all pass |
| 60 | 2026-12-14 18:01:45 | `r_48a2a7…` | `23766f01…` | `890f…` | 7 | 3,000,000 | `[16,16,41,20,30]` | 0 | 0 | 0 | 94,060,000 → 91,060,000 | 7 | all pass |
| 61 | 2026-12-14 18:01:47 | `r_7ad830…` | `15e5655a…` | `890f…` | 7 | 3,000,000 | `[0,5,16,5,13]` | 0 | 0 | 0 | 91,060,000 → 88,060,000 | 7 | all pass |
| 62 | 2026-12-14 18:01:48 | `r_a9b0e5…` | `763d5344…` | `890f…` | 7 | 3,000,000 | `[17,26,9,32,25]` | 0 | 0 | 0 | 88,060,000 → 85,060,000 | 7 | all pass |
| 63 | 2026-12-14 18:01:50 | `r_ffae22…` | `d4ffe56d…` | `890f…` | 7 | 3,000,000 | `[7,50,47,26,3]` | 0 | 0 | 0 | 85,060,000 → 82,060,000 | 7 | all pass |
| 64 | 2026-12-14 18:01:51 | `r_7f43fc…` | `f4174169…` | `890f…` | 7 | 3,000,000 | `[23,0,25,15,20]` | 0 | 0 | 0 | 82,060,000 → 79,060,000 | 7 | all pass |
| 65 | 2026-12-14 18:01:53 | `r_f29d71…` | `7a42c628…` | `890f…` | 7 | 3,000,000 | `[28,7,38,29,39]` | 9,000,000 | 3 | 3 | 79,060,000 → 85,060,000 | 7 | all pass |
| 66 | 2026-12-14 18:01:54 | `r_4ff04b…` | `c1e79a93…` | `890f…` | 7 | 3,000,000 | `[16,33,59,30,36]` | 12,000,000 | 4 | 2 | 85,060,000 → 94,060,000 | 7 | all pass |
| 67 | 2026-12-14 18:01:55 | `r_cf74d4…` | `1c2c427e…` | `890f…` | 7 | 3,000,000 | `[20,3,31,8,25]` | 36,000,000 | 12 | 9 | 94,060,000 → 127,060,000 | 7 | all pass |
| 68 | 2026-12-14 18:01:57 | `r_3be2d8…` | `bdfb9386…` | `890f…` | 7 | 3,000,000 | `[18,18,3,0,13]` | 6,000,000 | 2 | 2 | 127,060,000 → 130,060,000 | 8 | all pass |
| 69 | 2026-12-14 18:02:06 | `r_83c27b…` | `46466385…` | `890f…` | 8 | 5,000,000 | `[29,53,45,30,22]` | 0 | 0 | 0 | 130,060,000 → 125,060,000 | 8 | all pass |
| 70 | 2026-12-14 18:02:11 | `r_2056f8…` | `77119fc5…` | `890f…` | 8 | 5,000,000 | `[24,17,0,20,23]` | 0 | 0 | 0 | 125,060,000 → 120,060,000 | 8 | all pass |
| 71 | 2026-12-14 18:02:14 | `r_23dcea…` | `e40da0c2…` | `890f…` | 8 | 5,000,000 | `[21,0,20,21,8]` | 0 | 0 | 0 | 120,060,000 → 115,060,000 | 8 | all pass |
| 72 | 2026-12-14 18:02:16 | `r_7fc92c…` | `518a3faf…` | `890f…` | 8 | 5,000,000 | `[19,8,6,32,7]` | 20,000,000 | 4 | 2 | 115,060,000 → 130,060,000 | 8 | all pass |
| 73 | 2026-12-14 18:02:20 | `r_c4ede2…` | `ce20ec05…` | `890f…` | 8 | 5,000,000 | `[14,15,41,35,27]` | 0 | 0 | 0 | 130,060,000 → 125,060,000 | 8 | all pass |
| 74 | 2026-12-14 18:02:22 | `r_e7ddf4…` | `2eb07a16…` | `890f…` | 8 | 5,000,000 | `[4,23,1,20,24]` | 100,000,000 | 20 | 1 | 125,060,000 → 220,060,000 | 8 | all pass |
| 75 | 2026-12-14 18:02:26 | `r_669f1b…` | `a5fbddee…` | `890f…` | 8 | 5,000,000 | `[11,23,55,12,36]` | 0 | 0 | 0 | 220,060,000 → 215,060,000 | 8 | all pass |
| 76 | 2026-12-14 18:02:28 | `r_d33669…` | `668cdb67…` | `890f…` | 8 | 5,000,000 | `[13,58,42,20,0]` | 0 | 0 | 0 | 215,060,000 → 210,060,000 | 8 | all pass |
| 77 | 2026-12-14 18:02:31 | `r_8276dc…` | `ae41d099…` | `890f…` | 8 | 5,000,000 | `[10,59,46,12,19]` | 0 | 0 | 0 | 210,060,000 → 205,060,000 | 8 | all pass |
| 78 | 2026-12-14 18:02:33 | `r_a59425…` | `b2947fd4…` | `890f…` | 8 | 5,000,000 | `[2,22,27,19,30]` | 0 | 0 | 0 | 205,060,000 → 200,060,000 | 9 | all pass |
| 79 | 2026-12-14 18:02:36 | `r_ac2a4b…` | `9514cb5a…` | `890f…` | 8 | 5,000,000 | `[26,2,17,24,17]` | 0 | 0 | 0 | 200,060,000 → 195,060,000 | 9 | all pass |
| 80 | 2026-12-14 18:02:38 | `r_cb9d64…` | `cb866fcc…` | `890f…` | 8 | 5,000,000 | `[11,14,43,9,20]` | 5,000,000 | 1 | 1 | 195,060,000 → 195,060,000 | 9 | all pass |
| 81 | 2026-12-14 18:02:42 | `r_8021a1…` | `66c6acb4…` | `890f…` | 8 | 5,000,000 | `[29,23,50,25,1]` | 0 | 0 | 0 | 195,060,000 → 190,060,000 | 9 | all pass |

## 3 · THE RECOMPUTATION — 81 OF 81 MATCH

For every round, from its stored `reelStops` and `total_bet` alone:

| check | how | result |
|---|---|---|
| the independent scorer | `independentScorer(maths)(stops).total × bet` (the simulator's own code, not the engine's) | 81 / 81 equal the stored win |
| the real engine | `scoreStops(maths, stops, bet).totalWin` (`evaluateSpin`, as the slot service calls it) | 81 / 81 equal |
| every line | the engine's `lineWin` events against the stored events, line, symbol, count, cells and win | 81 / 81 identical |
| the events sum | Σ stored `lineWin.win` = stored `totalWin` | 81 / 81 |
| the ladder | stored `total_bet` = `betLevels[bet_level]` of the maths in force | 81 / 81 |
| the gate | the player's level before the spin ≥ `minPlayerLevels[bet_level]` | 79 / 79 after the release |
| seeded | every round has a seed and no forced offsets (§8.7) | 81 / 81 |

Rounds 1–2 were scored with `337d3f5`'s maths, rounds 3–81 with `5cc31d6`'s. **The live Lambda is
running the new maths, and the platform pays exactly what the maths declared.** No mismatch, so no
round is listed.

The logs agree: each of the 79 `SETTLED` lines for his rounds names the same bet, win and stops as the
database row with the same round id.

## 4 · THE MONEY TRAIL — EVERY COIN ACCOUNTED FOR

| check, every round | result |
|---|---|
| balance after the bet = the previous balance − the bet | 81 / 81 (the chain starts at the 50,000,000 opening) |
| balance after = balance after the bet + the win | 81 / 81 |
| exactly one debit, equal to the bet | 81 / 81 |
| a credit only when the round won, equal to its win | 21 credits for 21 winning rounds; 60 losing rounds have none |
| a credit with no round | **0** |
| a round settled twice (same clientRoundId) | **0** (and the database's `rounds_once` forbids it) |
| an undebited (free) round | **0** |
| an entry of any other kind, for any reason | **0** (only `debit` and `credit` exist) |
| a fence (a round answered UNKNOWN) | **0** |
| his rounds in another wallet, or other wallets' entries for his rounds | **0** |

**The total:**

| | coins |
|---|---:|
| the opening (`wallets.opening`) | 50,000,000 |
| + 21 credits | +285,700,000 |
| − 81 debits | −145,640,000 |
| + any other entry | 0 |
| **= the balance now (`wallets.balance`)** | **190,060,000** |

Of the 140,060,000 gain: **−40,000** is the two old-maths spins of 2026-12-12/13 (20,000 each, no
win), and **+140,100,000** is the 79 spins of 2026-12-14. Every coin of it is a spin's win.

## 5 · IS IT LUCK? — YES, ABOUT 1 IN 27

**What he played (after the release):**

| total bet | spins | staked | won | wins (hits) | first used at round (player level) |
|---:|---:|---:|---:|---:|---|
| 300,000 | 7 | 2,100,000 | 1,200,000 | 2 | 3 (1) |
| 500,000 | 37 | 18,500,000 | 36,500,000 | 9 | 10 (2) |
| 2,000,000 | 6 | 12,000,000 | 6,000,000 | 1 | 47 (5) |
| 3,000,000 | 16 | 48,000,000 | 117,000,000 | 6 | 53 (6) |
| 5,000,000 | 13 | 65,000,000 | 125,000,000 | 3 | 69 (8) |
| **all** | **79** | **145,600,000** | **285,700,000** | **21 (26.6 %)** | |

He raised the bet as each gate opened (level 1 → 9 in this session; XP = the stake): **the last 29
spins carry 77.6 % of everything staked.** In terms of the spread, his 79 spins behave like **42
spins at one bet** ((Σ bet)² ÷ Σ bet²), and over 42 spins the realised RTP has an SD of 3.1967 ÷ √42 =
**49 percentage points**. 196 % is 2.1 of those above 93.4 %.

**The biggest wins:**

| round | bet | win | × bet | the lines |
|---:|---:|---:|---:|---|
| 74 | 5,000,000 | **100,000,000** | 20 | PIC2 × 5 (one line) |
| 67 | 3,000,000 | 36,000,000 | 12 | nine lines of three (Q, PIC2, A) |
| 58 | 3,000,000 | 33,000,000 | 11 | seven lines of three (PIC4, A, PIC2) |
| 56 | 3,000,000 | 21,000,000 | 7 | Q × 5 |
| 39 | 500,000 | 20,000,000 | 40 | PIC1 × 3 and × 4 on five lines, 9 × 3 |
| 72 | 5,000,000 | 20,000,000 | 4 | A × 4, A × 3 |

Without round 74 alone his RTP would be 132 % (net +45,100,000). His balance peaked at 220,060,000
after round 74 and ended at 190,060,000. Each win is a pay the paytable allows (§ 3).

**Under the true maths** (93.426852 %, the SD of one spin's win 3.1967 × its bet, spins independent),
for his exact 79 bets:

| | value |
|---|---:|
| expected net, Σ bet × (0.93426852 − 1) | −9,570,503 |
| its SD, √Σ (3.1967 × bet)² | 71,685,953 |
| his net | +140,100,000 |
| z | **+2.09** |
| P(at least this well), normal approximation | 1.84 % |

**The Monte Carlo** (the simulator's real-engine path: the slot service's roll rule, one stop per
reel from `Xoshiro128StarStar`, seed 20261215, each spin scored by `scoreStops` at that spin's own
bet): **his exact bet sequence replayed 100,000 times**, 38 s.

| | value |
|---|---:|
| replays ending at or above +140,100,000 | **3,697 = 3.70 %** (SE 0.06 %), **about 1 in 27** |
| replays ending up at all | 36.26 % |
| mean net / SD | −9,489,563 / 71,736,198 (the formula's −9,570,503 / 71,685,953: they agree) |
| 1 % / 10 % / median / 90 % / 99 % | −115,300,000 / −84,800,000 / −23,200,000 / +81,800,000 / +227,100,000 |
| worst / best replay | −139,500,000 / +664,300,000 |

The normal approximation understates it by half because the game's wins are skewed: a few large wins
carry the right tail.

**In plain words:** he was lucky, at a level that happens to about one player-session in 27 played
this way. Not a sign of a broken game. A gain of this size is far more likely when the bet is a large
share of the balance (5,000,000 is 10 % of 50,000,000), because then a single 20× spin moves the
balance by twice the opening.

## 6 · THE GAME'S DESIGN — WHY THE MATHS CAN BE RIGHT AND STILL FEEL WRONG

From the simulator's **exact** distribution of one spin (`enumerate`: all 172,800,000 stop
combinations; RTP 93.426852 %, SD 3.1967, hit frequency 18.7685 %, max 144×), sampled with the
simulator's generator (seed 84). A spin's win is a multiple of the total bet whatever the bet (§8.5),
so one distribution serves every level.

**Where the RTP comes from:**

| spins that pay | share of spins | share of the RTP |
|---|---:|---:|
| nothing | 81.23 % | 0 |
| exactly the stake (1×) | 3.60 % | 3.85 % |
| 2× – 5× | 10.02 % | 33.22 % |
| 6× – 20× | 4.66 % | 47.20 % |
| 21× – 50× | 0.45 % | 13.06 % |
| more than 50× | 0.04 % | 2.67 % |

**The top 1 % of spins (those paying 15× or more) carry 25.08 % of the RTP**; the top 5 % (6× or more)
carry 61.98 %; the top 0.1 % (34× or more) 5.34 %.

**The chance of being UP (above 50,000,000) after N spins, with a 50,000,000 balance that stops when
it cannot cover the bet** (20,000 runs per row; "broke" = could no longer cover the bet):

| total bet | after 100 spins: up · broke | after 200: up · broke | after 500: up · broke |
|---:|---|---|---|
| 100,000 | 36.5 % · 0.0 % | 34.9 % · 0.0 % | 30.1 % · 0.0 % |
| 200,000 | 36.5 % · 0.0 % | 35.1 % · 0.0 % | 30.3 % · 0.0 % |
| 300,000 | 36.0 % · 0.0 % | 34.9 % · 0.0 % | 30.3 % · 3.2 % |
| 500,000 | 36.7 % · 0.0 % | 34.8 % · 1.7 % | 29.9 % · 27.2 % |
| 750,000 | 36.3 % · 1.0 % | 34.5 % · 16.8 % | 27.7 % · 51.1 % |
| 1,000,000 | 36.1 % · 9.2 % | 33.2 % · 34.0 % | 23.6 % · 64.6 % |
| 2,000,000 | 32.0 % · 48.4 % | 24.8 % · 67.3 % | 13.9 % · 84.0 % |
| 3,000,000 | 25.4 % · 67.0 % | 17.7 % · 79.6 % | 9.4 % · 89.9 % |
| 5,000,000 | 16.5 % · 80.9 % | 10.6 % · 88.5 % | 5.5 % · 94.3 % |
| 10,000,000 | 8.7 % · 90.8 % | 5.5 % · 94.3 % | 2.7 % · 97.3 % |

**How long 50,000,000 lasts** (spins until it cannot cover the bet):

| total bet | mean | median | 10 % last fewer than | 90 % last fewer than | arithmetic, 50,000,000 ÷ (bet × 6.57 %) |
|---:|---:|---:|---:|---:|---:|
| 100,000 | 7,676 | 6,583 | 3,481 | 13,347 | 7,607 |
| 1,000,000 | 777 | 317 | 105 | 1,811 | 761 |
| 10,000,000 | 77 | **8** | 5 | 93 | 76 |

**What this says.** At the small bets the game behaves as designed: about a third of players are up
after 100 spins and the balance drifts down slowly. At the top bets the same maths becomes a coin
toss with a heavy tail: at 5,000,000 a 50,000,000 balance is gone within 100 spins four times in
five, and the one in six who is up is often up a great deal, which is exactly GUEST27's story. The
level gates open those bets fast (XP = the stake: level 8, the 5,000,000 gate, was reached at round 68, his 66th spin after the
release). **The feeling comes from the bet size against the balance, not from the RTP**, and the
volatility (3.1967) is not the driver: halving it would still leave a 42-effective-spin session's RTP
an SD of about 25 points.

## 7 · THE CONCLUSION

GUEST27's balance went from 50,000,000 to 190,060,000 because his 79 spins after the release won
285,700,000 on 145,600,000 staked, every win exactly what the new maths pays for the stops the live
Lambda rolled, every coin moved once by a settled round, and nothing else touching the wallet. The
gain is luck: about one session in 27 with his exact bets does at least this well, and most of it is
one 100,000,000 win (PIC2 × 5 at 5,000,000). **Classification: NOT A DEFECT (variance).** Nothing
needs fixing for correctness; nothing needs a release.

**Every finding, classified:**

| finding | class |
|---|---|
| the 140,100,000 gain | **NOT A DEFECT (variance)**: z +2.09, 3.70 % of replays |
| the live Lambda's maths | correct: 79 / 79 recomputed |
| the platform's payments and ledger | correct: every coin traced; the database's own constraints held |
| "10–15 minutes" of play | the spins took 4 min 49 s (17:57:53 → 18:02:42 UTC); the socket session about 5½ min. A felt duration, not a defect |
| after the session, 27 more socket sessions for him, 18:03 to 04:20 UTC, every 2–49 min, each 29–49 s (the last 301 s), with no round in any | **NOT A DEFECT** for money: consistent with a backgrounded tab waking, reconnecting and missing the 15,000 ms pings (dead after 30,000 ms). Not investigated further: outside this step |
| `CLAUDE.md` still names the old client address | known (release § 8), **RAILWAY ENVIRONMENT**; left as it is |

**The release order:** none. Nothing is deployed or rolled back.

## 8 · THE OPTIONS — TO MAKE THE GAME FEEL RIGHT (none implemented)

Each is a lead question in `docs/board/QUESTIONS.md`, with its options and a recommendation:

| | the option | who | its cost | question |
|---|---|---|---|---|
| a | **lower volatility at the same 93 %–94 % RTP** (more small wins, fewer big ones) | mathematician | small room left without an architecture change: §8.5 makes the smallest win the whole stake (Q30's reasoning); real room needs Q30 b, pays below the stake (§8.5, §9.2, the validator) | Q32 |
| b | **a lower maximum bet, or bet gates tied to the balance** (board ticket BL-1) | mathematician measures; lead builds (the platform holds the balance; the client predicts) | a platform and client change, plus BL-1's design; the largest effect on the feeling (§ 6's table) | Q33 |
| c | **store every round's stops for audit** | — | **already done**: `rounds.result.reelStops`, `rounds.seed` and the `SETTLED` log line. The gap found: a round does not record WHICH maths it ran on; this step relied on the release's timestamps. Recording the maths hash on each round is a contract, service, platform and migration change | Q34 |
| d | **a live RTP monitor** (realised RTP per day with its confidence band) | lead | a read-only script on the same tunnel: small; a page in the game: much larger (needs an owner-only view) | Q35 |

## 9 · EACH FILE, AND WHY

| file | what changed | why |
|---|---|---|
| `docs/steps/84-rtp-investigation.md` | **new**: this record | the step's record (CLAUDE.md, end of session); the step's only real output is evidence, and this is where it lives |
| `docs/board/QUESTIONS.md` | **Q32 to Q35 added**, Open | the brief's instruction: each option as a lead question, with options and a recommendation; without them the owner's choices would sit only in this record |
| `docs/decisions.md` | one line appended | rule 4 |
| `CLAUDE.md` | the "Current step" line now names step 84 | it is updated at the end of every step (Q5); otherwise it would still say step 83. The stale client address in the same line is left, as the release did |

**Nothing else.** The scratch scripts (`analyse.ts`, `mc.ts`, `design.ts`), the CSV export and the
logs are in Claude's scratch folder, outside the repository, and are not part of the project.

## 10 · CHECKS

- `pnpm lint` (characters, covers, ownership, eslint): **pass**, exit 0 (control-chars 388 text
  files clean; ownership 644 files, every file exactly one owner).
- Production: only `SELECT` and `\copy … TO` (local), inside `BEGIN READ ONLY` … `ROLLBACK`; Railway:
  `status`, `connect` (the existing SSH tunnel) and `logs` only.
- `C:\Users\psarv\.rfs\aws-invoker.ps1` was not opened; no AWS command was run.

## WHAT TO RUN — AND TRY TO BREAK

1. **See the money yourself, read only.** In a terminal at the repository:

   ```powershell
   railway.cmd connect Postgres
   ```

   then, at the `railway=>` prompt:

   ```sql
   BEGIN READ ONLY;
   SELECT w.opening, w.balance,
          (SELECT sum(amount) FROM wallet_entries e WHERE e.wallet_id = w.id AND kind = 'credit') AS credits,
          (SELECT sum(amount) FROM wallet_entries e WHERE e.wallet_id = w.id AND kind = 'debit')  AS debits
     FROM wallets w JOIN players p ON p.id = w.id WHERE p.number = 27;
   ROLLBACK;
   ```

   Expect 50,000,000 · 190,060,000 · 285,700,000 · 145,640,000 (unless you have played since).
   **Break it:** inside the read-only transaction try `UPDATE wallets SET balance = 0 WHERE id = (SELECT
   id FROM players WHERE number = 27);`. Postgres must refuse it ("cannot execute UPDATE in a
   read-only transaction"). Then `ROLLBACK;`.
2. **Re-score round 74 yourself.** Its stops are `[4,23,1,20,24]` at 5,000,000. From the repository:

   ```powershell
   node --disable-warning=ExperimentalWarning --experimental-strip-types -e "import('./tools/sim/maths.ts').then(async ({loadGameMaths})=>{const {independentScorer}=await import('./tools/sim/exact.ts');const m=loadGameMaths('games/synth-run/math');console.log(independentScorer(m)([4,23,1,20,24]).total*5000000)})"
   ```

   Expect `100000000`. **Break it:** change one stop (for example `[4,23,1,20,25]`) and see the win
   change; or run it against the OLD maths (`git show 337d3f5:games/synth-run/math/...`) and see a
   different number, which is what a Lambda still on the old maths would have paid.
3. **Feel the variance.** `pnpm sim` (the 1,000,000-spin report) is unchanged at 93.43 %; then play
   100 spins at 100,000 and 20 at 5,000,000, and compare the swings with § 6's table.

## 11 · THE OWNER'S ANSWERS, AND WHAT HE RAISED NEXT (2026-12-15)

**Q32–Q35: "all … as recommended"** (verbatim in `docs/board/QUESTIONS.md`): keep the maths for now
(Q32 a), a balance gate through BL-1 (Q33 a), the maths hash on every round later (Q34 a), a read-only
RTP monitor script (Q35 a). None is built in this step.

**In the same message he asked for three further things, opened as questions, not acted on:**

| his point | what the data says | question |
|---|---|---|
| high symbols pay 20×–50× a line; they should pay 3×–4×, and low symbols below the bet | true, and today it cannot be otherwise: §8.5 makes every pay a whole multiple of the whole total bet, so the smallest win is the stake. Pays below the stake need a new pay unit | Q36 |
| the reels are built so that almost every spin has a pay line | **not so**: 18.77 % of spins win (exact, all 172,800,000 combinations); 81.23 % pay nothing; GUEST27 won on 21 of 79 (26.6 %). The uneven reels (Q30) show many near-lines, which may look like wins | Q38 |
| let the server choose which spins win instead of the RNG | possible in two very different ways: by design (fixed odds, provable) or per player (unprovable, generally forbidden for real money) | Q37 |

**Later the same day, Q36 answered (b):** "change my rule that the pay line win should be a
multiplier of the bet. It can be a zero point 0.1, 0.2 of the bet value too." §8.5's whole-multiple
rule is reversed by the owner; nothing is built in this step. The follow-up is **Q39**, how the
fractions are written: decimals are unsafe in JavaScript (1.1 × 100,000 = 110,000.00000000001,
measured), so the recommendation is whole numbers in hundredths of the total bet.

**Then Q37 (a: no server control of outcomes) and Q38 (every three of a kind pays 0.1×; the four
and five pays set by the lead and the mathematician, high symbols above low) were answered.** Measured
on today's reels with the simulator's exact line formula (`lineFormula`, scratch script, nothing
edited): three of a kind carries 56.88 % of the RTP, four 23.46 %, five 13.09 %. At 0.1× with
nothing else changed the RTP would be **40.34 %**. Holding 93 %–94 % on today's reels needs every
four and five pay × 2.45 (PIC1 × 5 about 123×), a MORE volatile game. Whether the reels may change is
**Q40** (recommended: yes).

**Q40 answered (a): "Yes, change reels".** The retune changes the strips and the four and five pays
together. **Still Open: Q39** (how fractional pays are written; recommended: whole numbers in
hundredths of the total bet). **Next, each in its own session:** step 85, the pay unit alone (the
game plays identically, `pnpm sim` still 93.426852 %); step 86, the mathematician's retune; then the
Lambda release.
