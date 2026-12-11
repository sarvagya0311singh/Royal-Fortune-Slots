# Handoff — VR-1 · project-manager · 2026-12-11

**Ticket:** VR-1 · Viking Raid's Game Design Document
**Agent:** project-manager
**Ready for:** the product manager. VR-1 is now **In Progress** and assigned to it. This note is
the commission: it tells the product manager exactly what to read and what to answer.

## What was done

- Moved VR-1 from **Ready** to **In Progress** on `docs/board/BOARD.md`, owner **product-manager**,
  on the owner's instruction, and wrote into the ticket what it must deliver.
- Wrote this note, the commission the product manager reads before it starts.
- This is the project manager's **first working session**. From now on only the project manager
  writes the board, except for the owner's sign-off line at Lead Review (T4, T6).
- **Not done, on purpose:** I did not run the product manager. Per T1, the owner calls each agent.
  I did not answer any of the brief's questions, did not decide anything about the game, and did
  not touch SR-1, VR-2 or VR-3.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | VR-1 moved from Ready to In Progress. Ready is now empty. The ticket now spells out its six delivery conditions (all eight brief questions answered, each under its own number; decided items quoted; 2–3 options plus one recommendation marked "owner decides at gate 1" wherever the owner has not decided; no maths number, each written "mathematician, gate 2"; the architect's question left open; no second mechanic). It also gives the exact call the owner types, links this note and says Lead Review follows the owner's run of `pnpm gate product-manager`. Without this change the board would still show VR-1 as unstarted, and the product manager's ticket would not say exactly what gate 1 will be judged against. |
| `docs/handoffs/2026-12-11-project-manager-VR-1.md` | new | This note. **What it is:** the commission for VR-1. **Today:** it tells the product manager what to read and what to deliver, and tells the owner what happens next. **Later:** it stays as the record of what VR-1 was asked to do, so the owner can check the GDD against it at gate 1. **Why a separate file:** the board holds a ticket's state, a note holds its instructions (T5), and the product manager's role file tells it to read "the project manager's commission". |

## The gate

`pnpm gate project-manager` → **PASS**

```
team-gate · agent project-manager · base HEAD · 2 changed path(s)
  ok    docs/board/BOARD.md
  ok    docs/handoffs/2026-12-11-project-manager-VR-1.md
team-gate · PASS
```

## The commission: what the product manager must do

**Your one ticket:** VR-1. **Your one file:** `docs/gdd/viking-raid/GDD.md` (the folder does not
exist yet; you create it). **Then:** your own handoff note,
`docs/handoffs/<YYYY-MM-DD>-product-manager-VR-1.md`, from `docs/handoffs/TEMPLATE.md`.

### Read, in this order

1. `CLAUDE.md`. It outranks everything else.
2. `docs/board/BOARD.md`, ticket VR-1 (In Progress).
3. `docs/phase-2/viking-raid-brief.md`: the owner's brief **verbatim**, the eight questions, and
   the architect's open question (that one is not yours).
4. `docs/decisions.md`, the owner's rulings **P1–P9** and **T1–T8** (dated 2026-12-11, at the end
   of the file). For you, P5 (Viking Raid, RTP target 93 %–94 %) and P8 (one new mechanic only:
   free games triggered by a scatter) matter most.
5. `ARCHITECTURE.md`. It wins over any design brief. For the GDD: §6 the client, §7 session,
   connection and the round, §8 the maths, §10 the state machines, §11 presentation and timing,
   Appendix A the 50 paylines.
6. `ERRATA-design-brief.md`, every place the architecture overrides the design brief.
7. `slot-project-design-brief.md` (rev 2): §1 product shape (lobby, game screen, bars, win box),
   §2 symbols, §3 layout, §4 the spin model, §5 money, §6 paylines and scoring.
8. `docs/ART-BRIEF.md`: the five rules, "The complete list" (every asset's exact size). Question 8
   is sized from here.
9. For reference only, read-only: Synth Run as it is live, `games/synth-run/` and `client/src/`.

### Answer — all eight, each under its own heading and number

1. Grid and paylines · 2. Symbols, pay tiers, the wild · 3. The scatter · 4. Free games ·
5. What the player sees · 6. Autoplay, turbo and disconnect during free games ·
7. The paytable pages · 8. The art list for the artist route.

### How to answer

- **Decided by the owner:** write it down as decided and quote his words (the brief, or P1–P9).
- **Not decided:** give **2–3 options**, each with what it costs and what it gives, and **one
  recommendation**, marked "**owner decides at gate 1**". Never pick silently.
- **Numbers are not yours.** No pays, RTP, reel strips, symbol weights, hit frequency or
  volatility figures. Write "**mathematician, gate 2**" wherever one is needed. Quote the RTP target
  (93 %–94 %), never compute or adjust it.
- **Not yours:** where free-games state lives (the architect's question, decided with the owner at
  the maths/backend stage). For question 6 you may say what the **player must see** on a
  disconnect, but not where the state is kept.
- **One mechanic:** free games by scatter. Add no other feature (P8).
- **Anything you find missing** from the eight questions goes into your note's "Open questions for
  the owner". Do not add it to the GDD as decided.

### When you finish

- List every file you changed. Each must be under `docs/gdd/` or be your own handoff note.
- Your gate line reads: "not run (no shell): the owner runs `pnpm gate product-manager`".
- Say in your note that it is ready for Lead Review. **Do not move the ticket.** I move it.
- Stop.

## Open questions for the owner

1. **The lobby entry for Viking Raid.** The brief's eight questions cover the game screen, but
   none asks how Viking Raid appears in the lobby next to Synth Run (design brief §1.2). Question 8
   names a "hero", which may or may not be the lobby tile. Is the lobby entry part of VR-1's GDD, or
   left for later? I have told the product manager to raise anything it finds missing as an open
   question, not to add it on its own. The answer is yours.

## What the next agent needs

- **Next:** the **product-manager**, on VR-1. The owner calls it with:
  `@agent-product-manager Do VR-1 on the board: Viking Raid's GDD. One ticket, then your handoff note.`
- It must read the section above, "The commission". It can rely on the board's VR-1 ticket and
  this note as its full instructions. It starts without the lead session's history (HOW-TO-RUN §6).
- **After it finishes:** the owner checks `git status` against its note, runs
  `pnpm gate product-manager`, and then calls me to move VR-1 to **Lead Review**.
- **Rework:** none. **Ready:** now empty. SR-1, VR-2 and VR-3 stay in Backlog. Their role files
  (P3 pairs b and c) are not written yet, and VR-2 also needs gate 1 signed off.

## Proposed changes to lead-owned files

None.
