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
