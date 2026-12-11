# Step 73 — Phase 2 opens

**Phase 2's first step.** Records only: **no code, no asset, no dependency changed.** The owner opened
phase 2 on 2026-12-11 and gave his rulings P1–P9; this step writes them down, records the release of
step 72, and notes what Railway's trial ending will need.

**Branch:** `dev`, committed as "Step 73: phase 2 opens". **Not pushed; `main` untouched.** Start state
true: on `dev`, clean; `dev` = `origin/dev` = `main` = `origin/main` = `337d3f5`.

---

## 1 · THE MISSING RELEASE RECORD — `docs/releases/2026-12-11-2.md`

Step 72 went live as `43c5224` → `337d3f5`. **The brief calls this the owner's hand merge; it was not:**
it was made in this session, by Claude, at the owner's request ("deploy changes to main"), with step
72's gates passed, Railway watched and a live proof run. The record says so, and says what was not
checked. Proved in it: the commit table; empty diffs (0 files each) between `43c5224` and `337d3f5`
for `services/`, `packages/`, `games/`, the migrations, `Dockerfile`, `compose.yaml`, `package.json`,
`pnpm-lock.yaml`, `client/nginx.conf`; a client-only deploy (`82068e12` SUCCESS; platform SKIPPED; no
Lambda change). Live then: three returns behind the cover (809 – 810 ms), 0 PARTIAL frames, 0 lobby
pictures requested, 11 spins all 200, 0 exceptions. **Read-only now (10:31 IST):** the client `/` →
200; the platform `/games` → 200. Two screenshots in `docs/art/loading/return/live/` (the return
cover; the complete lobby).

## 2 · CLAUDE.md — the owner's approved edit, and nothing else

```diff
diff --git a/CLAUDE.md b/CLAUDE.md
index deacc4b..ec4b1fd 100644
--- a/CLAUDE.md
+++ b/CLAUDE.md
@@ -11,13 +11,14 @@ A **personal learning project** belonging to Sarvagya Singh. Not commercial, not
 Two things share this repository: a slot platform (**Royal Fortune Slots**, first slot
 **Synth Run**) and, later, a multi-agent development system. Three phases:
 
-- **Phase 1 part 1 — COMPLETE** (steps 00–24). Synth Run built by hand, one step per session.
-- **Phase 1 part 2 — COMPLETE** (steps 25–32). Sockets, database, profile.
-- **Phase 1, continued** — deployment (steps 34–40), the Synth Run reskin (37–39) and fixes
-  (41–44). Synth Run's slot service on AWS Lambda was brought into phase 1 by the owner's ruling
-  of 2026-11-22.
+- **PHASE 1 — COMPLETE** (steps 00–72, live at `337d3f5`).
+  - **Phase 1 part 1 — COMPLETE** (steps 00–24). Synth Run built by hand, one step per session.
+  - **Phase 1 part 2 — COMPLETE** (steps 25–32). Sockets, database, profile.
+  - **Phase 1, continued** — deployment (steps 34–40), the Synth Run reskin (37–39) and fixes
+    (41–44). Synth Run's slot service on AWS Lambda was brought into phase 1 by the owner's ruling
+    of 2026-11-22.
 - Phase 2 — a second slot built by an eight-agent team, plus RTP, volatility and simulation.
-  **It has NOT begun**, and starts only on the owner's word.
+  **PHASE 2 BEGAN on 2026-12-11, by the owner's word.**
 - Phase 3 — automation.
 
 **Phases never advance on their own.** The owner says when. Do not begin phase 2 work because
@@ -117,6 +118,6 @@ find a conflict that is *not* in the errata, stop and raise it — do not pick a
 
 ---
 
-**Last step done: 44 — the packer keeps the art's transparency exactly (then a maintenance pass).
+**Current step: Phase 2 — step 73: phase 2 opens.
 The game is live at https://client-production-d98bf824.up.railway.app/. The next item is decided
 by the owner.**
```

Phase 1's three existing sub-lines are kept word for word, indented under the new **PHASE 1 —
COMPLETE** line; phase 2's "It has NOT begun" sentence becomes the date it began; the footer names the
current step. **No rule changed** — "Phases never advance on their own …" and the six rules are as
they were.

## 3 · THE OWNER'S PHASE-2 RULINGS — P1 … P9

One line each in `docs/decisions.md` (2026-12-11), with its reason: **P1** phase 2 open; **P2** five
agents first (project-manager, product-manager, mathematician, backend, frontend), the rest later and
the lead owning their folders meanwhile; **P3** agents added in pairs, each tested by a first real job
(the GDD; the RTP simulator on Synth Run's real engine, then Viking Raid's maths; Viking Raid's
screens); **P4** a markdown board in `docs/board/` first; **P5** game 2 is Viking Raid, RTP 93 – 94 %;
**P6** Synth Run's RTP measured, not tuned; **P7** the Lambda stays in Sydney — **debt 112 CLOSED as
ACCEPTED**; **P8** one new mechanic only; **P9** the numbering continues at 73.

## 4 · THE BRIEF — `docs/phase-2/viking-raid-brief.md`

The owner's words verbatim; the eight questions the GDD must answer at gate 1 (listed, not answered);
and the architect's open question — free games need state between spins, the slot service is stateless
and the platform holds sessions, wallet and rounds, so where that state lives is decided with the
owner at the maths/backend stage, before any engine code (CLAUDE.md: no `Feature` interface until two
real features exist).

## 5 · RAILWAY — the trial's end, in `docs/steps/40-railway.md`'s table

Pages read 2026-12-11: https://docs.railway.com/reference/pricing/free-trial,
https://docs.railway.com/reference/pricing/plans, https://docs.railway.com/reference/app-sleeping,
https://docs.railway.com/pricing/cost-control, https://docs.railway.com/pricing. They confirm the brief
— the trial ends after 30 days or its $5, services stop; the Free plan has $5 of usage a month,
services sleep, volumes are kept — and add three things:

- **a trial's volumes are DELETED 30 days after its credits expire** — the Postgres volume holds every
  player and balance, so the switch to Free must happen within those 30 days;
- **App Sleeping is now called "Serverless"**, switched in *Settings → Deploy → Serverless*, and takes
  effect only after a deploy;
- the Free plan allows 1 project, up to 3 services (0.5 GB RAM, 1 vCPU each) and one 0.5 GB volume —
  this project uses exactly three services.

The owner's steps (not done here): railway.com/workspace/plans → **Free**; **Serverless** on for client
and platform; **redeploy** each.

## 6 · ARCHITECTURE.md §15

One dated note: phase 2 began 2026-12-11, pointing at P1–P9 in `docs/decisions.md` and at the brief.
Nothing else in §15 changed. (§14 gains no row: this step built nothing.)

## 7 · DECIDED WITHOUT THE OWNER

| # | decision | why |
|---|---|---|
| D73-1 | The release record says the merge was made in this session, not by hand | it is what happened (§1) |
| D73-2 | The read-only live checks used Node's `fetch`, not `curl` | **WINDOWS:** Git Bash's `curl` fails every HTTPS request on this PC ("A libcurl function was given a bad argument", error 43) |
| D73-3 | The live screenshots are two frames of step 72's live release proof (10:16 IST), not a new capture | the same build is live (`337d3f5`); a new capture would add another guest player for nothing |
| D73-4 | The trial-volume deletion is recorded as a warning beside the owner's steps | the docs read today say it; the brief did not |

## 8 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, client 35, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | yes · 0 |
| no code, asset or dependency changed | the diff holds only Markdown and two screenshots |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/releases/2026-12-11-2.md` | the release record of step 72 (§1) |
| `docs/phase-2/viking-raid-brief.md` | **the owner's brief for game 2**, verbatim, with the GDD's questions and the architect's open question. Today the product manager's input; later the brief the GDD answers. Its own file because the GDD, the mathematician and the board will point at it. |
| `docs/art/loading/return/live/72-live-return-cover.jpg`, `72-live-return-lobby.jpg` | the live return: the cover, then the complete lobby |
| `docs/steps/73-phase-2-opens.md` | this document |

### Changed files

| file | what changed | why |
|---|---|---|
| `CLAUDE.md` | phase 1 COMPLETE, phase 2 began 2026-12-11, the footer's current step (§2's diff) | the owner's approved edit |
| `ARCHITECTURE.md` §15 | one dated note | phase 2 began |
| `docs/steps/40-railway.md` | one row: the trial's end and the Free plan, with the pages | the trial ends around 2026-12-25 |
| `docs/decisions.md` | the release record's line, P1 … P9, the step's line | rule 4 |

## WHAT TO RUN

Nothing runs differently. Read `docs/phase-2/viking-raid-brief.md` and P1 … P9 in `docs/decisions.md`,
and check they say what you ruled. **Before about 2026-12-25:** the three Railway steps in
`docs/steps/40-railway.md` (§5 above) — the Free plan within 30 days of the trial's end, or the database
volume is deleted.
