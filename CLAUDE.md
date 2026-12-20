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

Claude Code never commits and never pushes on its own. A step ends with its changes UNCOMMITTED;
the owner reviews, may edit, and says when to commit and when to push.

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

**Current step: Phase 2 — run 87–90, by the owner's word (four steps in one session, in order): step 87
housekeeping DONE; step 88 DONE: VR-2, Viking Raid's maths, exact RTP 93.729893 % with free games, in Lead Review
for GATE 2 (the owner decides); step 89 DONE: PL-1's server side, ARCHITECTURE §19's game-state storage
(migration 009, `slot.state`, free rounds enforced by the platform); step 90 DONE: the slot cover waits for
`slot.state` (an old platform's 404 = no state). Run 87–90 is COMPLETE; Q45–Q57 answered 2026-12-20 (Q45 c: free games
about one spin in 90, so VR-2 goes to Rework for a retune before gate 2). The next item is decided by the owner.
Steps 84–86 are live since 2026-12-15 (`docs/releases/2026-12-15.md`, committed and pushed as `fcb7689`);
this line is updated at the end of every step, QUESTIONS.md Q5.
The game is live at https://royal-fortune-slot.up.railway.app/ (the old client-production-d98bf824 address answers 404 since before 2026-12-14). Nothing in run 87–90 is deployed.**
