# Step 70 — Hotfix: the GPU upload re-made every BitmapText, and SPIN blacked the game out

**§14 row 70.** A hotfix, reported by the owner on 2026-12-11: **production crashes when SPIN is
pressed.** One cause, one change: `uploadToGpu` (step 67, first called by step 69) handed Pixi's
prepare system the whole stage; it now hands it the preloaded sheets only.

**Branch:** `dev`, committed as "Step 70: Hotfix: the GPU upload broke every BitmapText". Released in the
same session, as the owner authorised (`docs/releases/2026-12-11.md`).

---

## 1 · WHAT WAS LIVE

The owner had fast-forwarded `main` to `8cd885d` by hand (2026-12-10 22:34 IST): steps 67, 68, 69 and
their close, plus the 2026-12-04 release record (`d594d40`).

| piece | deployed | vs `origin/main` (`8cd885d`) |
|---|---|---|
| Railway **client** | `7671a128`, commit `8cd885d`, built 2026-12-10 22:34 IST (status SLEEPING = idle) | **current** |
| Railway **platform** | `47ce4d8a`, commit `ad83409` (2026-12-04); the `8cd885d` deployment `42cb6219` was **SKIPPED** by the watch paths | **current in code**: nothing under `services/`, `packages/` or the build files changed between `ad83409` and `8cd885d` |
| AWS Lambda **rfs-synth-run** | LastModified 2026-12-04T04:53:22Z, CodeSha256 `S7h6bUfK…bQ4=`, Successful | **current**: nothing under `games/synth-run/service`, `games/synth-run/math` or `packages/` changed since that deploy (0 files) |

**No deployment was behind `main`.** (AWS checked as rfs-admin, with the key variables unset in the
shell; the invoker file was never opened.)

## 2 · THE SYMPTOM, REPRODUCED

Headless Chrome through the DevTools protocol (as steps 68–69), @2x, against the LIVE site:

```
lap 1: game shown · SPIN pressed
  +22 ms   TypeError: Cannot read properties of undefined (reading '_source')
             at e.break          (GCManagedHash-*.js)        ← Pixi's batcher
             at e.buildEnd       (RenderTargetSystem-*.js)
             at Pe._buildInstructions / _updateRenderGroups / render
  +1 s     slot.spin answered 200 (stops [9,20,10,12,15], balance 49,980,000)
  the canvas: BLACK from then on (the screenshot is the page's background colour)
lap 2 (home, then the game again): the same exception at the first SPIN
```

**What "crash" is:** a CLIENT JavaScript exception inside Pixi's renderer. It is thrown from the ticker,
so the renderer stops drawing for good and the game turns black; the round itself is fine — the
server settled it and the balance in the bar is right. The socket stayed open (no close frame).

The same on the local dev server (Pixi unminified): `_DefaultBatcher.break` reading
`element.texture._source` where `element.texture` is undefined.

**The server's side, read:** the platform's live log shows both rounds `OPEN` → `SETTLED`; the
Lambda's log for the last 3 hours shows its `REPORT` lines (3 – 62 ms) and **no** error, exception or
timeout.

## 3 · THE SUSPECTS

| suspect | verdict | evidence |
|---|---|---|
| (a) texture lifetime: the scene's teardown destroys a texture the loader keeps, and the blurred symbols hit it at SPIN | **REJECTED** | the crash happens on the FIRST entry, before any teardown; with the upload removed, four entries × two spins run clean |
| (b) a deployment behind `main` | **REJECTED** | §1: every piece current |
| (c) the server path (signing, a timeout, the spin route, the contract) | **REJECTED** | `slot.spin` answered 200 with a correct payload; both logs clean |
| (d) **the GPU upload of step 67/69** | **CONFIRMED** | dev server, one change at a time: no upload → no crash; the sheets only → no crash; **the scene's 8 BitmapTexts + the sheets → the crash**, at the first SPIN |

## 4 · THE CAUSE

`uploadToGpu(renderer, root)` called `renderer.prepare.upload([root, ...sheets])`. Given a container,
Pixi's prepare system walks it and "uploads" each BitmapText with
`PrepareUpload.uploadBitmapText` → `renderPipes.bitmapText.initGpuText(text)`
(`pixi.js` 8.20.1, `lib/prepare/PrepareUpload.mjs`, `lib/scene/text-bitmap/AbstractBitmapTextPipe.mjs`).
**`initGpuText` always builds a NEW proxy and overwrites `_gpuData[renderer.uid]`; it never checks
for one.** Step 69 calls the upload after the scene has been drawn beneath the cover, so every text
already HAD a proxy — and each was replaced, leaving the old one in the render group. The next time a
text changed and the render instructions were rebuilt — at SPIN, when the win box's message changes —
the batcher met an element with no texture, threw, and the ticker never drew again.

**PRODUCT DEFECT, mine** (step 67 wrote the call; step 69 made it run). **Why the run's proofs missed
it:** step 69's proofs entered the game, opened the paytable and its tabs, re-entered — and never
pressed SPIN.

## 5 · THE FIX

`client/src/ui/pixiAssets.ts`: `uploadToGpu(renderer)` uploads `[...made]` — the sheets made from
preloaded pictures (the blurred symbols and SPIN's other faces included) — and nothing else.
`client/src/game/GameScene.ts` calls it without the stage. Texts and graphics need no upload: the scene
is drawn every frame beneath the cover for at least 0.8 s, which puts them on the GPU the ordinary way.
L1 still holds for every PICTURE (the sheets are on the GPU before the reveal; the step-69 GPU figure,
8 sheets, is unchanged).

## 6 · THE PROOF

**A Node test was not possible:** the failure is inside Pixi's WebGL renderer, which needs a GPU
context, and `ui/pixiAssets.ts` reads `import.meta.env` (through `core/log.ts`), which Node's test runner
does not provide (debt 127's limit). **The reproducible proof is a browser run**, done on production
builds (`vite build` + `vite preview`, with `pnpm platform` and `pnpm slot`):

| build | first entry, SPIN | 3 re-entries, SPIN each | paytable after re-entry | autoplay | reload on the game's address, SPIN |
|---|---|---|---|---|---|
| **broken** (the stage uploaded again) | **`_source` exception, canvas black** (centre pixel 0,0,0) | — | — | — | — |
| **fixed** | spun, canvas drawing | spun ×3, canvas drawing | 12 pictures, 0 unpainted | **7 spins**, canvas drawing | spun |

12 spin replies, all 200; balances move by the bet and the wins. The dev server: 4 entries × 2 spins,
no exception.

**By hand (the owner):** open the game, press SPIN — the reels spin and stop; with DevTools' Console
open there is no "Cannot read properties of undefined (reading '_source')".

## 7 · ALSO FOUND, NOT THE CRASH

**`TypeError: Cannot read properties of null (reading 'style')` at Pixi's `EventSystem.setCursor`**,
once each time the player leaves the game with the top bar's home button: the press tears the renderer
down and Pixi's window-level `pointerup` arrives afterwards. **PRODUCT DEFECT, pre-existing**: the same
exception on `d594d40` (before steps 67–69). Harmless (the lobby appears and works); not this hotfix's
cause, so not changed here (debt).

## 8 · DECIDED WITHOUT THE OWNER

| # | decision | why |
|---|---|---|
| D70-1 | The fix uploads the sheets only, rather than skipping texts inside a container walk | the smallest change; texts and graphics are drawn beneath the cover anyway |
| D70-2 | A browser proof instead of a Node test | the failure lives in WebGL; written down exactly, run on broken and fixed builds |
| D70-3 | The `setCursor` exception left alone | pre-existing, harmless, not the reported crash |

## 9 · WHAT WOULD HAVE CAUGHT IT

A SPIN in every game-screen proof — the first thing a player does. The step-69 proof harness entered,
opened the paytable and left. From now on a game-screen proof ends with SPIN, a re-entry and SPIN, and
autoplay.

## 10 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, client 30, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no `AKIA` + 16 key characters | yes · 0 |

## WHAT CHANGED

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/pixiAssets.ts` | `uploadToGpu(renderer)` uploads the preloaded sheets only; the reason written beside it | every BitmapText's GPU proxy replaced; the game black at the first SPIN |
| `client/src/game/GameScene.ts` | calls it without the stage; the interface's comment | — |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 70 · the step's line | — |
| `docs/steps/70-hotfix-bitmaptext-upload.md` | this document (new) | — |
