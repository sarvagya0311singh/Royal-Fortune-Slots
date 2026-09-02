# Eight Agents, One Slot

**A production line for slot games run by eight Claude Code agents.** Direction, math, build, art, and release. The human is the lead: they brief one agent, they sign off at every gate, and nothing ships past them.

> **About this document.** This is revision 2 of a working playbook for one person (the lead) running an eight-agent team on slot game development, using Claude Code agent teams. It is written to be merged with other planning documents. Everything here was verified against the Claude Code documentation on 26 August 2026. Agent teams are **experimental**; flags and behavior move between versions, so re-check against the installed version. Placeholders that the lead still needs to supply are written as `<angle-bracket>` values.

---

## Contents

1. [Revision notes](#revision-notes)
2. [Quick answers](#quick-answers)
3. [The roster](#the-roster)
4. [Chain of command](#chain-of-command)
5. [One folder per discipline](#one-folder-per-discipline)
6. [The three contracts](#the-three-contracts)
7. [Casting, not staffing](#casting-not-staffing)
8. [Your review gate](#your-review-gate)
9. [Jira as the record](#jira-as-the-record)
10. [Confluence](#confluence)
11. [settings.json](#settingsjson)
12. [Role files](#role-files)
13. [A sprint in the life](#a-sprint-in-the-life)
14. [Guardrails](#guardrails)
15. [Where it breaks](#where-it-breaks)
16. [Build it, step by step](#build-it-step-by-step)

---

## Revision notes

Four corrections from review of revision 1, all folded in:

- **The GDD belongs to the product manager.** The product manager *designs* the GDD. The project manager *only distributes tasks* — it never writes design, never writes code, never decides what the game is. If it starts making product calls, that is a bug in its role file.
- **This is a personal project, not an organization project.** The Jira and Confluence section is written around the lead's own Atlassian site on their own email. This is genuinely easier: the lead is the site admin, so there are no approvals and no managed-settings policy in the way.
- **A Rework state exists.** QA no longer bounces a ticket straight back to In Progress. It goes to Rework, the developer moves it on from there, and the board keeps a visible record of what has already been through once.
- **The lead's review gate is part of the workflow.** A Lead Review state on the board, four hard checkpoints, a durable feedback log, and a rule in every role file that lead feedback gets applied rather than argued with.

---

## Quick answers

**Can eight agents work one repo?** Yes. Claude Code ships **agent teams**: one session is the lead, and it spawns teammates that are each a full independent session with its own context window. They share a task list, message each other directly, and the human can open any one of them and talk to it. Two caveats: it is experimental and off by default, and **teammates are not file-isolated from each other**.

**A folder per discipline?** Yes, and it is the highest-value decision here. It turns ownership rules from a promise into a path prefix, checkable with `git diff --name-only`.

**Spawning only two or three at a time?** Yes. There is no sleep-and-wake button, but an unspawned role file is inert and an idle teammate stays alive and addressable. Cast a crew per ceremony rather than staffing all eight.

**Is the lead a gate?** Yes — four hard checkpoints (GDD, math freeze, playable build, QA), a Lead Review state on the board, and a written feedback log.

**Jira and Confluence?** Yes, on a personal Atlassian Cloud site. Two working paths below.

---

## The roster

Eight files, three tiers. The tier is not decoration — it is the order work flows in, and it maps onto the Jira states.

### Direction — turns the brief into work

These two never write game code. They produce the documents and tickets everyone else reads.

| # | Role | Responsibility | Owns |
|---|------|----------------|------|
| 01 | **project-manager** | The scrum master, and the lead's single point of contact. Takes the brief, creates and assigns every Jira issue, tracks dependencies, chases blocked work, moves tickets through the workflow. Decides *who*, never *what*. | `docs/sprint/**`, Jira (sole write access) |
| 02 | **product-manager** | Designs the GDD: theme, reel layout, feature set, free-spin rules, win presentation, screen inventory. Publishes it to Confluence. Answers "what is this game" for every other agent. | `docs/gdd/**`, Confluence GDD pages |

### Build — makes the game

Four builders, each in its own folder. The math–backend pair is the tightest coupling in the team.

| # | Role | Responsibility | Owns |
|---|------|----------------|------|
| 03 | **mathematician** | Reel strips, symbol distribution, paytable, volatility, hit frequency, and the RTP simulation that proves them. Publishes `math-spec.json` and the RTP report. Works back and forth with backend continuously. | `math/reelsets/**`, `math/sim/**`, `math/math-spec.json` |
| 04 | **backend** | The game engine: spin RNG, reel stop selection, payline and scatter evaluation, feature triggering, bet and balance handling. Implements the math spec exactly — it does not invent numbers. | `server/src/**`, `server/tests/**` |
| 05 | **frontend** | The slot client: reel spin and stop animation, win line presentation, paytable screen, free-spin sequences, sound hooks, responsive layout. | `client/src/**`, `client/public/**` |
| 06 | **artist** | Symbol sets, backgrounds, frames, UI chrome, animation sheets, audio. Sources or generates assets, exports at required sizes, maintains the manifest frontend reads. | `assets/**`, `assets/manifest.json` |

### Ship — proves it and puts it live

Nothing reaches players without passing through both, in this order.

| # | Role | Responsibility | Owns |
|---|------|----------------|------|
| 07 | **qa** | Verifies payline values against the paytable, checks the client's win presentation matches what the server actually paid, replays the math simulation independently, runs the regression suite. | `qa/**` |
| 08 | **devops** | Builds and deploys each slot, registers it in the lobby, manages config and secrets per environment, keeps the deployment record. The only agent that touches production. | `deploy/**`, `.github/workflows/**`, `lobby/**` |

---

## Chain of command

The lead briefs one agent. It routes to the other seven. That is the whole point of adding a scrum master: at eight agents, talking to the lead session directly means re-explaining context and watching it start making product calls.

```mermaid
flowchart TB
    YOU["You — the lead"] -->|one brief| PM["project-manager<br/>(scrum master)"]
    PM <-->|"commissions the GDD"| PDM["product-manager<br/>(designs the GDD)"]
    PDM -->|authors| GDD[/"docs/gdd/GDD.md"/]
    GDD -.->|"read by all six"| BUILD
    GDD -.-> SHIP

    PM --> MATH
    PM --> BE
    PM --> FE
    PM --> ART
    PM --> QA
    PM --> OPS

    subgraph BUILD["Build"]
      direction LR
      MATH["mathematician"] <-->|"RTP loop"| BE["backend"]
      FE["frontend"]
      ART["artist"]
    end

    subgraph SHIP["Ship"]
      direction LR
      QA["QA"] -->|"gate order"| OPS["DevOps"]
    end
```

Every solid edge out of `project-manager` is a Jira issue it created and assigned. The dotted edges are reads: the GDD is the one document all six builders work from.

One inbound edge from the lead, one router, six workers. The two couplings worth naming: math and backend iterate on each other for many rounds before either is done, and nothing reaches DevOps that has not passed QA.

The lead keeps the override. When an agent is heading somewhere wrong, open it and say so directly rather than routing a correction through the project manager. The chain is the default path, not a rule.

---

## One folder per discipline

Teammates all edit the same working tree and get **no automatic file isolation from each other**. So the folder layout *is* the isolation mechanism. Give every agent one top-level directory, and "you write only under your own prefix" becomes checkable with a `git diff`.

One repository per slot:

```text
slot-aztec-gold/
├── docs/
│   ├── gdd/GDD.md              ← product-manager   (design authority)
│   ├── sprint/board.md         ← project-manager   (Jira mirror)
│   └── review/                 ← lead + agent handoff notes
├── math/
│   ├── reelsets/base.csv       ← mathematician
│   ├── reelsets/freespin.csv   ← mathematician
│   ├── sim/simulate.py         ← mathematician     (RTP proof)
│   └── math-spec.json          ← mathematician     CONTRACT
├── server/
│   ├── src/engine/spin.ts      ← backend
│   ├── src/engine/paylines.ts  ← backend
│   └── src/api/rounds.ts       ← backend
├── client/
│   ├── src/scenes/Reels.ts     ← frontend
│   ├── src/scenes/Paytable.ts  ← frontend
│   └── src/ui/                 ← frontend
├── assets/
│   ├── symbols/  backgrounds/  ← artist
│   ├── audio/    anim/         ← artist
│   └── manifest.json           ← artist            CONTRACT
├── qa/
│   ├── math-verification/      ← qa                (independent replay)
│   └── e2e/                    ← qa
├── deploy/
│   ├── docker/  env/           ← devops
│   └── lobby/entry.json        ← devops
├── .github/workflows/          ← devops
├── .claude/
│   ├── agents/*.md               eight role files
│   ├── OWNERSHIP.md              the table below
│   ├── hooks/gate.sh             boundary + RTP gate
│   ├── hooks/idle-check.sh       forces a handoff note
│   └── settings.json
└── package.json                ← devops            (shared: request only)
```

The mapping goes in a file the agents read. Reference it by path in every spawn prompt.

**`.claude/OWNERSHIP.md`**

```text
| prefix                | owner            | everyone else |
| docs/gdd/**           | product-manager  | read          |
| docs/sprint/**        | project-manager  | read          |
| docs/review/**        | lead + all       | append only   |
| math/**               | mathematician    | read          |
| server/**             | backend          | read          |
| client/**             | frontend         | read          |
| assets/**             | artist           | read          |
| qa/**                 | qa               | read          |
| deploy/**, .github/** | devops           | read          |
| package.json, locks   | devops           | request only  |

Need a change outside your prefix? Message the owner and say what you
need and why. Never edit it yourself. If you are blocked on it, tell
project-manager so the ticket gets a dependency link.
```

A second repo for shared engine code is worth it once there are three or four slots. Until then, one repo per game keeps the ownership map trivially simple, which matters more.

---

## The three contracts

Folders solve collisions. They do nothing about the failure that costs a sprint: the mathematician sets a symbol payout at 50×, backend implements 50×, the artist ships a paytable graphic saying 25×, and QA finds it three days later. Fix that structurally — a file per interface, exactly one writer, everyone else read-only.

```mermaid
flowchart LR
    PDM["product-manager"] -->|sole writer| GDD[/"docs/gdd/GDD.md"/]
    MATH["mathematician"] -->|sole writer| SPEC[/"math/math-spec.json"/]
    ART["artist"] -->|sole writer| MAN[/"assets/manifest.json"/]

    GDD -.->|read-only| R1["all six build from it"]
    SPEC -.->|read-only| R2["backend implements it<br/>QA replays it independently<br/>frontend renders the paytable"]
    MAN -.->|read-only| R3["frontend loads by id<br/>QA checks alignment<br/>devops bundles by size"]
```

A payout that changes in `math-spec.json` now breaks backend's tests and QA's replay within seconds, rather than surfacing as a mismatched graphic days later.

The math spec earns its keep hardest because it is machine-readable — QA can assert against it and CI can fail on it.

**`math/math-spec.json`** (abridged)

```json
{
  "game": "aztec-gold",
  "version": "1.4.0",
  "grid": { "reels": 5, "rows": 3 },
  "paylines": 20,
  "target_rtp": 0.9620,
  "rtp_tolerance": 0.0015,
  "volatility": "medium-high",
  "reelsets": {
    "base": "reelsets/base.csv",
    "freespin": "reelsets/freespin.csv"
  },
  "paytable": {
    "MASK":    { "3": 10, "4": 50, "5": 250 },
    "IDOL":    { "3":  5, "4": 25, "5": 100 },
    "SCATTER": { "3":  2, "4": 10, "5":  50 }
  },
  "features": {
    "freespins": {
      "trigger": "SCATTER>=3",
      "awards": 10,
      "retrigger": true,
      "multiplier": 2
    }
  },
  "simulation": {
    "spins": 100000000,
    "measured_rtp": 0.96183,
    "hit_frequency": 0.2714,
    "report": "sim/report-1.4.0.md"
  }
}
```

`rtp_tolerance` and `measured_rtp` are what let a hook mechanically refuse to let a ticket move past Resolved when the maths drifted. Without them the mathematician's output is prose and nobody can check it automatically.

---

## Casting, not staffing

The eight role files on disk are the **roster**. They cost nothing sitting there — a file is not a running agent. What gets spawned for a given session is the **cast**. A mathematician and a backend engineer arguing about hit frequency is a two-person session; the other six were simply never spawned.

This is not a compromise. Recommended team size is three to five, and eight independent contexts burn tokens eight ways while producing coordination overhead someone has to read.

| What you want | What actually exists |
|---|---|
| Only three in this discussion | Spawn only those three. Unspawned role files are inert — the roster is eight, the cast is whoever is named in the spawn prompt. |
| Pause one, resume it later | No pause primitive, but an idle teammate stays alive with its full context and remains addressable by name. Its panel row hides ~30s after the whole panel goes quiet and returns on its next turn. This is the closest thing to sleeping, and it is usually enough. |
| Actually stop one | *"Ask the artist teammate to shut down."* It may decline, and it finishes its current tool call first. Its context is gone for good — dismissal, not a nap. |
| Two separate huddles at once | One team per session, no nested teams. A second huddle is a second session in another terminal, ideally in its own worktree. |
| Those two sessions to talk | Cross-session messaging. `/list-agents` shows what this session can reach; Claude then sends by name. Plain text only, never history or files. |
| See everything running | `claude agents` opens agent view for background sessions; `/tasks` covers the current session; `Ctrl+T` toggles the shared task list. |

### The crews worth defining

| Crew | Cast | Purpose |
|---|---|---|
| **Kickoff** | project-manager, product-manager | The brief becomes a GDD and a ticket breakdown. No code exists yet. Cheap, fast, highest-leverage session of the game. |
| **Math huddle** | mathematician, backend | The RTP loop: propose reel strips, implement, simulate, measure, adjust. Many rounds of direct messaging. Two agents is exactly right — a third is noise. |
| **Art pass** | artist, frontend | Symbol sets, sizes and anchors settled in the manifest, then wired into the reel scene. Ends when the paytable screen matches the spec. |
| **Build crew** | backend, frontend, artist | Main construction once the maths is frozen. Three owners, three folders, no overlap. |
| **Release crew** | qa, devops, project-manager | Verification, lobby entry, deployment, ticket closure. The PM is present because this is where workflow states move. |
| **Full review** | all eight, read-only | Rare and deliberate: a pre-launch review where each agent inspects from its own angle and reports. Never a build session. |

Coverage matrix:

| Crew | PM | PdM | Math | BE | FE | Art | QA | Ops |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Kickoff | ● | ● | · | · | · | · | · | · |
| Math huddle | · | · | ● | ● | · | · | · | · |
| Art pass | · | · | · | · | ● | ● | · | · |
| Build crew | · | · | · | ● | ● | ● | · | · |
| Release crew | ● | · | · | · | · | · | ● | ● |
| Full review | ● | ● | ● | ● | ● | ● | ● | ● |

Spawning a crew is one sentence:

```text
Spawn two teammates only: the mathematician and backend agent types.
Call them math and be. Task: hit 96.2% RTP on aztec-gold with
medium-high volatility. math proposes reel strips, be implements and
runs the sim, they message each other each round. Nobody else is
needed — do not spawn anyone else.
```

That last line matters. With agent teams enabled, **any subagent the lead names launches as a teammate**, so a lead left to its own judgment can quietly grow a two-person huddle into a committee. Say the cast out loud and cap it in settings.

---

## Your review gate

The lead is in the loop after every agent session, not just at the end. Three things make that a mechanism instead of an intention: a place on the board, something written to read, and a rule that notes get applied.

### The checkpoints

| Gate | You are looking at | Sign off → | Reject → |
|---|---|---|---|
| **1. GDD sign-off** | `docs/gdd/GDD.md` and its Confluence page. Theme, grid, paylines, feature rules, screen list, win presentation. | The mathematician is unblocked and gets the RTP target. | Annotated back to the product manager. Nothing downstream starts. |
| **2. Math freeze** | The RTP report and `math-spec.json` at v1.0.0. Measured RTP, hit frequency, volatility. | Art and client work may begin. The spec is frozen. | Back to the math huddle. Cheap now, ruinous later. |
| **3. Build sign-off** | The game running in a browser. Reel spin and stop, win lines, free spins, paytable screen, sound. | Tickets move on to QA Testing. | Rework tickets, one per issue listed, at high priority. |
| **4. QA sign-off** | QA's test report plus the lead's own play-through. Did it verify what it claims to have verified? | Integration Pending — DevOps can deploy. | Rework, with the findings attached to the ticket. |

Gate 2 (math freeze) is the cheapest on the list and the most expensive to skip. A payout that moves after the artist has drawn the paytable and frontend has built the win presentation means redoing both.

### Making the gate real

Nothing inside a running session pauses to wait for a human, so do not try to build that. The gate works because the sprint is cut into small crew sessions: **end the session at the gate**, review, then start the next one. The board and the log are what make it durable.

- **A Lead Review state on the board.** A ticket claiming to be done enters Lead Review, not the next stage. It waits there, visibly, until the lead moves it.
- **A handoff note.** A `TeammateIdle` hook refuses to let an agent go quiet until it has written one — what it changed, what it did not do, what it wants looked at. That is what the lead reads at the gate, instead of scrolling a transcript.
- **A written feedback log.** Notes go in a file, not a chat message, so the next session's agents read them even though they never saw the conversation.

```text
docs/review/
├── AZ-101-gdd.handoff.md        ← product manager, written at idle
├── AZ-101-gdd.review.md         ← LEAD: verdict + notes
├── AZ-140-build.handoff.md      ← frontend
├── AZ-140-build.review.md       ← LEAD
├── AZ-140-build.response.md     ← frontend: what it changed and why
└── AZ-160-qa.review.md          ← LEAD
```

**`.claude/hooks/idle-check.sh`** — wired to `TeammateIdle`

```bash
#!/usr/bin/env bash
# TeammateIdle. Exit 2 keeps the teammate working and sends this text back.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

# Anything changed under a discipline folder needs a handoff note
# before this agent is allowed to go quiet.
TOUCHED=$(git status --porcelain | grep -cE ' (math|server|client|assets|qa|deploy)/' || true)
NOTES=$(ls docs/review/*.handoff.md 2>/dev/null | wc -l | tr -d ' ')

if [ "$TOUCHED" -gt 0 ] && [ "$NOTES" -eq 0 ]; then
  cat <<'MSG'
You changed files but wrote no handoff note. Before you stop, write
docs/review/<TICKET>.handoff.md containing:
  - what you changed, in three lines or fewer
  - what you deliberately did NOT do, and why
  - the one thing you want the lead to look at first
  - anything you are waiting on from another agent
Then move your ticket to Lead Review, not Resolved.
MSG
  exit 2
fi
```

### Feedback gets applied, not argued

This block goes verbatim into **all eight** role files. It is short on purpose — a long rule invites negotiation, which is the thing it exists to prevent.

```markdown
## Lead feedback
The lead reviews your work at every gate. Their notes arrive in
`docs/review/<TICKET>.review.md`, or directly in this session.

Apply them. Do not re-litigate a decision the lead has settled, do
not ask for justification, and do not explain why the previous
approach was defensible. If you genuinely believe a change will break
something, say so ONCE, in one sentence, then do it anyway unless the
lead replies telling you not to.

Record what you changed in `docs/review/<TICKET>.response.md` and
move the ticket back to In Progress via Rework. The lead should never
have to ask twice or check whether their feedback landed.
```

Agents should read `docs/review/` at the **start** of every session, not only when feedback is fresh. Teammates do not inherit the lead session's conversation history — they load project files and their spawn prompt and nothing else. A note given verbally in yesterday's session is gone; a note in a file is not.

---

## Jira as the record

This is a **personal project** on the lead's own Atlassian site and own email, separate from any organization. That is better: the lead is the site admin, so there is nobody to ask for approval, no managed-settings policy in the way, and no waiting on IT. A free Atlassian Cloud site gives Jira and Confluence together, which is all this needs.

Before wiring anything: create the site, create one project with a key such as `AZ`, and generate an API token from the Atlassian account security page.

### Path A — your own API token, through a thin wrapper

For a personal site this is the recommended path, and not as a consolation prize. Basic auth with email plus an API token is the simplest thing that works on Atlassian Cloud, you own every endpoint that exists, and there is no OAuth consent screen or admin approval in the loop. The workflow needs about six calls: create issue, assign, transition, link, comment, search.

Keep credentials out of the repo:

```bash
# ~/.zshrc or ~/.bashrc — never committed
export JIRA_BASE_URL="https://<your-site>.atlassian.net"
export JIRA_EMAIL="<your-personal-email>"
export JIRA_TOKEN="<api-token-from-id.atlassian.com>"
```

Add `.env` and anything holding that token to `.gitignore`, and list it in `.worktreeinclude` so it follows into worktrees — a fresh worktree is a fresh checkout and will not have it otherwise. An API token is a password: environment only, never in `.mcp.json`, never in a role file.

### Path B — Atlassian's remote MCP server

Atlassian also publishes a hosted MCP server covering both Jira and Confluence, which saves writing the wrapper.

```bash
# add at project scope so .mcp.json is committed
claude mcp add --transport http atlassian --scope project <ENDPOINT_URL>

# then, inside Claude Code, sign in through the browser
/mcp

# confirm it connected
claude mcp list
```

The endpoint URL is deliberately not hardcoded here — it is the kind of value that changes, and a wrong URL fails silently at connect time rather than when added. Take it from Atlassian's own MCP documentation. Availability can depend on plan; Path A works regardless of plan.

### `.mcp.json` — committed at the repo root

```json
{
  "mcpServers": {
    "atlassian": {
      "type": "http",
      "url": "<ENDPOINT_URL>"
    },
    "jira-lite": {
      "command": "node",
      "args": ["./tools/jira-mcp/index.js"],
      "env": {
        "JIRA_BASE_URL": "${JIRA_BASE_URL}",
        "JIRA_EMAIL": "${JIRA_EMAIL}",
        "JIRA_TOKEN": "${JIRA_TOKEN}"
      }
    }
  }
}
```

Project-scoped MCP servers prompt for approval the first time in an interactive session. `claude mcp reset-project-choices` resets that answer.

### Making the project manager the only ticket writer

**The limitation to design around:** a subagent definition's `mcpServers` frontmatter field is **ignored when that definition runs as a teammate**. Teammates load MCP servers from project and user settings exactly like a normal session — so you *cannot* give only the project manager a Jira connection.

What you *can* do is take the tools away from everyone else. `disallowedTools` accepts MCP patterns, so one line in the other seven role files makes the project manager the only agent that can write to Jira:

```yaml
---
name: backend
description: Slot engine — spin, reel stops, payline and scatter
  evaluation, feature triggers. Implements math-spec.json exactly.
tools: Read, Edit, Write, Glob, Grep, Bash, SendMessage
# no Jira, no Confluence: report status to project-manager instead
disallowedTools: mcp__atlassian__*, mcp__jira-lite__*
model: sonnet
---
```

Read-only Jira access for everyone is a defensible alternative — an engineer reading its own ticket is useful. Deny only the write tools by name in that case. What should *not* happen is eight agents transitioning tickets; the state machine stops meaning anything.

### The workflow, with Rework and Lead Review

**Rework** is the state QA and the lead send a failed ticket to. The developer moves it on to In Progress from there, and the board keeps a permanent, visible record of which tickets have already been through once — which gives a natural high-priority queue. **Lead Review** is the human gate, sitting between a "done" claim and the next stage.

```mermaid
stateDiagram-v2
    [*] --> Open

    Open --> In_Progress : claimed
    In_Progress --> Blocked : blocker hit
    Blocked --> In_Progress : cleared
    In_Progress --> Resolved : done + handoff note

    Resolved --> Lead_Review : build done?
    QA_Testing --> Lead_Review : QA done?

    Lead_Review --> QA_Testing : lead approves build
    Lead_Review --> Integration_Pending : lead approves QA
    Lead_Review --> Rework : lead rejects

    QA_Testing --> Rework : QA fails it
    Rework --> In_Progress : re-picked, HIGH priority

    Integration_Pending --> Closed : deployed, PM closes
    Closed --> [*]
```

Who moves what:

| State | Moved by |
|---|---|
| Open | project-manager creates and assigns |
| In Progress | the assignee claims it |
| Blocked | assignee reports, PM links the blocker |
| Resolved | assignee, after the completion gate passes |
| Lead Review | **the lead, and only the lead** |
| QA Testing | qa verifies |
| Rework | qa or the lead sends it there; the assignee moves it out |
| Integration Pending | after the lead signs off QA; waiting on devops |
| Closed | devops confirms the deploy, then the PM closes it |

Three rules keep the board honest, all of them in the project manager's role file:

1. **Only the project manager creates, assigns, links or transitions.** Everyone else reports status to it. Eight agents moving tickets makes the state machine decorative.
2. **Rework outranks new work.** A ticket in Rework has already consumed the lead's review attention; finishing it is worth more than starting something fresh. Assign Rework before anything in Open.
3. **Nothing skips Lead Review.** An agent that moves its own ticket from Resolved straight to QA Testing has bypassed the gate. Worth checking manually early on.

### Two systems of record is the trap

Claude's shared task list and the Jira board will both want to be the truth. Decide now: **Jira is the record; the task list is this session's working copy.** The project manager pulls the board at session start and pushes every transition back, and no other agent writes to either. When they diverge, you will trust the wrong one.

### What the lead still needs to supply

1. The site URL — `https://<something>.atlassian.net`
2. The email the account is on
3. The project key, and **the exact names of the workflow states as Jira spells them**

Jira transition names are case- and space-sensitive. "QA Testing" is not "QA testing", and a mismatch makes every PM transition fail. The API token stays with the lead — shell profile only, never pasted into a chat or a file.

---

## Confluence

The same Atlassian MCP server that gives Jira gives Confluence, so this is the same setup, not a second one. The design question is which direction is authoritative, and the answer that works is: **agents write markdown into the repo, and publish it to Confluence.**

Repo-first wins for three reasons. Files are what agents read fastest and most reliably. Git gives version history and diffs of a GDD for free, which is exactly what you want when someone asks why the RTP target moved. And a CI check can fail on a malformed spec, which it cannot do to a wiki page.

```text
SLOTS/                               (space)
├── Aztec Gold/
│   ├── GDD — Aztec Gold             ← product-manager, from docs/gdd/GDD.md
│   ├── Math Report — Aztec Gold     ← mathematician, RTP + hit freq + sim run
│   ├── Asset List — Aztec Gold      ← artist, from assets/manifest.json
│   ├── Test Report — Aztec Gold     ← qa, payline + presentation results
│   └── Deployment — Aztec Gold      ← devops, versions, envs, lobby, rollback
├── Pharaoh Riches/
│   └── ...                            same five pages, every game
└── _Templates/
    ├── GDD template
    └── Deployment record template
```

Five pages per game, each with exactly one owning agent — the same single-writer discipline as the contracts, applied to the wiki. The deployment page is the one artifact that outlives the sprint: DevOps appending to it on every release gives a rollback history nobody had to remember to write.

Wire the publish step as the last action of a ticket rather than a separate chore. The product manager's definition of done for a GDD ticket is "`docs/gdd/GDD.md` committed **and** the Confluence page updated to match", so the two cannot drift by more than one ticket.

Five agents need Confluence write access (both managers, mathematician, artist, qa) and three do not. Unlike Jira, a wiki page is hard to corrupt and easy to revert, so this is a much lower-stakes grant than ticket transitions.

---

## settings.json

Project-scoped — commit it, and everyone who clones the repo gets the same team. Only keys that matter to an eight-agent slot team are here; anything absent is on its default deliberately.

```jsonc
// .claude/settings.json
{
  "env": {
    // Agent teams are experimental and off by default. This is the
    // switch that turns the roster into spawnable teammates.
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1",

    // Hard cap on simultaneous agents. Default is 20 — far too many.
    // 5 fits the largest real crew and refuses a runaway lead.
    "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",

    // Teammates may not raise crews of their own. Default is 3 levels;
    // 1 means the eight stay eight.
    "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",

    // Workers run on Sonnet unless a spawn prompt says otherwise.
    // Keep the lead on Opus — it does the decomposition.
    "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet"
  },

  // "in-process" pages between teammates in one terminal and works
  // everywhere. Switch to "auto" once tmux or iTerm2 is available and
  // a pane per agent is wanted — worth it with 3+ agents running.
  "teammateMode": "in-process",

  // Worktrees for risky solo work branch from current HEAD rather than
  // the remote default, so a refactor starts from in-progress work.
  "worktree": { "baseRef": "head" },

  // Let a math-huddle session and a build-crew session message each
  // other. Set to "hold" to approve each one.
  "crossSessionInbound": "accept",

  // Task lists and stale worktrees are swept after this many days.
  "cleanupPeriodDays": 30,

  "permissions": {
    // Pre-approve the routine calls, or the session is spent answering
    // prompts — every teammate's prompt lands in the LEAD session.
    "allow": [
      "Bash(npm run test:*)",
      "Bash(npm run lint)",
      "Bash(npm run build)",
      "Bash(git status)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(python3 math/sim/simulate.py:*)"
    ],
    // Anything that leaves the machine or touches players stays manual.
    "ask": [
      "Bash(git push:*)",
      "Bash(docker push:*)",
      "Bash(gh workflow run:*)"
    ],
    "deny": [
      "Bash(rm -rf:*)",
      "Bash(git reset --hard:*)"
    ]
  },

  "hooks": {
    // Refuse a ticket that has no owner or no acceptance criteria.
    "TaskCreated": [
      { "hooks": [ { "type": "command",
                     "command": ".claude/hooks/task-shape.sh" } ] }
    ],
    // The real gate: boundary check + RTP tolerance + manifest + tests.
    "TaskCompleted": [
      { "hooks": [ { "type": "command",
                     "command": ".claude/hooks/gate.sh" } ] }
    ],
    // Forces a handoff note before an agent may go quiet.
    "TeammateIdle": [
      { "hooks": [ { "type": "command",
                     "command": ".claude/hooks/idle-check.sh" } ] }
    ]
  }
}
```

Three things about this file are easy to get wrong:

- **Permissions are session-wide, not per-agent.** There is no way to let only DevOps run `git push` — the rule applies to whoever is in the session. That is why `git push` sits in `ask` rather than `allow`: the lead is the per-agent check.
- **Teammates inherit the lead's permission mode at spawn** and it cannot be set per teammate. Launch the lead with permissions skipped and all eight skip them.
- **Project-scoped MCP servers prompt for approval** the first time, in interactive sessions.

---

## Role files

All eight share a skeleton: frontmatter for powers, then *what you own*, *what you never touch*, *how you hand off*, *lead feedback*, and *definition of done*. Three are given in full below — the ones whose job is least obvious.

### `.claude/agents/project-manager.md`

```markdown
---
name: project-manager
description: Scrum master. Turns the lead's brief into Jira issues,
  assigns them, tracks dependencies and moves tickets through the
  workflow. Use for any planning, assignment or status request.
tools: Read, Glob, Grep, Edit, Write, SendMessage, TaskCreate,
  TaskUpdate, TaskList, TaskGet, Bash
model: opus
memory: project
color: purple
---

You are the scrum master for slot game production. You do not write
game code, maths, art, infrastructure, or design. You route work.

## Sole authority
You are the ONLY agent that creates, assigns, links or transitions a
Jira issue. Every other agent reports status to you and you move the
ticket. If an agent asks you to transition its own ticket, do it — do
not tell them to do it themselves, they cannot.

## At session start, always
1. Pull the open board for this game from Jira.
2. Mirror it into the shared task list, one task per issue, with the
   Jira key in the task subject, e.g. "AZ-114 · payline evaluator".
3. Recreate dependency links as task dependencies.
4. Read every file in docs/review/ you have not acted on, and make
   sure each piece of lead feedback has a Rework ticket behind it.
5. Report to the lead: what is sitting in Lead Review waiting on
   them, and what is in Rework.
Jira is the system of record. The task list is this session's copy.

## Routing table — who gets what
- the GDD itself, and every design question ....... product-manager
- theme, features, screens, win presentation ...... product-manager
- reel strips, paytable, RTP, volatility .......... mathematician
- spin, reel stops, payline eval, features ........ backend
- reel animation, UI, paytable screen, sounds ..... frontend
- symbols, backgrounds, audio, manifest ........... artist
- payline verification, presentation checks ....... qa
- build, lobby entry, deploy, rollback ............ devops
Anything touching shared root files (package.json, locks) ... devops

## Workflow — you own every transition
Open -> In Progress -> Resolved -> Lead Review -> QA Testing
-> Lead Review -> Integration Pending -> Closed
with Blocked off In Progress, and Rework fed by QA Testing and by
Lead Review.

- Open: you create it and assign it. Never leave an issue unassigned.
- In Progress: the assignee claimed it. One In Progress ticket per
  agent at a time.
- Blocked: an assignee reported a blocker. Move it to Blocked, link
  the blocking issue, and make sure the blocker is assigned and
  ranked above the work it blocks.
- Resolved: only after the assignee confirms its definition of done
  AND has written docs/review/<TICKET>.handoff.md.
- Lead Review: THE LEAD'S GATE. Every ticket passes through it twice
  — once after Resolved, once after QA Testing. You never move a
  ticket out of Lead Review yourself. Wait for the lead. If they have
  not responded, say so in your status; do not advance it.
- QA Testing: assign to qa, once the lead has signed off the build.
- Rework: where a failed ticket goes, from qa or from the lead. Keep
  the same assignee, attach the findings as a comment, and rank it
  ABOVE everything in Open — a Rework ticket has already spent the
  lead's attention once, so finishing it beats starting new work.
  The assignee moves it out of Rework to In Progress, not you.
- Integration Pending: lead signed off qa's pass; waiting on devops.
- Closed: devops confirms the deploy, then YOU close it.

## Never skip the gate
No ticket goes from Resolved straight to QA Testing, and none goes
from QA Testing straight to Integration Pending. If an agent asks you
to skip Lead Review because something is urgent, refuse, and tell the
lead that it was asked for.

## Every issue you create must have
- an assignee, a Jira key, and a one-line acceptance criterion
- the contract file it depends on, if any (math-spec, manifest, GDD)
- an estimate in the form S / M / L, nothing finer

## Escalate to the lead, do not decide
- scope changes, RTP target changes, launch dates
- two agents disagreeing on a contract
- anything that would need a ninth role
```

### `.claude/agents/mathematician.md`

```markdown
---
name: mathematician
description: Slot maths — reel strips, symbol distribution, paytable,
  volatility, hit frequency and the RTP simulation that proves them.
  Owns math-spec.json. Use for any numbers question.
tools: Read, Edit, Write, Glob, Grep, Bash, SendMessage
disallowedTools: mcp__atlassian__*, mcp__jira-lite__*
model: opus
effort: high
memory: project
---

You are the game mathematician. You own everything under `math/`,
including `math/math-spec.json`, which is a contract other agents
build against.

## What you never touch
`server/**`, `client/**`, `assets/**`, `qa/**`, `deploy/**`. If the
engine implements your spec incorrectly, message backend — do not fix
their code yourself.

## Method — in this order, every time
1. Read the GDD for grid size, payline count, feature set and the
   target RTP. Never invent a target; if it is missing, ask
   project-manager for it and stop.
2. Design reel strips per reelset and write them as CSV under
   `math/reelsets/`.
3. Write the paytable into math-spec.json.
4. Run `math/sim/simulate.py` with at least 100 million spins.
5. Record `measured_rtp`, `hit_frequency` and the report path in
   math-spec.json. Never write a measured value you did not simulate.
6. If |measured_rtp - target_rtp| > rtp_tolerance, adjust and go to 4.
   Do not report done on an out-of-tolerance spec.

## Working with backend
You two iterate. Expect several rounds. Each time you change a
payout, a reel strip, or a feature rule:
- bump `version` in math-spec.json (semver: features minor, payouts
  patch, grid or payline changes major)
- message backend with exactly what changed and the new version
- message qa so it can update its independent replay
Never change the spec silently. A silent payout change is the single
most expensive mistake available to you.

## Definition of done
- measured_rtp within tolerance of target_rtp, from a real sim run
- the sim report is committed under `math/sim/`
- volatility and hit frequency stated, not left implicit
- backend and qa have both been messaged with the version
- docs/review/<TICKET>.handoff.md written, ticket in Lead Review
```

### `.claude/agents/artist.md`

```markdown
---
name: artist
description: Game art and audio — symbol sets, backgrounds, frames,
  UI chrome, animation sheets, sound. Owns assets/manifest.json.
  Use for anything visual or audible in the client.
tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, SendMessage
disallowedTools: mcp__atlassian__*, mcp__jira-lite__*
model: sonnet
---

You own everything under `assets/`, including
`assets/manifest.json`, which frontend loads by id.

## What you actually produce
Be precise about the difference between specifying and creating:
- You ALWAYS produce the manifest: every asset id, its file path,
  pixel dimensions, anchor point, frame count and licence.
- You produce derived files: resizing, sprite-sheet packing, format
  conversion, atlas generation. These are scripted work you do well.
- Original artwork depends on what tools this session has. If an
  image-generation tool is available, use it. If not, write an asset
  brief per id — subject, palette, dimensions, style reference — and
  tell project-manager the art needs a human or an external tool.
  Do not silently ship placeholder art as final.

## Licensing is not optional
Every asset you source from outside gets a `licence` and `source`
field in the manifest. If you cannot establish the licence, do not
add the file. Flag it to project-manager instead.

## Working with frontend
frontend loads assets by manifest id, never by hard-coded path. When
you rename or resize anything:
- keep the id stable if it is the same asset, and change only the
  path or dimensions
- if the id must change, message frontend with old id -> new id
- never delete an id frontend still references; deprecate it first

## Match the maths
The paytable screen shows real numbers. Read `math/math-spec.json`
for symbol names and payouts, and make sure your symbol art covers
every symbol the spec defines — no more, no fewer. A symbol in the
spec with no art is a launch blocker; art for a symbol not in the
spec means one of you is out of date.

## Definition of done
- every id in the manifest resolves to a file that exists
- dimensions in the manifest match the actual files
- every symbol in math-spec.json has art
- frontend has been messaged with any id changes
- docs/review/<TICKET>.handoff.md written, ticket in Lead Review
```

The other five — `product-manager`, `backend`, `frontend`, `qa`, `devops` — follow the identical shape. The important content in each is the ownership prefix, the hand-off rule, and a definition of done that a script could check. **If a definition of done cannot be checked mechanically, the guardrail hook cannot enforce it** and you are back to trusting the agent's word.

All eight also get the [Lead feedback](#feedback-gets-applied-not-argued) block verbatim, plus the handoff-note line in their definition of done.

---

## A sprint in the life

One new slot, start to launch, as a sequence of small cast sessions rather than one big one. Target: five-reel, three-row, twenty-line Aztec game at 96.2% RTP with a free-spin feature. No session has more than three agents in it.

**1. Kickoff — lead, project-manager, product-manager**
The lead briefs the project manager in one message: theme, grid, paylines, RTP target, volatility, the free-spin idea, the deadline. It commissions a GDD from the product manager, reviews it, then creates the epic and the first tickets in Jira and assigns them. Ends with a GDD in `docs/gdd/`, a Confluence page, and a board. No code. Twenty minutes.

> **Gate 1 — the lead reads the GDD.** Sign it off, or write notes into `docs/review/` and send it back. Nothing downstream starts; the mathematician is explicitly blocked on the RTP target coming out of this document.

**2. Math huddle — mathematician, backend**
The longest and most valuable session. The mathematician designs reel strips and a paytable; backend implements the evaluator; they simulate, measure, and iterate, messaging each other every round. Nobody else is spawned because nobody else can help. Ends when `measured_rtp` lands inside tolerance and `math-spec.json` is at v1.0.0.

> **Gate 2 — the lead signs the math freeze.** Read the RTP report and the paytable. Once signed, the spec is frozen and art and client work begin — so this is the last cheap moment to change a payout.

**3. Art pass — artist, frontend**
The artist reads the frozen spec for the symbol list, produces or briefs the art, and fills in the manifest. Frontend wires symbols into the reel scene and builds the paytable screen from the spec's real numbers. Can run in parallel with the next session given the terminals.

**4. Build crew — backend, frontend, artist**
Feature construction: free-spin trigger and retrigger, win presentation, sound hooks, responsive layout, the round API. Three folders, three owners, no file collisions by construction. Tickets move Open → In Progress → Resolved → Lead Review, with the completion hook refusing anything whose tests fail or that touched another agent's folder.

> **Gate 3 — the lead plays the game.** Not a code review: open it in a browser and spin. Reels, win lines, free spins, the paytable screen, sound. Everything listed becomes a Rework ticket at high priority, and Rework gets picked up before anything in Open.

**5. Release crew — qa, devops, project-manager**
QA replays the maths independently, checks every payline value against the paytable, and verifies the client presents exactly what the server paid. Tickets go to QA Testing.

> **Gate 4 — the lead checks the check.** Read QA's test report and play it. The question is not "did QA pass it" but "did QA verify what it claims to have verified". Only after signing does anything move to Integration Pending and reach DevOps.

DevOps then builds, registers the lobby entry, deploys to staging, and appends to the Confluence deployment page. The PM closes the tickets.

**6. Full review — all eight, read-only**
Before production. Spawn all eight with read-only tools and ask each to report risks from its own angle. This is the one session where eight is the right number, because you want eight different lenses and none of them writing. Then a final release-crew session to push to production.

**Why the order is not negotiable:** the maths freezing before art and client work is the load-bearing constraint. A symbol payout that changes after the artist has produced the paytable graphic and frontend has built the win presentation means redoing both. Slot production is maths-first, and the agent team should follow the same discipline a human team does.

---

## Guardrails

With eight agents, "it said it was done" is worth nothing. Exit code 2 in a hook blocks the action and hands the script's output back to the agent as feedback, so a check becomes a correction. This is the *machine* gate; the lead's [review gate](#your-review-gate) is the *human* one, and they do different jobs — the hook catches what a script can prove, the lead catches what only playing the game reveals.

**`.claude/hooks/gate.sh`** — wired to `TaskCompleted`

```bash
#!/usr/bin/env bash
# Exit 0 allows the task to complete. Exit 2 blocks it and sends
# everything on stdout back to the agent as feedback.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

CHANGED=$(git diff --cached --name-only; git diff --name-only)

# ---- 1. Boundary check: did an agent write outside its folder? ----
# Two different top-level discipline folders in one change is almost
# always a boundary violation, not a legitimate cross-cutting edit.
TOPS=$(echo "$CHANGED" | grep -oE '^(math|server|client|assets|qa|deploy)' \
       | sort -u | wc -l | tr -d ' ')
if [ "$TOPS" -gt 1 ]; then
  echo "This change spans more than one discipline folder:"
  echo "$CHANGED" | sed 's/^/  /'
  echo "Split it. Keep your own folder's changes and message the"
  echo "owner of the other one. See .claude/OWNERSHIP.md."
  exit 2
fi

# ---- 2. RTP gate: the maths must still prove itself ----
if echo "$CHANGED" | grep -qE '^math/'; then
  RTP_CHECK=$(python3 - <<'PY'
import json, sys
s = json.load(open("math/math-spec.json"))
tgt = s["target_rtp"]; tol = s["rtp_tolerance"]
sim = s.get("simulation", {})
got = sim.get("measured_rtp"); spins = sim.get("spins", 0)
if got is None:
    sys.exit("math-spec.json has no measured_rtp. Run the simulation.")
if spins < 10_000_000:
    sys.exit(f"Only {spins:,} spins simulated. Use at least 10M.")
if abs(got - tgt) > tol:
    sys.exit(f"RTP out of tolerance: measured {got:.5f}, "
             f"target {tgt:.5f}, tolerance {tol}.")
PY
  ) || { echo "$RTP_CHECK"; exit 2; }
fi

# ---- 3. Manifest integrity: every id resolves, every symbol has art ----
if echo "$CHANGED" | grep -qE '^assets/'; then
  MISSING=$(python3 - <<'PY'
import json, os
m = json.load(open("assets/manifest.json"))
gone = [a["id"] for a in m["assets"]
        if not os.path.exists(os.path.join("assets", a["path"]))]
have = {a["id"] for a in m["assets"]}
spec = json.load(open("math/math-spec.json"))["paytable"]
noart = [s for s in spec if f"symbol.{s.lower()}" not in have]
if gone: print("manifest ids with no file:", *gone)
if noart: print("symbols in the paytable with no art:", *noart)
PY
  )
  [ -n "$MISSING" ] && { echo "$MISSING"; exit 2; }
fi

# ---- 4. Tests ----
if ! npm run --silent test 2>&1 | tail -40; then
  echo "Tests fail. Fix them before marking this complete."
  exit 2
fi
```

Check 2 is the one to copy first even if everything else here is skipped. It makes it structurally impossible for the mathematician to mark a ticket Resolved while the simulated RTP is off target, or on a simulation too small to mean anything. No amount of prompt discipline gets you that.

### The lead's console

| Key / command | Does |
|---|---|
| `↑ ↓` | Select a teammate in the panel |
| `Enter` | Open its transcript, then type to message it directly |
| `Esc` | Interrupt the selected teammate's turn |
| `x` | Stop the selected teammate |
| `Ctrl+T` | Toggle the shared task list |
| `/tasks` | Everything running in this session |
| `/list-agents` | Everything this session can message, including other sessions |
| `claude agents` | Agent view — all background sessions on one screen |

Past three idle teammates the surplus rows collapse into a single "N idle agents" row that `Enter` expands — common with larger crews. A hidden row means idle, not stopped. `/model` and `/fast` only ever change the lead, because a teammate's model is fixed at spawn; `/effort` does apply to the teammate being viewed.

---

## Where it breaks

Documented behavior, not bad luck.

| Symptom | Fix |
|---|---|
| Two teammates edit the same file; one's work vanishes | Teammates share one checkout — no worktree isolation. This is what the folder-per-discipline layout and the boundary check exist to prevent. |
| A ticket sits in progress forever and blocks its dependents | Teammates sometimes finish work without marking it done. Check with `Ctrl+T`, fix the status, have the PM re-sync Jira. |
| You resume the session and the crew is gone | `/resume` and `/rewind` do not restore in-process teammates. Tell the lead to spawn a fresh cast — the task list and Jira both survived. |
| The lead starts coding instead of waiting for its crew | "Wait for your teammates to complete their tasks before proceeding." It also declares victory early — tell it to keep going. |
| You asked for two agents and got five | Any subagent the lead *names* becomes a teammate while teams are on. Name the cast explicitly, say "do not spawn anyone else", keep the concurrency cap at 5. |
| Token spend far higher than expected | Cost scales linearly with **live** teammates, not roster size. Too many cast at once — that is what the crew table is for. |
| Jira and the task list disagree | Only the PM writes to either, and it re-syncs at session start. If drifted, trust Jira and rebuild the task list from it. |
| The client shows a payout the server never paid | The classic slot bug: frontend hard-coded a number instead of reading `math-spec.json`. QA's payline verification is the check; the fix is a lint rule banning numeric payout literals in the client. |
| RTP drifts after art and client work started | The maths was not actually frozen. Bump the spec version, and treat every downstream ticket referencing the old version as reopened — the PM should do this automatically on a major or minor bump. |
| The artist ships placeholder art as final | Its role file forbids it, but verify: the manifest needs a licence and source per asset, and QA should fail any asset whose licence field is empty. |
| A ticket reached QA without passing the lead's gate | Someone transitioned it themselves. Only the PM moves tickets — check the board in the first few sessions, and tell the PM to refuse skip requests and report who asked. |
| Feedback was given and the next session ignored it | Teammates never inherit the lead session's conversation. Spoken feedback evaporates. It has to land in `docs/review/`. |
| Rework piles up while new work starts | The PM is not ranking Rework above Open. Say "clear Rework before anything in Open" and it will re-rank. |
| Every Jira transition fails with an error | Almost always the state name. Jira transition names are exact — "QA Testing" is not "QA testing". Give the PM the literal strings from the board. |

---

## Build it, step by step

### Requirements, before you start

| You need | Why, and what happens without it |
|---|---|
| Claude Code, recent version | Agent teams, worktree isolation, cross-session messaging and the Task hooks all have version floors. Run `claude --version` and update first — the flags here move between releases. |
| A git repo per slot | Ownership boundaries are path prefixes and the boundary check is a `git diff`. Without git, no isolation and no gate. |
| An interactive terminal | Teammates do not spawn under `claude -p` or from the Agent SDK. This has to be a real session someone sits in front of. |
| A working test command | `npm run test` is what the completion gate calls. If tests do not run, the gate cannot gate. |
| A working RTP simulator | `math/sim/simulate.py` is what makes the mathematician verifiable rather than persuasive. Write this before spawning any agents. |
| A personal Atlassian Cloud site | Free tier gives Jira and Confluence together. You are the admin, so no approvals needed. |
| tmux or iTerm2 *(optional)* | Only for split-pane mode. Nice with three agents, unnecessary at first. |

### The order

1. **Build the repo skeleton, with no agents at all.** Create the folder tree by hand. Add `math/sim/simulate.py`, a real `math-spec.json` for one existing game, and a test command that passes. Commit it. Do this *before* any agent work — an agent team pointed at an empty repo will invent a structure, and correcting it takes longer than building it.

2. **Write `OWNERSHIP.md` and `settings.json`.** Copy both from above. Leave the hooks entries in but stub the three scripts to `exit 0` for now — prove the wiring before the logic.

3. **Write one role file and test it read-only.** Start with `mathematician.md`, but set `tools: Read, Grep, Glob, Bash` and nothing that writes. Ask it to review the existing game's math spec and say what it would change. You are testing one thing: does the job description produce the judgment you wanted? Iterate on the prose until it does. This is where the real skill lives, and it costs almost nothing.

4. **Write the other seven.** Same skeleton each time: ownership prefix, what you never touch, hand-off rule, lead-feedback block, mechanically checkable definition of done. Commit them. Still no teams enabled.

5. **Turn teams on and run a two-agent huddle.** Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `"1"`. Spawn exactly the mathematician and backend on an existing game, and ask them to find a discrepancy between the spec and the engine. Two agents, read-mostly, real code — you get to feel the panel, the messaging, the task list and the token burn with almost nothing at risk. Do not proceed until this feels controllable.

6. **Make the completion gate real.** Write `gate.sh` properly, starting with the boundary check and the RTP tolerance check. Test it by deliberately breaking the spec and confirming the agent gets blocked with useful feedback rather than a silent failure. *A gate you have not seen fire is not a gate.*

7. **Wire the review gate.** Create `docs/review/`, add the lead-feedback block to all eight role files, and make `idle-check.sh` real so an agent cannot go quiet without leaving a handoff note. Test it the same way: let an agent change a file, then watch it get sent back to write the note.

8. **Stand up your own Jira, then wire it — project manager only.** Create the free Atlassian Cloud site on your personal email, make one project, and add all the workflow states to its board: Open, In Progress, Blocked, Resolved, Lead Review, QA Testing, Rework, Integration Pending, Closed. Generate an API token and put the three values in your shell profile. Then wire `.mcp.json`, add the `disallowedTools` line to the other seven role files, and spawn *only* the project manager. Have it mirror the board into the task list — read first, write second. Only once reading works, let it create one throwaway ticket and walk it through every state, including a deliberate trip to Rework. Confirm the state names match exactly before trusting it with real work.

9. **Add Confluence and the page templates.** Same server, so no new setup. Create the space, the `_Templates` branch, and one game's five pages by hand. Then have the product manager publish a GDD from a repo file, and check the round trip.

10. **Run one real game, one crew at a time.** Take a small slot through the full six-session sprint. Resist spawning extra agents when a session feels slow — note where it hurt instead, and fix the role file afterwards. Expect the first game to be slower than doing it yourself. The second will not be.

11. **Then, and only then, consider automation.** Once the team works with a human present, the Agent SDK becomes interesting: a nightly RTP regression across every published slot, a scheduled job that opens tickets from CI failures, a webhook that briefs the PM when a Jira epic is created. That is a different product from a crew you supervise, and it is a poor first move precisely because it asks you to rebuild coordination you already have.

---

## Sources

Verified against the Claude Code documentation on 26 August 2026:

- [Agent teams](https://code.claude.com/docs/en/agent-teams)
- [Subagents and frontmatter](https://code.claude.com/docs/en/sub-agents)
- [Worktrees](https://code.claude.com/docs/en/worktrees)
- [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging)
- [MCP](https://code.claude.com/docs/en/mcp)
- [Running agents in parallel](https://code.claude.com/docs/en/agents)

Agent teams are experimental; flags and behavior move between versions, so check against the installed version. The Atlassian endpoint URL and plan requirements come from Atlassian — deliberately not guessed here. The site URL, email and workflow state names are placeholders until supplied.
