# Step 00 — Monorepo skeleton

**Goal (ARCHITECTURE §13):** git, pnpm workspaces, TS config, the tier lint rule,
`docs/decisions.md`. **No app yet.**
**Done when:** `pnpm -r build` passes, **and** a deliberate import of a game from any shared code
(the kernel, a `packages/*`, or a `services/*`) *fails* the lint.

Both were verified before this doc was written.

---

## What was built

The empty shape of the whole repository, plus the one rule that keeps its
dependencies pointing the right way. Nothing runs — that is deliberate. Every
package exports `{}` and does nothing except build.

### New files — one line each

**Root**
- `.gitignore` — ignores `node_modules/`, `dist/`, `*.tsbuildinfo`, `.DS_Store`.
- `pnpm-workspace.yaml` — declares which folders are packages (`client`, `packages/*`, `services/*`, `games/*`). This list *is* the workspace.
- `package.json` — the root. Private, builds nothing itself; holds the dev tools (typescript, eslint) and two scripts: `build` (= `pnpm -r build`) and `lint` (= `eslint .`).
- `tsconfig.base.json` — the one strict TS config every package extends. Strictness lives here so no package can quietly relax it.
- `eslint.config.js` — **the point of this step.** The tier rule: shared code — `client/src/core`, `packages/*`, and `services/*` — may not import `@game/*` or anything under `games/`. Fails with a message that says *why*.

**Five placeholder packages** (each: `package.json` + `tsconfig.json` + `src/index.ts` that `export {}`)
- `packages/contracts` → `@rfs/contracts` — Tier 1, shared types/schemas. Empty until ~step 09.
- `packages/math-engine` → `@rfs/math-engine` — pure spin maths. Empty until step 10.
- `services/platform` → `@rfs/platform` — the stateful service (session, wallet, rounds). Empty until step 04.
- `client` → `@rfs/client` — the web app. Its `src/core/` is the **kernel** the lint rule guards. Empty until step 01.
- `games/dragon-run` → `@game/dragon-run` — the first slot, one vertical slice. Empty until step 09+.

**Docs**
- `docs/decisions.md` — decision log, started with the six choices this step made.
- `docs/steps/00-monorepo-skeleton.md` — this file.

**Generated (commit it):** `pnpm-lock.yaml`.

### Changes to existing files
None. The repo had no code before this step.

### Decisions worth knowing (full list in `docs/decisions.md`)
- **Two scopes on purpose:** `@rfs/*` = kernel/shared, `@game/*` = games. That lets the lint say "a game" as one glob (`@game/*`) while still letting the kernel import `@rfs/contracts` inward.
- **Lint covers all shared code (`client/src/core`, `packages/*`, `services/*`) but never `games/`**, so it can never fire on a game legitimately importing inward. pnpm already blocks the bad import at resolution; the lint exists for the clearer message.

---

## Set up pnpm (one-time, needs your password)

pnpm isn't installed and your npm prefix (`/usr/local`) is root-owned, so the
global install needs sudo. Run:

```bash
sudo npm i -g pnpm
```

(Everything below assumes `pnpm` is then on your PATH. The build was verified
here with `npx pnpm`, which needs no install — but you'll want it permanently.)

Then, once, from the repo root:

```bash
pnpm install
```

---

## What to run, and what to try breaking

**1. The build must pass.**

```bash
pnpm -r build
```

Expect all five packages to say `Done`.

**2. Break the tier rule on purpose — this is the real test of the step.**

Add a forbidden import to the kernel:

```bash
printf "import '@game/dragon-run';\nexport {};\n" > client/src/core/break_me.ts
pnpm lint
```

Expect a **red error** naming `no-restricted-imports` and the message about a
Tier violation, and a non-zero exit. Now delete it and confirm lint goes green:

```bash
rm client/src/core/break_me.ts
pnpm lint
```

**Other things worth trying to break:**
- Put `import '@game/dragon-run';` in `packages/math-engine/src/` (or `services/platform/src/`) and run `pnpm lint`. It **fails** — all shared code (Tier 1 & 2) and the services are equally forbidden from reaching into a game. (Before the step 00 review this passed only in the kernel; a game import from a package or a service slipped through. That was the bug the review fixed.)
- Move a game import into `games/dragon-run/src/index.ts` instead (a game importing a game, or later importing shared code). Lint stays green — a game is the one tier *allowed* to import inward, so `games/` is the only place the rule does not apply. It is shared code that must not reach outward, not games that must not reach in.
- Put `import '@rfs/contracts';` in `client/src/core/index.ts`. Lint stays green — shared code is *allowed* to import inward. This proves the rule is a directional boundary, not a blanket ban.
- Delete `packages/math-engine` from `pnpm-workspace.yaml` and run `pnpm install` — watch the workspace stop knowing about it.

---

## Not done here (and deliberately so)
No Vite, no Pixi, no app code, no project references, no CI. Step 01 boots the
client. We do not start it now.
