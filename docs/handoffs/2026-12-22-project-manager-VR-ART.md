# Handoff — VR-ART · project-manager · 2026-12-22

**Ticket:** VR-ART · Viking Raid's own art (opened by this session)
**Agent:** project-manager
**Ready for:** nothing yet. VR-ART is in **Backlog, waiting for the owner**. VR-3 is in **Ready**,
waiting for steps 93–95.

## What was done

Step 92, one call from the lead session.

- **VR-ART opened** in Backlog, owner lead, with the owner's ruling of 2026-12-22 as the lead session
  passed it on. It blocks only Viking Raid's release. Its art list and every size come from the GDD,
  §8.1 to §8.3; none is invented.
- **VR-3 moved from Backlog to Ready**, waiting for steps 93, 94 and 95. Its need "VR-2 signed off at
  gate 2" is marked met (2026-12-21). It starts on Synth Run's stand-in art.
- **The plan order** has one dated line saying where A, B, C and D stand. The older text is kept.
- **The id form `VR-ART`** is in the "Ticket ids" line.
- **One contradiction found, and asked as Q58.** The instruction says D44 (the horns behind or over the
  shield) waits for the art and asks for both scatter versions. The owner answered D44 on 2026-12-14:
  Q8 b, **over** the shield (`docs/board/QUESTIONS.md`; `docs/decisions.md`, step 82). The ticket lists
  both versions, as instructed, and states the recorded answer beside them.
- **Not done, on purpose:** I decided nothing about the art, picked no scatter version, and did not
  choose which Synth Run picture stands in for which symbol. No sign-off line was written.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `docs/board/BOARD.md` | changed | **What:** the `VR-ART` id form, the dated plan-order line, VR-3 moved to Ready with its new status, and the ticket VR-ART in Backlog. **Why:** the owner's ruling of 2026-12-22 and the lead session's instruction. **What would have broken otherwise:** nothing would record that the art is missing and blocks the release, so stand-in art could ship; and VR-3 would still read as blocked by gate 2, which passed on 2026-12-21. |
| `docs/board/QUESTIONS.md` | changed | **What:** one new row, Q58, Open. **Why:** the instruction and the owner's recorded answer disagree, and only he can settle it. **What would have broken otherwise:** a settled answer would have been reopened, or an instruction dropped, without him knowing. |
| `docs/handoffs/2026-12-22-project-manager-VR-ART.md` | new | **What it is:** this note. **Today:** the record of step 92's board session. **Later:** linked from VR-ART and VR-3. **Why its own file:** every session ends with a note (T5). |

## The gate

`pnpm gate project-manager`, run after the board edits and before this note was written:

```
team-gate · agent project-manager · base HEAD · 2 changed path(s)
  ok    docs/board/BOARD.md
  ok    docs/board/QUESTIONS.md
team-gate · PASS
```

The lead session's per-agent snapshot check is the lead's to record on VR-ART.

## Open questions for the owner

1. **Q58 (new, in QUESTIONS.md).** Does your answer of 2026-12-14 to D44, the horns **over** the shield,
   still stand?
   - a: yes; one scatter picture, the horns over the shield;
   - b: no, D44 is open again; both versions are drawn and you choose with the pictures in front of you.
   - **Recommendation: a.** It is your recorded answer, and nothing on record reverses it. It blocks
     nothing until the art is made.

The next free id is **Q59**.

## What the next agent needs

- **The lead session:**
  - record this call's snapshot check on VR-ART;
  - ask the owner Q58 at the end of the run;
  - **the art-director prompt:** I searched the repository for "art-director" and "art director" and
    found no match. If it is kept elsewhere, the ticket should say where, so it can be found when the
    owner asks;
  - **the stand-in mapping:** GDD §8.0 gives it to VR-3. If step 95 puts stand-in art in
    `games/viking-raid/assets`, say in its record whether that mapping is temporary.
- **The product manager, when next called:** the GDD still lists D44, D48 and D49 as open. The owner
  answered all three on 2026-12-14 (Q8, Q16, Q17). Wait for Q58 before writing D44 in.
- **The frontend, for VR-3:** not to be called before steps 93–95 are done.

## Proposed changes to lead-owned files

None.
