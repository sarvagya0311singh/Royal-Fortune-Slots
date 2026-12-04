# The run of steps 64–66 — the close (2026-12-03, completed 2026-12-04)

**ALL THREE STEPS ARE BUILT.** Step 64 on the Mac (2026-12-03), which stopped at step 65 for want of
Docker; steps 65 and 66 on the owner's Windows PC (2026-12-04), from the handover
(`docs/handover-run-64-66.md`). **Nothing was pushed; `main` was not touched.** This file was
PARTIAL until 2026-12-04 and is now updated, not replaced.

| step | state | commit | record |
|---|---|---|---|
| **64** `wilds` in the slot definition | **DONE** (Mac) | `ef2e1c8` | `docs/steps/64-wilds-in-definition.md` |
| **65** the paytable's art | **DONE** (Windows PC) | `5f118dc` | `docs/steps/65-paytable-art.md` |
| **66** the PAYTABLE's content | **DONE** (Windows PC) | `5b5d8a9` | `docs/steps/66-paytable-content.md` |

**Start states, checked:** 2026-12-03 (Mac): `dev` = `origin/dev` = `c8f66b3`; 2026-12-04 (Windows):
on `dev`, clean; `dev` = `origin/dev` = `035bae0`; `main` = `origin/main` = `cf32591`, an ancestor of
`dev`. All true. Step numbers **62 and 63 were not touched** (reserved for debts 122 and 139).

**Why it stopped once (2026-12-03), kept for the record:** step 65 runs `chrome.py` in the python:3.11
container after an LF-clone control run; the Mac had no Docker. **Classified ENVIRONMENT.** The
Windows PC has Docker Desktop 29.9.3 and the asset container `rfs-assetgen:50` (python 3.11.18,
Pillow 12.2.0, NumPy 2.4.4), so the run resumed there.

---

## 1 · CHECKS

| check | 64 | 65 | 66 |
|---|---|---|---|
| `pnpm -r build` (typechecks) | pass | pass | pass |
| `pnpm lint` (chars, covers, eslint) | pass | pass | pass |
| `pnpm test` — contracts, math-engine, platform, client, slot service | 7, 58, 10, 7, 8 | 7, 58, 10, 7, 8 | 7, 58, 10, **13**, 8 |
| `pnpm math:validate` | pass | pass | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same | same | same |
| no `w/mixed` · no secret | yes | yes | yes |

The client's 13 is step 66's six new tests (its proofs). **Failures met in the run:** step 65's stop
on the Mac (ENVIRONMENT, above). On the Windows PC nothing failed that was not a mutation meant to
fail. Two slips of my own were caught before any commit and are not product defects: a `w/mixed`
line ending from appending LF lines to the CRLF `docs/decisions.md` (re-rendered from the index), and,
in step 66, the same re-render run before staging, which discarded the lines just appended (written
again, then staged first). The proofs' servers "failing" on exit were stopped by me.

## 2 · DECIDED WITHOUT THE OWNER — every item, one table

Each step's document has the reasoning.

| # | step | decision | to reverse |
|---|---|---|---|
| D64-1 | 64 | `wilds` is required in the type; its note says an older slot service omits it | make it optional |
| D64-2 | 64 | The platform forwards an absent `wilds` as absent, never `[]` | — |
| D64-3 | 64 | The platform's `test` builds first and tests the BUILT `proxySlotConfig` | a pure function in its own file |
| D64-4 | 64 | No client change in step 64; "no wild section, logs once" moved to step 66 | — |
| D65-1 | 65 | The thumbs are anchored top-left (the symbols are centred): the DOM paytable places them by their corner | `manifest.py` |
| D65-2 | 65 | The payline cells' source line says "added to chrome.py in kit 3's style by step 65, 2026-12-04", not kit 3's "supplied by the owner 2026-12-03" (false for them); the licence is kit 3's | use kit 3's words |
| D65-3 | 65 | `manifest.py` re-run alone after D65-2 (two strings, no size) | — |
| D65-4 | 65 | Thumbs: the @2x art scaled to 240, halved to 120 by `write_atlas`, as every sheet | derive @1x from 360 directly |
| D65-5 | 65 | The cells have no sheen; the lit cell's glow 0.55 × `glow_out(d, 1.2 px)` | `payline_cells()` |
| D66-1 | 66 | What the page shows is worked out in `ui/paytablePages.ts` (no DOM), tested in Node | — |
| D66-2 | 66 | Sort by the pay at a row's highest count; a group = NEIGHBOURS with identical rows | group across the list |
| D66-3 | 66 | A group larger than a page is cut into full pages; its remainder starts the next page | a fresh page after it |
| D66-4 | 66 | PAYS columns 128 wide at every count, centred in floor(680 / n) slots | a width per count |
| D66-5 | 66 | At most three rows per symbol, highest count first | more rows |
| D66-6 | 66 | RULES shows the FIRST wild only | a section per wild |
| D66-7 | 66 | `wilds` not a list = absent; `[]` = no wild, nothing logged | — |
| D66-8 | 66 | "Logs once" = `log.warn` (every build), once per page load | — |
| D66-9 | 66 | Wordings R3 does not give: "appears on no reel", "appears only on reel N" | — |
| D66-10 | 66 | The wild's title is its id as sent (`WILD`) | a name field in the config |
| D66-11 | 66 | Thumbs from the game's pack handed over at open; cells from the shell's | — |
| D66-12 | 66 | `createLine` gains right alignment — **REVERSED** by the owner's correction (step 66 §6) | — |
| D66-13 | 66 | Type sizes CHOSEN (18; line numbers 15; the title 26), not measured | `paytableContent.type` |
| — | 66 | `ui.panel.inset`'s manifest note rewritten ("empty until its content step" was false); `manifest.py` alone, one line | — |

## 3 · DEBTS

**None added, none closed.** Debts **122** (a redeploy needs a tap; step 62) and **139** (nginx sends
no `Cache-Control`, so sheets may be cached across a release; step 63) are **STILL OPEN**, their step
numbers reserved. Debt 139 matters to this release: it adds a sheet (`symbols-thumb`), repacks `kit3`
and changes both manifests, all unversioned; a returning browser could hold an old `kit3.png` against
the new `kit3.json` for a while (debt 139's own description). Not fixed here.

## 4 · WHAT TO RUN AND TRY TO BREAK — in this order

PowerShell, from the repository root. First:

```powershell
pnpm -r build
```
```powershell
pnpm test
```
Five packages pass: 7, 58, 10, 13, 8. Then start three windows: `pnpm slot`, `pnpm platform`,
`pnpm dev`, and open http://localhost:5173/ and enter Synth Run.

| # | step | try this | what should happen |
|---|---|---|---|
| 1 | 64 | `curl.exe -s http://localhost:4100/slot/synth-run/config` and look for `wilds` | `"wilds":["WILD"]` |
| 2 | 65 | open `games\synth-run\assets\v1\symbols-thumb@2x.png` and `tools\assetgen\replace\ui.payline.cell.on.png` | ten small symbols, the wild among them; a tiny magenta → cyan cell |
| 3 | 66 | press `i` | PAYS, "WINS AT YOUR TOTAL BET OF 20,000", PIC1–PIC4, PAGE 1 / 2, left arrow grey |
| 4 | 66 | **open the paytable at two different bets:** close it, press `−` twice (1,000), press `i` | the caption says 1,000 and every value is twenty times smaller (PIC1 × 5: 1,000,000 → 50,000) |
| 4b | 66 | **the owner's correction** (step 66 §6): look at a column, then at the X | each value starts right after its "5", "4", "3", all at one x; the X is as far from the plate's top edge as from its right edge |
| 5 | 66 | the right arrow | A, K, Q, 10, 9; PAGE 2 / 2; the right arrow grey |
| 6 | 66 | **page through LINES**: press LINES, then the right arrow | 1–25 then 26–50; switching tab went back to page 1 |
| 7 | 66 | **compare three lines with the reels after a win**: spin until a win, note which cells the win frames mark on each reel, then open LINES | for each winning line you find a diagram whose lit cells run through those cells, reel by reel (a 3-of-a-kind marks reels 1–3 only; the diagram shows the whole line) |
| 8 | 66 | **read RULES** | the wild, "WILD replaces every paying symbol.", "WILD pays nothing on its own.", "WILD appears only on reels 2, 3, 4 and 5.", PAGE 1 / 1 |
| 9 | 66 | **change one multiplier:** in `games\synth-run\math\paytable.json` set PIC2's `"4": 12` to `13`; stop and restart `pnpm slot`; reload; `i` at bet 1,000 | PIC2's 4 row shows 13,000, PIC3 and PIC4 still 12,000. **Restore it** (`git checkout -- games/synth-run/math/paytable.json`) and restart `pnpm slot` |
| 10 | 58 / 66 | **try `i` mid-spin**: SPIN, then `i` while the reels run | `i` is grey and nothing opens |
| 11 | 66 | **break it:** in `client\src\core\layout.ts` change the RULES `name: { x: 184` to `x: 150` | the page refuses to load: "'paytable RULES' group's 'thumb' and 'name' overlap". Undo it |
| 12 | 66 | **break it:** set `PAYS_PER_PAGE = 4` in `client\src\ui\paytablePages.ts`, run `pnpm --filter @rfs/client test` | three tests fail. Undo it |
| 13 | 65 | **break it:** move `tools\assetgen\replace\ui.payline.cell.on.png` out, run `docker run --rm -v "${PWD}:/repo" -w /repo rfs-assetgen:50 python tools/assetgen/pack.py`, reload LINES | the lit cells are the flat cyan placeholder. Put the file back and re-run the same command |
| 14 | 64 | `pnpm golden` | both hashes `same` |

## 5 · THE RELEASE ORDER — exactly this

> **Superseded on 2026-12-04 by "THE NEXT RELEASE" at the end of this file**: runs 59–63 and 64–66 ship
> together. The order below is unchanged (the Lambda first), but step 62 removes the "one tap" and adds
> two live proofs. Kept as written.

**(1) The Lambda FIRST**, with the PowerShell in `docs/steps/64-wilds-in-definition.md` §6, **in a
window WITHOUT the invoker file loaded** (the `aws` CLI as `rfs-admin`). Its last command must show
`Status: Successful`.

**(2) Check the live game still plays:** open https://client-production-d98bf824.up.railway.app/,
enter Synth Run and spin. That is the NEW Lambda under the OLD platform and client (step 64 §2's
case A), and it must play exactly as before.

**(3) Then push `dev`, and move `main`:**

```powershell
git push origin dev
```
```powershell
git checkout main
```
```powershell
git merge --ff-only dev
```
```powershell
git push origin main
```

That redeploys the platform (step 64 changed `services/platform`) and the client (steps 65 and 66).
**Until debt 122 is done, every open game needs one tap** after the platform redeploys. Both mixes of
old and new were proved safe (step 64 §2), and step 66 proved the new client against an old slot
service: RULES then shows no wild section.

**Nothing was deployed by this run.** No Railway setting changes.

**Never open `C:\Users\psarv\.rfs\aws-invoker.ps1`, and never print a secret.** This session did
neither.

**Left on this machine:** the image `rfs-assetgen:50` and the Postgres container `rfs50-pg`, as
before (neither used for writing here: storage was in memory); the LF clone and comparison scripts in
the session's scratch folder (outside the repository). The `main` worktree used for step 66's
no-`wilds` proof was removed. No server of this run is running; the owner's own servers on :4000 and
:5173 were left alone.

## THE NEXT RELEASE — runs 59–63 and 64–66 together (added 2026-12-04; the same text in both closes)

**The next release ships runs 59–63 and 64–66 together, in this order:**

1. **The Lambda FIRST** — `docs/steps/64-wilds-in-definition.md` §6, the PowerShell there, in a
   window **WITHOUT** the invoker file loaded. Its last command must show `Status: Successful`.
2. **Check the live game still plays:** open https://client-production-d98bf824.up.railway.app/,
   enter Synth Run, spin.
3. **Then push `dev` and move `main`** — Railway redeploys the platform and the client:

```powershell
git push origin dev
```
```powershell
git checkout main
```
```powershell
git merge --ff-only dev
```
```powershell
git push origin main
```

4. **The live proofs:**
   - **Debt 122** (step 62): first set `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = `15` on the platform
     service (`docs/steps/40-railway.md`); open the live game; **redeploy the platform from the
     Railway dashboard**; watch the win box say **RECONNECTING...** and play on **without a tap**,
     with the same balance.
   - **Debt 139** (step 63): the live headers —
     `curl.exe -s -D - -o NUL https://client-production-d98bf824.up.railway.app/assets/manifest.json`
     and the same for `/assets/v1/shell.png` — each shows `Cache-Control: no-cache`.

**Never open `C:\Users\psarv\.rfs\aws-invoker.ps1`; never print a secret.**
