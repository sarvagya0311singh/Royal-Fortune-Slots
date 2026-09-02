# Decisions

One line per decision, with its reason. Append only. When a decision is
reversed later, the old line stays and a new line records the reversal — the
history of *why* is the valuable part.

---

- **2026-09-01 · Step 00 · pnpm workspace, one repo.** One kernel, imported by path; drift becomes impossible rather than merely discouraged (ARCHITECTURE §3).
- **2026-09-01 · Step 00 · pnpm installed globally via `npm i -g pnpm`.** Owner's choice over corepack. Needs sudo here because the npm prefix is root-owned `/usr/local`.
- **2026-09-01 · Step 00 · Tier rule enforced with ESLint `no-restricted-imports`.** Owner's choice over a hand-rolled script; the industry-standard tool. Scoped to `client/src/core/**`, forbidding `@game/*` and `**/games/**`. pnpm blocks the same thing at resolution; the lint exists for the clearer message (ARCHITECTURE §4).
- **2026-09-01 · Step 00 · Two package scopes: `@rfs/*` for kernel/shared, `@game/*` for games.** So the tier rule can name "a game" as a glob (`@game/*`) without also catching kernel packages the kernel is allowed to import (e.g. `@rfs/contracts`).
- **2026-09-01 · Step 00 · One shared `tsconfig.base.json`, strict, extended by every package.** Strictness lives in one place so no package can quietly relax it. No project references yet — deferred until a real build graph needs them.
- **2026-09-01 · Step 00 · Placeholder packages export `{}` and build with `tsc`.** An honest empty build that actually runs, so `pnpm -r build` means something from day one rather than being wired up later.
- **2026-09-02 · Step 00 review · Tier lint widened from `client/src/core/**` to all shared code (`packages/*/src`, `services/*/src` too).** Corrects the 2026-09-01 scoping decision above (left intact as history): the original only guarded the kernel, so a `packages/*` or `services/*` file could import a game and lint stayed green. ARCHITECTURE §4 forbids that — dependencies point inward only, so Tier 2 and the services are equally barred from reaching into a game.
- **2026-09-02 · Step 00 review · Asset pack moved out of the `assets-pack/` wrapper into its final homes** (`client/public/assets`, `games/dragon-run/assets`, `tools/assetgen`, `docs/ART-BRIEF.md`, `docs/reference/`). It was generated before the repo existed; ARCHITECTURE §13's step 00 row now names these locations. Moved with `git mv` so history follows the files. Manifests untouched — how they are served is a step 11 decision.
- **2026-09-02 · Step 00 review · Decided data files moved to `games/dragon-run/math/` (`paylines.json`, `reelStrips.json`); reference PNGs to `docs/reference/`.** The two JSON files hold ARCHITECTURE Appendix A/B data and belong beside the four math files step 09 will add. No validator and no other math files created now — that is step 09.
- **2026-09-02 · Step 00 review · Pinned `packageManager: pnpm@11.25.0` in the root `package.json`.** Fixes the pnpm version for every future session, for CI, and for the phase-2 agents, so the build is reproducible rather than depending on whatever pnpm each machine happens to have.
- **2026-09-02 · Step 00 review · Corrected `docs/steps/00-monorepo-skeleton.md`** where it claimed the lint guards "only the kernel" and stated the old core-only scope. The true reason a game import is not linted is that a game is the one tier allowed to import inward — not that only the kernel is restricted.
- **2026-09-02 · Step 00 review · Assetgen generator made path-portable; `tools/assetgen/preview/` gitignored.** `kit.py` now derives every path (`REPO`, `SHELL_DIR`, `GAME_DIR`, `MATH_DIR`, `DOCS_REF`, `PREVIEW`) from the script's own location — no hardcoded paths, no staging folder; the scripts write straight into the repo. Reproducibility check (regenerate → `git status` clean) **not run this session**: system Python 3.9.6 lacks Pillow and NumPy and, per instruction, nothing was installed. Byte-for-byte reproducibility remains to be confirmed on a machine with those deps.
