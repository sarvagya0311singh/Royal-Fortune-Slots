# Run 102–104 — the close (2026-12-23)

**What this is:** the run in one page, and the state of the debts it touched. **Later:** the next run's close replaces its debts list.

| step | what |
|---|---|
| 102 | Q75: after a lost connection a free game says GAME NOT PLAYED. BL-1 back in Backlog |
| 103 | Viking Raid's launch prep, **nothing deployed**: `pnpm deploy games/<id>`, the runbook, `pnpm release:check <game>`, the gate-4 checklist (VR-5) |
| 104 | debts 117, 138 and 127 |

## The debts

| debt | state | why |
|---|---|---|
| **117** `verify.py` on Windows | **CLOSED** (step 104) | `git archive` rewrote text to CRLF; both sides are now read as Git stores them. Proved on Windows and in the container |
| **127** no test for the reels | **CLOSED** (step 104) | 13 tests run the real reels in Node, on both games' strips; 14 breaks caught |
| **138** `setCursor` on a removed canvas | **CLOSED** (step 104) | the cause was fixed at step 71; 40 visits without it, and the exact error when that fix is taken out |

Only these three were looked at. Every other debt stands as the earlier closes left it (`docs/run-59-62-close.md` and after).

## Waiting for the owner

- **VR-3**, gate 3: to be played. **VR-ART**: Viking Raid's own art. **VR-5**, the release, waits for both.
- **Know before the next release:** the platform cannot be rolled back past migration 009 (`docs/runbooks/viking-raid-launch.md` § 8).
