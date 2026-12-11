# Step 71 — Leaving the game no longer throws (`setCursor` of null)

**§14 row 71.** The owner's request (2026-12-11), right after step 70: fix the console error step 70
found and left as a debt, and release it. One change, in `client/src/ui/topbar/TopBarPixiView.ts`.

**Branch:** `dev`, committed as "Step 71: leaving the game no longer throws"; released in the same
session (`docs/releases/2026-12-11.md`, §9).

---

## 1 · THE SYMPTOM

Every time the player left the game with the top bar's **home** button, the console logged:

```
TypeError: Cannot read properties of null (reading 'style')
    at EventSystem.setCursor
    at EventSystem._onPointerUp
```

Nothing went wrong on screen (the lobby appeared and worked). **PRODUCT DEFECT, pre-existing:** the same
on `d594d40`, before steps 67–69 (step 70 §7); the home button has been a Pixi button since step 08.

## 2 · THE CAUSE

Pixi's `EventSystem._onPointerUp` (`pixi.js` 8.20.1, `lib/events/EventSystem.mjs`) maps the native
pointerup into Pixi events — which fires the home button's `pointertap` — and then, on its NEXT line,
calls `this.setCursor(...)`. The tap's handler called `intents.home()` synchronously: the router
navigated to the lobby, `GameScreen.teardown` destroyed the scene, and `app.destroy` set the
EventSystem's `domElement` to null. Control then returned into `_onPointerUp`, and `setCursor` read
`this.domElement.style`. **The renderer was destroyed from inside its own event dispatch.**

## 3 · THE FIX

The Pixi home button hands its intent on in a **microtask** (`queueMicrotask(() => intents.home())`):
it runs as soon as Pixi's native pointerup listener returns — after `setCursor` — so the navigation is
not delayed and nothing else changes. Home is the only Pixi press that tears the scene down (the
profile, ☰ and `i` open popups; SPIN, turbo and the bet stepper stay in the game).

## 4 · THE PROOF

No Node test can hold Pixi's renderer (step 70 §6). The same browser run on two production builds
(`vite build` + `vite preview`, the platform and the slot service local): first entry and SPIN, three
leaves with home and re-entries with SPIN, the paytable, autoplay, a reload on the game's address.

| build | `setCursor` exceptions | other exceptions | spins |
|---|---:|---:|---|
| before (step 70, `0948d51`) | **3** (one per leave) | 0 | 12, all 200 |
| after (step 71) | **0** | 0 | 12, all 200; autoplay 7; the paytable 12 pictures, 0 unpainted |

**By hand:** DevTools' Console open, enter Synth Run, press home: no red line.

## 5 · DECIDED WITHOUT THE OWNER

| # | decision | why |
|---|---|---|
| D71-1 | Defer the home INTENT (a microtask), not the scene's destruction | the smallest change at the cause; `teardown` stays synchronous, as `router/Screen.ts` requires |
| D71-2 | A browser proof, before and after, instead of a Node test | the failure is inside Pixi's renderer |

## 6 · CHECKS

build, lint, math:validate pass; test **7, 58, 11, 30, 8**; golden spin `1f1cf5f8…b984` and maths
`d15b7f71…476f` **same**; no `w/mixed`; no secret.

## WHAT CHANGED

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/topbar/TopBarPixiView.ts` | home's press is handed on in a microtask, with the reason | the console error on every leave |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 71 · the step's line | — |
| `docs/steps/71-leave-without-error.md` | this document (new) | — |
