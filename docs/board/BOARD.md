# The board

**Writer:** the lead, until the project manager's first **working** session (step 74's dry run was
read-only and does not count). After that, **only the project manager** writes this file. The one
exception: the owner writes his own **sign-off** line in a ticket at Lead Review (T6).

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

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager (assigned 2026-12-11; the owner starts it with
  `@agent-product-manager Do VR-1 on the board: Viking Raid's GDD. One ticket, then your handoff note.`)
- **Gate:** 1 — GDD sign-off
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
- **Then:** Lead Review, after the owner runs `pnpm gate product-manager` (it has no shell).
- **Handoffs:** [commission, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1.md)
- **Sign-off:** —

## Ready

*(none)*

## Backlog

### SR-1 · The RTP simulator, checked against Synth Run's real engine

- **Owner:** mathematician + backend
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** Synth Run's first measured RTP (P6: measured, not tuned), from a simulator in
  `tools/sim/` run against Synth Run's real engine.
- **Needs:** the mathematician's and backend's role files (P3 pair b, not written yet).
- **Handoffs:** *(none yet)*
- **Sign-off:** —

### VR-2 · Viking Raid's maths

- **Owner:** mathematician
- **Gate:** 2 — maths freeze
- **Delivers:** Viking Raid's maths at RTP 93 %–94 % (P5).
- **Needs:** VR-1 signed off at gate 1; SR-1 Done (the simulator that proves it); the
  architect's open question (where free-games state lives) decided with the owner first.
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

*(none)*
