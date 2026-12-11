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

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager (assigned 2026-12-11; the GDD was written 2026-12-11)
- **Gate:** 1 — GDD sign-off. **Waiting for the owner.**
- **Gate result:** `pnpm gate product-manager 79b7978` → **PASS** (2 paths:
  `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-11-product-manager-VR-1.md`). Run by the
  lead before commit `4936249`, and run again by the project manager on 2026-12-11: PASS.

#### For the owner, in plain words

**What the GDD decides.** Nothing new on its own. It writes down as **decided** only what you and
the platform already settled, quoting you: the name and Norse theme, the five pictures, low symbols
carved in wood, the palette and style, the three animations, the one feature (free games by
scatter, P8), 3 scatters give 8 free games, 3 more during free games give 8 more, the RTP target
93 %–94 % (quoted, never computed), and "keep it simple for now". It also inherits every platform
rule unchanged (the server decides money, the 1180 × 800 stage and both bars, full commas, nothing
stretches, no `WILD` on reel 1, the seven-state spin machine). Everything else is one of **33 open
decisions, D1–D33**, each with 2–3 options and one recommendation for you. It writes **no maths
number**: every pay, strip, cap and frequency says "mathematician, gate 2" (GDD §12). It leaves the
architect's question (where free-games state lives) **unanswered** (GDD §10), and adds no second
mechanic (GDD §9 lists what was left out).

**What you decide to pass gate 1.** Answer each line, for example "D8: b". The product manager's
recommendation is in brackets; it is a proposal, not a decision. Full options, costs and gains: GDD
§11 and each D-number's own section.

*Grid, symbols, scatter (Q1–Q3)*
1. **D1** Grid and lines (a: reuse Synth Run's 5 × 3 and 50 lines)
2. **D2** Bet ladder (a: Synth Run's)
3. **D3** Which picture is the scatter (a: the rune stone)
4. **D4** The wild (a: like Synth Run's, new picture: **you name its subject**)
5. **D5** Pay tiers by shape (a: three tiers: helmet / axe, longship, raven / wood: **you confirm
   or change the ranking**)
6. **D6** The wooden low symbols (a: A K Q 10 9)
7. **D7** Which symbols animate (a: only the three you named, on trigger and on win)
8. **D8** Which reels carry the scatter (b: reels 1, 3 and 5)
9. **D9** At most one scatter per reel (a: yes)
10. **D10** Does the scatter pay (a: no, it only triggers)
11. **D11** Does the wild replace the scatter (a: never)
12. **D12** What 4 or 5 scatters give (only matters if D8 is a; then a: the same 8)

*Free games (Q4)*
13. **D13** The free games' bet (a: the trigger spin's, bet stepper locked)
14. **D14** The reel set (a: the base game's)
15. **D15** A multiplier (a: none)
16. **D16** A retrigger limit (b: a cap on total free games; the cap's value is the mathematician's)
17. **D17** XP during free games (a: none)

*What the player sees (Q5)*
18. **D18** Trigger spin order (a: line wins first, then the trigger)
19. **D19** Entering (a: platform popup, waits for START)
20. **D20** The counter (a: a new plate over the frame's top edge, "FREE GAME 3 OF 8")
21. **D21** Running total and balance (a: credited per free game as it lands)
22. **D22** A retrigger (a: a self-closing "8 MORE FREE GAMES" popup)
23. **D23** Leaving (a: popup with the total, CONTINUE)
24. **D24** Does the screen change (a: no, only the counter appears)

*Autoplay, turbo, disconnect (Q6)*
25. **D25** How each free game starts (a: they play themselves after START)
26. **D26** Autoplay at the trigger (a: stops)
27. **D27** Turbo (a: stays live)
28. **D28** Other controls (a: disabled as during a round; home stays live)
29. **D29** Disconnect, reload or leaving (a: resume where it stopped)
30. **D30** The idle timeout (a: unchanged; resume covers it)

*Paytable and art (Q7–Q8)*
31. **D31** Where the FREE GAMES page goes (a: a second RULES page)
32. **D32** The scatter on PAYS (a: first column of page 1)
33. **D33** The game's id (a: `viking-raid`)

*Three more, from the product manager's handoff note*
34. **Confirm two readings of your words** (GDD §2.1 rows 12–13): "free games" take no bet and are
    played even if the balance cannot pay another spin; a "SCATTER" counts anywhere in the 15
    visible cells. If either is not what you meant, it becomes an open decision.
35. **The lobby entry for Viking Raid** (my open question 1, carried by the product manager):
    a: Viking Raid featured, Synth Run a placeholder tile · b: Synth Run stays featured, Viking Raid
    gets the placeholder tile, its hero drawn now and shown when you choose · c: a per-game tile
    picture (a new art convention and a lead-owned lobby change). Recommended: b for VR-3, with c or
    a later. (GDD Q8 §8.3 calls this "O1 in the handoff"; it is question 35 there.)
36. **Sound:** confirm Viking Raid has no sound for now (the brief does not mention it).

**How to sign.** Write your own line below, under **Sign-off**, with the date and your answers, for
example `GATE 1 SIGNED 2026-12-xx, Sarvagya: D1 a, D2 a, … D4 a (the wild is …), … 34 yes, 35 b,
36 yes`. Or send it back with your notes and I move it to **Rework**. The product manager's note
also proposes three lead-owned follow-ups for after sign-off (an ART-BRIEF section for Viking Raid,
a `docs/decisions.md` line recording your answers, and changes needed only if you pick D4 c, D30 b
or D31 b). Those are yours to make or refuse.

**What starts after sign-off.**
- **SR-1 can start any time.** It does not wait for gate 1. It needs only the mathematician's and
  backend's role files (P3 pair b), which are yours to write; when they exist, I move it to Ready.
- **VR-2 waits for three things:** gate 1 signed (this ticket), SR-1 Done, and the free-games state
  decision (where the games left and the running total live between spins), made with you at the
  maths/backend stage before any engine code. Your answers to D21 and D29 are inputs to it.
- **VR-3** waits for VR-2 at gate 2 and the frontend's role file (P3 pair c).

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
- **Then:** Lead Review (reached 2026-12-11). Done only after the owner's sign-off below; Rework if
  he sends it back.
- **Handoffs:**
  - [commission, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1.md)
  - [the GDD's handoff, product manager, 2026-12-11](../handoffs/2026-12-11-product-manager-VR-1.md)
  - [moved to Lead Review, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1-lead-review.md)
- **The GDD:** [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md) (§11: every decision on
  one page)
- **Sign-off:** — *(the owner writes this line)*

## In Progress

*(none)*

## Ready

*(none)*

## Backlog

### SR-1 · The RTP simulator, checked against Synth Run's real engine

- **Owner:** mathematician + backend
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** Synth Run's first measured RTP (P6: measured, not tuned), from a simulator in
  `tools/sim/` run against Synth Run's real engine.
- **Needs:** the mathematician's and backend's role files (P3 pair b, not written yet). It does
  **not** wait for gate 1: it moves to Ready as soon as those role files exist.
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
