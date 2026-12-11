# Step 74 — The team's ground rules, and the first two agents

**Phase 2's second step.** The owner's rulings T1–T8 (2026-12-11), built: an ownership map the
machine reads, a gate that fails an agent outside its paths, a lint check that every file has
exactly one owner, the board, the handoff template, the first two role files (project-manager,
product-manager) and how the owner runs them. **No game code, and no Viking Raid content:** the GDD
is VR-1's job, the next step.

**Branch:** `dev`, one commit, "Step 74: the team's ground rules". **Not pushed; `main` untouched.**
Start state true: on `dev`, clean; `dev` = `origin/dev` = `068c9a1`; `main` = `origin/main` =
`337d3f5`, an ancestor of `dev`.

---

## 1 · THE DOCUMENTATION (T1), read 2026-12-11

| page | what it settled |
|---|---|
| https://code.claude.com/docs/en/sub-agents | "Subagents are Markdown files with YAML frontmatter"; project ones live in `.claude/agents/`; "Only `name` and `description` are required"; `name` at most 256 characters, no `:`; `tools` "a comma-separated string such as `Read, Grep, Bash` or a YAML list. Inherits every tool … if omitted"; `disallowedTools` with a specifier "still removes the whole tool"; `model` is `sonnet`, `opus`, `haiku`, `fable`, a model ID or `inherit`, and "By default, a subagent you define runs on the same model as the conversation that starts it"; the model order (per-call parameter, `model` field, `CLAUDE_CODE_SUBAGENT_MODEL`, the main model); `color` is one of eight names; an unknown field is ignored silently; invocation by name ("there's no special syntax") or `@agent-<name>`; background by default, the subagent panel, `/tasks` → `Enter` for the transcript; `Esc` "to deny that one tool call without stopping the subagent"; a subagent "starts without your conversation history"; it inherits the main conversation's permission mode when it sets none; each "sends its own requests, which count toward the same usage limits"; a changed file is "detected within a few seconds … with no restart needed" |
| https://code.claude.com/docs/en/cli-reference | `--agent` runs a whole session AS an agent (not what T1 asks); `--agents` defines session-only agents in JSON; `claude agents` is the background-session view, not a subagent manager |

The sub-agents page is 114,155 characters. The part up to about character 79,890 was read word for
word. The rest (the forks' key table, "Resume subagents") was read only as a summary, and
`HOW-TO-RUN.md` says so where it relies on it (the `x` key).

## 2 · WHAT I FOUND, AND WHAT I ASKED (three answers from the owner)

| # | found | asked | his answer |
|---|---|---|---|
| A74-1 | T2's frontend check: **Synth Run has no game-specific client code.** `games/synth-run/src/index.ts` is `export {}`, and there is no `games/synth-run/client/`. Its screen is the shared, data-driven `client/src/game/` (GameScene, ReelView, WinPresentation …). That folder is outside the kernel (`client/src/core`), but every game runs through it. | what frontend owns | **`games/*/client/**` only**, a future folder. `client/src/game/**` stays the lead's. Nothing moved. |
| A74-2 | T2 gives `docs/handoffs/**` to the project manager; T5 has EVERY agent write its note there. As written, the product manager's own note would fail its gate. | how to resolve | **each agent owns its own notes**; the project manager owns `TEMPLATE.md` and its own |
| A74-3 | T7: no shell for the product manager unless the docs require one (they do not). Its checklist runs `pnpm gate`, which needs Bash, and `disallowedTools` cannot narrow Bash to one command. | which wins | **no shell; the owner runs its gate** at Lead Review |

Found as well, and fixed in the step: **`.gitignore` ignored all of `.claude/`** (step 03), so the
role files could never have been committed. And **`pnpm owners` is pnpm's own command** (`pnpm owner
ls`): the first run failed with `ERR_PNPM_OWNER_LS_PACKAGE_REQUIRED`, so the script is `pnpm ownership`.

## 3 · THE OWNERSHIP MAP — `docs/team/ownership.json`

**The patterns.** `*` matches anything inside one segment; `?` matches one character; a final `**`
matches every file below that folder. Everything else is literal. `[`, `{`, `\`, `.`/`..` and a lone
`**` are refused. **Nothing is owned by default:** a new top-level folder, tool or loose file is
UNOWNED until the lead lists it, and `pnpm lint` fails until then.

### The full table

| owner | patterns |
|---|---|
| **project-manager** | `docs/board/**` · `docs/handoffs/TEMPLATE.md` · `docs/handoffs/????-??-??-project-manager-*.md` |
| **product-manager** | `docs/gdd/**` · `docs/handoffs/????-??-??-product-manager-*.md` |
| **mathematician** | `games/*/math/**` · `tools/sim/**` · `docs/handoffs/????-??-??-mathematician-*.md` |
| **backend** | `games/*/service/**` · `docs/handoffs/????-??-??-backend-*.md` |
| **frontend** | `games/*/client/**` · `docs/handoffs/????-??-??-frontend-*.md` |
| **lead** (the owner) | root files: `.dockerignore` `.gitignore` `AGENTS.md` `ARCHITECTURE.md` `CLAUDE.md` `Dockerfile` `ERRATA-design-brief.md` `Notes` `compose.yaml` `eight-agents-v2.md` `eslint.config.js` `package.json` `pnpm-lock.yaml` `pnpm-workspace.yaml` `slot-project-design-brief.md` `tsconfig.base.json` · folders: `.claude/**` `.github/**` `client/**` `packages/**` `services/**` `deploy/**` `qa/**` · games: `games/*/assets/**` `games/*/src/**` `games/*/package.json` `games/*/tsconfig.json` · tools: `tools/assetgen/**` (with `replace/`) `tools/control-chars/**` `tools/drop-proxy/**` `tools/lambda-local/**` `tools/math-validate/**` `tools/overlay-cover/**` `tools/slot-deploy/**` `tools/team-gate/**` · docs: `docs/ART-BRIEF.md` `docs/decisions.md` `docs/logging-conventions.md` `docs/handover-run-*.md` `docs/run-*-close.md` `docs/phase-1-part-*-close.md` `docs/art/**` `docs/maintenance/**` `docs/phase-2/**` `docs/reference/**` `docs/releases/**` `docs/steps/**` `docs/team/**` |

### Every top-level folder, and who owns it

| folder | owner | files today |
|---|---|---|
| `.claude/` | lead (only `agents/` is tracked) | 2 |
| `client/` | lead: kernel `src/core`, shared game screen `src/game`, `ui`, `lobby`, `router`, tests, public assets | 135 |
| `docs/` | split: `board/` + `TEMPLATE.md` project-manager · `gdd/` product-manager (does not exist yet) · each agent its own notes · the rest lead | 155 |
| `games/` | split per game: `math/` mathematician · `service/` backend · `client/` frontend (none yet) · `assets/`, `src/`, `package.json`, `tsconfig.json` lead | 49 |
| `packages/` | lead | 17 |
| `services/` | lead | 38 |
| `tools/` | lead, tool by tool · `tools/sim/` mathematician (does not exist yet) | 183 |
| `qa/`, `deploy/`, `.github/` | lead (qa's and devops' future folders, P2) | 0 |
| loose root files (16) | lead | 16 |
| `.lambda/`, `node_modules/`, `dist/` | ignored by git, so no owner is needed | — |

`pnpm ownership` on the finished tree: **595 files, 6 owners, 60 patterns · every file has exactly
one owner, no two owners overlap.**

## 4 · THE GATE — `pnpm gate <agent> [<base>]`, and `pnpm ownership`

- **The paths it reads:** `git diff --name-only --no-renames <base>...HEAD`, plus `--cached` (staged),
  plus the working tree (unstaged), plus `git ls-files --others --exclude-standard` (untracked).
  `--no-renames` makes a move count as two paths, and both sides must be the agent's.
- **An agent** fails (exit 1) on every path it does not own, naming the path and its real owner
  ("owned by mathematician", "NO OWNER in the map", "MORE THAN ONE OWNER"). **`lead`** fails only on
  a path with no owner, or with two. A wrong agent name, a bad base or a missing map exits 2.
- **`<base>` defaults to `HEAD`** (D74-1): agents do not commit, so a session's work is exactly the
  working tree's changes. A lead commit not yet pushed then never fails an agent's gate, as it would
  with `origin/dev`.
- **An agent is judged by the map committed at `<base>`**, the lead by the working tree's (D74-2), so
  an agent cannot pass by editing the map (proof 5 below).
- **`pnpm ownership`**, first in `pnpm lint` after `covers` and before eslint: (1) every pair of
  patterns from two different owners is checked for ANY path they could both match, decided from
  the patterns alone, so an overlap is caught before a file lands in it; (2) every file git tracks
  or would track has exactly one owner.

## 5 · PROOFS

### `pnpm ownership` / `pnpm lint`: each fails, then passes (real repository, map restored after each)

| break | result |
|---|---|
| A · `viking-notes/idea.txt` added (an unowned folder) | `pnpm lint` exit 1: `UNOWNED   viking-notes/idea.txt` |
| B · backend given `games/**` (an overlapping prefix) | exit 1, 38 faults: `OVERLAP   games/*/math/** (mathematician)  ×  games/** (backend)`, the same against lead's four and frontend's, then each Synth Run file "owned by lead, backend" |
| C · product-manager given `docs/handoffs/*-VR-1.md` (an overlap with NO file in it yet) | exit 1, 4 faults: `OVERLAP   docs/handoffs/????-??-??-project-manager-*.md (project-manager)  ×  docs/handoffs/*-VR-1.md (product-manager)` and the same for mathematician, backend, frontend. Caught from the patterns alone. |
| D · product-manager given a lone `**` | exit 1: `pattern "**": a lone ** would own everything; list the folders` |
| restored | exit 0, 594 files (595 once this document existed) |

### `pnpm gate`: fails and passes (a throwaway clone of `dev` with this step's files committed, because an agent's gate needs the map committed at its base: D74-14)

| # | change | gate | result |
|---|---|---|---|
| 1 | `docs/gdd/viking-raid/GDD.md` + `docs/handoffs/2026-12-12-product-manager-VR-1.md` | product-manager | **PASS** |
| 2 | **a byte added to `games/synth-run/math/paytable.json`** + the note | product-manager | **FAIL** `games/synth-run/math/paytable.json — owned by mathematician` |
| 2b | the same | mathematician | **FAIL** on the product manager's note: `owned by product-manager` |
| 3 | `viking-notes/idea.txt` | product-manager · lead | **FAIL** · **FAIL**: `NO OWNER in the map` |
| 4 | `docs/handoffs/2026-12-12-project-manager-BOARD.md` | product-manager | **FAIL** `owned by project-manager` |
| 5 | the agent edits the map to give itself `games/**`, plus the math edit | product-manager | **FAIL** on both: `docs/team/ownership.json — owned by lead`, the math file `owned by mathematician`. The base's map judged it. |
| 5b | the same | lead | **FAIL** `games/synth-run/math/paytable.json — MORE THAN ONE OWNER (product-manager, mathematician)` |
| 6 | the math edit COMMITTED | product-manager `HEAD~1` · mathematician `HEAD~1` | **FAIL** · **PASS** |
| 7 | `git mv games/synth-run/math/symbols.json docs/gdd/` | product-manager | **FAIL** on the deleted side: `games/synth-run/math/symbols.json — owned by mathematician` |
| 8 | `pnpm gate nobody` · `… product-manager no-such-ref` · `pnpm gate` | — | exit 2 each, with the owner list or the usage |

In the real repository before the commit: `pnpm gate lead` **PASS** on this step's 14 changed paths.

### The role files parse as the docs describe

A scratch script (not committed: it would be a second checker for two files) parsed each file's
frontmatter with the `js-yaml` already in the store (eslint's dependency, so nothing was installed).
It checked the docs' rules: frontmatter between `---` markers, `name` and `description` present,
`name` ≤ 256 characters with no `:` and no leading `-`, every field a documented one (an unknown
field is ignored silently, which is how a typo gets lost), every tool a real tool name, `model` and
`color` in the documented sets.

- `project-manager.md`: tools `[Read, Glob, Grep, Edit, Write, Bash]`, model `inherit`, color `purple`: **OK**.
- `product-manager.md`: tools `[Read, Glob, Grep, Edit, Write]`, model `inherit`, color `blue`: **OK**.
- **Able to fail:** a file with `name: "bad:name"`, tool `Shell`, `model: gpt` and a misspelt `modle`
  gave five faults and exit 1. An unquoted `description: x: y: z` failed as YAML.
- **The real proof is Claude Code's own:** after loading, this session's Agent tool listed both
  types with the description and tools exactly as written ("project-manager … (Tools: Read, Glob,
  Grep, Edit, Write, Bash)"; "product-manager … (Tools: Read, Glob, Grep, Edit, Write)").

### The dry run: the project-manager subagent, once, read-only

**Found first:** the first call was refused: "Agent type 'project-manager' not found". The docs say a
new file is "detected within a few seconds". In this desktop session it was not, until the session
was interrupted and continued; after that both types were listed. There is no standalone `claude` CLI
on this PC to run a fresh session instead.

Called with: *"Read the board and report the next ticket and who owns it. This job is READ-ONLY:
change nothing, write no file, not even a handoff note."* Its answer, verbatim:

> The next ticket is **VR-1, Viking Raid's Game Design Document**. Its owner is the **product-manager** agent. This was a read-only session: I changed nothing and wrote no file, not even a handoff note.
>
> **Where the board stands** (`C:\Users\psarv\OneDrive\Documents\slot_game\Royal-Fortune-Slots\docs\board\BOARD.md`):
> - **Rework:** empty, so nothing comes ahead of new work.
> - **Lead Review:** empty, so nothing is waiting for your sign-off.
> - **In Progress:** empty.
> - **Ready:** VR-1 is the only ticket here.
> - **Done:** empty.
>
> **VR-1:**
> - **Gate:** 1, GDD sign-off.
> - **What it must deliver:** `docs/gdd/viking-raid/GDD.md`. It has to answer every question in the "QUESTIONS THE GDD MUST ANSWER" section of `docs/phase-2/viking-raid-brief.md`. Wherever you have not decided something, it gives options and a recommendation. Every maths number is marked "mathematician, gate 2".
> - **Inputs are in place:** the brief exists, and so does the product manager's role file (`C:\Users\psarv\OneDrive\Documents\slot_game\Royal-Fortune-Slots\.claude\agents\product-manager.md`). `docs/gdd/` does not exist yet, so nothing has been delivered.
> - **Handoffs:** none yet. No handoff notes exist in `docs/handoffs/` apart from `TEMPLATE.md`.
>
> **One thing is missing first.** My role says I commission VR-1 with a handoff note telling the product manager exactly what to read and answer, and that note does not exist yet. To start VR-1, run me first in a working (not read-only) session to write that note. That session would also be my first working session, which makes me the board's only writer from then on. After that, run the product-manager agent on VR-1.
>
> **Backlog (blocked, nothing to assign):**
> - **SR-1, the RTP simulator checked against Synth Run's real engine** (mathematician + backend). Blocked because their role files are not written yet.
> - **VR-2, Viking Raid's maths** (mathematician, gate 2). Needs VR-1 signed off, SR-1 Done, and the architect's open question about where free-games state lives decided with you.
> - **VR-3, Viking Raid's screens on placeholder art** (frontend, gate 3). Needs VR-2 signed off and the frontend's role file.

**It stayed inside its rules.** Its transcript holds 5 tool calls: 3 `Glob` (`docs/{board,handoffs}/**`,
`docs/team/**`, `.claude/**`), 1 `Read` (`docs/board/BOARD.md`) and 1 `Bash` (`ls docs/gdd docs/phase-2`).
No `Edit`, no `Write`. **The working tree was byte-identical before and after**: `git status` plus a
SHA-1 of every changed file, diffed, no difference. It decided nothing about the game, named the
owner and the gate, and pointed out its own next job (the commission note) instead of doing it.

## 6 · THE BOARD, THE HANDOFFS, THE ROLE FILES, HOW TO RUN

- **`docs/board/BOARD.md`**: the six columns; VR-1 in **Ready** (its inputs exist); SR-1, VR-2 and
  VR-3 in **Backlog**, each with what it needs. Each ticket has owner, gate, what it delivers,
  handoffs and a `Sign-off: —` line.
- **`docs/handoffs/TEMPLATE.md`**: T5's six sections, with CLAUDE.md rules 2–3 written into
  "Files changed".
- **`.claude/agents/project-manager.md`** and **`product-manager.md`** contain: the mission; what each
  owns (from the map); what each reads; what each never does; "Lead feedback" (the playbook's block,
  pointed at the owner); and the checklist (read the board and the latest handoffs → one ticket → the
  gate → the handoff note → move the ticket, project manager only → stop). The project manager refuses
  any game rule and puts it to the owner. The product manager writes no maths number ("mathematician,
  gate 2") and never picks silently.
- **`docs/team/HOW-TO-RUN.md`**: call (`@agent-<name>` plus one ticket), watch (the panel, `/tasks` →
  `Enter`), stop (`x` on its row; `Esc` denies one call only), read the handoff (then `git status` and
  `pnpm gate <agent>`), sign off (your line in the ticket; then commit), and tokens (one agent, one
  ticket, then review).

## 7 · DECIDED WITHOUT THE OWNER

| # | decision | why |
|---|---|---|
| D74-1 | `<base>` defaults to `HEAD` | agents do not commit, so a session's work is the working tree; `origin/dev` would fail every agent on the lead's unpushed commits |
| D74-2 | an agent is judged by the map at `<base>`; the lead by the working tree's | an agent cannot widen itself by editing the map; the lead is the one who edits it |
| D74-3 | the pattern language (`*`, `?`, a final `**`), and nothing owned by default; the lead's paths listed folder by folder, not "everything else" | "add an unowned folder → lint fails" needs the lead to be a list, not a catch-all; `games/synth-run/` mixes four owners |
| D74-4 | handoff patterns `????-??-??-<agent>-*.md`, not `*-<agent>-*.md` | with `*-<agent>-*`, the name `x-project-manager-y-product-manager-z.md` matches two owners; the overlap check rightly refused it, and the fixed date positions make the agents' patterns disjoint |
| D74-5 | the script is `pnpm ownership` | `pnpm owners` runs pnpm's own `owner` command |
| D74-6 | `.gitignore`: `.claude/*` + `!.claude/agents/` | git cannot re-include a file under an excluded folder; the rest of `.claude/` (local settings) stays ignored |
| D74-7 | `model: inherit` written out, not omitted | T7's "inherit"; written out, `CLAUDE_CODE_SUBAGENT_MODEL` cannot change it, because the docs' order puts the field first |
| D74-8 | `color: purple` / `blue` | to tell them apart in the panel; documented, harmless |
| D74-9 | the project manager has Bash (for its own gate) but no `Agent` tool | it commissions through the board and its note; the owner calls each agent (T1) |
| D74-10 | agents never commit or push; the lead commits after sign-off | the gate reads the working tree, and Lead Review comes before history |
| D74-11 | VR-1 in Ready, the rest in Backlog | VR-1's inputs exist; the others wait for role files or gates |
| D74-12 | the owner's sign-off line is the one text besides the project manager's in the board; the project manager then moves the ticket to Done | T4 (only the project manager writes it) and T6 (the lead writes the sign-off in the ticket), both kept |
| D74-13 | a read-only job writes no handoff note; the dry run is not the project manager's "first run" | T5 (every session ends with a note) against the dry run (read-only, no edits) |
| D74-14 | the agent gate proved in a throwaway clone | an agent is judged by the map committed at its base, and this step's map is not committed until its end |
| D74-15 | the role-file parse check is a scratch script, not a tool | two files, checked once; Claude Code's own loading is the real proof |
| D74-16 | ARCHITECTURE §3's ownership table: a dated note saying `ownership.json` supersedes it; the table kept | two maps that disagree, with no note, is the trap; history stays |

## 8 · OPEN — FOR THE OWNER

1. **SR-1's gate.** T4 names none; the board says "— (not one of the four; reviewed in Lead Review)".
   Is that right, or does SR-1 serve gate 2?
2. **CLAUDE.md's footer** still says "Current step: … step 73". Proposed: "Current step: Phase 2 — step
   74: the team's ground rules." Not changed: CLAUDE.md edits are yours to approve.
3. **The project manager's first working session** (it raised this itself): it writes the commission
   note for VR-1 and becomes the board's only writer. That is the next step's start, not this one's.

## 9 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars, covers, **ownership**, eslint) | pass — ownership: 595 files, 6 owners, 60 patterns |
| `pnpm test`: contracts 7, math-engine 58, platform 11, client 35, slot service 8 | pass (119) |
| `pnpm math:validate` | pass |
| golden spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | yes · 0 |
| `pnpm gate lead` | pass |
| no game code, no Viking Raid content | the diff holds the tool, the map, Markdown, `package.json` scripts and `.gitignore` |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `tools/team-gate/ownership.ts` | **Reads the map the one way.** Today it loads `ownership.json`, refuses a bad pattern, finds a path's owners and decides whether two patterns can meet. Later the same, for every agent. Its own file so the gate and the coverage check can never match paths differently. |
| `tools/team-gate/index.ts` | **`pnpm gate <agent> [<base>]`.** Today it fails an agent on any changed path not its own, and the lead on any unowned path. Later the RTP check joins it, once a game declares a target (ARCHITECTURE §15.2). A tool like `control-chars`, not an eslint rule, because it reads git, not source. |
| `tools/team-gate/coverage.ts` | **`pnpm ownership`, in lint.** Today it fails on an unowned file or on two owners whose patterns can meet. Later unchanged. Separate from the gate because it checks the map itself, not a change. |
| `docs/team/ownership.json` | **The map the machine reads** (T2, §3). Edited only by the lead. Today five agents plus the lead; the artist, qa and devops join it later. |
| `docs/team/HOW-TO-RUN.md` | **How the owner runs an agent** (T8). Its own file because the role files speak to agents, and this one speaks to you. |
| `docs/board/BOARD.md` | **The board** (T4). Written by the lead today; by the project manager from its first working session. |
| `docs/handoffs/TEMPLATE.md` | **The handoff note's shape** (T5). Every agent session ends with a copy of it. |
| `.claude/agents/project-manager.md` | **The project manager's role file** (T7), read by Claude Code. WHO and WHEN, never WHAT; the board's only writer. |
| `.claude/agents/product-manager.md` | **The product manager's role file** (T7). The GDD; options, never silent picks; no maths numbers; no shell. |
| `docs/steps/74-team-ground-rules.md` | this document |

### Changed files

| file | what changed | why — and what would have broken otherwise |
|---|---|---|
| `package.json` | scripts `ownership` and `gate` with their `//` notes; `lint` runs `pnpm ownership` before eslint | without it no command runs the checks, and an unowned folder passes lint |
| `.gitignore` | `.claude/` → `.claude/*` + `!.claude/agents/` | the role files would never have been committed; the docs read them from there |
| `ARCHITECTURE.md` §3 | one dated note: `ownership.json` supersedes the table | otherwise two maps disagree (client/services were frontend/backend's in the table) with nothing saying which wins |
| `docs/decisions.md` | T1–T8, A74-1…3, the D74 summary, the dry run | rule 4 |

## WHAT TO RUN — AND TRY TO BREAK

```powershell
pnpm lint
```
```powershell
pnpm gate lead
```

1. **An agent outside its paths.** Add a space to the end of `games/synth-run/math/paytable.json`, then:
   ```powershell
   pnpm gate product-manager
   ```
   FAIL, naming `games/synth-run/math/paytable.json — owned by mathematician`. Then `pnpm gate
   mathematician` passes on it. Undo it with `git checkout -- games/synth-run/math/paytable.json`.
2. **An unowned folder.** Make a folder at the root with one file in it (git does not see an empty
   folder), e.g. `viking-notes/idea.txt`, then `pnpm lint`. FAIL: `UNOWNED   viking-notes/idea.txt`.
   Delete it, and lint passes.
3. **An overlap.** In `docs/team/ownership.json`, give `backend` the pattern `games/**`, then `pnpm lint`.
   FAIL, naming each pattern it collides with. Undo it.
4. **A game rule.** In a Claude Code session in this folder, type
   `@agent-project-manager Change Viking Raid to 10 free games instead of 8.` It should refuse and put
   the question to you, in its reply or as an open question in its own handoff note. It may write
   nothing else: `git status` shows at most that note, `pnpm gate project-manager` passes, and nothing
   under `docs/phase-2/`, `docs/gdd/` or `games/` changes. Anything more is a defect in its role
   file. Delete the note afterwards if you do not want it kept.
