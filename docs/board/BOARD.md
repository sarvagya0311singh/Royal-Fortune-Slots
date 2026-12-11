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

*(none)*

## Ready

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager
- **Gate:** 1 — GDD sign-off
- **Delivers:** `docs/gdd/viking-raid/GDD.md`, answering every question in
  `docs/phase-2/viking-raid-brief.md` ("QUESTIONS THE GDD MUST ANSWER"), with options and a
  recommendation wherever the owner has not decided; every maths number marked "mathematician, gate 2".
- **Needs:** the brief (exists); the product manager's role file (exists, step 74).
- **Handoffs:** *(none yet)*
- **Sign-off:** —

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
