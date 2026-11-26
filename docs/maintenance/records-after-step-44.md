# Maintenance pass after step 44 — the project's records, up to date (2026-11-26)

**Unit 5 of the run of steps 41–44**, last so that CLAUDE.md's footer is true. **No code changes.**
Committed on `dev` as "Maintenance: …"; not pushed.

## 1 · WHAT WAS DONE

| # | the brief | done | notes |
|---|---|---|---|
| 1 | **CLAUDE.md** — the phase list, "first slot Dragon Run" → Synth Run, a short "Branches" section, the footer (debt 25); every other sentence word for word | the phase list rewritten (part 1, steps 00–24, and part 2, 25–32, COMPLETE; phase 1 continued with deployment 34–40, the reskin 37–39 and fixes 41–44; Synth Run's Lambda brought into phase 1 by the owner's ruling of 2026-11-22; phase 2 NOT begun, only on his word); `## Branches` added after it; the footer now names step 44, the live URL and that the next item is the owner's | **"first slot Dragon Run" was already "Synth Run"** (step 37 renamed it), so that line needed no change. The footer said "Current step: 09 — The math data." (debt 25: stale since step 10). Every rule and every other sentence is unchanged (the diff touches only the three places). |
| 2 | **AGENTS.md** → a short pointer | replaced by the brief's one sentence | **Measured first: AGENTS.md was byte-for-byte the same as CLAUDE.md at HEAD** (an empty diff, CR ignored) — it had not drifted yet. It would have drifted with item 1's edit, which is the case for a pointer. |
| 3 | **The dragon art pass's record** | `docs/maintenance/dragon-art-pass.md` (HISTORY, "superseded by step 38"); three `decisions.md` lines dated today, saying they were recorded after the fact; ARCHITECTURE §14's row-33 note | Everything in it comes from commit `9e074d1` itself. **The "yuanbao ingot" the brief names has no trace in the commit** (`ingot`, `yuanbao`, `sycee`, `元宝` searched) — said so in the record rather than invented. The front-facing head is documented by `head.py`'s own docstring. |
| 4 | `git rm -r "Claude outputs"` | the five previews removed from the tree | git history keeps them (`9e074d1`); step 38 had left them for the owner |
| 5 | `pnpm chars` and lint; `git grep -n -i dragon` outside the history docs shows nothing new | chars (234 files) and lint EXIT 0; the dragon grep below | |

### The dragon grep (outside `docs/steps`, `docs/maintenance`, `docs/decisions.md`, the phase closes, `docs/reference`)

```
                                   HEAD (before)   after
ARCHITECTURE.md                          8           10     ← +2: the row-33 note item 3 asked for
ERRATA-design-brief.md                   4            4
docs/ART-BRIEF.md                        2            2
games/synth-run/math/paylines.json       1            1     (a history file's name; editing it moves the maths hash — step 38)
games/synth-run/service/test/golden.json 1            1     (step 37's re-record note)
tools/assetgen/README.md                 2            2
tools/assetgen/manifest.py               1            1
```

Nothing new beyond the note this pass was asked to write; the `Claude outputs/dragon-run-symbols.png`
path is gone with the folder.

## 2 · DECIDED WITHOUT THE OWNER

| # | decision | reasoning | to reverse |
|---|---|---|---|
| DM-1 | **No §14 row for this pass** | the row-33 note this pass writes says a maintenance pass is not a step; giving this one a numbered row would contradict it in the same commit | add a row |
| DM-2 | **The `## Branches` section sits after the phase list**, before "The point of the project" | it is about where work happens, like the phases; the six rules stay together and untouched | move it |
| DM-3 | **AGENTS.md holds the brief's sentence and nothing else** (no heading) | the brief gave the exact text | — |
| DM-4 | **The art-pass record states what the commit shows and marks what it does not** (the ingot; how the control run compared) | written after the fact; a record that fills gaps from memory is worse than one that names them | — |

## 3 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/maintenance/dragon-art-pass.md` | HISTORY: the never-recorded Dragon Run art pass (`9e074d1`) — its tooling, the Noto subset, `replace/`, the control image, what was abandoned — marked superseded by step 38. Exists so the gap in the record (and in §14) has an explanation. |
| `docs/maintenance/records-after-step-44.md` | This document. |

### Changed or removed

| file | what changed | why |
|---|---|---|
| `CLAUDE.md` | the phase list; `## Branches`; the footer | it said phase 1 part 1 was "where we are now" and the current step was 09 |
| `AGENTS.md` | → a one-line pointer to CLAUDE.md | two copies drift |
| `ARCHITECTURE.md` | the row-33 note (step 34's note kept) | §14's gap now has its reason |
| `docs/decisions.md` | three after-the-fact lines for the art pass; this pass's lines | rule 4 |
| `Claude outputs/` (5 PNGs) | removed | previews of replaced art; history keeps them |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

| try this | what should happen |
|---|---|
| open `CLAUDE.md` | the phases say part 1 and part 2 COMPLETE, phase 2 not begun; a Branches section; the footer names step 44 and the live game |
| `git show 9e074d1 --stat` | the art pass's 27 files, as the new record lists them |
| `git log --oneline -- "Claude outputs"` | the folder's history is still there |
