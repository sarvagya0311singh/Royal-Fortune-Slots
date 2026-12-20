# Handoff — VR-2 · project-manager · 2026-12-20

**Ticket:** VR-2 · Viking Raid's maths (and PL-1 · The game-state storage (ARCHITECTURE §19), opened in
the same call)
**Agent:** project-manager
**Ready for:** still In Progress, both tickets. VR-2 waits for the mathematician (step 88) and then
the backend's feasibility review. PL-1 waits for the lead (steps 89–90). Neither has been worked yet.

## What was done

Step 87 (housekeeping) of the owner's run 87–90, one call from the lead session. Before this call the
lead session had signed off SR-1, SR-2 and SR-3 and moved them to Done (step 78's exception). I left
that alone.

- **VR-2 moved from Backlog to In Progress.** Owner: the mathematician. The backend reviews
  feasibility only, with no service code. Its three blockers are struck through and kept, each with
  how it was met: SR-1 Done on 2026-12-20; the state design is ARCHITECTURE §19 as revised in step 78
  (step 77's §19.S is superseded); VR-1 Done on 2026-12-12. The ticket records that it was
  **commissioned in step 88 of run 87–90, by the lead session**. It also links what is already
  decided for it: §19.9 row 5, A77-4, A77-5, Q20 and the GDD. These are links only, with no new scope.
- **PL-1 opened in In Progress.** Owner: the lead. It delivers the build of §19 as the lead session
  gave it: step 89 is the server side (migration 009, the contract, `slot.state`, the spin's paid/free
  enforcement) and step 90 is the client side (the slot cover waits for `slot.state`). The rest of
  §19.9 is listed as "not named in this ticket". I did not place it anywhere.
- **A new id prefix, `PL-<n>`, for platform work** (work that serves every game and names none). The
  board's "Ticket ids" line says so, dated. None of VR, SR or BL fitted: the storage is not one
  game's work and not the bet ladder.
- **The owner's plan order is recorded** at the top of the board, under the letters he used. First A
  (VR-2) and B (PL-1) side by side, then D, then C, then E (BL-1) and F. D (Viking Raid's art
  prompts), C (the frontend agent and the game-client hook) and F (the phase-1 extras) are marked
  *planned, no ticket yet*. I gave none of them an owner or a scope.
- **BL-1 gets one dated line.** It used to say the owner had not scheduled it; it now says the plan
  places it as E. Nothing else on BL-1 changed.
- **Not done, on purpose:** I opened no ticket for D, C or F, because their scope is not mine to
  write. I did not touch SR-1, SR-2, SR-3 or VR-1 (the lead's sign-offs stand as written). VR-3 is
  unchanged. I left the stale "Open" mentions on BL-1 (Q26–Q28) and SR-1/SR-2 (Q22, Q30, Q31) as
  they are: the lead did not ask, and they were flagged before (my SR-2 and SR-3 notes).

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What changed:** (1) the "Ticket ids" line gains `PL-<n>`, dated 2026-12-20, step 87. (2) A new paragraph under it, "The owner's plan order", lists A–F in his order and marks D, C and F as planned without tickets. (3) In Progress: VR-2 moved there from Backlog, with its owner and reviewer, status, the commission line, its blockers struck through and marked met, the links to what is already decided, the gate-result placeholder and this note. (4) In Progress: PL-1 is new. It has its owner, gate (none of the four), what it delivers in steps 89 and 90, its status, what it does not name, the answered questions that bear on it, its step records still to be written, and this note. (5) BL-1's status gains one dated line about its place as E. The lead's SR-1/SR-2/SR-3 sign-offs and their moves to Done are untouched. **Why:** the lead session's instruction for step 87. The board must show that VR-2 is startable and assigned, that the §19 build has a ticket, and the order the owner set. **What would have broken otherwise:** VR-2 would still read as blocked by SR-1 and by step 77's design, both of which are met. The lead's steps 89–90 would have no ticket. The order of the next work would exist only in the lead session's conversation. |
| `docs/handoffs/2026-12-20-project-manager-VR-2.md` | new | **What it is:** this note. **Today:** the record of this call: VR-2 set to In Progress, PL-1 opened, the plan recorded. **Later:** linked from VR-2 and PL-1 as their first handoff. **Why its own file:** every session ends with a note (T5). It is named for VR-2, the ticket the call mainly served. PL-1 links to it too, so a second note was not needed. |

`docs/board/QUESTIONS.md` is **not changed**: no new question (below).

## The gate

`pnpm gate project-manager`, run after the board edit and before this note was written:

```
team-gate · agent project-manager · base HEAD · 1 changed path(s)
  ok    docs/board/BOARD.md
team-gate · PASS
```

This time the tree held no other session's uncommitted work, so the gate PASSED outright. By step
78, **the lead session's per-agent snapshot check of this call is my gate result**. My files for that
check are `docs/board/BOARD.md` and `docs/handoffs/2026-12-20-project-manager-VR-2.md`, both
project-manager's.

## Open questions for the owner

None. I checked: every row in `docs/board/QUESTIONS.md` is Answered, and the last two notes I had not
yet read for questions (the backend's and the mathematician's SR-3 notes, 2026-12-15) were copied as
Q41–Q44 in my last session. The next free id stays **Q45**.

## What the next agent needs

- **The mathematician (step 88, VR-2).** The lead session commissions you. Read:
  - the GDD, `docs/gdd/viking-raid/GDD.md`, its §11 especially (every decision on one page);
  - `docs/phase-2/viking-raid-brief.md`;
  - ARCHITECTURE §19, especially §19.9 row 5 (your part: the scatter frequency, the awards 8 and 5,
    the strips, the pays, and the expected and worst-case feature length at gate 2);
  - in `docs/board/QUESTIONS.md`: A77-4, A77-5 and Q20 (your M2, as the owner answered it);
  - the 2026-12-13 ladder on VR-2's ticket (GDD D2 a). You write Viking Raid's `betLevels.json`.

  You can rely on two things: SR-1's simulator is signed off, and the band is 93 %–94 % (P5, Q29 a).
- **The backend (VR-2's review).** Read the mathematician's VR-2 note, its maths files, and §19.3,
  §19.4 and §19.9 row 6. Your review answers one thing: can the slot service you will build carry
  this maths? Write no service code (the owner's plan).
- **The lead (PL-1, steps 89–90).** One fact found while opening the ticket, put on PL-1 and not
  resolved by me: `docs/decisions.md` (2026-12-13) records the owner's Q4 and its addition as
  superseding §19.4–§19.6. That covers the `null` for "no state" (now a free-spins entry that is
  always present, `{}` when none) and the game's own events. The entry says "to be applied in a later
  lead step". ARCHITECTURE §19 still reads `null` and still routes the game's events (§19.4, checked
  2026-12-20). Step 89's contract will meet this.
- **The lead session:** record this call's snapshot check on VR-2, and on PL-1 if you want it there.
  No Open question needs printing for this call.

## Proposed changes to lead-owned files

None. (The Q4 point above is the lead's own recorded intention, not a proposal of mine.)
