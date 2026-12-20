# The board

**Writer:** the lead, until the project manager's first **working** session (step 74's dry run was
read-only and does not count). After that, **only the project manager** writes this file. The one
exception: a ticket's **sign-off** line at Lead Review, and that ticket's move to Done with it,
which the **lead session** writes when the owner says so (the owner's ruling, step 78, amending T6).

**Questions for the owner:** every one, open or answered, is in [`QUESTIONS.md`](QUESTIONS.md).

**Columns:** Backlog → Ready → In Progress → Lead Review → Done, plus **Rework**.
**Rework outranks new work.** A ticket reaches **Done** only after the owner's written sign-off.

**The four gates (T6):** 1 GDD sign-off · 2 maths freeze · 3 playable build · 4 release.

**Ticket ids:** `VR-<n>` Viking Raid · `SR-<n>` Synth Run · `BL-<n>` the bet ladder, every slot
(added 2026-12-13, step 82, for the lead's BL-1) · `PL-<n>` the platform: work that serves every
game and names none (added 2026-12-20, step 87, for the lead's PL-1, the game-state storage).

**The owner's plan order (2026-12-20, for run 87–90 and after; passed on by the lead session).** The
letters are the owner's. Where a letter has no ticket yet, it is only planned: its owner and its scope
are not set here, and nothing is designed on this board.

1. **Now, side by side:** **A** = **VR-2**, Viking Raid's maths (the mathematician, with the backend
   reviewing feasibility), and **B** = **PL-1**, the game-state storage (the lead, steps 89–90). Both
   were In Progress. **2026-12-20, step 88:** VR-2 is in **Lead Review** for gate 2; PL-1 is still In
   Progress.
2. **Then D:** Viking Raid's art prompts. *Planned, no ticket yet.*
3. **Then C:** the frontend agent and the game-client hook. *Planned, no ticket yet.*
4. **Then E and F:** **E** = **BL-1**, the bet-ladder rework (in Backlog); **F** = the phase-1 extras.
   *F is planned, no ticket yet.*

---

## Rework

*(none)*

## Lead Review

### VR-2 · Viking Raid's maths

- **Owner:** mathematician. **Reviewer:** the **backend**, for feasibility only: does the maths fit
  the slot service the backend will build later? A review, no service code (the owner's plan,
  2026-12-20).
- **Gate:** 2 — maths freeze
- **Delivers:** Viking Raid's maths at RTP 93 %–94 % (P5).
- **Status:** **Lead Review** since 2026-12-20 (step 88), waiting for the owner's **gate-2** decision.
  It was In Progress from 2026-12-20 (moved from Backlog by the project manager in step 87, the
  owner's plan item **A**) and was commissioned in step 88 of the owner's run 87–90 by the lead
  session. In step 88 the lead session called the mathematician (the maths) and then the backend (the
  feasibility review). Both notes are written and both gate results are recorded below. **Done** only
  after the owner's sign-off line below, written by the lead session when he says so (step 78);
  **Rework** if he sends it back.
- **Gate result:** the lead session's per-agent snapshot check (`ownersOf`, step 78), recorded on the
  lead session's word:
  - 2026-12-20, step 87, **project-manager** (VR-2 to In Progress, PL-1 opened, the plan order):
    **PASS** — `docs/board/BOARD.md`, `docs/handoffs/2026-12-20-project-manager-VR-2.md`, both
    project-manager's. (Recorded by the lead session.)
  - 2026-12-20, step 88, **mathematician** (Viking Raid's maths, the simulator's free games): **PASS**,
    16 paths, all its own: `games/viking-raid/math/{betLevels,config,freeGames,math-spec,paylines,paytable,reelStrips,symbols}.json`,
    `tools/sim/{exact,index,maths,montecarlo}.ts`, `tools/sim/test/{freegames,viking-raid}.test.ts`,
    `tools/sim/reports/viking-raid-rtp.md`, `docs/handoffs/2026-12-20-mathematician-VR-2.md`. Usage
    347,442 tokens, 121 tool uses, 1,910 s.
  - 2026-12-20, step 88, **backend** (feasibility review, no code): **PASS**, 1 path:
    `docs/handoffs/2026-12-20-backend-VR-2.md`. Usage 171,653 tokens, 45 tool uses, 375 s.
  - 2026-12-20, step 88, **project-manager** (this move to Lead Review, Q45–Q57 copied): **PASS**, 3
    paths, all its own: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-20-project-manager-VR-2-gate-2.md`. Usage 120,161 tokens, 23 tool uses,
    207 s. (Recorded by the lead session.)
- **The lead's own work in step 88** (outside both agents' calls; its step record is
  [`docs/steps/88-vr-2-viking-raid-maths.md`](../steps/88-vr-2-viking-raid-maths.md), being written
  by the lead):
  - `tools/math-validate`: `pnpm math:validate` with no argument now checks every `games/*/math`
    folder;
  - new rules for a folder with a scatter, free games or `math-spec.json` (S6, S7, FG1–FG7, MS1), and
    B7 (the decided ladder) for every game;
  - Synth Run: 36 rules pass (its 35, plus B7). Viking Raid: 46 pass;
  - every new rule was shown failing on a broken copy.
- **The lead's independent check** (a script outside the repository, reading only the JSON files):
  the same four fractions as the mathematician's: base line RTP 705,608 / 804,609; P(3 or more
  scatters) 25,803 / 3,129,035; E[free games] 1,251,614 / 150,001; RTP 565,623,134,488 /
  603,460,773,045 = 93.729893 %. The lead's own Monte Carlo (10,000,000 base spins, seed 424242):
  **93.7443 %**, 99 % interval **[93.5492 %, 93.9394 %]**, **PASS** at −0.19 standard errors; one
  trigger in 120.7 base spins; longest feature 28. Synth Run untouched: `pnpm golden` same / same
  (spin `bfa6abac…b382`, maths `4c1d4ed8…452c`); `pnpm sim` 93.592988 %.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md), all **Open**):
  - the mathematician's: **Q45** (how often free games trigger), **Q46** (which figure is the "rare
    worst-case" feature length), **Q47** (three of a kind tiered, or 0.1 for every symbol), **Q48**
    (the strips are Synth Run's layout, doubled), **Q49** (how the evaluator scores a scatter-led
    line), **Q50** (Viking Raid's golden maths hash and `math-spec.json`);
  - the backend's: **Q51** (where the free-spins entry lives on the wire; **bears on PL-1 too**),
    **Q52** (the stored state after the last free game, before COLLECT), **Q53** (a request that
    disagrees with its state), **Q54** (the level gate on a free round, and BL-1), **Q55** (approve
    the state's shape), **Q56** (Viking Raid's maths changed while free games are pending);
  - the lead's: **Q57** (who corrects the stale golden hashes in two role files).
  The backend says Q49 (the scatter-led line) and its Q51–Q53 must be settled before the slot
  service is built: they block the **build**, not the gate-2 figures.

#### For the owner, in plain words

**What you are reviewing.** Viking Raid's maths, to be frozen at gate 2: its reel strips, its pays,
how often the scatter brings free games, and how long a feature lasts. The mathematician designed it
and proved its RTP two ways. The backend checked that the slot service it will build later can carry
it exactly. Every run was local, on your machine, never production or the Lambda (Q14). Every figure
below is quoted from the mathematician's note, its report
([`tools/sim/reports/viking-raid-rtp.md`](../../tools/sim/reports/viking-raid-rtp.md), "Gate 2 in
plain words"), `games/viking-raid/math/math-spec.json`, the backend's note, and the lead session.

- **RTP, (A) exact, the figure of record: 565,623,134,488 / 603,460,773,045 = 93.729893 %**, free
  games included. It was worked out from the maths files over all **28,161,315** ways the reels can
  stop. It is inside your band, 93 %–94 % (P5). In plain words, on average a player keeps back 6.27 %
  of every coin staked. Base-game line wins give 705,608 / 804,609 = 87.695763 % and free games
  6.034130 %, so **6.44 %** of the RTP comes from free games.
- **RTP, (B) Monte Carlo through the real engine:** **10,000,000** base spins (seed 20261213), every
  free game played out (687,628 of them), every spin scored by the engine the slot service uses:
  **93.6652 %**, 99 % interval **93.4701 %–93.8604 %**. The exact figure lies inside it: **PASS**
  (+0.85 standard errors). The first run, 1,000,000 spins, also passed: 93.7815 %, 99 % interval
  93.1634 %–94.3995 % (−0.22). The lead's own 10,000,000-spin run (seed 424242) also passed: 93.7443 %,
  99 % interval 93.5492 %–93.9394 % (−0.19).
- **The check can fail, and was shown failing**, at 10,000,000 spins: AXE × 4 changed from 1.5 to 2
  in memory fails by +33.56 standard errors, and the retrigger award changed from 5 to 20 fails by
  +12.65. In both cases the re-run on the changed copy agrees with it.
- **How often a spin wins:** a base spin wins on a line **31.5582 %** of the time (160 / 507, about
  one spin in 3.2, close to Synth Run's one in three). Counting its free games too, a base spin pays
  anything **32.2293 %** of the time. Low-symbol lines always pay less than the bet. The volatility is
  **2.3953** (Synth Run 2.3167). The largest win of one spin is **53.8×** the bet, under a ceiling of
  500×.
- **How often free games trigger:** **one base spin in 121.3** shows 3 or more scatters (25,803 /
  3,129,035 = 0.824631 %). Measured: one in 121.4 (82,396 triggers in 10,000,000 base spins). The
  lead's run: one in 120.7. The awards are yours: 8 free games, 5 more per retrigger.
- **How long a feature lasts:**
  - **average: 8.344038 free games** (1,251,614 / 150,001), worth **7.32 × the bet** on average;
  - median 8; 99 % of features 13 or fewer; 99.9 % 18 or fewer;
  - **the rare worst case:** one feature in a million lasts **33** free games or more, one in a
    billion **48** or more;
  - the longest in the mathematician's 10,000,000 base spins (82,396 features) was **28**; the
    longest in the lead's 10,000,000 was also 28;
  - **no cap, ever** (your Q5): a longer feature is possible, only rarer still.
- **The pays** (× the total bet, for three / four / five of a kind):

  | symbol | 3 | 4 | 5 |
  |---|---|---|---|
  | HELMET (the horned helmet, top tier) | 0.5 | 3 | 10 |
  | AXE | 0.2 | 1.5 | 4 |
  | LONGSHIP | 0.2 | 1.5 | 4 |
  | RAVEN | 0.2 | 1.5 | 4 |
  | A | 0.1 | 0.4 | 0.9 |
  | K | 0.1 | 0.4 | 0.9 |
  | Q | 0.1 | 0.4 | 0.9 |
  | 10 | 0.1 | 0.4 | 0.9 |
  | 9 | 0.1 | 0.4 | 0.9 |
  | WILD (Thor's hammer) | — | — | — (stands in for any paying symbol, never on reel 1) |
  | SCATTER (the red shield with crossed war horns) | — | — | — (3 or more anywhere trigger free games) |

- **The reels:** 35 / 39 / 39 / 23 / 23 long. This is Synth Run's step-86 layout doubled, with one
  scatter on each reel and no wild on reel 1.
- **The backend's verdict: YES.** A Viking Raid slot service can carry this maths exactly, on Synth
  Run's pattern, with every number read from the files. **One blocker before any code is written:**
  the real engine throws on a line led by the scatter (about once in every 42 spins). This is Q49, and
  the mathematician and the backend both recommend (a). It blocks the build, not the maths: the
  simulator works around it in memory, and no win changes.
- **Synth Run is untouched:** `pnpm golden` same / same; `pnpm sim` still 93.592988 %.
- **Gate results:** both **PASS** (above).

**What needs your word.**
1. **Approve gate 2** (the maths freeze), or send VR-2 to Rework with your notes.
2. **The open questions Q45–Q57** (above and in QUESTIONS.md). Q49 and Q51–Q53 block the slot
   service's build. Q51 also bears on PL-1.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves VR-2 to Done with it. The project manager does not.

#### The ticket's history

- **Blocked by:** nothing now. Each blocker, as it stood, and how it was met:
  1. ~~**SR-1 Done** (the simulator that proves it). SR-1 is in **Lead Review** since 2026-12-13~~:
     **met**, SR-1 was signed off on 2026-12-20 and is in Done;
  2. ~~**the free-games-state design, step 77.** The owner has ruled the state lives on the server,
     in Postgres (passed on by the lead, 2026-12-12); step 77 designs how~~: **met**, the design is
     ARCHITECTURE §19 as revised in step 78 (step 77's is kept there as §19.S, superseded): the
     game's state is opaque to the platform, which enforces only money, whether the next round is paid
     or free and, when free, the locked bet. Its build is **PL-1** (below), the lead's, in parallel;
  3. ~~VR-1 signed off at gate 1~~: **met**, VR-1 was signed off on 2026-12-12 and is in Done.
- **What is already decided for it** (links only, nothing new): ARCHITECTURE §19.9 row 5 names VR-2's
  part; the owner's answers **A77-4** (a game's bet ladder only grows), **A77-5** (no ceiling on free
  games; the expected and the rare worst-case feature length are reported at gate 2) and **Q20** (how
  the RTP is shown: Monte Carlo runs of 1,000,000, then 10,000,000 at the final stage, locally); all
  in [`QUESTIONS.md`](QUESTIONS.md). The GDD: [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md).
- **The bet ladder (2026-12-13, step 82):** Viking Raid starts on the 2026-12-13 ladder, the same as
  Synth Run's (GDD D2 a): ten total bets 100,000 … 10,000,000, default 100,000 (index 0), gates
  `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`. Its `betLevels.json` does not exist yet; VR-2 writes it. The
  owner's later rework of the ladder is **BL-1** (below). **2026-12-20, step 88:** the mathematician
  wrote `games/viking-raid/math/betLevels.json`, Synth Run's ladder, default and gates (its note).
- **Gate result:** all of them are listed under the ticket's status, above.
- **Report:** [`tools/sim/reports/viking-raid-rtp.md`](../../tools/sim/reports/viking-raid-rtp.md);
  the RTP contract: [`games/viking-raid/math/math-spec.json`](../../games/viking-raid/math/math-spec.json)
- **Step record:** [`docs/steps/88-vr-2-viking-raid-maths.md`](../steps/88-vr-2-viking-raid-maths.md)
  (being written by the lead)
- **Handoffs:**
  - [set to In Progress, PL-1 opened, the plan recorded, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2.md)
  - [the maths, the simulator's free games, the RTP, mathematician, 2026-12-20](../handoffs/2026-12-20-mathematician-VR-2.md)
  - [the feasibility review, backend, 2026-12-20](../handoffs/2026-12-20-backend-VR-2.md)
  - [moved to Lead Review for gate 2, questions copied, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2-gate-2.md)
- **Sign-off:** —

## In Progress

### PL-1 · The game-state storage (ARCHITECTURE §19)

- **Owner:** **lead** (opened 2026-12-20, step 87, on the lead session's instruction; the owner's plan
  item **B**)
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** the build of ARCHITECTURE §19 as revised in step 78, in two lead steps of this run:
  - **step 89, the server side:** migration `009_game_state.sql`, the contract, the platform's
    `slot.state`, and the spin's paid / free enforcement;
  - **step 90, the client side:** the slot cover waits for `slot.state`.
- **Status:** **In Progress** since 2026-12-20; the lead builds it in steps 89–90 of run 87–90, side by
  side with VR-2.
- **Not named in this ticket:** the rest of §19.9 (the other kernel hooks, the validator's "a bet
  ladder only grows", the release of §19.8). Where those go is for the owner and the lead; C in the
  plan above is planned, without a ticket.
- **Answered questions that bear on it** (in [`QUESTIONS.md`](QUESTIONS.md)): A77-1 … A77-10, **Q2**
  (a size limit on a game's state: "yes"), **Q3** (one version-check rule for every round: "a yes one
  rule") and **Q4** with its 2026-12-13 addition (`slot.state` only on entering a slot from the lobby;
  every spin reply carries a free-spins entry, `{}` when none). `docs/decisions.md` (2026-12-13)
  records Q4 as superseding §19.4–§19.6's `null` for "no state" and the game's own events, "to be
  applied in a later lead step". ARCHITECTURE §19 still reads as before (checked 2026-12-20). The lead
  applies it; this board does not.
- **Open question that bears on it** (added 2026-12-20, step 88; in [`QUESTIONS.md`](QUESTIONS.md),
  **Open**): **Q51**, the backend's question from VR-2's review: where the free-spins entry lives on
  the wire (Q4's addition against §19.4). It is VR-2's question too, and the board does not answer it.
- **Step records:** `docs/steps/89-…` and `docs/steps/90-…` (to be written by the lead)
- **Gate result:** — (the lead's own steps; recorded with them). The call that opened this ticket:
  2026-12-20, step 87, **project-manager**: **PASS** (the same check as on VR-2 above; recorded by the
  lead session).
- **Handoffs:**
  - [opened, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2.md)
- **Sign-off:** —

## Ready

*(none)*

## Backlog

### VR-3 · Viking Raid's screens on placeholder art

- **Owner:** frontend
- **Gate:** 3 — playable build
- **Delivers:** Viking Raid playable in the browser on placeholder art.
- **Needs:** VR-2 signed off at gate 2; the frontend's role file (P3 pair c, not written yet).
- **Handoffs:** *(none yet)*
- **Sign-off:** —

### BL-1 · Rebalance the bet ladder against player level AND balance

- **Owner:** **lead**: the owner's own future work (opened 2026-12-13, step 82, the lead's call)
- **Gate:** none yet
- **Slots:** Synth Run **and** Viking Raid, both.
- **Delivers:** the owner's rework of the bet ladder. A higher-level player with a modest balance
  should not be pushed to bets he cannot sustain. To consider: the level gates, the player's
  balance, and other factors. What the rework is, the owner decides. Nothing is designed here.
- **Starts from:** the 2026-12-13 ladder (step 82: a one-time reset, the owner's decision, "for
  now"): ten total bets 100,000 · 200,000 · 300,000 · 500,000 · 750,000 · 1,000,000 · 2,000,000 ·
  3,000,000 · 5,000,000 · 10,000,000, default 100,000 (index 0), gates
  `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`. It lives in `games/synth-run/math/betLevels.json`; Viking Raid
  takes the same ladder at VR-2 (GDD D2 a).
- **Status:** Backlog: the owner has not scheduled it, and it has no gate yet.
  **2026-12-20:** the owner's plan order (top of this board) places it as **E**, after A, B, D and C,
  beside F. It stays in Backlog until its turn; it still has no gate.
- **Open questions** (in [`QUESTIONS.md`](QUESTIONS.md), all **Open**): **Q26** (the lead: levels now
  come about five times faster; what to do with the level table until then?), **Q27** (the
  mathematician: does BL-1 change only the gates and append levels, or the values too?). Related,
  not this ticket's: **Q28** (the mathematician: rounds in flight at step 82's Lambda redeploy).
- **Step record:** [`docs/steps/82-bet-ladder.md`](../steps/82-bet-ladder.md) (being written by the
  lead)
- **Handoffs:**
  - [the new ladder in `betLevels.json`, mathematician, 2026-12-13 (step 82)](../handoffs/2026-12-13-mathematician-step-82.md)
  - [the golden hashes re-recorded, backend, 2026-12-13 (step 82)](../handoffs/2026-12-13-backend-step-82.md)
  - [BL-1 opened, questions copied, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-BL-1.md)
- **Sign-off:** —

## Done

### SR-1 · The RTP simulator, checked against Synth Run's real engine

- **Owner:** **mathematician**, with the **backend** (assigned 2026-12-12, step 79, by the lead on
  the owner's instruction)
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** Synth Run's first measured RTP (P6: measured, not tuned), from a simulator in
  `tools/sim/` run against Synth Run's real engine.
- **Status:** **Lead Review** since 2026-12-13, **straight from Ready**. It never sat in In
  Progress: the lead session called the mathematician and then the backend on 2026-12-13 itself,
  with no project-manager commission note in between. Both agents' handoff notes are written and both
  gate results are recorded below. It waits for the owner. **Done** only after the owner's sign-off
  line below, written by the lead session when he says so (step 78); **Rework** if he sends it back.
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-13, **mathematician** (the simulator): **PASS** — 12 files: `tools/sim/{exact,index,maths,montecarlo,prng,stats}.ts`,
    `tools/sim/tsconfig.json`, `tools/sim/test/{crosscheck,exact,prng}.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-13-mathematician-SR-1.md`, all
    mathematician's.
  - 2026-12-13, **backend** (the parity test): **PASS** — `games/synth-run/service/test/parity.test.ts`,
    `games/synth-run/service/tsconfig.test.json`, `docs/handoffs/2026-12-13-backend-SR-1.md`, all
    backend's.
  - 2026-12-13, **project-manager** (SR-1 to Lead Review): **PASS** — `docs/board/BOARD.md`,
    `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-13-project-manager-SR-1.md`, all
    project-manager's. (Recorded by the lead session, the owner's step-81 instruction.)
  - Also by the lead, outside both agents' calls: the root `package.json` gained `pnpm sim`,
    `pnpm sim:test`, and `pnpm test` now runs the simulator's tests too (the mathematician's proposal
    1). The lead's own independent check of the work is its to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md), all **Open**): **Q19**
  (M1: tune Synth Run's 639 %?), **Q20** (M2: how Viking Raid's RTP is shown at gate 2), **Q21** (M3:
  the stale "nothing has simulated a spin" notes in Synth Run's maths files), **Q22** (B1: is the JSON
  Lines printer of Q15 "a" still wanted?), **Q23** (B2: the parity test opening the debug gate in its
  own process). None of them blocks the review: SR-1's figures stand whatever the answers.
  **2026-12-14:** the owner has since answered Q19 (b: tune it, to 93 %–94 %, Q29 a), Q20, Q21 (the
  lead's choice) and Q23 (the lead's choice: a); Q22 is still Open, with an explanation asked. Q19's
  tuning is **SR-2** (below). See [`QUESTIONS.md`](QUESTIONS.md) for the answers, word for word.

#### For the owner, in plain words

**What you are reviewing.** The first time anything has measured what Synth Run pays back. Nothing
in Synth Run's maths was changed to get these numbers (P6: measured, not tuned); its maths hash is
still `d15b7f71…476f` and `pnpm golden` still says "same" for both hashes. Every run was local, on
your machine, never production or the Lambda (Q14).

- **RTP, (A) exact:** **639.288066 %** (155,347 / 24,300), worked out from the maths files alone
  over all 24,300,000 stop combinations, by two methods that agree to the fraction. In plain words:
  **on average a spin pays back 6.39 times its total bet.** The mathematician's reason: each pay is a
  multiple of the WHOLE total bet and all 50 lines are always played, so the cheapest three-of-a-kind
  on any one line already pays 2× the stake.
- **RTP, (B) measured through the real engine:** **639.3489 %** over **10,000,000** seeded spins
  (your Q14: 1,000,000 first, then 10,000,000), 99 % interval **638.3005 %–640.3973 %**. The exact
  figure lies inside it: **PASS**. (The first 1,000,000-spin run gave 640.1982 %, also PASS.)
- **Hit frequency:** **45.3222 %** exact (a win on about one spin in 2.2); measured 45.3199 %.
  **No winning spin ever pays less than 2× the stake.**
- **Volatility** (the standard deviation of win ÷ total bet): **12.8769** exact; measured 12.8710.
  The largest possible win is **365×** the total bet.
- **The check can fail, and was shown failing:** one pay changed in a copy in memory (9 × 3 from 2 to
  3) fails the check by +28.29 standard errors. Its limit is stated too: a disagreement under about
  one point of RTP can pass at 10,000,000 spins.
- **Parity (the backend): PASSED, 0 differences.** For the same reel stops, Synth Run's real slot
  service (`spin()`, the built service) and the simulator score the same wins on every one of the 50
  lines and in total: 100,000 forced random stops, 100,000 stops rolled by the service itself, and
  five hand-picked cases (a five of a kind, wilds, no win, the 365× maximum, the wraparound) at all
  six bet levels. It was also shown it can fail: with 9 × 3 changed in a copy, it flags 641 of 10,000
  spins, exactly the ones paying 9 × 3. No line of the service's own code changed.
- **Gate results:** both **PASS** (above).

**Since SR-1's review (2026-12-13, step 82).** The hash and `pnpm golden` lines above were true when
SR-1 went to Lead Review, and they stay as SR-1's record. Since then step 82, the owner's one-time
bet-ladder reset, has moved both golden hashes: spin `1f1cf5f8…b984` → `f12a8c24…d1d2`, maths
`d15b7f71…476f` → `849001ae…4e05`. The ladder is in the maths (`betLevels.json`), and each golden line
carries its spin's bet in coins. **This was the ladder, not anything SR-1 did:** the lead showed the
engine did not move (the same 100,000 golden spins, every coin amount divided by its bet, hash
identically on the old and the new service). The backend re-recorded `golden.json`, and the parity
test passes on the new ladder at all 10 bet levels. The mathematician says SR-1's figures do not
change: every pay is a whole multiple of the total bet, so the RTP is the same at any bet. See BL-1
below for the step-82 notes.

**Since SR-1's review (2026-12-14, step 83): SR-2 tuned Synth Run.** The 639 % figures above, the
"measured, not tuned" lines and Q19's "pays out 639 %" below are SR-1's record of the maths it
measured, and they stay as written. They are no longer Synth Run's current maths: on 2026-12-14
**SR-2** (below, in Lead Review) tuned it, on the owner's answers to Q19 (b) and Q29 (a), to an exact
RTP of **100,901 / 108,000 = 93.426852 %**, measured with SR-1's own simulator. Its golden hashes
moved again on purpose: spin `f12a8c24…d1d2` → `a0531e79…b07a`, maths `849001ae…4e05` →
`6d1797ee…2bcc`. SR-1 itself stays in Lead Review until the owner signs it off.

**What needs your word.** Five questions, Q19–Q23 (above and in QUESTIONS.md). The big one is
**Q19: Synth Run pays out 639 %, so every balance only grows. Tune it?** The mathematician recommends
a separate ticket, on your word only, to tune it to a target you name. VR-2 (Viking Raid's maths) is
blocked until SR-1 is **Done**.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-1 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Handoffs:**
  - [board update, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-BOARD.md)
  - [the simulator and the RTP, mathematician, 2026-12-13](../handoffs/2026-12-13-mathematician-SR-1.md)
  - [the parity test, backend, 2026-12-13](../handoffs/2026-12-13-backend-SR-1.md)
  - [moved to Lead Review, questions copied, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-SR-1.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/81-sr-1-rtp-simulator.md

### SR-2 · Tune Synth Run's RTP to 93 %–94 %

- **Owner:** **mathematician** (the maths), with the **backend** (the golden and the parity test) and
  the **lead** (the other packages' tests and the docs). Step 83.
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Source:** the owner's answers of 2026-12-14 (in [`QUESTIONS.md`](QUESTIONS.md)): **Q19 b**, tune
  it, "adjusting the value of the winning provided by particular symbols or by changing the reel set
  so that less wild or less paying symbols occur", and the RTP "should come back to 93 to 94%";
  **Q29 a**, the band 93 %–94 %, the same as Viking Raid's; **Q21**, the lead's choice: the stale
  provenance notes in Synth Run's maths files are corrected in this change, which moves the maths hash
  anyway; **Q28 a**, deploy with no open rounds.
- **Delivers:** Synth Run's maths tuned into 93 %–94 % (new pays and new reel strips), proved by the
  SR-1 simulator, with the golden re-recorded and the parity test passing on the new maths.
- **Status:** **Lead Review** since 2026-12-14, **opened directly in Lead Review**. It never sat in
  Backlog, Ready or In Progress: it was decided, done and checked in one step (step 83), the lead
  session calling the mathematician and then the backend itself, the way SR-1 went from Ready straight
  to Lead Review. Both agents' handoff notes are written and both gate results are recorded below. It
  waits for the owner. **Done** only after the owner's sign-off line below, written by the lead session
  when he says so (step 78); **Rework** if he sends it back.
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-14, **mathematician** (the tuning): **PASS** — only its own paths changed:
    `games/synth-run/math/paytable.json`, `games/synth-run/math/reelStrips.json`,
    `tools/sim/{exact,index,montecarlo}.ts`, `tools/sim/test/{crosscheck,exact}.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-14-mathematician-SR-2.md`.
  - 2026-12-14, **backend** (the golden and the parity test): **PASS** —
    `games/synth-run/service/test/{golden.json,parity.test.ts}`,
    `games/synth-run/service/src/{spin,rng}.ts` (comments only),
    `docs/handoffs/2026-12-14-backend-SR-2.md`, all backend's.
  - The project manager's call (this board update) is the lead session's to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md), both **Open**): **Q30** (the
  mathematician: the reels now look uneven; accept?) and **Q31** (the backend: a browser open before
  the Lambda redeploy keeps the old strips). Neither blocks the review: the figures stand whatever the
  answers.

#### For the owner, in plain words

**What you are reviewing.** Synth Run no longer pays out more than it takes. Its maths were tuned to
your band, and the new figure was proved twice. Every run was local, on your machine, never production
or the Lambda (Q14).

- **RTP, exact:** **100,901 / 108,000 = 93.426852 %** (it was **639.288066 %**). Proved by exact
  enumeration of all **172,800,000** stop combinations, and by Monte Carlo through the real engine. In
  plain words: on average a spin now keeps about 6.57 % of the stake, so balances fall over time.
- **The lead's own check:** the lead re-derived the exact figure independently and ran its own
  10,000,000-spin check: seed 424242 gave **93.4616 %**, 99 % interval **93.2008 %–93.7225 %**:
  **PASS**.
- **One Monte Carlo FAILED, and it is kept on record:** the mathematician's final 10,000,000-spin run on
  the default seed 20261213 (−3.11 standard errors). It was **settled by looking**: the real engine
  scored every one of the 172,800,000 combinations and matches the exact figure in every bin; four
  other seeds and the lead's seed pass. The FAIL is that seed's luck of the draw, not a scoring fault.
- **Hit frequency:** **18.7685 %**, a win on about one spin in 5.3 (was 45.3 %).
- **Volatility:** **3.1967** (was 12.88). **Largest possible win:** **144×** the total bet (was 365×).
- **How it was done:**
  - **New pays:** PIC1 5 / 12 / 50, PIC2–PIC4 2 / 5 / 20, the royals 1 / 3 / 7. §8.5's tiers are kept,
    and PIC1 × 5 is still 50, so §9.3's ceiling does not move.
  - **New strips:** lengths 30 / 60 / 60 / 40 / 40. Reels 1, 2 and 3 each favour different symbols.
    Still no wild on reel 1, and two wilds on each of reels 2–5.
- **Golden hashes moved on purpose:** spin `f12a8c24…d1d2` → `a0531e79…b07a`, maths `849001ae…4e05`
  → `6d1797ee…2bcc`.
- **Parity (the backend):** **0 differences** between the real slot service and the simulator over
  100,000 forced and 100,000 rolled spins.
- **Release:** the Synth Run Lambda must be **redeployed** with the new maths, at a moment with
  **nobody playing** (Q28 a). **Nothing is committed.**
- **Gate results:** both **PASS** (above).

**Since SR-2's review (2026-12-15, step 86): SR-3 supersedes its maths.** The figures above (the
exact 93.426852 %, the pays 5 / 12 / 50 · 2 / 5 / 20 · 1 / 3 / 7, the 30 / 60 / 60 / 40 / 40 strips,
the hashes `a0531e79…b07a` and `6d1797ee…2bcc`) are SR-2's record and stay as written; they are no
longer Synth Run's current maths. **SR-3** (below, in Lead Review) retuned it to 695,000 / 742,577 =
93.592988 %. SR-2 still waits for its own sign-off.

**What needs your word.** Q30 and Q31 (above and in QUESTIONS.md), and the sign-off.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-2 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Step record:** [`docs/steps/83-synth-run-rtp-tuning.md`](../steps/83-synth-run-rtp-tuning.md)
  (being written by the lead)
- **Handoffs:**
  - [the tuning, mathematician, 2026-12-14](../handoffs/2026-12-14-mathematician-SR-2.md)
  - [the golden and the parity test, backend, 2026-12-14](../handoffs/2026-12-14-backend-SR-2.md)
  - [opened in Lead Review, questions copied, project manager, 2026-12-14](../handoffs/2026-12-14-project-manager-SR-2.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/83-synth-run-rtp-tuning.md

### SR-3 · Retune Synth Run: every three of a kind 0.1×, RTP 93 %–94 %

- **Owner:** **mathematician** (the pays and the reels), with the **backend** (the golden and the
  parity test) and the **lead** (the other packages' tests and the docs). Step 86.
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Source:** the owner's answers of 2026-12-15 (in [`QUESTIONS.md`](QUESTIONS.md)): **Q36 b**, a line
  may pay a fraction of the total bet: "It can be a zero point 0.1, 0.2 of the bet value too";
  **Q38**, "for the three symbol it should pay only 0.1", and the four and five pays "whatever you
  decide, but make it look like that the high symbols should be getting better reward and low symbol
  should be getting worse"; **Q39 b**, a pay is written as a decimal multiplier of the total bet and a
  line win is rounded to the nearest whole coin; **Q40 a**, "Yes, change reels"; **Q29 a**, the band
  stays 93 %–94 %. And his words in step 85's session, asked whether the retune waits for its own
  session: "Both here, as 85 then 86" (CLAUDE.md rule 1 set aside for that session only;
  `docs/decisions.md`, 2026-12-15).
- **Prerequisite: step 85** (the pay unit; not a ticket of its own): a pay may be a decimal multiplier
  of the total bet, a line win rounded to the nearest whole coin (Q36 b, Q39 b). It was finished and
  checked before SR-3 changed a number: `pnpm sim` still gave 93.426852 % and both golden hashes stayed
  the same. Record: [`docs/steps/85-decimal-pays.md`](../steps/85-decimal-pays.md); the simulator's
  part: [the mathematician's step-85 note](../handoffs/2026-12-15-mathematician-step-85.md).
- **Delivers:** Synth Run's maths retuned: every three of a kind pays 0.1× the total bet, new four and
  five pays, new even reels, RTP inside 93 %–94 %, proved by the SR-1 simulator (exact, and Monte Carlo
  through the real engine), with the golden re-recorded and the parity test passing on the new maths.
- **Status:** **Lead Review** since 2026-12-15, **opened directly in Lead Review**. It never sat in
  Backlog, Ready or In Progress: it was decided, done and checked in one step (step 86), the lead
  session calling the mathematician and then the backend itself, as for SR-2. Both agents' handoff
  notes are written and both gate results are recorded below. It waits for the owner. **Done** only
  after the owner's sign-off line below, written by the lead session when he says so (step 78);
  **Rework** if he sends it back.
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-15, **mathematician** (the retune): **PASS** —
    `games/synth-run/math/{paytable,reelStrips,betLevels}.json`, `tools/sim/test/crosscheck.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-15-mathematician-SR-3.md`.
  - 2026-12-15, **backend** (the golden and the parity test): **PASS** —
    `games/synth-run/service/test/{golden.ts,golden.json,parity.test.ts}`,
    `games/synth-run/service/src/{spin,rng}.ts` comments only, checked by the lead: no code line
    changed, `docs/handoffs/2026-12-15-backend-SR-3.md`.
  - The project manager's call (this board update) is the lead session's to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)): **Q41** (the hit frequency),
  **Q42** (wilds in view on reels 4 and 5, 6 of 11 stops) and **Q43** (`betLevels.json`'s stale
  ceiling text), the mathematician's, all **Answered** 2026-12-15, all "a"; Q43 a was applied in this
  step, so the maths hash moved once. **Q44** (the backend: a comment in
  `games/synth-run/service/src/math.ts` still quotes "50 × 50 = 2,500"), **Open**. It does not block
  the review: the figures stand whatever the answer.

#### For the owner, in plain words

**What you are reviewing.** Synth Run now pays a tenth of the stake for every three of a kind, wins
more often and swings less, and still keeps its RTP inside your band. The new figure was proved
exactly and by Monte Carlo through the real engine. Every run was local, on your machine, never
production or the Lambda (Q14).

- **RTP, exact:** **695,000 / 742,577 = 93.592988 %** (SR-2's was 100,901 / 108,000 = 93.426852 %),
  over all **742,577** stop combinations, by two methods that agree as fractions.
- **Monte Carlo through the real engine** (seed 20261213): **1,000,000 spins PASS** (−1.43 standard
  errors); the final **10,000,000 spins PASS**: 93.6040 %, 99 % interval 93.4152 %–93.7927 %
  (−0.15 standard errors). **The check can fail, and was shown failing:** 9 × 3 changed from 0.1 to
  0.2 in memory fails it by +25.73 standard errors.
- **Hit frequency:** **33.4854 %**, a win on about one spin in three (SR-2: 18.7685 %, one in 5.3).
  12.1962 % of spins win less than the stake, 0.9241 % exactly the stake, 20.3652 % more.
- **Volatility:** **2.3167** (SR-2: 3.1967). **Largest possible win:** **53.3×** the total bet (SR-2:
  144×).
- **New pays** (× the total bet, for three / four / five of a kind): PIC1 0.1 / 3 / 8; PIC2, PIC3,
  PIC4 0.1 / 1.5 / 4; the royals A, K, Q, 10, 9 0.1 / 0.5 / 1. PIC1 × 5 = 8 is the largest pay, so
  §9.3's ceiling is now 50 × 8 = 400 (was 2,500).
- **New reels:** 17 / 19 / 19 / 11 / 11 long, even (every paying symbol the same number of copies,
  PIC1 half as many on reels 1–3). Still no wild on reel 1, and two wilds on each of reels 2–5. Reels
  1–3 are built from the same four pairs, which sets the one-in-three hit frequency (your Q41 a). The
  cost you accepted (Q42 a): a wild shows on 6 of the 11 stops of reels 4 and 5, and the short strips
  repeat quickly.
- **`betLevels.json`:** one sentence added correcting its old ceiling text (your Q43 a); no bet value
  changed.
- **Golden hashes moved on purpose:** spin `a0531e79…b07a` → `bfa6abac…b382`, maths `6d1797ee…2bcc`
  → `4c1d4ed8…452c`. The spin hash moved for two reasons at once: the new strips and pays, and an
  event's multiplier now hashed in hundredths (0.1 → 10).
- **Parity (the backend):** **0 differences** between the real slot service and the simulator over
  100,000 forced and 100,000 rolled spins, and five hand-worked cases at all 10 bet levels. Shown it
  can fail: with 9 × 3 changed, it flags 656 of 10,000 spins. No line of the service's code changed
  (comments only).
- **The lead's own check** is recorded in
  [`docs/steps/86-sr-3-decimal-retune.md`](../steps/86-sr-3-decimal-retune.md).
- **Release:** the Synth Run Lambda must be **redeployed** with the new maths, at a moment with
  **nobody playing** (Q28 a, Q31 a); then reload any open browser. **Steps 85 and 86 ship together**:
  the 0.1 pays need step 85's engine and validator. Until then production plays SR-2's maths.
  **Nothing is committed.**
- **Gate results:** both **PASS** (above).

**What needs your word.** Q44 (above and in QUESTIONS.md), and the sign-off.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-3 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Step records:** [`docs/steps/86-sr-3-decimal-retune.md`](../steps/86-sr-3-decimal-retune.md)
  (being written by the lead); the prerequisite,
  [`docs/steps/85-decimal-pays.md`](../steps/85-decimal-pays.md)
- **Handoffs:**
  - [the simulator's decimal pays (step 85, the prerequisite), mathematician, 2026-12-15](../handoffs/2026-12-15-mathematician-step-85.md)
  - [the retune, mathematician, 2026-12-15](../handoffs/2026-12-15-mathematician-SR-3.md)
  - [the golden and the parity test, backend, 2026-12-15](../handoffs/2026-12-15-backend-SR-3.md)
  - [opened in Lead Review, questions copied, project manager, 2026-12-15](../handoffs/2026-12-15-project-manager-SR-3.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/86-sr-3-decimal-retune.md and its prerequisite docs/steps/85-decimal-pays.md

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager (assigned 2026-12-11; the GDD was written 2026-12-11; reworked
  2026-12-12 with the owner's gate-1 answers; updated 2026-12-13, after the sign-off, with the
  owner's 2026-12-13 answers: a later update recorded as a link, not a new review)
- **Gate:** 1 — GDD sign-off. **Signed off 2026-12-12**; the line below and the move to Done were
  written by the lead session on the owner's instruction (the owner's ruling, step 78, amending T6;
  QUESTIONS.md PM-1).
- **Gate result:** first draft: `pnpm gate product-manager 79b7978` → **PASS** (run by the lead
  before commit `4936249`, and by the project manager on 2026-12-11). Since 2026-12-12, while
  several agents' work is uncommitted, **the lead session's per-agent snapshot check is the agent's
  gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3). Each check looks up every file the
  agent's call changed with `tools/team-gate/ownership.ts`'s `ownersOf`:
  - 2026-12-12, step 76, **product-manager** (the gate-1 Rework): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-12-product-manager-VR-1.md`, both
    product-manager's.
  - 2026-12-12, step 76, **project-manager** (the board session): **PASS** —
    `docs/board/BOARD.md`, `docs/handoffs/2026-12-12-project-manager-BOARD.md`, both
    project-manager's.
  - 2026-12-12, step 78, **product-manager** (the owner's answers): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`, both
    product-manager's.
  - 2026-12-12, step 78, **project-manager** (questions copied, gate results recorded): **PASS** —
    `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-12-project-manager-VR-1.md`, all project-manager's. (Added by the lead
    session with the sign-off.)
  - 2026-12-13, **product-manager** (the owner's 2026-12-13 answers written into the GDD): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-13-product-manager-VR-1.md`, both
    product-manager's.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)): Q6, Q7, Q9, Q10, Q11
  answered 2026-12-13 and written into the GDD; **open:** Q8 (D44, the horns behind or over the
  shield, for the art stage), **Q16** (D48, the scatter's trigger animation now or later) and
  **Q17** (D49, Stage B animation, for the later phase).

#### For the owner, in plain words

**Where it stands (2026-12-12, step 78).** You answered gate 1 on 2026-12-12 and sent VR-1 back
for a rework; the product manager wrote your answers into the GDD the same day (D1–D33 and
questions 34–36 "DECIDED (owner, gate 1, 2026-12-12)", GDD §11). You then answered D37–D41 and
PM-1–PM-4 (all recorded, verbatim, in [`QUESTIONS.md`](QUESTIONS.md)), and the product manager
wrote those answers into the GDD too (its `-answers` note). Every recorded gate result above is
**PASS**.

**Since the sign-off (2026-12-13).** You answered Q1 and Q6–Q11 on 2026-12-13, and the product
manager wrote them into the GDD as "DECIDED (owner, 2026-12-13)" (GDD §11, "Decided on
2026-12-13"). VR-1 stays in Done: this is a later update to its GDD, recorded below as a link, not a
new review. The lead's snapshot check of that call is **PASS** (above).

**Still open on this ticket:** Q8 (D44, the horns behind or over the shield: yours at the art
stage), **Q16** (D48: does the scatter's trigger animation come now, or in the later phase with the
sprite sheets? the product manager recommends now) and **Q17** (D49: in the later phase, do the
symbols also animate in the base game's Stage B? no answer needed now).

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves VR-1 to Done with it. The project manager does not.

#### The ticket as commissioned
- **Delivers:** `docs/gdd/viking-raid/GDD.md`, which must:
  1. answer **all eight** questions under "QUESTIONS THE GDD MUST ANSWER" in
     `docs/phase-2/viking-raid-brief.md`, each under its own heading and number (1 grid and
     paylines · 2 symbols and the wild · 3 the scatter · 4 free games · 5 what the player sees ·
     6 autoplay, turbo and disconnect during free games · 7 the paytable pages · 8 the art list);
  2. write down as **decided** everything the owner's brief or rulings already decide, quoting his
     words;
  3. wherever the owner has **not** decided, give **2–3 options** (what each costs, what each
     gives) and **one recommendation**, marked "**owner decides at gate 1**", never a silent pick;
  4. write **no maths number** (no pay, RTP, reel strip, symbol weight, hit frequency or volatility
     figure): each one is written "**mathematician, gate 2**". The RTP target 93 %–94 % is the
     owner's, quoted only;
  5. leave the architect's open question (where free-games state lives) unanswered;
  6. add no second mechanic (P8).
- **Also delivers:** `docs/handoffs/<YYYY-MM-DD>-product-manager-VR-1.md`, from the template, with
  every open question for the owner numbered.
- **Needs:** the brief (exists); the product manager's role file (exists, step 74).
- **Then:** Lead Review (reached 2026-12-11; again after the 2026-12-12 rework). Done only after the
  owner's sign-off below; Rework if he sends it back.
- **Handoffs:**
  - [commission, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1.md)
  - [the GDD's handoff, product manager, 2026-12-11](../handoffs/2026-12-11-product-manager-VR-1.md)
  - [moved to Lead Review, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1-lead-review.md)
  - [rework with the gate-1 answers, product manager, 2026-12-12](../handoffs/2026-12-12-product-manager-VR-1.md)
  - [board update, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-BOARD.md)
  - [the owner's later answers written in, product manager, 2026-12-12](../handoffs/2026-12-12-product-manager-VR-1-answers.md)
  - [questions copied and gate results recorded, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-VR-1.md)
  - [the GDD updated with the owner's 2026-12-13 answers (after the sign-off), product manager, 2026-12-13](../handoffs/2026-12-13-product-manager-VR-1.md)
  - [questions Q16–Q17 copied and the update recorded, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-VR-1.md)
- **The owner's gate-1 answers:** [`docs/steps/76-gate-1.md`](../steps/76-gate-1.md); every
  question and his answers: [`QUESTIONS.md`](QUESTIONS.md)
- **The GDD:** [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md) (§11: every decision on
  one page)
- **Sign-off:** gate 1 signed off by the owner, 2026-12-12 — answers in docs/steps/76-gate-1.md and docs/steps/78-answers-and-questions.md
