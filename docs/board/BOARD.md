# The board

**Writer:** the lead, until the project manager's first **working** session (step 74's dry run was
read-only and does not count). After that, **only the project manager** writes this file. The one
exception: a ticket's **sign-off** line at Lead Review, and that ticket's move to Done with it,
which the **lead session** writes when the owner says so (the owner's ruling, step 78, amending T6).

**Questions for the owner:** every one, open or answered, is in [`QUESTIONS.md`](QUESTIONS.md).

**Columns:** Backlog → Ready → In Progress → Lead Review → Done, plus **Rework**.
**Rework outranks new work.** A ticket reaches **Done** only after the owner's written sign-off.

**The four gates (T6):** 1 GDD sign-off · 2 maths freeze · 3 playable build · 4 release.

**Ticket ids:** `VR-<n>` Viking Raid · `SR-<n>` Synth Run.

---

## Rework

*(none)*

## Lead Review

*(none)*

## In Progress

*(none)*

## Ready

### SR-1 · The RTP simulator, checked against Synth Run's real engine

- **Owner:** **mathematician**, with the **backend** (assigned 2026-12-12, step 79, by the lead on
  the owner's instruction)
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** Synth Run's first measured RTP (P6: measured, not tuned), from a simulator in
  `tools/sim/` run against Synth Run's real engine.
- **Status:** **Ready** (the owner, 2026-12-12). The mathematician's and backend's role files exist
  since step 79 (`.claude/agents/mathematician.md`, `.claude/agents/backend.md`). Both ran their read-only
  dry runs on 2026-12-13 and wrote nothing (step 79 §3). Next: the project manager writes its commission and it goes to In Progress. It does
  **not** wait for gate 1.
- **Handoffs:** [board update, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-BOARD.md)
- **Sign-off:** —

## Backlog

### VR-2 · Viking Raid's maths

- **Owner:** mathematician
- **Gate:** 2 — maths freeze
- **Delivers:** Viking Raid's maths at RTP 93 %–94 % (P5).
- **Blocked by:**
  1. **SR-1 Done** (the simulator that proves it);
  2. **the free-games-state design, step 77.** The owner has ruled the state lives on the server,
     in Postgres (passed on by the lead, 2026-12-12); step 77 designs how;
  3. VR-1 signed off at gate 1 (its line is not yet in VR-1; see above).
- **Handoffs:** *(none yet)*
- **Sign-off:** —

### VR-3 · Viking Raid's screens on placeholder art

- **Owner:** frontend
- **Gate:** 3 — playable build
- **Delivers:** Viking Raid playable in the browser on placeholder art.
- **Needs:** VR-2 signed off at gate 2; the frontend's role file (P3 pair c, not written yet).
- **Handoffs:** *(none yet)*
- **Sign-off:** —

## Done

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager (assigned 2026-12-11; the GDD was written 2026-12-11; reworked
  2026-12-12 with the owner's gate-1 answers)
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
- **Open questions on this ticket:** Q6–Q11 in [`QUESTIONS.md`](QUESTIONS.md) (the product
  manager's D42–D47), all Open.

#### For the owner, in plain words

**Where it stands (2026-12-12, step 78).** You answered gate 1 on 2026-12-12 and sent VR-1 back
for a rework; the product manager wrote your answers into the GDD the same day (D1–D33 and
questions 34–36 "DECIDED (owner, gate 1, 2026-12-12)", GDD §11). You then answered D37–D41 and
PM-1–PM-4 (all recorded, verbatim, in [`QUESTIONS.md`](QUESTIONS.md)), and the product manager
wrote those answers into the GDD too (its `-answers` note). Every recorded gate result above is
**PASS**.

**Still open on this ticket:** Q6–Q11 (the product manager's D42–D47: two totals to confirm, the
horns behind or over the shield, "the horns sound" with no sound yet, the rune glow dropped, and
which win stage animates). The product manager asks for them "at sign-off", except Q8 (D44), which
is for the art stage. Whether VR-1 is signed off before or after they are answered is yours.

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
- **The owner's gate-1 answers:** [`docs/steps/76-gate-1.md`](../steps/76-gate-1.md); every
  question and his answers: [`QUESTIONS.md`](QUESTIONS.md)
- **The GDD:** [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md) (§11: every decision on
  one page)
- **Sign-off:** gate 1 signed off by the owner, 2026-12-12 — answers in docs/steps/76-gate-1.md and docs/steps/78-answers-and-questions.md
