# Royal Fortune Slots — standing instructions

Read this before doing anything. It outranks convenience, speed and elegance.

---

## What this is

A **personal learning project** belonging to Sarvagya Singh. Not commercial, not organisational.

Two things share this repository: a slot platform (**Royal Fortune Slots**, first slot
**Synth Run**) and, later, a multi-agent development system. Three phases:

- **PHASE 1 — COMPLETE** (steps 00–72, live at `337d3f5`).
  - **Phase 1 part 1 — COMPLETE** (steps 00–24). Synth Run built by hand, one step per session.
  - **Phase 1 part 2 — COMPLETE** (steps 25–32). Sockets, database, profile.
  - **Phase 1, continued** — deployment (steps 34–40), the Synth Run reskin (37–39) and fixes
    (41–44). Synth Run's slot service on AWS Lambda was brought into phase 1 by the owner's ruling
    of 2026-11-22.
- Phase 2 — a second slot built by an eight-agent team, plus RTP, volatility and simulation.
  **PHASE 2 BEGAN on 2026-12-11, by the owner's word.**
- Phase 3 — automation.

**Phases never advance on their own.** The owner says when. Do not begin phase 2 work because
phase 1 looks finished.

## Branches

All development is on `dev`. `main` moves only by the owner's `git merge --ff-only dev`.
Railway deploys from `main`.

**The owner's commit rule (2026-12-22):**

- COMMIT each finished step automatically, as one commit, ONLY after its checks are all green;
  message "Step NN: <title>". A step that fails or stops is NOT committed: leave it uncommitted and
  report.
- NEVER PUSH unless the owner says "push". NEVER merge into main unless the owner says "release".
- Never rewrite history: no amend of a pushed commit, no rebase, no reset --hard, no force-push.
- Subagents never commit; only the lead session commits.

*Superseded on 2026-12-22 by the rule above (this was the rule of 2026-12-11):* ~~Claude Code never
commits and never pushes on its own. A step ends with its changes UNCOMMITTED; the owner reviews, may
edit, and says when to commit and when to push.~~

## The point of the project

The owner's requirement is **not** that the game works. It is that he understands why every file
exists, what it does now, what it will do later, and how it is meant to be used.

> **Explicit failure condition: delivering a working slot machine in one go.**
> That is a failure of this project even if the slot machine is perfect.

## The six rules

1. **One numbered step per session.** `ARCHITECTURE.md` §13 is the authoritative build order. A
   session implements exactly one step and stops. No building ahead. No "while I was in there".
   If a step turns out to be two steps, split and renumber it — never merge it with the next.

2. **Explain every new file when you create it.** One or two lines: what it is, what it does
   today, what it will do later, and why it exists rather than the code living somewhere else.
   If that is hard to write, the file is probably wrong.

3. **Explain every change to an existing file.** What changed, why, and what would have broken
   otherwise. The owner should never have to read a diff to find out what happened.

4. **Append to `docs/decisions.md`.** One line per choice, with its reason. When a decision is
   reversed later the old line stays and a new line records the reversal — the history of *why*
   is the valuable part.

5. **The owner runs every step himself.** Each step ends with something on screen or in a
   terminal that he can break on purpose. Tell him exactly what to run and exactly what to try
   breaking. A step is not done until it has been broken.

6. **Never assume.** Where a decision is genuinely open, ask before writing code. Do not resolve
   it quietly because it seemed obvious.

## Where authority lives

| Document | Owns |
|---|---|
| `ARCHITECTURE.md` | the repository, services, contracts, state machines, build order |
| `ERRATA-design-brief.md` | every place the architecture supersedes the design brief |
| `slot-project-design-brief.md` (rev 2) | the game itself — layout, symbols, spin model |
| `docs/ART-BRIEF.md` | every asset, its exact size, and the rules for replacing it |

**Precedence: ARCHITECTURE.md wins over the design brief.** The errata lists every case. If you
find a conflict that is *not* in the errata, stop and raise it — do not pick a side.

## Rules that are easy to break by accident

- **The server decides money. Always.** The client renders a payload. It never scores a line and
  never computes a balance it then keeps — the number it shows before a result arrives is a
  prediction that every server message overwrites.
- **On a failed request the client asks the server for the balance. It never reverts.**
- **The presentation layer imports nothing from the maths.** Deleting every paytable import from
  the presentation folder must break nothing, because there wasn't one.
- **No coordinate appears anywhere except `core/layout.ts`.**
- **No asset is loaded by path** — only by manifest id. **Nothing an artist will draw is ever a
  `Graphics` call.**
- **Nothing stretches.** Fixed-size assets; text shrinks to fit the box.
- **Full comma separators everywhere.** No abbreviation anywhere in the game.
- **Illegal state-machine events are ignored, not thrown.** Nothing outside the machine assigns
  `state`.
- **Dependencies point inward only:** `games/` → `packages/` → `client/src/core/`. Never back.
  Any `if` in the kernel naming a game or a feature is a bug.
- **`WILD` never appears in reel 1's strip.** The evaluator's correctness depends on it; a test
  enforces it.

## At the start of a session

1. Read `docs/decisions.md` and the most recent file in `docs/steps/`.
2. Confirm with the owner which step is next. Do not infer it.
3. Say what you are about to build and what "done" looks like, before writing anything.

## At the end of a session

1. Write `docs/steps/<NN>-<name>.md`: what was built, one line per new file, what changed in
   existing files, and what the owner should run and try to break.
2. Append to `docs/decisions.md`.
3. Stop. Do not start the next step.

## Do not

- Build more than one step.
- Add a dependency without saying why, and what it replaces.
- Write a `Feature` interface, a hook list, a plugin lifecycle, a CI matrix or a capability
  package. Every one of those is a guess until two real features exist to compare.
- Add RTP, volatility or simulation work. That is phase 2, deliberately.
- Introduce XState. Sixty hand-written lines are the point.
- Refactor something the owner has not asked about, however tempting.

---

**Current step: Phase 2 — step 108 DONE (`docs/steps/108-reel-cover-70.md`): the cover behind Viking Raid's reels is 70 % black, by the owner's word (Q85). He signed it off (Q86), so VR-ART is Done. Local only.
Before it, step 107 DONE (`docs/steps/107-reel-cover.md`): that cover, `game.reelCover`, a picture of its own, optional per game (`client/src/game/backdrop.ts`); `pnpm release:check viking-raid` requires it; Synth Run is pixel for pixel as before.
Before it, step 106 DONE (`docs/steps/106-gate-3.md`): GATE 3 = PASS, VR-3 is Done; the 15 pictures of step 105 are signed off.
Before it, step 105 DONE (`docs/steps/105-vr-art.md`): Viking Raid's own art is in, no stand-in is left, `pnpm release:check viking-raid` passes. Local only.
Before it, run 102–104 DONE (`docs/run-102-104-close.md`). 104: debts 117, 127 and 138 closed; the reels have tests. 103: Viking Raid's launch prep, NOTHING deployed: `pnpm deploy games/<id>`, `pnpm release:check <game>`
(failed for Viking Raid until step 105), the runbook `docs/runbooks/viking-raid-launch.md`. 102: Q75's words; BL-1 back in Backlog. Before it, run 99–101 DONE: 99, Q66's words for a free game not played; 100, BL-1, the bet ladder against level and balance,
as a DESIGN: the owner keeps today's bets and level gates for now (2026-12-23, Q67 a), nothing is to be built from it; 101, the art is WebP, about half the bytes, local only. Run 97–98 DONE: 97, the free-games RULES section, supplied by the game's own client code (Q60 a); 98, VR-3, Viking Raid's
screens on stand-in art (`games/viking-raid/client`), in Lead Review for GATE 3, local only. Step 96 DONE: the owner's commit rule (Branches, above), the board tidied, VR-4 signed off and Q58–Q63 answered. Before it, run 92–95 DONE
(commit `2252d25`, "new game created"), by the owner's word (four steps, in order): 92, Viking Raid's art is INCOMPLETE and
blocks only its release (ticket VR-ART, installed in step 105); 93, how a game's own client code plugs into the kernel (ARCHITECTURE §6.7);
94, the frontend agent (`.claude/agents/frontend.md`); 95, Viking Raid's slot service, LOCAL ONLY (VR-4, signed off 2026-12-22;
`pnpm slot:viking`, `pnpm platform:local`, `pnpm golden:viking`). Viking Raid's maths is frozen since gate 2 (2026-12-21).
Q64–Q66 are answered (the copy approved; Q66 a was built in step 99).
Q77–Q86 are answered; no question is open.
Next: gate 4 (VR-5), on the owner's word: his acceptance that the platform cannot be rolled back past migration 009, then the runbook.
Steps 84–86 are live since 2026-12-15; this line is updated at the end of every step, QUESTIONS.md Q5.
The game is live at https://royal-fortune-slot.up.railway.app/ (the old client-production-d98bf824 address answers 404 since before 2026-12-14). Nothing since step 86 is deployed.**
