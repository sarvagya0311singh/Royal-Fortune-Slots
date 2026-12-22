# Royal Fortune Slots — Architecture

**Platform:** Royal Fortune Slots · **First slot:** Synth Run (`synth-run`)
**Owner:** Sarvagya Singh · personal learning project · not commercial, not organisational work
**Status:** design agreed, nothing built · **Date:** 28 Aug 2026 · **Rev 3**

> **2026-11-24 · Step 37 · The first slot was renamed** from **Dragon Run** (`dragon-run`) to
> **Synth Run** (`synth-run`) — the name, the id, the folder, the packages, the routes and the
> Lambda. This document now describes the system under the new name. Lines that record history
> (the §13 and §14 rows of steps already built, and the "old words" notes) keep the old name,
> because they say what happened under it. Why, and what moved: `docs/decisions.md`, step 37.

This document is the authority on *how the system is shaped* — the repository, the
services, the contracts between them, and the order things get built in.

The **Slot Project Design Brief (rev 2)** remains the authority on *what the game is* —
layout coordinates, screen inventory, symbol set, spin model, state machine. Where the two
disagree, this document wins, and every such case is listed in `ERRATA-design-brief.md`.

---

## Contents

1. [How this project is governed](#1-how-this-project-is-governed)
2. [Two projects, three phases](#2-two-projects-three-phases)
3. [The repository](#3-the-repository)
4. [Three tiers and the dependency rule](#4-three-tiers-and-the-dependency-rule)
5. [Services](#5-services)
6. [The client](#6-the-client)
7. [Session, connection and the round](#7-session-connection-and-the-round)
8. [The maths](#8-the-maths)
9. [Money, the wallet, and XP](#9-money-and-the-wallet)
10. [The state machines](#10-the-state-machines)
11. [Presentation and timing](#11-presentation-and-timing)
12. [The contracts](#12-the-contracts)
13. [Build order — phase 1 part 1](#13-build-order--phase-1-part-1)
14. [Build order — phase 1 part 2](#14-build-order--phase-1-part-2)
15. [Phase 2 — the agent system](#15-phase-2--the-agent-system)
16. [Phase 3 — automation](#16-phase-3--automation)
17. [Deferred, and why](#17-deferred-and-why)
18. [Quick reference](#18-quick-reference)
19. [The player's state in a game, and free games](#19-the-players-state-in-a-game-and-free-games) — step 77, design only
20. [Appendix A — the 50 paylines](#appendix-a--the-50-paylines)
21. [Appendix B — the reel strips](#appendix-b--the-reel-strips)

---

## 1. How this project is governed

This is a **learning project**. The owner's requirement is not that the game works — it is
that he understands why every file in the codebase exists, what it does now, what it will
do later, and how it is meant to be used. That constrains *how* the work is done, not just
what gets built. These rules outrank convenience, speed, and elegance.

1. **One numbered step per working session.** The build order in §13 is authoritative. A
   session implements exactly one step and stops. No building ahead. No "while I was in
   there". If a step turns out to be two steps, it is split and renumbered — not merged
   with the next one.

2. **Every new file is explained when it is created.** One or two lines: what it is, what
   it does today, what it will do later, and why it exists rather than the code living
   somewhere else. If that is hard to write, the file is probably wrong.

3. **Every change to an existing file is explained.** What changed, why it changed, and
   what would have broken if it hadn't. The owner should never have to read a diff to find
   out what happened.

4. **A decisions log.** `docs/decisions.md`, one line per choice with its reason, appended
   from step 00. When a decision is reversed later, the old line stays and a new line
   records the reversal — the history of *why* is the valuable part.

5. **The owner runs every step himself.** Each step ends with something visible on screen
   or in a terminal that can be broken on purpose — change a JSON value, type a bad offset,
   spam a button, kill the server mid-spin. A step is not done until it has been broken.

6. **Nothing is assumed.** Where a decision is genuinely open, it is raised as a question
   before any code is written, not resolved quietly by whoever is typing.

7. **Phases do not advance automatically.** Phase 2 begins when the owner says so, and not
   because phase 1 looks finished.

> **Explicit failure condition:** delivering a working slot machine in one go. That is a
> failure of this project even if the slot machine is perfect.

---

## 2. Two projects, three phases

This is really two projects that share a codebase: **a slot platform**, and **a multi-agent
development system**. The slot is built first, by hand, so that the agent system in phase 2
has a real codebase and a real architecture to work inside — rather than inventing one.

### Phase 1 — Synth Run, built solo

No agents. The owner and one assistant, one step per session, everything explained.

- **Part 1 — the slot.** Synth Run playable end to end: lobby, game screen, real server,
  real maths, real spin, real win presentation, working bet ladder and wallet, and a real
  failure-and-recovery path. HTTP transport. All state in memory; the bankroll resets to its default whenever a new session
  starts. No database, no login, no persistence.
- **Part 2 — the platform grows up.** One site-wide WebSocket replacing HTTP, connection
  liveness and reconnect, round resume, a database behind the storage interfaces, a real
  player profile and a persistent bankroll, Docker Compose for local services.

### Phase 2 — slot #2, built by the eight-agent team

A *new* slot — not a rebuild of Synth Run — produced by the agent roster described in
*Eight Agents, One Slot*, inside the same repository and the same architecture. RTP,
volatility and the maths simulation enter here, because that is what the mathematician
agent exists to do. The owner watches every agent action and every agent decision is
explained to him, exactly as in phase 1.

AWS deployment also lands in this phase.

### Phase 3 — automation

Only once the agent team works reliably with a human present. Scheduled RTP regressions,
tickets opened automatically from CI failures, Jira and Confluence as the durable system of
record. Nothing here is designed yet, deliberately.

```mermaid
flowchart LR
    P1A["Phase 1 · Part 1<br/>Synth Run<br/>built by hand"]
      --> P1B["Phase 1 · Part 2<br/>sockets, database,<br/>profile"]
      --> P2["Phase 2<br/>slot #2 by 8 agents<br/>+ RTP + AWS"]
      --> P3["Phase 3<br/>automation"]
```

**The owner decides when each arrow is crossed.**

---

## 3. The repository

One git repository, one **pnpm workspace**. Not one repo per slot.

### Why one repository

The hundred-slot problem in the design brief §12 is caused by every slot owning a *copy* of
the engine. In a workspace monorepo there is exactly one copy of the kernel and every game
imports it by path, so drift is not prevented by discipline — it is impossible. Versioning
between slots only becomes necessary the day two slots must run *different* engine builds,
which is far away.

Two more reasons, both practical:

- **Phase 2 needs it.** Agent teammates share a single working tree. Ownership is enforced
  by path prefix and checked with `git diff --name-only`. Split the games into separate
  repositories and the agents cannot see each other's work at all.
- **Splitting later is cheap; merging later is not.** Extracting a game into its own repo is
  a folder move. Reconciling two repos that have drifted apart is the expensive direction.

### Why pnpm

pnpm refuses to let a package import something it has not declared. §4's dependency rule is
therefore enforced at install time rather than by a lint rule somebody has to keep working.
It also has `pnpm deploy`, which extracts a single service plus exactly its dependencies
into a self-contained folder — which is the Lambda zip and the Docker image, with nothing
else from the repo inside it.

If pnpm is ever abandoned, migrating back to npm is deleting two files and adding a
`workspaces` array. It touches no application source. The decision is reversible.

### The tree

```text
royal-fortune-slots/
├─ client/                         the web app — one bundle, two screens
│  ├─ src/core/                    TIER 1 · client kernel
│  │   app.ts                        Pixi Application, ticker, devicePixelRatio
│  │   stageFit.ts                   scale-to-fit + letterbox. THE ONLY MODULE THAT
│  │                                 READS window.innerWidth (§6.0).
│  │   layout.ts                     every coordinate in the game, in one object
│  │   layoutAudit.ts                re-checks layout.ts's literals against the art
│  │   assets.ts                     atlas loading, critical vs deferred lanes
│  │   money.ts                      integer formatting: 1.25M / 84.12B / 100T
│  │   SpinSource.ts                 the transport contract (see §12)
│  │   fsm/                          GameStateMachine, states, transitions
│  │   net/                          HttpSpinSource (part 1) → SocketSpinSource (part 2)
│  │   registry.ts                   name → module map for reels, bars, features
│  ├─ src/ui/topbar/               the shared top bar (see §6.3)
│  │   TopBarModel.ts                balance, level %, active route
│  │   TopBarController.ts           clicks, enable/disable, state changes
│  │   TopBarDomView.ts              rendered in the lobby
│  │   TopBarPixiView.ts             rendered on the game screen
│  ├─ src/lobby/                   plain DOM/CSS. No Pixi is imported here.
│  │   LobbyScreen.ts                lifecycle: when the view exists, what feeds it
│  │   LobbyDomView.ts               draws. Knows nothing about time or the network.
│  ├─ src/game/                    the game SCREEN (see §6.5). Named after the
│  │   GameScreen.ts                 thing, not after the router — lifecycle; the
│  │                                 ONLY dynamic import() of the renderer is here,
│  │                                 and that edge is what keeps Pixi off the lobby.
│  │   GameScene.ts                  draws. The whole renderer chunk hangs off it.
│  ├─ src/router/                  route → screen, and screen teardown
│  │   Screen.ts                     the lifecycle contract (§6.5)
│  │   Router.ts                     URL in, screen out. ~60 lines, no dependency.
│  └─ public/                      index.html, placeholder-free static shell
│
├─ services/
│  └─ platform/                    long-running. Session, catalog, wallet, rounds.
│     src/session/                   open, resume, heartbeat, idle timeout
│     src/wallet/                    balance, debit, credit
│     src/rounds/                    round records, idempotency
│     src/catalog/                   which games exist
│     src/storage/                   Repository interfaces + InMemory implementations
│
├─ packages/
│  ├─ contracts/                   TS types + JSON schemas shared by client and server
│  ├─ math-engine/                 pure functions. No I/O, no Pixi, no HTTP.
│  └─ (ui-bar-classic, reels-classic … TIER 2, extracted at slot #2)
│
├─ games/
│  └─ synth-run/                  ONE GAME = ONE FOLDER = one vertical slice
│     ├─ manifest.json               what this slot IS — roles, grid, canvas, assets
│     ├─ math/                       reelStrips · paylines · paytable · betLevels ·
│     │                              symbols · config      ← the only place numbers live
│     ├─ assets/                     atlases, audio (placeholders until real art arrives)
│     ├─ client/                     this slot's scene, theme, reel binding
│     └─ service/                    this slot's own service — a Lambda-shaped function
│
├─ docs/
│  ├─ decisions.md                 one line per decision, with its reason
│  ├─ steps/                       one file per build step: what was made and why
│  ├─ review/                      handoff and review notes (phase 2)
│  └─ gdd/                         game design documents (phase 2 onward)
│
├─ qa/                             independent verification (phase 2)
├─ deploy/                         Dockerfiles, AWS, CI (phase 2)
├─ .claude/                        agent role files, hooks, settings (phase 2)
├─ pnpm-workspace.yaml
└─ package.json
```

### Ownership map

This is what makes phase 2 work, and it costs nothing to adopt now. Every path has exactly
one owner. Written as prefixes so it is checkable with `git diff --name-only`.

| prefix | owner | everyone else |
|---|---|---|
| `games/*/math/**` | mathematician | read |
| `games/*/service/**`, `services/**`, `packages/math-engine/**` | backend | read |
| `client/**`, `games/*/client/**` | frontend | read |
| `games/*/assets/**` | artist | read |
| `packages/contracts/**` | backend (changes announced to all) | read |
| `docs/gdd/**` | product-manager | read |
| `docs/sprint/**` | project-manager | read |
| `docs/decisions.md`, `docs/review/**` | everyone | append only |
| `qa/**` | qa | read |
| `deploy/**`, `.github/**`, root configs | devops | request only |

> **2026-12-11: SUPERSEDED BY `docs/team/ownership.json`** (step 74, the owner's ruling T2). That
> file is now the map the machine reads. `pnpm ownership` (run by `pnpm lint`) proves every file has
> exactly one owner, and `pnpm gate <agent>` is the prefix → owner check the note below asks for. It
> differs from this table. The five agents own only `docs/board/**`, `docs/handoffs/TEMPLATE.md` and
> their own handoff notes (project-manager), `docs/gdd/**` (product-manager), `games/*/math/**` and
> `tools/sim/**` (mathematician), `games/*/service/**` (backend) and `games/*/client/**` (frontend).
> Everything else is the lead's (the owner's), until an agent is given it: `client/**`
> (the kernel and the shared game screen), `services/**`, `packages/**`, `tools/**`, every game's
> assets, and the documents the lead keeps. This table is kept as phase 1 wrote it.

> **Note for phase 2:** the `gate.sh` boundary check in *Eight Agents, One Slot* counts
> distinct top-level folders in a diff. That does not work here, because a game is a
> vertical slice and `games/synth-run/` legitimately contains four different owners' work.
> The check must be rewritten as a **prefix → owner lookup**: a change is a violation when
> it touches paths belonging to more than one owner. This is a better check anyway.

---

## 4. Three tiers and the dependency rule

The engine is split by **how often each part is allowed to change**, not by what it does.

| Tier | What | Blast radius | Change policy |
|---|---|---|---|
| **1 — Kernel** | `client/src/core/`, `packages/contracts` | everything | additive only |
| **2 — Capability packages** | `packages/reels-*`, `packages/ui-*`, `packages/feature-*` | only slots that use them | semver each |
| **3 — Slot package** | `games/synth-run/` | one slot | diverge freely |

**Dependencies point inward only: Tier 3 → Tier 2 → Tier 1, never back.**

Two things enforce this rather than one:

- **pnpm.** A package can only import what its own `package.json` declares. A kernel file
  that tries to reach into a game simply cannot resolve it.
- **A lint rule**, added at step 00, that fails the build on an import from `core/` into
  `games/`. It exists because the message is clearer than a module-resolution error.

**The litmus test:** any `if` inside the kernel that names a game or a feature is a bug.
Search the kernel for `synth`, and every hit is a defect.

**Tier 2 is empty in phase 1, deliberately.** One example is never enough to design an
interface from. Capability packages get extracted at slot #2, when there are two real
implementations to compare.

---

## 5. Services

Two services in phase 1, with a real HTTP boundary between them. Not a monolith with
folders — separating them later is a rewrite, separating them now is free.

```mermaid
flowchart TB
    B["browser<br/>client/"]
    P["services/platform<br/>LONG-RUNNING<br/>session · wallet · rounds · catalog"]
    S["games/synth-run/service<br/>STATELESS<br/>rolls offsets · evaluates"]
    M[/"games/synth-run/math/*.json"/]

    B -->|"HTTP (part 1) → WebSocket (part 2)"| P
    P -->|"request → response<br/>plain HTTP in dev,<br/>SigV4-signed HTTPS to a<br/>Function URL in AWS"| S
    M -.->|read at load| S
    M -.->|read at load| P
```

> **The arrow P → S was relabelled at step 35.** It read *"request → response · a function call in
> dev, a Lambda invoke in AWS"*. Neither half was what the code does: in development the platform
> has always called the slot service over HTTP (`fetch` to `SLOT_SERVICES`, never an in-process
> function call), and in AWS it calls the function's **Function URL** over HTTPS — the deployment
> ruling of 2026-11-22 — not the Lambda Invoke API. With `AWS_IAM` auth every such call is signed
> (§5.2).

### 5.1 The platform service — long-running, stateful

Owns everything that must remember something: the session, the player's balance, the round
records, the catalog of games. In phase 1 part 2 it also owns the WebSocket, the heartbeat
and the idle timer.

It is a normal Node process. It is **not** a Lambda, and it never will be, because a Lambda
cannot hold a connection open or remember anything between invocations.

### 5.2 The slot service — stateless, Lambda-shaped

Given a bet level and the game's maths, it rolls five offsets and evaluates the result. It
holds no state, has no memory of the previous spin, and touches no player data. Input in,
result out.

That shape is not an accident. It is what makes:

- **Lambda deployment trivial** — the function *is* the handler.
- **The golden-hash test possible** — a whole slot's behaviour collapses to one hash,
  because the maths is a pure function of its data (§13 step 23).
- **The phase-2 mathematician's simulation possible** — a hundred million spins is a loop
  around a pure function, with no server running.

In development it runs as its own process behind a thin HTTP wrapper, so the boundary is
real and you can `curl` it directly.

**How the platform calls it (step 35).** The platform reaches a slot service by HTTP at the
address `SLOT_SERVICES` gives it — `pnpm slot`, `pnpm slot:lambda`, the Compose `slot` container
or, in production, the game's Lambda **Function URL**, whose auth type is `AWS_IAM`. When
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_REGION` are set, **every** call (the config
GET and the spin POST — the only two) is signed with AWS Signature Version 4, service `lambda`
(`services/platform/src/slot/sigv4.ts`); one key without the other stops the platform at boot.
With neither key, the calls are unsigned and exactly what they were before step 35 — which is
what development and Compose use, because nothing local checks a signature. AWS accepting the
signature is step 36's measurement, not step 35's.

### 5.3 Why this split, rather than one server

Because the two halves have opposite requirements. The session must remember; the spin must
not. Putting them together means either the spin logic drags session state around, or the
session logic gets redeployed every time a payout changes. Separating them means the slot
service can be deployed per-game (phase 2's Lambda-per-slot), while the platform service is
deployed once for the whole site.

It is also the shape microservices actually want: **one service per thing that has its own
lifecycle**, not one service per noun.

### 5.4 Production — where each piece runs (step 40)

The deployment rulings of 2026-11-22 (`docs/decisions.md`), made real and measured at step 40.

| piece | runs on | built from | reaches |
|---|---|---|---|
| **client** | Railway service `client` — nginx 1.27 with `client/nginx.conf` (§13's two hosting rules) | the root `Dockerfile`, stage chosen by the service variable `RFS_SERVICE=client`; `VITE_PLATFORM_URL` (the platform's public `https://` address) baked in at build | the platform, from the player's browser, over HTTPS and `wss://` |
| **platform** (§5.1) | Railway service `platform` — `node dist/index.js` on Railway's injected `PORT` | the same `Dockerfile`, `RFS_SERVICE=platform` | Postgres over Railway's **private network** (`postgres.railway.internal`, plain TCP); each game's slot service over HTTPS, SigV4-signed |
| **Postgres** | Railway's managed PostgreSQL, image `ghcr.io/railwayapp-templates/postgres-ssl:17`, one 0.5 GB volume, no public access | never built by us; the platform migrates it at boot | — |
| **slot service** (§5.2), one per game | AWS Lambda `rfs-synth-run` in `ap-southeast-2`, behind a Function URL with `AWS_IAM` auth | `pnpm deploy` in Docker (steps 36–37), uploaded by hand — never by Railway | nothing |

- **Railway builds from GitHub, branch `main`**, each service on its own: a commit rebuilds a
  service only when it touches one of that service's **watch paths**, so a client change never
  restarts the platform, and a docs-only commit builds nothing. Development is on `dev`; `main`
  moves only by the owner's merge (step 39's ruling).
- **Railway's region is `iad` (US East)**, chosen by Railway on the Free plan; the Lambda is in
  Sydney (the only region this AWS project allows Lambda in), so each spin crosses the Pacific
  — ~220 ms warm inside the platform (debt 112).
- **A deployment goes live only after its healthcheck passes** (`/games` on the platform, `/` on
  the client); a deployment that refuses to start leaves the previous one serving.
- **Free plan, Serverless on** for client and platform: an idle service sleeps and the next
  request wakes it.
- **Every Railway setting lives in the dashboard, not in git** (debt 121); `docs/steps/40-railway.md`
  lists each one and is updated with every change.
- **RUNBOOK (step 50): when a release changes the contract, deploy the PLATFORM before the
  client.** A newer platform serves an older client (every addition is a new field the old client
  ignores); a newer client against an older platform meets missing fields. If the order is ever not
  kept, the client shows "—" and logs one warning ("the platform is older than this client") rather
  than the word "undefined" (`core/serverText.ts`).

---

## 6. The client

One bundle, two screens, one router.

### 6.0 The whole site is one 1180 × 800 stage

Not just the game screen. **The lobby lives inside the same fixed 1180 × 800 logical stage**,
scaled to fit the browser window with letterboxing, and the window's extra space is empty
background. The lobby is still DOM, but that DOM sits in a 1180 × 800 container that receives the
same scale transform the game canvas does.

This is what makes the top bar's promise literally true. A bar that stretched to the browser width
in the lobby and was fixed at 1180 in the game would be two different bars wearing the same name.
One stage everywhere means one bar everywhere, at one scale, with nothing to drift.

### 6.1 Lobby — plain DOM/CSS

No Pixi is imported on the lobby path. A visitor who never opens a game downloads no game
engine and no atlases. This is the reason the lobby is DOM at all, and it is worth
protecting: an accidental `import` of anything from `core/app.ts` into the lobby undoes it.

**The FEATURED card (step 39).** The catalog's **first** entry is featured — a stand-in for
"most popular" until there is data to rank by. Its key art fills the hero column under the
MOST POPULAR badge, at the column's exact 380 × 560, as a `<button>` that opens the game like a
tile does; that game gets no tile, and the other entries fill the tile slots. The art is found
**by convention**, never by name: the id `lobby.hero.<catalog id>` in that game's own
`/games/<id>/assets/manifest.json`, loaded as JSON only (`loadGameArt`) and painted by the DOM
asset path — still no renderer on the lobby path. If the pack fails to load or has no such id,
the hero column stays empty, the game falls back to an ordinary tile, and one warning names the
id. Hover lifts the card and glows it, press sinks and dims it, and an idle glow breathes unless
the player asked for reduced motion — `translateY` and `filter` only, never a scale; the offsets
live in `core/layout.ts` (`lobby.featuredCard`). The glow is a CSS stand-in until an artist
supplies hover art. (Before step 39 the hero column was held EMPTY by the step-04 ruling — "one
game cannot be 'most'" — and every game was a placeholder tile.)

**The two screens have DIFFERENT BOTTOM BARS, and they are different heights.** They are
easy to conflate, they have been conflated in this document before, and the eight pixels
between them are load-bearing:

| | height | what it is | asset |
|---|---|---|---|
| **lobby** | **86** | reserved space. Nothing is drawn in it in v1 (design brief §1.6). | none at all |
| **game screen** | **78** | a real element at (0, 722) | `bar.bg` |

Everything above each bar derives from its own bar's height, which is why the two are never
interchangeable: the lobby's middle region is `800 − 66 − 86 = 648` and the game screen's is
`800 − 66 − 78 = 656`. `core/layout.ts` names them separately, eleven lines apart
(`LOBBY_BOTTOM_BAR_HEIGHT`, `GAME_BOTTOM_BAR_HEIGHT`), and derives both middles rather than
typing either — so the code cannot conflate them even if a document does. Every "78 at
y 722" in these documents is the game's; every "86" is the lobby's.

### 6.2 Game screen — Pixi

Boots when a tile is clicked. Background, reel frame, the 3×5 grid, the bottom bar, the
payline overlay. Teardown is a first-class requirement, not an afterthought: leaving the
game must remove **every listener the visit created** and destroy every texture it made,
and entering and leaving ten times must not grow memory.

**"Every listener" is deliberately not a number, because the number moves.** What a visit
creates today: two `ticker` listeners, one `window` listener (`pointerup`, Pixi's own), and
one `MediaQueryList` listener — the devicePixelRatio watcher in `core/app.ts`. There used to
be a second `window` listener, a `resize` handler, and it left when the renderer stopped
being sized to the window (§6.0). **The rule did not change when that count did**, which is
the point: the grade is that nothing grows per visit, measured from the browser rather than
asked of the app.

**Destroy what the visit MADE, and nothing it BORROWED.** A scene's textures are its own; the
decoded `TextureSource`s behind them belong to the shared asset cache and outlive it. Releasing
those on the way out is the failure mode that looks like success — the picture is
pixel-identical on the next visit and every counter reads correctly, while every image is
silently decoded again on every entry.

### 6.3 The top bar — one model, one controller, two views

The 1180 × 66 top bar is identical on both screens and must never change shape between
them. But the lobby is DOM and the game is Pixi, so the *rendering* cannot be shared.

```mermaid
flowchart LR
    M["TopBarModel<br/>balance · level % · active route"]
    C["TopBarController<br/>clicks · enable/disable"]
    D["TopBarDomView<br/>lobby"]
    P["TopBarPixiView<br/>game screen"]
    L[/"core/layout.ts<br/>bar geometry"/]

    M <--> C
    C --> D
    C --> P
    L -.-> D
    L -.-> P
```

- **`TopBarModel`** holds the state: balance, `level` / `xp` / `xpToNext` (§9.7), and which
  route is active. The bar fill and the `66% TO LEVEL 5` caption are *derived* from the last
  three — the model stores facts, never percentages.
- **`TopBarController`** turns clicks into intent and pushes state changes to whichever
  view is mounted. `home` is disabled in the lobby and enabled in the game — derived from
  the model's route, never from a flag someone sets by hand.
- **Two views** implement the same small interface. Both read their geometry from
  `core/layout.ts`, so a change to the bar's dimensions moves both and they cannot drift
  apart in position.

This is the first place in the build where separating a model from its view earns its keep,
and it is deliberately early in the order (steps 02 and 08) for that reason.

**"Inert" is a state that gets built.** `profile`, `store` and the hamburger menu are all drawn,
positioned and log a click. The level bar sits at a fixed percentage. The layout is complete even
where the behaviour is not.

### 6.4 Assets — nothing is drawn in code, nothing stretches

Two rules, and together they are why art can be replaced without touching a line of source.

**Everything is loaded by manifest id.** `assets.get('symbol.pic1')` — never a path, and never a
`Graphics` call standing in for something an artist will eventually draw. `assets/manifest.json`
maps each id to its file, pixel size, anchor, frame count, licence and source. An asset with an
empty licence field is a launch blocker.

**Nothing is 9-sliced and nothing stretches.** Every button, pill and box is one fixed-size image
at its final dimensions, and **the text shrinks to fit inside it** rather than the box growing
around the text. The balance pill is 250 × 52 and holds `1,000,000,000,000` at full size; a longer
number reduces the type, it does not widen the pill. One `fitText(text, maxWidth)` utility serves
the balance, the win box and the bet value.

The placeholder pack already exists — generated assets at @1x and @2x, three atlases, two
manifests, the generator that produced them under `tools/assetgen/`, and `docs/ART-BRIEF.md`
specifying every file and its exact size for whoever draws the real art. **No build step is ever
blocked on art.**

**The reproducibility primitive is PIXEL identity, not BYTE identity.** The check is
`tools/assetgen/verify.py`, and it is not `git status`. PNG byte-identity is a property of the
encoder, not of the art: step 03 measured twelve assets coming back byte-different and
pixel-identical on a *correct* regeneration, because that machine's Pillow links zlib-ng where
the committed pack was built against ordinary zlib, and DEFLATE has many valid encodings of the
same data. A check that fails on a correct run gets ignored, and an ignored check is not a check.

Two tiers, because the measurement said two tiers is what is true: **assets with no rendered text
must be pixel-identical, exactly, with no tolerance**; assets *with* rendered text have a measured
per-asset envelope, because glyph rasterisation differs across platforms. And "pixel" means the
maximum delta across **all four channels** — comparing RGBA images with `getbbox()` or `convert('L')`
are both traps, and `verify.py`'s header documents them.

**The baseline is HEAD.** An authorised art change is therefore committed, and the reason it was
authorised is written in `docs/decisions.md` in the same pass. A baseline that moves without a
recorded reason is how a reproducibility check quietly stops meaning anything.

### 6.5 The screen lifecycle — `Screen`, `Router`, `ResolveScreen`

**URL in, screen out, and exactly one screen mounted at a time.** About sixty lines, in
`client/src/router/`, with the interface in a file of its own next to the machine that drives
it — the same split `SpinSource` and `Repository` have, and for the same reason: the interface
is what other code depends on.

```ts
type Navigate      = (path: string) => void;
type ResolveScreen = (path: string, navigate: Navigate) => Screen;

interface Screen {
  mount(container: HTMLElement): void;   // build into `container`
  teardown(): void;                      // undo `mount` completely
}
```

**`mount` is SYNCHRONOUS and returns nothing.** That is a decision, not an omission, and it is
the load-bearing one. A screen that needs the network — the lobby needs the catalog, the game
screen needs a code chunk and an asset pack, and from §11 a slot config — starts that work
inside `mount` and fills itself in when it lands. Three reasons:

1. It is the ordering rule applied to a screen instead of to the page: **build first, then touch
   the network**, so a dead service costs you the contents and not the frame. An `await` in the
   router reverses that for every screen at once.
2. An awaited mount turns a click during a slow mount into a race **the router** has to
   arbitrate — queue, cancel or ignore. None of the three is obviously right, and the router is
   the wrong place to decide, because only the screen knows what its in-flight work was.
3. It puts cancellation where it belongs. `teardown` must abandon whatever `mount` started,
   which is exactly what §6.2 is graded on, and making it the screen's job from the first
   implementation means later screens inherit the habit rather than inventing it.

**`teardown` must REMOVE what `mount` added**, not hide it: DOM nodes, listeners, timers, and any
in-flight request's right to write into the screen. "Still there but invisible" is the failure
this interface exists to prevent. The standard shape for the async half is to capture what the
run was started for and re-check it after every `await` — and a continuation that has already
created something expensive (a WebGL context) must **destroy it**, not merely return.

**Who knows what.** `main.ts` supplies `ResolveScreen` and is the only place that knows both what
a path is and what a screen is; the router decides *when* a screen is swapped, never *which*. A
screen is handed the `navigate` FUNCTION rather than the Router, so it depends on one call
signature instead of a class — which is what keeps the import graph acyclic (`main → Router →
screen`, no edge back) and is why a screen must not be able to import `Router.ts`. A screen that
could reach the router that mounted it would make "the router owns the lifecycle" untrue.

**The router does not validate.** An unknown path resolves to a game screen for that id, and the
thing that actually knows how to load a game reports that it cannot (§6.2). Validation that fails
open — refusing a perfectly good URL because a catalog fetch was slow — is worse than none.

---

### 6.5a Popups — one shared dark cover (step 50)

**THE STANDING RULE: every popup sits on the shared dark cover; art never bakes a background
behind a popup.** The cover is `COVER` in `client/src/ui/cover.ts` — near-black, `rgba(0, 0, 0,
0.80)` — defined once, and `createCover` is the only maker of an overlay root: full stage, that
colour, blocking every press underneath and closing nothing. A popup over another overlay draws its
OWN cover, so the layer behind darkens again. The layer order is `Panel.ts`'s `LAYER` table (the
account-deleted notice 1001 over the connection overlay 1000 over every popup). Enforced twice:
`pnpm lint` runs `pnpm covers` (only `cover.ts` may give an element `data-overlay`), and in DEV
`watchCovers` reports any element that covers the stage at a popup layer without the cover.
`FsmOverlay` (§10.6's DEV readout) is not a popup: it sits in a corner, takes no presses and must
not darken the game it describes, so it does not use the cover.

### 6.6 The slot model — the client holds no maths files

**No maths ships with the client, ever.** On entering a slot, the slot service sends the
whole machine config in one response — reelset, paytable, paylines, bet levels, symbol
list, default bet. The client parks it in a `SlotModel`, uses it while playing, and destroys
it on exit.

Consequences, all intended:

- `games/synth-run/math/` is the single place any number is edited. There is no second
  copy in a `public/` folder to fall out of sync.
- The client cannot spin without the server. That is correct — money is never decided in a
  browser.
- The client's copy of the paytable is **for display only** (the info screen, later). It is
  never used to decide what a spin paid.

The edit loop is: change a JSON file → restart the slot service → re-enter the slot → the
game has changed. No rebuild.

### 6.7 A game's own client code — the smallest seam (step 93)

**The need.** Viking Raid's free games need screen behaviour that is THE GAME'S (the owner's principle,
§19): a counter, popups, games that play by themselves, a running total. The kernel (`client/src/core`,
`client/src/game`, `client/src/ui`) must name no game and no feature. This section is the whole of what
joins the two. **It serves Viking Raid's gate-1 decisions and nothing else.** Every item below names the
GDD line that needs it; an item with no such line is not built.

**Where a game's client code lives:** `games/<id>/client/index.ts`, the frontend's folder
(`docs/team/ownership.json`). It exports two functions (the second since step 97):

```ts
export const attach: AttachGameClient = (kernel) => ({ entered, roundStarted, landed, rested });
export const rulesSection: SupplyRulesSection = (gameData) => ({ picture, title, sentences }); // or null
```

**`rulesSection` (step 97; GDD D31, the owner's Q60 a)** supplies ONE section for the paytable's RULES page,
placed after the wild's (`paytableContent.rules.supplied`, `core/layout.ts`): a manifest id in the game's own
pack, a title, and one to three sentences made from `SlotDefinition.gameData` (§19.4). The kernel calls it once
per entry and draws what it gets, knowing only that shape. It is not one of the round's moments, so it still
answers after `attach`'s code has been dropped. If it throws, names a picture the pack has not got, or gives
more lines than the page holds, the kernel logs it and shows no section; the paytable still opens.

**How the client finds it without naming a game.** `client/vite.config.ts` already walks `games/*/assets`
for the art. The same file now walks `games/*/client/index.ts` and gives the client ONE generated module,
`virtual:rfs-game-clients`: a map from game id to a lazy import. `game/gameClients.ts` looks the id up.
- The list is made by the BUILD, so no file under `client/src` holds a path into `games/` or a game's
  name, and the import rule of §4 stands with no exception.
- Each game's code is its own chunk, fetched beside the renderer on entry: a Synth Run player never
  downloads Viking Raid's.
- Rejected: a hand-written registry in `client/src` (a kernel file naming games, and an edit per game);
  `import.meta.glob('../../../games/…')` (a path into `games/` inside the kernel, which the lint rule
  cannot see); the platform's catalog naming a script URL (the server would choose code the browser runs).

**What the kernel offers** (`GameKernel`, `core/gameClient.ts`): six calls, and the server's data.

| call | what it does | who needs it |
|---|---|---|
| `setPlate(text or null)` | the one reserved region above the reels, `game.plate` in `core/layout.ts`: live text, shrunk to fit; the art is the game's own `game.plate`, when its pack has one | D20, D38: the counter |
| `holdControls(held)` | while held, the bet stepper, `i`, the profile, settings and SPIN do nothing; STOP, turbo and home stay live | D13, D27, D28 |
| `popup(view)` | one popup on the shared dark cover (§6.5a), on the platform's plate, with one button, or none and a time after which it closes itself | D19, D22, D37 |
| `requestFreeRound()` | asks for the next round. The kernel starts it when the machine is at rest, the connection is up, the game is revealed and no popup is open, and ONLY while the server's last word was `nextRound: free`; otherwise it is ignored and logged | D25, D29, D39 |
| `stopAutoplay()` | autoplay off | D26 |
| `showTotal(label, coins)` | writes a figure THE SERVER SENT into the win box, until the next round | D21, D37, D42: the combined win |

The DATA is `slot.state`'s answer on entry and every `SpinResult`, whole and unread by the kernel (D29,
§19.4), handed over in the moments below.

**What the kernel tells the game**: four moments, each a function the game returns.

| moment | when | what the game may answer |
|---|---|---|
| `entered(entry)` | once per entry, as the game is shown, with `slot.state`'s answer; and again after a round that was NEVER PLAYED (§7.6 UNKNOWN: lost, or refused as stale because another tab moved the state), with `slot.state` asked again | — (D29, D39: straight in, no popup; with nothing due, let go) |
| `roundStarted()` | a round's reels start | — (D38: the counter drops now) |
| `landed(result)` | the reels are down, before any win is shown | how to show it: `stageAOnly` (D18, D47), the win box's label and its figure before and after (D21, D42), and `insteadOfLoss`, its words in place of a loss message on a round that won nothing (Q62, step 98); or null for "as any round" |
| `rested(entry)` | a round that landed is over on screen | — (D19, D22, D25, D37: a popup, or the next round) |

**What the kernel does by itself, from `nextRound` alone** (§19.6; a money fact, no feature named): while
the next round is free the bet stepper is locked and the box shows the locked bet, no debit is predicted
and the out-of-coins check does not apply. This holds for ANY game, with or without client code.

**What a game's client code may NOT do**, and what stops it:
- **touch money:** it is handed no balance setter, no wallet, no spin source. Coins reach it only inside
  the server's payloads, and it hands figures back only to be printed;
- **move the spin machine:** it never receives the `SpinFsm`. `requestFreeRound` is a request the kernel
  may ignore;
- **name another game, or reach into the kernel:** it may import `client/src/core/gameClient.ts` and
  `client/src/core/money.ts` (the comma formatter), and its own files. A test reads every import;
- **hold up the money when it breaks:** if any of its functions throws, the kernel logs it, lets go of the
  controls, clears the plate and the popup, and plays on without it. The server still says "free", so the
  player's own presses play the remaining rounds at the locked bet: nothing is lost.

**A game with no client code (Synth Run)** is not in the generated map. No chunk is fetched, none of the
four moments runs, and every kernel branch above reads `nextRound: paid`: it runs exactly as before.

**Failed rounds.** A free round that fails is recovered as any round (§7.6). UNKNOWN means it was never
played, so the kernel asks `slot.state` again (§19.5) and tells the game `entered`, and a request made after a failure
waits out `timing.recoveryBackoff`: a game that asks again at once can never hammer a server that is down.

**Why this is not the "Feature interface / hook list / plugin lifecycle" CLAUDE.md forbids.** That rule
waits for two real features to compare, because one can only be guessed at. This is not a guess: it is
one game's written, signed-off needs (gate 1), each row with its GDD line. It has no registration, no
priorities, no optional hooks, no lifecycle beyond the round's own, and no second user in mind. When a
second game has a real feature, the two are compared and this section is rewritten from both.
(The owner confirms this reading: QUESTIONS.md Q59.)

**Not in the seam, on purpose:** the scatter's own animation (D41, the later phase). (The RULES section, D31,
hook H6 in §19.9, was not in step 93's needs; step 97 added it as `rulesSection`, above.)

---

## 7. Session, connection and the round

> **2026-12-12 · Step 77 (design, not built):** the player's state IN A GAME — free games — and the
> `slot.state` request the client sends on entering a game are specified in
> [§19](#19-the-players-state-in-a-game-and-free-games); their recovery and reconnect in §19.5.
> **Revised at step 78:** free games are Viking Raid's own feature; the platform keeps an opaque
> per-game state and enforces only money (§19's opening note).

### 7.1 Two transports, one seam

Phase 1 part 1 uses **plain HTTP request/response**. Part 2 replaces it with **one
site-wide WebSocket**, opened when the player reaches the lobby and carrying both lobby and
slot traffic.

The swap touches **one file per seam, and there are two seams**, because everything above
them talks to `SpinSource` and `LobbySource`, not to a transport:

```ts
interface SpinSource {                                    // slot traffic — step 15
  join(gameId: string): Promise<SlotConfig>
  requestSpin(betLevel: number, clientRoundId: string,
              abandon?: AbortSignal): Promise<SpinResult>  // abandon: step 23
  balance(): Promise<number>                              // §7.5's ask — step 22
  roundState(clientRoundId: string,
             abandon?: AbortSignal): Promise<RoundStateResponse>   // §7.6 — step 23
  leave(gameId: string): Promise<void>
}

interface LobbySource {                                   // the session and the catalog — step 25
  openSession(playerId: string | null): Promise<SessionOpenResponse>   // playerId: step 29
  catalog(): Promise<GamesListResponse>
  setPlayerName(name: string): Promise<PlayerNameResponse>             // step 31 · POST /player/name · frame player.name
  deletePlayer(): Promise<PlayerDeleteResponse>                        // step 47 · POST /player/delete · frame player.delete
  setPlayerAvatar(avatar: number): Promise<PlayerAvatarResponse>       // step 53 · POST /player/avatar · frame player.avatar
  readPlayer(): Promise<PlayerProfileResponse>                         // step 53 · GET /player · frame player
}
```

> **Step 53** added the ninth and tenth questions: `setPlayerAvatar` (the avatar chooser) and
> `readPlayer` (the profile panel asks on every open, so a choice made in another tab shows there).

> **Updated at step 49 (debt 132).** The block above showed two methods, `openSession` and
> `catalog`, until step 49. Step 31 added `setPlayerName` (the seventh question the platform
> answers) and step 47 `deletePlayer` (the eighth, DELETE ACCOUNT); both travel on both transports,
> like the rest, and their contracts are in §12.0. The seam's two methods are kept as they were
> written; the two new lines are the additions.

Each seam has **two implementations**: `HttpSpinSource` / `SocketSpinSource` and
`HttpLobbySource` / `SocketLobbySource`. `main.ts` names them (`?transport=socket`, the
default, or `?transport=http`), and nothing above either seam changes when the transport does.
The state machine, the reels and the presentation do not know which one is mounted. Watching
that swap happen is the point of building it in this order — it turns the seam from a claim in
a document into something you saw work.

> **Corrected at the maintenance pass after step 29 (debt 48), on step 25's evidence.** This
> section read *"The swap touches exactly one file"* and showed a three-method `SpinSource`
> (`join`, `requestSpin(betLevel, clientRoundId)`, `leave`) with one implementation per part.
> Step 22 added `balance()`, step 23 added `roundState()` and the optional `abandon` signal on
> two methods, and step 25 measured that the session and the catalog (`core/session.ts`,
> `lobby/catalog.ts`) sat behind no seam at all (debt 17). It built `LobbySource` for them, so the
> true sentence is "one file per seam, two seams" (step 25's tests A and B). Step 15's prediction
> that `leave` "closes a subscription" did not come true: nothing is pushed, so `leave` sends
> nothing on either transport.

HTTP first also means every spin is reproducible with one `curl` line while the maths is
still being verified, which a socket cannot give you.

### 7.2 Liveness — two timers answering two different questions

These sound similar and are not.

**Heartbeat — "is the pipe alive?"** When a network link dies, neither side is told. The
socket sits there looking open; writes vanish into a buffer. So the server asks:

```
server → { t:"ping" }     every 15 s
client → { t:"pong" }     immediately, automatically
```

Two consecutive misses (**30 seconds**) and the server declares the connection dead, closes
it and releases the session.

**Idle timeout — "is a human still there?"** A player can be perfectly connected, pongs
flowing, and have walked away. After **5 minutes** with no player action, the server closes
the session with a distinct code so the client can say *session expired* rather than
*connection lost*.

> **A second distinct code (step 47, described at step 49, debt 132):** `CLOSE_ACCOUNT_DELETED`
> (4002). When a player deletes their account, the platform closes that player's OTHER connections
> in the same process with it, and since step 49 the client says *this account was deleted* rather
> than *connection lost* (§12.0). The idle code is `CLOSE_IDLE_EXPIRED` (4001).

> **The rule that makes this correct:** the idle timer is reset **only by genuine player
> input** — a spin, a bet change, a button tap, entering a slot. It is **not** reset by
> pongs, by animation frames, or by the looping payline presentation. A win cycling on
> screen is an idle game. Without this rule, a looping animation would keep a session alive
> forever.

All three numbers live in config so they can be dropped to seconds while testing the
reconnect flow, and restored afterwards.

### 7.3 Reconnect

Any socket close raises a blocking overlay with a single **RECONNECT** button. No silent
retry storm; the player asks for it. (The retry count is a config value starting at `0`, so
adding two silent retries later for wifi blips is one number, not a rewrite.)

On reconnect the player is returned to the **slot's idle screen with a fresh session** —
not to a half-played presentation. Resuming an interrupted animation across a dead
connection is a lot of machinery for a moment nobody will miss.

**But the money is never at risk**, and that is worth being precise about, because "session"
means two different things:

- The **connection session** is ephemeral. It dies with the socket. A fresh one is free.
- The **player's state** — balance, round records — is not part of it. It lives on the
  server and survives every disconnect.

### 7.4 The round — settle before you send

Every spin creates a round record that goes `OPEN → SETTLED`. The server opens the round,
rolls the offsets, evaluates, debits the bet, credits the win, and marks the round settled —
**all before the result message is sent.**

```mermaid
sequenceDiagram
    participant C as client
    participant P as platform service
    participant S as slot service
    C->>P: spin { clientRoundId, betLevel }
    P->>P: reserve the round (test-and-set on clientRoundId)
    Note over P: already known → return the stored result;<br/>do not roll again, do not debit again
    P->>S: spin { betLevel }
    S-->>P: reelStops · totalWin · events · totalBet · seed
    P->>P: check balance · debit bet · credit win · SETTLE round
    P-->>C: SpinResult
    Note over C: the reels have been spinning since the press;<br/>this only decides where they stop
```

> **Corrected after step 14, which built this and found the old diagram unbuildable.** It read
> `P->>S: spin { reelset, paytable, paylines, totalBet }`, with the platform sending the game's
> maths and the bet in coins. It can send neither. §5's own diagram says `M -.->|read at load| S`
> — the maths is read by the **slot** service — and the tier rule (§4, enforced by
> `eslint.config.js` as a deny-by-default) keeps every file in the repository out of `games/`, so
> the platform process cannot open `betLevels.json`. The old label also had the debit preceding
> the call, which the same fact forbids: `betLevel` is an **index**, and what it costs in coins is
> part of the slot service's *answer*.
>
> **Three reasons the corrected order is the right one and not merely the possible one:**
>
> 1. **The client must send an index, not an amount.** A client that states a coin amount is a
>    client telling the server what to charge it. The index is the smallest thing that cannot be
>    a wrong price (§9.4).
> 2. **Only the slot service holds the ladder**, and it must stay that way: a copy on the
>    platform would be a second source of truth for a price.
> 3. **It is strictly safer across the crash window.** A death between a debit and the upstream
>    answer would leave a player charged with nothing to show for it. Debiting after costs
>    nothing: the round is released or left OPEN, and the retry gets a fresh unpaid roll.
>
> **What it trades, stated because it is the first thing a regulator asks about:** the outcome
> exists before the money moves. That is not *observable* — the reservation precedes everything,
> and nothing outside the settlement can see the wallet between the two — but it is **auditable**,
> and the honest description of this system is "it rolls, then it charges", not the reverse.
>
> **A session-cached ladder was considered and rejected.** The platform already handles
> `betLevels` when it proxies the config (§12.1), so caching it at `join` would be cheap. It is
> rejected because §5's maths is read **at load**: a session opened before a slot-service restart
> would price against a stale ladder while the service evaluated against the new one. That is a
> second copy with a silent divergence window, and making it safe would need a mismatch guard —
> more machinery than the ordering it was meant to preserve.

So a connection that dies mid-spin cannot cost or gain the player a coin. The balance already
reflects whatever happened; the player may miss the animation, never the money.

And the piece that makes retries safe: **the client generates a `clientRoundId` (UUID) per
spin.** If the server sees the same one twice — a retry after a flaky send — it returns the
existing result instead of spinning again. That one field is what stands between the player
and a double debit, and it costs nothing on day one.

### 7.5 The balance is a prediction on the client and a fact on the server

The player presses spin and the balance in the top bar drops by the bet **immediately**, before
any server has been heard from. That is right — a top bar that waits for a round trip feels dead.

But the number the client shows is a **prediction, not a decision**. Every server message
overwrites it wholesale. The client never computes a balance it then keeps; it displays a guess
that is always replaced by an authority.

That distinction is invisible in the happy case and decisive in one specific failure:

> **The client cannot tell "my request never arrived" from "my request arrived and the reply was
> lost."** Both look identical from the browser: silence. In the first case nothing happened. In
> the second the round exists — the bet was taken, the offsets were rolled, the round was settled
> — and the player has already won or lost without knowing it.

So on failure the client **asks**. It never reverts on its own.

```
                     ┌─ revert to the pre-spin balance   ← a guess. Wrong exactly
  request failed ────┤                                      when the round did happen.
                     └─ ask the server what the balance is  ← never wrong.
```

Reverting and asking look the same when nothing happened. They differ only in the case that costs
a player money, which is the only case worth designing for.

### 7.6 What happens when a spin fails

Two scenarios that look alike from the outside and behave completely differently.

**(a) The connection is already known to be down.** The socket died, the connection machine has
left `READY`, the reconnect overlay is up and the spin button is disabled. Pressing it does
nothing — the state machine ignores the event. **No deduction, no request, nothing to recover.**
This is most of what people mean by "no internet", and it needs no special handling at all.

**(b) The connection looked fine and the request died in flight.** The only ambiguous case, and
the only one with recovery logic. After **8 seconds** with no answer the client fires
`REQUEST_FAILED`, which raises the overlay, **cancels autoplay**, and moves the machine to
`ERROR`. The reels are still spinning behind the overlay — which is honest, because the round
genuinely is unresolved.

Recovery asks a precise question rather than guessing, because every spin carries its own id:

```
RECOVERING → "what is the state of round <clientRoundId>?"

  → { state: "SETTLED", result, balanceAfterBet, balance }
        the spin did happen. Land the reels on those offsets, play the presentation,
        show that balance.  → STOPPING

  → { state: "UNKNOWN", balance }
        the server has no record of it, and no money moved: it never reached the
        server, OR the process that took it died before settling (a crash writes
        nothing — step 28). Snap the reels back to the previous grid, show that
        balance.  → IDLE
```

> **Corrected at the maintenance pass after step 29 (debt 79), on step 28's measurement.** The
> `UNKNOWN` line read *"it never reached the server."* That was the whole truth until step 28 put
> a database behind the round: a `kill -9` inside the settlement transaction writes nothing, so
> after the restart the same question finds no record of a request that **did** reach the server
> (step 28's tests D and F; step 29's test C, six kills). `UNKNOWN` is exact about the **money**
> — none moved — and over-claimed about the **request**. The client's copy `YOUR LAST SPIN NEVER
> REACHED IT` makes the same over-claim and is the owner's (debt 79's copy half stays open).

Note what falls out for free: **a dropped connection cannot cost a player a win.** If the round
happened, they see it play out late instead of losing it. That is a better outcome than any
rollback scheme, and it costs one endpoint.

An 8-second timeout is a config value. Long enough that a slow mobile network recovers, short
enough that nobody stares at spinning reels wondering whether the game is broken.

---

## 8. The maths

### 8.1 Strips and reelsets

A **reelset** is the five strips for one game mode. A **strip** belongs to one reel.
`reelStrips.json` is keyed by set name — `{ "base": [ … ] }` — so a free-spins reelset later
is a new key, not a new file format. Synth Run has one reelset.

All five strips were **30 symbols long** in v1. The code uses `% n` **per reel**, so strips of
different lengths work without a rewrite — that is where volatility gets tuned, one reel at a
time. **Step 83 (2026-12-14) used it:** to bring Synth Run's RTP from 639 % to 93.4 % (the
owner's Q19 b, Q29 a), its strips are now **30, 60, 60, 40 and 40** long, and reels 1, 2 and 3
each favour different symbols (`tools/sim/reports/synth-run-rtp.md`).
**Step 86 (2026-12-15, SR-3) changed them again:** with every three of a kind at 0.1 × the bet
(the owner's Q38, Q40 a) the strips are **17, 19, 19, 11 and 11** long and EVEN (each paying
symbol the same number of copies on a reel, PIC1 half as many on reels 1–3). Reels 1–3 are built
from the same four pairs (PIC2 + A, PIC3 + K, PIC4 + Q, 10 + 9), which sets the hit frequency at
one spin in three (the owner chose it); the short reels 4 and 5 let a run of three often grow to
four or five (Appendix B).

**Reel 1 contains no `WILD`. Reels 2–5 each contain two.** See §8.3 for why this matters
more than it looks.

The strips are in [Appendix B](#appendix-b--the-reel-strips). No symbol repeats in adjacent
positions, including across the wrap.

### 8.2 The spin

```
n      = strip.length
offset = rng(0, n - 1)

row0 = strip[ offset      % n ]    ← top visible symbol
row1 = strip[(offset + 1) % n ]
row2 = strip[(offset + 2) % n ]
```

`reelStops: [5, 4, 7, 6, 2]` — five offsets, one per reel. **This array is the entire
spin.** The same five numbers describe the same screen everywhere, forever.

An offset is only meaningful next to its own reel: validate each against that reel's own
`n`, never a shared constant.

### 8.3 Scoring a line — exactly one reading

`WILD` substitutes for any of the nine paying symbols and **never pays on its own.**

```
S   = grid[reel 0][ payline[0] ]           ← never WILD, because reel 1 has none
run = leading count of cells matching (S or WILD), from reel 1 rightwards
pay = run >= 3 ? paytable[S][run] × totalBet : 0
```

Because reel 1 has no wild, the symbol under the line on reel 1 **alone** determines what
the line is a run of. There is exactly one candidate combination per line — never nine.

This deletes a whole design question. Design brief rev 2 §6.2 debated whether a line should
pay every combination it satisfies or only its best; with no wild on reel 1 there is only
ever one, so the question does not arise, and every win stays checkable by hand.

`totalWin` = the winning lines added up. A run that does not begin on reel 1 pays nothing.

**A scatter** (step 95; `"scatter": true` in a game's `symbols.json`) is not a paying symbol. A line it
leads pays nothing, a run ends at it, and the wild never stands in for it. The engine is told its id
(`SpinInput.scatter`) and skips the lines it leads, with no event; a game with none never passes it.

### 8.4 The paylines

**50 fixed paylines**, five row indices each, **row 0 = top**, scored left to right. Line 1
is the **middle** row, line 2 the top, line 3 the bottom — the standard convention, and a
correction to design brief rev 2 §6.1.

They are in [Appendix A](#appendix-a--the-50-paylines), transcribed from the owner's
reference sheet with four corrections — **and what those corrections actually were is written
out at Appendix A's footnote**, because the one-line summary here used to be wrong in two
places. Each of the fifteen grid cells is covered between 15 and 18 times.

The overlay renderer draws whatever is in the array. **No line is ever hand-drawn.**

**Validation at load (step 09):** 50 entries · all unique · five values each · every value
in {0,1,2} · lines 1–3 are the three straight rows.

> Note the check that must **not** be there: rev 2's placeholder set obeyed "adjacent reels
> never differ by more than one row". **Twenty-two** of the real paylines break that — line 18 is
> `[0,0,2,0,0]` — so that check would reject the owner's own sheet.
>
> *(Said "twenty" until the maintenance pass after step 14. Counted from `paylines.json`:
> lines 14, 15, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 36, 39, 40, 41, 42, 43, 45 and
> 50 — twenty-two. The argument is untouched and slightly stronger; only the count was wrong.)*

### 8.5 The paytable

Multipliers on the **whole total bet**, never amounts, never divided by the number of lines.

| Symbol | 3 of a kind | 4 | 5 |
|---|---|---|---|
| `PIC1` | 0.1 | 3 | 8 |
| `PIC2` `PIC3` `PIC4` | 0.1 | 1.5 | 4 |
| `A` `K` `Q` `10` `9` | 0.1 | 0.5 | 1 |

**Step 86 (2026-12-15, SR-3): these are the retuned pays,** the first decimal ones (step 85 made
decimals legal). The owner: every three of a kind pays 0.1 × the total bet (Q38); the four and
five pays were the mathematician's, high symbols clearly above low; the reels changed too (Q40 a,
§8.1). Exact RTP **695,000 / 742,577 = 93.592988 %**, inside 93 %–94 % (Q29); hit frequency
33.49 %, volatility 2.3167, largest win 53.3 × (`tools/sim/reports/synth-run-rtp.md`). The tiers
are kept. PIC1 × 5 is now 8, so §9.3's ceiling falls to 400 × the total bet. A win can now be less
than the stake: 12.20 % of spins show a win below it. **The step-83 table, kept as history:**
PIC1 5 / 12 / 50, PIC2–PIC4 2 / 5 / 20, the royals 1 / 3 / 7; the paragraph below describes it.

**Step 83 (2026-12-14): these are the tuned pays.** The original table, 8 / 20 / 50, 5 / 12 / 30
and 2 / 5 / 15, was a placeholder never computed; SR-1 (step 81) measured it at an RTP of
639.288066 %. The owner had Synth Run tuned to 93 %–94 % (QUESTIONS.md Q19 b, Q29 a); with the new
strips (§8.1, Appendix B) the exact RTP is 100,901 / 108,000 = **93.426852 %**. The tiers are
unchanged, and PIC1 × 5 stays 50, so §9.3's ceiling (2,500 × the total bet) does not move. Every
win is still at least the whole total bet (the lowest pay is 1).

`paytable.json` writes out all **27 entries** per symbol even though rows repeat, so the
evaluator reads `paytable[symbol][count]` and never knows some values are shared. Giving `Q`
its own numbers later is a JSON edit, not a code change.

Every multiplier is a whole number, so **every win is an exact integer and no rounding rule
is needed anywhere.**

> **REVERSED 2026-12-15 · Step 85 (the owner's Q36 b and Q39 b; the paragraph above stays as
> history).** A multiplier may be a **decimal fraction of the whole total bet**, written as it
> reads: `0.1` is a tenth of the total bet. The owner: "It can be a zero point 0.1, 0.2 of the bet
> value too", and "We have to round it off to the nearest integer value." So a line win is the
> product **rounded to the nearest whole coin** (§9.2). The rounding exists only to remove
> JavaScript's float error (2.3 × 100,000 = 229,999.99999999997, measured), never to decide a win:
> the math folder validator's **C2** checks that every pay × every bet level is already a whole
> coin, and refuses the folder otherwise. Still multipliers on the **whole** total bet, still never
> divided by the number of lines. Step 85 changed the unit's rules only; the table above is
> unchanged by it, and step 86's retune (Q38, Q40 a) writes the first decimal pays.

One file, two readers: the evaluator and (later) the info screen read the same numbers, so
they cannot disagree.

### 8.6 RNG

```ts
interface Rng { nextInt(maxExclusive: number): number }
```

Production wraps Node's `crypto.randomInt` — a real CSPRNG, not `Math.random`. A
`SeededRng` is injected in tests and in dev debug mode. Every round records the seed it
used.

That one indirection buys three things for about ten lines: reproducible spins for
debugging, the forced-offsets flag, and the golden-hash test that makes phase 2's agent
rebuilds safe.

### 8.7 Debug mode

Because a spin is five numbers, a dev-only `forcedOffsets` field on the spin request
reproduces any spin exactly. Built at step 14; needed constantly from step 19 onward.

---

## 9. Money and the wallet

> **2026-12-12 · Step 77 (design, not built):** a free game moves the wallet inside the SAME
> settlement as a paid spin, debiting nothing and crediting its win, with the free-games state
> updated in that transaction: §19.3. The table is §19.1.
> **Revised at step 78:** the wallet reads only the next round's generic money facts (paid or free,
> the locked bet) that the game's slot service declares; the table is now the generic `game_state`.

### 9.1 Units

**Whole coins. Plain JavaScript integers. No decimals, no `BigInt`.**

JavaScript is exact for integers only up to `Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991`.
Whole coins keep the working range far below that. Had money carried cents, the safe ceiling
would have dropped by 100× and the game would have worked all through testing before quietly
rounding wrong at the top.

### 9.2 The win

```
lineWin  = paytable[symbol][count] × totalBet
totalWin = sum of every winning line
```

Each winning line pays a multiplier on the **whole** bet. There is no division by 50.
Bet levels therefore have no divisibility constraint and can be any values.

> **Amended 2026-12-15 · Step 85 (Q36 b, Q39 b; the text above stays as history).**
>
> ```
> lineWin  = round( paytable[symbol][count] × totalBet )   ← to the nearest whole coin
> totalWin = sum of every winning line                      ← whole coins, as before
> ```
>
> A multiplier may be a decimal (§8.5). Bet levels now HAVE a constraint, checked rather than
> assumed: every pay × every bet level must be a whole coin before rounding (validator rule C2).
> With pays in hundredths (0.01×) that means every level divides by 100; today's ladder, 100,000 to
> 10,000,000, does. Money is still whole coins (§9.1): only a win is rounded, never a stake or a
> balance.

### 9.3 The ceiling assertion — live in part 1

Because part 1 has a real maximum bet, this assertion is not deferred:

```
maxBet × maxTotalMultiplier  <  9,007,199,254,740,991

maxTotalMultiplier = 50 lines × 8 (PIC1 five of a kind) = 400          ← step 86
→ maxBet must be under  22,517,998,136,852  (≈ 22.5 trillion)
```

(Until step 86, PIC1 × 5 was 50: `50 lines × 50 = 2,500`, and the bet had to be under
3,602,879,701,896. The form never changed; the file's numbers did.)

Computed from `paytable.json` and `betLevels.json` at math-module load, and it **fails the
service at startup** rather than paying a wrong number later. The day someone adds a bigger
multiplier or a bigger bet level, the game refuses to start.

(The true maximum is far lower — fifty overlapping paylines cannot all land five of a kind
on fifteen cells — but the theoretical bound is the safe one to assert.)

> **Step 85 (2026-12-15):** unchanged in form. `maxMultiplier` is the largest value in
> `paytable.json`, which may now be a decimal; the validator's C1 bounds the ROUNDED worst win.
> The 2,500 above holds while PIC1 × 5 stays 50; step 86's retune may change it, and the assertion
> recomputes it from the file at load, as it always has. **Step 86 did: 400** (the block above).

### 9.4 The wallet in part 1

Real, but not persistent:

- `betLevels.json` holds a placeholder ladder. Working `−` / `+` stepper.
- The **platform service session** owns the balance. Spins debit the bet; wins credit
  `totalWin`.
- **A new session starts with the default bankroll.** There is no profile, no login and no
  database, so "session ends" and "bankroll resets" are the same event.

That is why part 1 needs no database at all — and why part 2 is interesting: persistence is
the moment the balance has to *survive* something.

**In part 2 (since step 29) the PLAYER owns the wallet, and the session only points at it.**
The two part-1 bullets above about the session are history, kept because they say why part 1
needed no database; they are false today:

- A **player** is an anonymous id the server mints and the browser keeps
  (`localStorage["rfs.player"]`), and a `players` row. The wallet is created **with** the player,
  in one act, opens at the default bankroll **once**, and never closes.
- A **session** is the connection's (§7.3). Releasing one touches no money. A reconnect, a reload
  or a closed browser opens a new session onto the **same** wallet; only a browser that lost its
  player id (cleared storage, a private window, another device) starts at the default again.
- Money moves only inside the round's settlement — the debit, the credit, the round and its ledger
  entries in **one** transaction, whose debit is a guarded `UPDATE … WHERE balance >= bet`, so
  "can the player afford it?" is decided by the database (step 29, owner's ruling Q3).
- The ladder is no longer a placeholder: the owner kept its six values as the real ladder (step
  29's ruling 6).

> **The schema, as it stands at step 49 (debt 132)** — migrations under
> `services/platform/src/storage/migrations/`, applied in order, each once:
>
> | table | what it holds | added by |
> |---|---|---|
> | `players` | `id` — the SECRET key (a UUID, the only thing the browser sends; never shown, never logged whole: step 49) · `created_at` · `level`, `xp` (003) · `name` (004, NULL until chosen; a CHECK repeats the name rule) · **`number`** (006: an identity column, PUBLIC, 1, 2, 3 … in creation order, unique, never reused, never a key) · **`status`** ('active' \| 'deleted') and **`deleted_at`** (007: tied by ONE CHECK, `players_status_shape` — active ⇔ no time; a retired row keeps its name, number, rounds and ledger) · **`avatar`** (008: `smallint`, NULL = the default picture, else 1..8 by the CHECK `players_avatar_range`; a retired row keeps it) | 002 |
> | `wallets` | one per player, the player's id as its own; `balance` checked against the ledger at commit | 001, re-keyed 002 |
> | `sessions` | one per connection; `player_id`; `transport`; `released_at` (marked, never deleted); `instance_id` (005: the process that opened it) | 001, 002, 005 |
> | `rounds`, `wallet_entries` | settled rounds and their debit/credit rows, append-only | 001, re-keyed 002 |
> | `fences` | ids a recovery query answered UNKNOWN; they live while the asking session does | 001, re-keyed 002 |
> | `platform_instances` | each process's lease (005, step 41) | 005 |
>
> **Retired, not erased (step 47):** `find` reads active players only, so a retired key opens a
> NEW guest; settlement refuses a retired player under the row lock (`refused: 'retired'`).

> **Added at the maintenance pass after step 29.** The sentence *"The platform service session
> owns the balance"* had been false since step 29, which moved the wallet onto the player (its
> ruling 2) because §7.2 releases a session on every close and §7.3 promises the balance survives
> every disconnect — step 26 measured those two colliding (debts 68, 71).

Proposed starting values, all trivially editable:

```json
{ "default": 50000000,
  "levels": [1000, 5000, 20000, 100000, 500000, 2000000],
  "defaultLevel": 2 }
```

> **2026-12-13 · Step 82 — THE OWNER'S NEW LADDER, FOR EVERY SLOT, FOR NOW.** The six-rung ladder
> above (and the "six values" bullet) is history. The owner replaced it with ten total bets from
> 100,000 to 10,000,000, evenly balanced from both ends (about ×1.67 a step, rounded to round
> numbers), the default the lowest rung:
>
> ```json
> { "betLevels":       [100000, 200000, 300000, 500000, 750000, 1000000, 2000000, 3000000, 5000000, 10000000],
>   "defaultLevel":    0,
>   "minPlayerLevels": [1, 1, 1, 2, 3, 4, 5, 6, 8, 10] }
> ```
>
> **The owner's reason:** a new player's 50,000,000 lasts 500 spins at the default bet, and the
> ladder runs from there to a top bet a hundred times bigger. **"For now":** the owner will rework
> the ladder separately (board ticket **BL-1**), balancing the level gates against the PLAYER'S
> BALANCE and other factors, so that a high-level player with a modest balance is not pushed to
> bets they cannot sustain. **A ONE-TIME RESET**, made before any game feature is live (no free games
> exist anywhere): an explicit exception to step 78's rule that a ladder only grows. From now on
> that rule holds again: a live level's value never changes, and new levels are only appended.
> Viking Raid takes the same ladder at VR-2 (its GDD's D2 a). §9.3's ceiling is unchanged in form:
> 10,000,000 × 2,500 = 25,000,000,000, far under the bound (step 86: 10,000,000 × 400 =
> 4,000,000,000). Source of truth:
> `games/synth-run/math/betLevels.json`. Record: `docs/steps/82-bet-ladder.md`.

### 9.5 Display — full separators, everywhere

**Comma separators at every magnitude. No abbreviation anywhere in the game.** `10,000,000`, not
`10M`. One formatter, used by the balance, the bet value and the win box alike.

The reason is debugging: an abbreviated number hides the difference between a good win and a great
one, and it hides an off-by-a-factor-of-ten bug completely. It is also better for players — a
comma-separated number is a number, and `12.4T` is a label.

**The one exception (step 46): a player number inside a default name** — `GUEST1024`, never
`GUEST1,024`. It is an identifier, not a quantity: nobody adds it up, and a comma inside a name
reads as two names.

- The longest string the balance can ever hold is `100,000,000,000,000` — **19 characters.** It
  does not fit the 250 × 52 pill at full type size, so `fitText` reduces it (to roughly 17px from
  20px) rather than growing the pill. Everything below about 100 billion fits at full size. That
  is the no-stretch rule working as designed, not a problem.
- Tabular (fixed-width) figures for anything that counts, or the digits visibly jitter.
- Never call the formatter inside the ticker. Format on change; cache the string.

### 9.6 The counters — one clock for the money

Money moving is animated. Money already moved is not.

```ts
rollup: { credit: 500, debit: 250 },   // ms, both scaled by turbo
flash:  { credit: 500, debit: 250 },   // a flash always matches its own rollup
```

- **Debit** — 250 ms count down on the balance, with a quick neutral pop on the pill. Short on
  purpose: the bet leaving is not an event, and the player's eye is on the reels anyway.
- **Credit** — 500 ms count up, with a gold glow on the pill lasting exactly as long as the number
  moves. The eye is drawn to the balance for precisely the duration of the change and not one
  frame longer.
- **The win box and the balance roll together.** They are showing the same money. If the win box
  counts 0 → 160,000, the balance counts up by the same 160,000, starting and finishing on the
  same clock inside Stage A (§11.2).

Three rules the counter needs regardless of the numbers:

1. **It animates toward a target, and the target is always the latest server number.** It never
   accumulates deltas — rounding and interruptions make an accumulator drift away from reality.
2. **It is interruptible, never queued.** A new value arriving mid-rollup jumps to the current
   target and starts the new one. Queueing is how a balance display ends up three spins behind
   what the player actually has.
3. **Ease over a fixed duration; never add a fixed amount per frame.** A 100T win at a fixed
   increment would take an hour.

### 9.7 Experience and levels

Spinning earns XP. XP fills the level bar. Enough XP raises the level. The level number sits in
the badge, the bar shows progress, and the caption reads `66% TO LEVEL 5`.

**Built at step 13+, not before.** Earning needs the server and the spin. What exists earlier is
only the shape.

#### The server decides XP, exactly like money

The client never computes XP from the bet. `xpGained` comes back in the spin payload, and a
level-up is an **event**, not something the client infers by comparing numbers:

```js
events: [
  { type: "lineWin", … },
  { type: "levelUp", from: 4, to: 5 },
]
```

**`levelUp` is a KERNEL event, like `lineWin`** — not a case for §12.4's registry. A player has
one level across every slot and the level table is the platform's (below), so every slot's
payload can carry a `levelUp`, and the platform — not any game — appends it. The kernel plays it
with a second `case` beside `lineWin`; the banner, the sound and the badge animation are later
additions to that case, with nothing above it changed. §12.4's registry routes events the kernel
does **not** recognise to a game's handler, so it still has **no real case**: the genuine first
one is a game-owned feature such as §10.5's `BONUS_PICK` or free spins.

> **Corrected at the maintenance pass after step 29, on step 30's reading (its report (a)).** This
> paragraph read *"That fits §12.4's dispatch model: the kernel has no idea what a level is; a
> handler registered by the game does."* It contradicted the section's own placement of the level
> table in the platform and its rule that a level spans every slot: a platform-wide event is the
> kernel's. Step 19's ruling that "`levelUp` is the obvious second event type" for the registry
> fell with it.

#### What the model holds

```ts
level:    4,      // the badge
xp:       1320,   // progress into the current level
xpToNext: 2000,   // what this level requires
```

**Three raw numbers, not a percentage.** The bar fill (`xp / xpToNext`) and the caption
(`"66% TO LEVEL 5"`) are both derived in the view, so they cannot disagree — and a later
`1,320 / 2,000 XP` readout needs no model change. Deriving is a view's job; storing a derived
value is how two things that must agree stop agreeing.

#### Where the config lives — platform, not per-game

**A player has one level across every slot**, so the level table belongs to the platform service:

```
services/platform/config/levels.json
```

Not `games/synth-run/math/`. At slot #2 a per-game copy would be an obvious bug, and a shared
one would need moving — cheaper to place it correctly while it does not exist yet. Owned by
backend in the ownership map.

Authored the way a designer edits it — XP to get from each level to the next:

```json
{ "levels": [ { "level": 1, "xpToNext": 500 },
              { "level": 2, "xpToNext": 1200 }, … ] }
```

#### What is deliberately not decided yet

`xpGained` is some function of `totalBet`, and **the curve is tuned in the testing phase, after
the slot is playable.** The bet ladder spans 1,000 to 2,000,000, so a proportional rule makes a
max-bet player level two thousand times faster than a min-bet one — which is the intended
incentive, but it means the ladder and the level table have to be balanced together, by feel,
with the game running. Choosing numbers now would be choosing them blind.

> **2026-12-13 · Step 82:** the ladder now spans 100,000 to 10,000,000 (§9.4's dated note), so a
> max-bet player levels a hundred times faster than a min-bet one, not two thousand. The level
> table was not changed; that a default spin now earns five times the XP it did is an open
> question for the owner (QUESTIONS.md), and BL-1 is to balance the ladder, the levels and the
> balance together.
>
> **2026-12-14 · Step 82, the owner's answer to Q26:** the level table WAS rescaled, so levels
> come at the pace they did before the new ladder. Levels 1 to 19 cost five times their step-30
> XP (at the default bet, every level takes the same number of spins as before); levels 20 to 100
> were added, their growth slowing from about 30 % a level to 3 %, because no bet opens above level
> 10. The top is level 100, at 11,996,780,000,000 XP. `levels.json`'s provenance has the working.

Two related things to remember when that day comes:

- **Bet levels may become gated by player level** — unlock higher bets as you climb. That couples
  `betLevels.json` to `levels.json`, and both are tuned in the same pass.
- **XP is another unbounded integer.** The same ceiling discipline as §9.3 applies: assert at
  load rather than discover at the top of the range.

---

## 10. The state machines

Four small machines, not one big one. Each answers a different question, and keeping them
apart is what stops states multiplying.

| Machine | Question it answers | Lives in |
|---|---|---|
| **Spin FSM** | what is the round doing? | `core/fsm/` |
| **Button intents** | what did the player mean by that press? | input layer |
| **Autoplay** | should another spin start? | a small controller |
| **Connection** (part 2) | can we talk to the server? | `core/net/` |

### 10.1 The spin FSM — the authoritative definition

```ts
export const transitions = {
  IDLE:       { SPIN_PRESSED: 'SPINNING' },
  SPINNING:   { STOP_PRESSED:   'SPINNING',       // legal here, but changes no state
                READY_TO_STOP:  'STOPPING',
                REQUEST_FAILED: 'ERROR' },
  STOPPING:   { STOP_PRESSED: 'STOPPING',          // legal here, but changes no state
                REELS_LANDED: 'EVALUATING' },
  EVALUATING: { WINS_FOUND: 'PRESENTING', NO_WINS: 'IDLE' },
  PRESENTING: { SPIN_PRESSED: 'SPINNING', PRESENTATION_DONE: 'IDLE' },
  ERROR:      { RECOVER: 'RECOVERING' },
  RECOVERING: { RESULT_FOUND: 'STOPPING', NO_ROUND: 'IDLE' },
} as const
```

**Seven states. `SPIN_REQUESTED` does not exist**, and its absence is the most important thing in
this table.

### 10.1.1 The reels start on the press, not on the result

Design brief rev 2 had `IDLE → SPIN_REQUESTED → (result arrives) → SPINNING`, which means that on a
slow network the player presses spin and *nothing moves*. That is the single worst thing a slot can
do, and it is why the state is gone.

**The reels start turning the instant the button is pressed and spin indefinitely. The result does
not start the spin — it only decides where the reels stop.** There was never a moment where nothing
should be happening on screen, so there should never have been a state for it.

Three consequences worth naming:

**`READY_TO_STOP` fires when two conditions are both true** — the minimum spin time has elapsed
*and* the result has arrived. Whichever happens second fires it. One event replaces the old
two-step dance.

**The minimum spin time is the network budget.** At 1,400 ms, a server answering in 60 ms and one
answering in 900 ms produce an *identical* spin. The player only ever sees extra spin time if the
server is slower than 1.4 seconds. That is the whole trick, and it is why this design is universal.

**`STOP_PRESSED` is a self-transition** — legal in `SPINNING`, changing no state. It sets
`wantsStop`, which drops the minimum-time requirement so the reels slam the moment the result
lands, and it immediately puts the button into a disabled/pressed visual state. If the player mashes
STOP before the server has answered, the reels keep turning until it does. They must: **you cannot
stop reels when you do not yet know where they stop.** The disabled button is the feedback that
says *your press registered, we are waiting on something*, which beats a live-looking button that
does nothing.

Three rows are also new relative to rev 2, and each is earned:

- **`PRESENTING: SPIN_PRESSED`** — the payline cycle loops until the player spins again (§11.2), so
  `PRESENTING` no longer ends by itself in manual play.
- **`ERROR` / `RECOVERING`** — there is a real server now, and it can fail to answer. In part 1
  these fire on a timed-out HTTP request; in part 2 they also carry reconnect and round resume.
- **`RECOVERING: RESULT_FOUND → STOPPING`** — a recovered round lands the reels on its real offsets
  rather than re-spinning, because the spin already happened (§7.6).

Keeping this as a **table rather than a pile of `if`s** means the game's legal moves read in
ten seconds, and free spins later is adding rows.

### 10.2 The rule that kills a whole bug class

```ts
send(event) {
  const next = transitions[this.state]?.[event]
  if (!next) {
    console.debug(`[fsm] ignored ${event} in ${this.state}`)
    return false            // illegal events are IGNORED, not thrown
  }
  …
}
```

Hammer the spin button during `STOPPING` and nothing happens, because `STOPPING` has no
`SPIN_PRESSED` row. Double spins and stop-during-evaluate die here rather than in five
scattered guard clauses.

Two disciplines that make it hold: **nothing outside the machine assigns `state`** —
everything calls `send` — and **entering a state starts the work; the work reports back with
an event.** The machine never polls.

### 10.3 Every button's enabled state derives from the machine

```ts
fsm.onChange((to) => {
  ui.setEnabled({
    spin: to === 'IDLE' || to === 'SPINNING' || to === 'STOPPING' || to === 'PRESENTING',
    bet:  to === 'IDLE' || to === 'PRESENTING',
  })
})
```

And in part 2, gated additionally on the connection machine being `READY`.

### 10.4 Button intents

| Gesture | Intent |
|---|---|
| tap in `IDLE` or `PRESENTING` | `SPIN_PRESSED` — reels start immediately |
| tap in `SPINNING` or `STOPPING` | `STOP_PRESSED` — button goes disabled, reels stop as soon as the result lands |
| tap in `SPINNING` or `STOPPING` again | ignored; the button is already disabled |
| hold 600 ms in `IDLE` or `PRESENTING` | autoplay on (from `PRESENTING` it ends Stage B and starts the first autoplay spin) |
| tap during autoplay | autoplay stops after the current spin |

> **Row 4 AMENDED 2026-12-03 — the owner's ruling (step 59, option a).** It read
> *"hold 600 ms in `IDLE` | autoplay on"*. After a manual win the machine stays in `PRESENTING`
> (Stage B loops until spin is pressed), so a hold there swept the fill and did nothing — the owner's
> report "autoplay does not work". A hold in `PRESENTING` now means autoplay, exactly as a tap there
> means one spin. Record: `docs/steps/59-autoplay-fix.md`; `ERRATA-design-brief.md` (the brief's
> §10 table said "in `IDLE`").

- **A hold is invisible** unless the pill shows a fill sweeping across it while held.
- On touch, a long press opens the browser context menu unless you use **pointer events**
  and cancel it. Do not build this with a `click` listener.
- **Autoplay is not a state.** It is a small controller that fires `SPIN_PRESSED` whenever
  the machine returns to `IDLE`. It **cancels itself on `REQUEST_FAILED`** — otherwise it keeps
  firing spins into a dead connection and piles up unresolved rounds.

### 10.5 What becomes a state later, and what never does

- **Real future states:** `FREE_SPINS_INTRO`, `FREE_SPINS_OUTRO`, `BONUS_PICK`.
- **Never states — flags or context:** turbo, anticipation, sound on/off, big-win banners
  (a phase inside `PRESENTING`).
- **Never states — separate machines:** autoplay, button intents, asset loading, the
  connection, open overlays.
- **Free spins reuses the same states.** Only context changes:
  `{ mode: 'base'|'free', spinsLeft: 0, multiplier: 1 }`. Six states, not forty.

> **2026-12-12 · Step 78 · SUPERSEDED for free games (the owner's Q6 and his principle).** The feature's
> popups are **ordinary popups on the shared dark cover, not spin-FSM states**, so `FREE_SPINS_INTRO` and
> `FREE_SPINS_OUTRO` will not be added. Free games are **Viking Raid's own feature**: their context
> (`spinsLeft` above) lives in Viking Raid's opaque state and its own client code, not in the kernel's
> machine (§19). The kernel reads only the generic money fact `nextRound`. `BONUS_PICK` is untouched by
> this ruling. (Pre-existing and still open: "Six states" above, while §10.1 has seven.)


### 10.6 Debug overlay

A corner overlay showing the current state and the last ten transitions. Ten minutes of
work at step 17; turns every future *"why didn't it spin?"* into something you can just look
at.

**XState is not used.** Sixty hand-written lines are readable and debuggable, and its
actors, guards and services would sit between the owner and the concept he is learning.

---

## 11. Presentation and timing

### 11.1 Reel stops — three behaviours

| Situation | Reels stop | Total |
|---|---|---|
| Normal spin runs its course | one by one, left to right | ~3.5 s |
| Turbo spin runs its course | one by one, left to right | ~2.5 s |
| Player presses **STOP** | **all five together**, after a short settle | ~0.2 s |

**Turbo is a pure time scale** on the normal profile — the stagger stays proportional and
the stop order is unchanged. The simultaneous stop belongs to the STOP *intent*, not to
turbo.

> **Pressing STOP does not change the outcome.** The five offsets were decided by the server
> the moment the spin was requested. STOP only shortens the animation on the way to a result
> that already exists. If STOP could change anything, the client would be deciding money.

### 11.2 Win presentation — two stages

**Stage A — all at once, 900 ms.** Every icon participating in any winning line lights up
simultaneously. The win box counts 0 → `totalWin` and the top bar balance counts up by the same
amount, **on the same 500 ms clock**, then 400 ms of the icons holding lit before the cycle
begins. The player instantly sees the scale of the hit and how many lines were involved, and the
money finishes moving before the eye is asked to move on.

**Stage B — one line at a time, looping forever** until the player presses spin.

No new payload fields are needed: Stage A is the **union of the `cells` arrays** across all
`lineWin` events, and Stage B is those events played in sequence. The presentation still
imports nothing from the maths.

**In autoplay there is no Stage B.** Stage A plays, the total shows, `PRESENTATION_DONE`
fires, and the next spin begins. Otherwise autoplay would stop forever on the first win.

**When `totalWin` is 0** the machine goes `EVALUATING → IDLE` and the win box shows a
rotating loss message — `GOOD LUCK` / `SPIN AGAIN` / `KEEP GOING` / `GOOD LUCK NEXT SPIN`.
Loss messages must not promise a win is coming; the maths does not owe the player one.

### 11.3 Timing config

Every number below lives in one config object and gets tuned by playing, not by arguing.

```ts
timing: {
  timeScale:  { normal: 1.0, turbo: 0.71 },   // 3.5 s → 2.5 s
  spinUp:      250,     // ms to reach full speed
  minSpin:    1400,     // ms before reel 1 may land — also the network budget
  reelStagger: 500,     // ms between consecutive reels landing
  stopEase:    350,     // ms of ease-out with a small overshoot
  slamSettle:  200,     // STOP pressed: all five land together
  stageA:      900,     // all winning icons lit: 500 rolling + 400 holding
  stageB:      900,     // per line, loops
  autoPause:   600,     // after stage A in autoplay, before the next spin

  rollup: { credit: 500, debit: 250 },   // the money counters
  flash:  { credit: 500, debit: 250 },   // a flash always matches its own rollup

  spinTimeout: 8000,    // no answer by here → REQUEST_FAILED → ERROR
}
```

Motion is `y += speed × delta` on `app.ticker`, **not** wall-clock tweens — which is exactly
what lets turbo be a single multiplier. Turbo must shorten `PRESENTING` and the counters too, or
fast spins still feel slow.

`spinTimeout` is the one number here that is not about feel. Everything else gets tuned by playing.

### 11.4 Reel rendering

The reel is **not** a tall scrolling image.

- A **masked container** per reel with a pool of **7 sprites**: 3 visible, 2 buffer rows
  above, 2 below. The buffers mean the mask never reveals an empty cell.
- The sprite leaving the bottom moves to the top and **swaps its texture**. Nothing is
  created or destroyed while spinning.
- For motion blur, **pre-render blurred symbol variants into the atlas.** Do not run a blur
  filter on five containers every frame.
- One atlas for symbols, separate ones for UI and background — from the start.

---

## 12. The contracts

> **2026-12-12 · Step 77 (design, not built):** the free-games additions — the `slot.state` frame and
> `GET /slot/:gameId/state`, `FreeGamesState`, `SlotStateResponse`, new fields on `SlotSpinRequest`,
> `SlotSpinOutcome`, `SpinResult` and `SlotDefinition`, and three kernel events — are specified in
> [§19.2](#192-the-new-request--slotstate-and-get-slotgameidstate) and
> [§19.4](#194-the-new-fields). Nothing in `packages/contracts` has changed yet.
> **Revised at step 78:** no `FreeGamesState`, no kernel `freeGames*` events; instead `NextRound`, an
> opaque `state`, and an optional `gameData` in the definition (§19.4).

Shared types live in `packages/contracts` and are imported by client and both services, so
a change breaks compilation rather than production.

### 12.0 The platform contracts — `SessionOpenResponse`, `GamesListResponse`

The two payloads the **platform** service sends (§5.1). They exist before the slot contracts
below because the site has a session and a catalog before it has a game.

**`SCHEMA_VERSION` is carried by every payload, from the very first one.** Adding versioning to
a contract that already has live consumers is the genuinely miserable kind of change, so it goes
on before there are any consumers at all. It costs one integer. The server stamps the constant;
the client compares against it — and the field is typed `number` and **not** the literal `1`,
because a literal would make `if (r.schemaVersion !== SCHEMA_VERSION)` dead code by construction
and the one thing the field exists for is to be checked when a newer server talks to an older
client.

#### `POST /session/open` → `SessionOpenResponse`

```ts
interface SessionOpenRequest {      // the request BODY — step 29
  readonly playerId: string | null; // the id this browser kept, or null on a first visit
}

interface SessionOpenResponse {
  readonly schemaVersion: number;   // never the literal 1 — see above
  readonly sessionId: string;       // opaque. Send it back; do not parse it.
  readonly playerId: string;        // step 29. The player this session spends for. Keep it.
  readonly playerNumber: number;    // step 46. The PUBLIC number: 1, 2, 3 … never reused. Shown, never a key.
  readonly balance: number;         // whole coins (§9.1). The SERVER's number — the PLAYER's wallet.
  readonly name: string;            // step 31. Chosen, or `GUEST<number>` (step 46) until chosen.
  readonly progress: PlayerProgress; // step 30. §9.7's level and XP.
}
```

> **Step 46 — two identifiers.** `playerId` is the **secret key**: the only thing the browser
> sends, a bearer token for the wallet, never shown to anyone (log lines print 8 characters of it at
> most). `playerNumber` is **public**: assigned by the database in creation order (migration 006,
> an identity column), never reused however many players are deleted, safe to show and log. The
> platform looks a player up by `playerId` **only** — there is no lookup by number, so a guessed
> number gets nothing. The default name is `GUEST` and the number with no space and no comma
> (`GUEST1024`): a label, the one exception to §9.5. A chosen name may not start with "guest" in any
> capitals (`checkPlayerName`'s `reserved`); names chosen before step 46 are left as they are.
> `POST /player/name`'s answer carries `playerNumber` too. (`name` and `progress` were added to the
> block above at step 46; they had been in the contract since steps 31 and 30.)

Sent once, when the site loads. **Finds the player the request names, or mints a new one** (with
its wallet, at the default bankroll) when the id is absent or unknown, opens a session pointing at
that player, and hands back the player id and the wallet's balance. The **server mints** player
ids and the browser keeps whatever comes back (step 29, owner's ruling Q2). Nobody is ever refused
a session over their id: there is no login to fail.

> **Corrected at the maintenance pass after step 29.** The block above showed no request body and
> no `playerId`, and the sentence read *"Creates the player's session and their wallet and hands
> back the wallet's balance."* Both had been false since step 29: the session no longer has a
> wallet of its own (§9.4), and the body names the player the browser kept.

- **`balance` is the server's number and the client performs no arithmetic on it** (§7.5, §9.4).
  The top bar shows a value before this resolves; that value is a **prediction**, and this payload
  overwrites it. The same rule carries into `SpinResult`, which is why the field has the same name.
- **`sessionId` is opaque.** A UUID rather than an incrementing integer, and not as a security
  measure — so that nothing downstream can start depending on sessions being ordered or countable.
- **It is opened exactly once per page load**, not once per screen. A session opened in a screen's
  `mount` is a fresh wallet on every navigation, and the symptom would point at the top bar rather
  than at the cause.

#### The player's own questions — the name, DELETE ACCOUNT, and why a session was refused (steps 31, 47, 49)

Added at step 49 (debt 132): §12.0 showed only the session and the catalog until then.

```ts
// POST /player/name · frame player.name — step 31 (playerNumber: step 46)
interface PlayerNameRequest  { readonly schemaVersion: number; readonly name: string; }
interface PlayerNameResponse { readonly schemaVersion: number; readonly name: string; readonly playerNumber: number; }

// POST /player/delete · frame player.delete — step 47. 200 retired · 409 a round of theirs is unfinished · 401
interface PlayerDeleteRequest  { readonly schemaVersion: number; }
interface PlayerDeleteResponse { readonly schemaVersion: number; readonly deleted: true; readonly playerNumber: number; }

// POST /player/avatar · frame player.avatar — step 53. 200 stored · 400 not a whole number 1..8 · 401
const AVATAR_COUNT = 8;
interface PlayerAvatarRequest  { readonly schemaVersion: number; readonly avatar: number; }
interface PlayerAvatarResponse { readonly schemaVersion: number; readonly avatar: number; readonly playerNumber: number; }

// GET /player · frame player — step 53. The session's player as stored now. 200 · 401
interface PlayerProfileResponse { readonly schemaVersion: number; readonly name: string; readonly playerNumber: number; readonly avatar: number | null; }
// and SessionOpenResponse gains `avatar: number | null` (null: the default picture) — step 53

// Every 401 for a session with no open session — step 49
const ACCOUNT_DELETED_REASON = 'account_deleted';
interface SessionRefusalBody {
  readonly error: string;
  readonly hint?: string;
  readonly reason?: 'account_deleted';   // ONLY when the session ended because its account was deleted
}

// Socket close codes — §7.2
const CLOSE_IDLE_EXPIRED    = 4001;   // step 26: no player input for the idle timeout
const CLOSE_ACCOUNT_DELETED = 4002;   // step 47: another tab deleted this account (same process)
```

- **DELETE ACCOUNT retires the player** (migration 007; §9.4's schema note) and ends every session
  of theirs. On the deleting tab, START A NEW GAME forgets the key and reloads into the lobby.
- **Every other tab is TOLD (step 49):** a socket on the same process is closed with
  `CLOSE_ACCOUNT_DELETED`; a socket on another process, or an HTTP tab, gets a 401 whose body
  carries `reason: "account_deleted"` on its next request. All three show one notice, "THIS ACCOUNT
  WAS DELETED", with START A NEW GAME. Before step 49 the first said "CONNECTION RESTORED" for what
  was really a new guest (debt 131) and the others a generic failure (debt 133).
- **No answer, log line or frame carries a whole player key or session id** except the
  session-open answer, which hands the browser both (step 49, debt 129).

#### `GET /games` → `GamesListResponse`

```ts
interface GameCatalogEntry  { readonly id: string; readonly name: string; }
interface GamesListResponse {
  readonly schemaVersion: number;
  readonly games: readonly GameCatalogEntry[];   // ordered; the server ranks
}
```

**What is NOT in `GameCatalogEntry` is the design.** No `route`, no `status`, no `thumbnail` or
tile-asset field. The lobby renders every entry with the **same** generic placeholder art and the
entry's `name` as its label — which is exactly what makes the guarantee possible: *adding an entry
to the server's catalog makes a tile appear with no client change at all.* The moment an entry
carries per-game art or a per-game route, adding a game stops being data and starts being code.

`route` in particular will never exist: **the id IS the route** (§6.5), and a second field would
be a second source of truth for one string.

**Since step 39 the FIRST entry is featured** (§6.1) — and the guarantee above still holds,
because the featured card's art is not a catalog field either: it is found by convention,
`lobby.hero.<id>`, in that game's own asset manifest, and a game without one simply gets a tile.
Adding an entry is still data, not code.

The list is **ordered** and the server decides the order. The lobby fills its reserved tile slots
in that order and has no ranking logic; entries beyond the reserved slots are dropped loudly,
because growing the grid would move the bottom bar and reserved space that shifts is not reserved.

**A catalog entry is not a game.** It is the smallest fact the lobby needs in order to show that
one exists.

---

### 12.1 `SlotConfig` — sent once, on entering a slot

```ts
{
  schemaVersion: 1,
  gameId: "synth-run",
  grid: { reels: 5, rows: 3 },
  reelset: { base: [ ["PIC3","PIC2", …], … ] },   // 5 strips
  paylines: [[1,1,1,1,1], [0,0,0,0,0], … ],       // 50
  paytable: { PIC1: { "3":8, "4":20, "5":50 }, … },
  symbols:  ["PIC1","PIC2","PIC3","PIC4","A","K","Q","10","9","WILD"],
  wilds:    ["WILD"],                             // step 64 — see below
  betLevels: [100000, 200000, 300000, 500000, 750000, 1000000, 2000000, 3000000, 5000000, 10000000],
  defaultLevel: 0,                                // step 82; was [1000 … 2000000], 2
  balance: 50000000,
}
```

> **`wilds` — added by step 64 (2026-12-03, the owner's ruling R3).** The ids whose `substitutes` is
> true in `symbols.json`, for the paytable's RULES page only. That page is an INFORMATION screen,
> not the win presentation §12.3 keeps away from the maths, and it scores nothing; the evaluator
> still reads `symbols.json` itself. An older slot service sends no `wilds`, and the platform
> forwards the definition as it came, so a client treats an absent field as "no wild named".
> (`minPlayerLevels`, step 30, is also on the wire and was never added to this example.)

### 12.2 `SpinResult`

```ts
{
  schemaVersion: 1,
  roundId: "r_01J…",
  reelStops: [5, 4, 7, 6, 2],
  totalWin: 1200000,

  balanceAfterBet: 51180000,   // the reconciliation point — see below
  balance:         52380000,   // final: after the bet AND the win

  events: [
    { type: "lineWin", line: 2, symbol: "K", count: 5, mult: 15,
      cells: [[0,0],[1,0],[2,0],[3,0],[4,0]],     // [reel, row]
      win: 300000 },
    { type: "lineWin", line: 13, symbol: "PIC3", count: 3, mult: 5,
      cells: [[0,2],[1,1],[2,1]],
      win: 100000 },
    // one per winning line, in PAYLINE ORDER — line 1 first
  ]
}
```

> **This example was replaced after step 14; the old one could not have happened.** It read
> `line: 7` with `cells: [[0,1],[1,1],[2,1]]` — three cells on the MIDDLE row, which is the shape
> of **line 1**, not line 7, under any reading. No 0-based interpretation rescues it either:
> `paylines[7]` is line 8 and is not three middle-row cells. Step 10 separately found that those
> three cells are not a winning combination at all under the real data at the canonical stops
> `[5,4,7,6,2]` — they read `A PIC1 PIC3`, three different symbols and a run of one.
>
> The two events above are real, taken from a spin worked out by hand and asserted in
> `packages/math-engine/test/realData.test.ts`: stops `[25,23,26,19,18]` at a total bet of
> 20,000, which pays **940,000** across nine lines. Line 2 is the top row, `K K K K K`. Line 13 is
> `[2,1,1,1,2]`, reading `PIC3 WILD WILD A PIC3` — a run of three where two wilds substitute, and
> a better illustration of `cells` than any straight row, because its rows differ per reel.
> **Step 82 (2026-12-13):** 20,000 is no longer on the ladder (§9.4). The example keeps its
> figures, which are still exact at that bet; at the new default of 100,000 the same spin pays five
> times each (1,500,000 and 500,000 for these two lines, **4,700,000** in all), and that is what
> the test then asserted.
>
> **Step 83 (2026-12-14):** the example is now HISTORY. Step 83 tuned the strips and the pays
> (§8.1, §8.5), so the stops `[25,23,26,19,18]` no longer show this grid, and K × 5 no longer pays
> 15. `realData.test.ts` now asserts a new spin: stops `[12,21,2,10,4]` at 100,000 pay
> **11,000,000** (110 × the bet) on four lines: line 2, the top row `PIC1` × 5 (50 ×); lines 8 and 38,
> `PIC1 PIC1 WILD` (5 × each); and line 49, `PIC1 PIC1 WILD PIC1 PIC1` (50 ×). At the canonical stops
> `[5,4,7,6,2]` the three middle-row cells now read `PIC2 10 A`: still three different symbols.
>
> **Step 86 (2026-12-15, SR-3):** the strips and pays changed again (§8.1, §8.5). `realData.test.ts`
> now asserts stops `[8,2,13,0,9]`, the game's largest possible win: **5,330,000** at 100,000
> (53.3 × the bet) on 18 lines: fourteen `PIC4` five-of-a-kinds (4 × each), lines 11 and 47
> `Q WILD WILD WILD` (0.5 × each) and three runs of three at 0.1 × (lines 1, 33, 38). The three
> straight lines alone pay 410,000. At `[5,4,7,6,2]` the middle-row cells read `PIC3 10 A`.
>
> **`line` is 1-BASED**, matching [Appendix A](#appendix-a--the-50-paylines) and the owner's
> reference sheet. Step 10 ruled it and nothing has contradicted it: `evaluateSpin` emits
> `line: i + 1` while iterating the payline array, and that is the **only** place in the
> repository where the conversion happens. `cells` is `[reel, row]` with row 0 = top, so cell `i`
> of an event is always `[i, paylines[line - 1][i]]`.

`events` is an **ordered list of things that happened.** Every question the presentation
could ask is already answered: which line, which symbol, how many, which cells to light up,
how much it paid.

**Two balances, and why.** The client already predicted `balanceAfterBet` when the player pressed
spin (§7.5). When the result arrives it *snaps* to the server's value — normally invisible, because
the two are identical — and then rolls up to `balance` during Stage A. So the client displays two
authoritative numbers in sequence and performs **no arithmetic on money at all.**

`balanceAfterBet` is a reconciliation point, not failure handling: it is how the server answers
*"was your prediction right?"* In phase 1 part 1 it can never differ — one session, one wallet,
one place spending money. It earns its keep in part 2, when a persisted profile means a balance can
change between spins for reasons this client did not cause. It is in the payload now only because
adding a field to a contract that already has live consumers is the miserable kind of change.

**`schemaVersion` from the very first payload**, for the same reason.

### 12.3 The hard rule

**The presentation layer never opens the paytable, the strips or the payline table. It
renders the payload.**

The acceptance test for step 19: *deleting every paytable import from the presentation
folder breaks nothing, because there wasn't one.*

### 12.4 Event dispatch

The kernel plays the event types every slot has — `lineWin`, reel stops, rollup — and hands
anything it does not recognise to the current game's handler registry.

- **In development,** an unhandled event **throws.** A mistyped event name must not become a
  feature that silently does nothing.
- **In production,** it is logged and ignored, so a payload from a newer server cannot break
  an older client.

This is what makes features additive: a new feature adds an event type and a handler in one
game package, and the kernel is not edited at all.

### 12.5 The manifest

`games/synth-run/manifest.json` declares **what the slot is**, not which files it uses:

```json
{
  "manifestVersion": 1,
  "id": "synth-run",
  "name": "Synth Run",
  "grid":   { "reels": 5, "rows": 3 },
  "canvas": { "w": 1180, "h": 800 },
  "reel": "classic",
  "bar":  "classic",
  "features": [],
  "math": "math/v1",
  "assets": {
    "critical": ["assets/v1/symbols.atlas.json", "assets/v1/frame.png", "assets/v1/bg.jpg"],
    "deferred": []
  }
}
```

Six rules that keep this healthy:

1. **Roles, not files.** The manifest says what the slot *is*; paths derive from that.
2. **Map, not path.** `registry.ts` is a flat map of static imports, so the bundler sees
   every module and a typo fails at build time. Never `import("../reels/" + name)`.
3. **Fail loudly.** `"reel": "classc"` throws *unknown reel "classc"; known: classic* — it
   never silently falls back to a default.
4. **Two asset lanes.** Critical blocks the loading bar; deferred arrives after the first
   spin is possible.
5. **Never a program.** Names, numbers and lists only. The moment the manifest wants an
   `if`, that logic belongs in the slot's code file.
6. **Version it.** `manifestVersion: 1` from the very first one.

---

## 13. Build order — phase 1 part 1

One step per session. Every step ends with something the owner can break on purpose.

| # | Step | What gets built | What you learn | Done when |
|---|---|---|---|---|
| **00** | Monorepo skeleton | git, pnpm workspaces, TS config, the tier lint rule, `docs/decisions.md`, and the `assets-pack/` trees moved into `client/public/assets/` and `games/dragon-run/assets/`. No app yet. | Why the folders are shaped this way; what a workspace is | `pnpm -r build` passes, and a deliberate import of a game from **any** shared package — kernel, `packages/*` or `services/*` — **fails** the lint |
| **01** | Client boots | Vite + TS + Pixi. One centred rectangle, crisp on high-DPI, surviving a resize. | `Application`, `stage`, `ticker`; how the dev server finds files | The rectangle stays centred and sharp at any window size |
| **02** | The top bar | `TopBarModel` + `TopBarController` + `TopBarDomView`, standing alone on the lobby page. | Why a model is separated from its view before there are two views | Balance and level render from the model; `home` is disabled because the route says so, not a flag |
| **03** | The lobby shell | The 1180 × 800 page: background, the MOST POPULAR row region (empty — tiles arrive at step 04), dashed reserved tile rows, the reserved 86px bottom bar. **The Pixi boot leaves the lobby**, paying the debt step 02 recorded. | That reserved space is built, not left out; and why the lobby is deliberately not Pixi | The built bundle contains **no Pixi chunks at all** — measurable, not asserted.<sup>[†](#step03-footnote)</sup> Hiding the reserved-region outlines moves nothing. |
| **04** | Platform service · catalog | `POST /session/open`, `GET /games`. The lobby renders tiles from the response. | What the platform service is for; the first real HTTP boundary | Adding a game to the server catalog makes a second tile appear with **no client change** |
| **05** | Tile and routing | Clicking a tile routes to the game with the id in the URL. Screen teardown hook. | Config-as-data: game #2 is one more object, not new markup | Back and forward navigation work; the URL is shareable |
| **06** | Game shell | Pixi boots: background, reel frame outline, bottom bar, win box reading `PRESS SPIN TO PLAY`. | Scene lifecycle and **teardown** — removing ticker listeners, destroying textures | Entering and leaving ten times grows no memory and doubles no listeners |
| **07** | Layout config | 1180 × 800, scale-to-fit with letterbox, every rectangle from the design brief §3 in one object. | Why coordinates never get sprinkled through files | Correct on a laptop, a wide monitor and a narrow window; reserved regions still empty |
| **08** | Top bar, second view | `TopBarPixiView`. Same model, same controller, now on the game screen with `home` live. | What the MVC split just bought you | The bar looks identical on both screens; changing one layout number moves both |
| **09** | The math data | All six JSON files under `games/dragon-run/math/`, plus a schema validation script. No game code. | Every number in the game, and why it is that number | You can explain every value; the validator rejects a wild planted in strip 1 |
| **10** | The math engine | `packages/math-engine`: `window()`, `readLine()`, `evaluateSpin()`. Pure. Unit tested. | The whole of §8. A pure function is testable with nothing running | Hand-worked grids match the tests, including every wild-substitution case |
| **11** | Slot service · config | `GET /slot/dragon-run/config` assembles `SlotConfig` from `math/`. | What a stateless service is; why the maths lives server-side | Editing a JSON file and restarting changes what the endpoint returns |
| **12** | The slot model | Entering the game fetches the config into `SlotModel`; leaving destroys it. | Why the client holds no maths files | Enter and leave ten times; nothing survives, nothing leaks |
| **13** | Static reels | The 3×5 grid drawn from the model's reelset at hand-typed offsets. Masked container, 7-sprite pool, placeholder atlas. | Atlas loading, masking and pooling — while it is standing still | Typing `[5,4,7,6,2]` puts exactly the symbols you can trace by hand in the strips |
| **14** | Slot service · spin | `POST /spin`: RNG rolls offsets, engine evaluates, full `SpinResult` returns. Round record, `clientRoundId` idempotency, `GET /round?clientRoundId=` for recovery, dev-only forced offsets. | The round lifecycle, and why settling precedes sending | A `curl` result can be verified by hand; sending the same `clientRoundId` twice returns the same result and debits once |
| **15** | The seam | `SpinSource` + `HttpSpinSource`, a temporary spin button, reels jump instantly to the offsets. No animation. | Why the transport lives behind an interface | The grid on screen always matches the payload that produced it |
| **16** | Spin motion | Accelerate, blur, stagger left to right, ease-out with a small overshoot. | Delta-time animation on the ticker — which is what lets turbo be one multiplier | The landed grid always matches the result logged before the spin started |
| **17** | The spin FSM | §10 as three real files — seven states, no `SPIN_REQUESTED`. Reels start on the press; `READY_TO_STOP` waits for the result. Button enabling derived from the machine, plus the debug overlay. | Why an illegal event is ignored rather than thrown; why the minimum spin time is a network budget | Hammering spin produces exactly one spin; adding a 3 s artificial server delay changes nothing the player can see |
| **18** | Intents, turbo, stop | Tap / tap-again / hold, label `SPIN → STOP → AUTO`, fill sweep, turbo as a time scale, STOP as a simultaneous slam that disables the button while it waits. | Separating input intent from game state — two small machines talking | A long press never opens a context menu on touch; pressing STOP before the result arrives disables the button and the reels keep turning until it lands |
| **19** | Reading the wins | Total in the win box; one static overlay drawn from a `lineWin` event's `cells`. No cycling. | That the presentation imports nothing from the maths | Deleting every paytable import from the presentation folder breaks nothing, because there wasn't one |
| **20** | Win presentation | Stage A, Stage B looping, the autoplay variant, turbo scaling, loss messages. | How much of the feel comes from the rollup and the line cycle rather than the maths | Turbo shortens the whole presentation; autoplay never gets stuck on a win |
| **21** | Money on screen | One formatter with full comma separators everywhere, `fitText` shrinking to the box, tabular figures, the credit/debit counters and their flashes. | Everything in §9.5 and §9.6 — why the box never grows and the counter never queues | `100,000,000,000,000` shrinks inside the pill without reflowing the bar; a second win arriving mid-rollup jumps to the target instead of queueing |
| **22** | Bet ladder and wallet | Working stepper, optimistic client debit on the press, server-side debit and credit, session default bankroll, the §9.3 ceiling assertion. | Where money is allowed to be decided, and why the client's number is a prediction | 100 autospins leave the balance exactly where the arithmetic says; raising `maxBet` past the ceiling refuses to start the service |
| **23** | Failure and recovery — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | The 8 s spin timeout, `ERROR` and `RECOVERING`, the round-state query, autoplay cancelling itself.<sup>[§](#row23-footnote)</sup> | Why the client can never tell a lost request from a lost reply, and what to do about it | A spin whose **reply is lost**, whose **request never arrives**, and one sent while the service is **refusing connections**, all resolve correctly: a settled round plays out late, an unknown round returns the balance untouched, and neither is ever charged twice |
| **24** | Golden test + deploy shape | Seeded 100k-spin hash committed; slot service packaged as a Lambda handler while still running locally via `pnpm deploy`. | Why a pure function collapses a whole slot into one hash | Changing reel code moves the hash; changing easing does not |

<a name="process-death-rule"></a>
**‡ THE PROCESS-DEATH RULE — where a done-when belongs, and why two of them were in the wrong
place.**

> **Any done-when that requires state to outlive a PROCESS belongs at step 28 or later.**
> Before step 28, storage is in memory (§9.4: a fresh bankroll per session, nothing persisted),
> so a process death takes **the session, the wallet and every round record** with it. Failures
> that are real and testable before then are **CONNECTION-level**: a dropped reply, a timeout, a
> refused connection, a closed socket.

Written as a rule rather than as two corrections, because the next person writing a done-when
needs the principle and not the patches. It was arrived at the expensive way: step 14 built the
settlement, found row 23's done-when unsatisfiable, and the fix applied to row 23 alone turned
out to miss row 27 — which is worse, and which runs *earlier*.

**Why a connection-level failure is testable and a process death is not.** In both cases the
client sees silence and cannot tell a lost request from a lost reply (§7.5). The difference is on
the server: if the platform is **alive**, the round record is still there to be asked about, so
`GET /round?clientRoundId=` can answer SETTLED or UNKNOWN and the two paths diverge observably. If
the platform **died**, there is no record, no wallet and no session — the retry is not answered
wrongly, it is not answered at all, and the client is handed a third outcome the recovery flow has
no state for.

**The sweep — every row in §13 and §14, checked rather than recalled:**

| verdict | rows |
|---|---|
| **Needs state to outlive a process — MOVED to 28** | **23**, **27** |
| Needs a RESTART, but not survival (the new state is read fresh — the opposite requirement) | 04, 11, 22's ceiling half |
| Needs state to outlive only a NAVIGATION or a wait, inside one live process | 12 (*"nothing survives"* is about objects in one process), 22's autospin half, 26 (a session expiring after 5 minutes needs the process **alive** throughout, which is the point of the test) |
| Needs state to outlive a CLIENT, not a process — and runs after 28 anyway | 29 |
| No state at all | 00–03, 05–10, 13–21, 24, 25, 30 |

Rows 12, 22 and 26 are the near misses and each is genuinely fine: none of them kills anything.

**What moved, and what each row now owns:**

| row | was | now |
|---|---|---|
| **23** Failure and recovery | *"Killing the service mid-spin and restarting it resolves correctly both ways."* | Connection-level failure only — a lost reply, a lost request, a timeout, a refused connection. Step 14 proved both halves of the original separately (the **ordering**, by exiting between settle and send and reading the ledger the dead process had already written; the **recovery**, by losing a reply on a live process and re-sending the same `clientRoundId`) and could not join them. |
| **27** Resume | *"Killing the server mid-spin and reconnecting leaves the balance exactly right."* | A socket that drops mid-spin on a **live** server: the round resumes, the presentation plays out late, the balance is the server's. |

> **Row 27's old wording was worse than row 23's, and in a way this project has a name for: it
> could not fail.** When the process dies, in-memory storage loses the session and the wallet as
> well as the round record. After a restart there is no session, so the client opens a fresh one
> and is handed the default bankroll — and *"the balance is exactly right"* is then trivially
> true, for a wallet that was reset rather than recovered. It would have passed on day one while
> proving nothing at all. A check that cannot fail is the failure mode this project has now caught
> seven times.

**Neither promise is dropped — both move.** Row 28's done-when names them, so step 28 inherits
the requirement rather than rediscovering it.

<a name="step03-footnote"></a>
**† The step-03 done-when is superseded, and the superseding form is the one to test.**
"The built bundle contains **no Pixi chunks at all**" was measured and true at step 03 — one
chunk, zero occurrences of `pixi`, 10,531 bytes — and step 06 necessarily ended it, because its
job is to render with Pixi. It is recorded rather than quietly rewritten because it was a
*measured* claim.

The promise it was always standing in for survives, and is §6.1's:

> **A visitor who never opens a game downloads no game engine.**

The difference is that the old form is a property of the **bundle** (a total, checkable with
`ls`) and the new form is a property of an **edge** (what `/` actually fetches). Both are
measured in step 06's doc. The new form is stronger in the way that matters and weaker in the way
that does not: it survives the renderer existing, and it is the thing a visitor actually
experiences.

**What makes it true is one dynamic `import()`** in `client/src/game/GameScreen.ts`, and nothing
else. No lint rule can protect it — adding a static value-import of the renderer leaves
`pnpm lint` and `pnpm -r build` both green while the bundle grows by ~481 KB. **The measurement is
the guard**: `/` must fetch two JS files and no renderer chunk.

<a name="row23-footnote"></a>
**§ Row 23's build list lost its balance half (maintenance pass after step 29, debt 49).** It read
*"…autoplay cancelling itself, **and the ask-don't-revert balance rule**."* That rule (§7.5: on a
failed request the client asks the server for the balance and never reverts) was built at **step
22**, with the optimistic debit it exists to correct: `SpinSource.balance()` and `GET /balance`.
Step 23 built the round half — the timeout, `ERROR` → `RECOVERING` and the round-state query — and
used step 22's ask rather than building a second one. The row now lists only what step 23 built.
Its done-when did not change.

### Hosting — two opposite rules, on neighbouring path prefixes

Written down together, here, rather than discovered separately at step 24. They contradict each
other by design, and each one is a bug without the other:

| prefix | rule | why |
|---|---|---|
| **routes** — `/synth-run`, `/anything` | **MUST** serve `index.html` (SPA fallback) | The router uses the History API, not hash routing, so a shared link or a hard refresh has to reach the app. §6.5, and "the URL is shareable" is step 05's whole acceptance test. |
| **`/games/**`** | **MUST NOT** fall back. A missing pack **must 404**. | The client distinguishes a real game from a typo by whether its manifest loads. Under a blanket fallback an unknown pack returns **200 + `index.html`**, and a request for a game that exists and one that does not become indistinguishable to a loader. |

The second was measured on `vite preview`, which applies its fallback under `/games/` too: the
client still fails loudly, but only because `core/assets.ts` checks for HTML-that-should-be-JSON —
a second line of defence that should not be the first. The dev server (`client/vite.config.ts`)
already gives a real 404 and production must match it.

Only `assets/` under a game is ever served at all. `math/`, `src/` and `service/` are 404 —
that is §6.6 made mechanical rather than remembered, enforced by the one piece of code that could
have exposed them.

---

## 14. Build order — phase 1 part 2

Begins only when the owner says part 1 is finished.

| # | Step | What gets built | Done when |
|---|---|---|---|
| **25** | WebSocket transport | One site-wide socket opened at the lobby, carrying lobby and slot traffic. `SocketSpinSource` replaces `HttpSpinSource`. | The swap touches one file and nothing above the seam changes |
| **26** | Liveness | Heartbeat (15 s / 30 s), idle timeout (5 min, reset only by player input), connection state machine, blocking reconnect overlay. | A looping payline presentation still expires the session after 5 minutes |
| **27** | Resume — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | Round resume on reconnect, the step-23 recovery path carried onto the socket, fresh slot idle screen. | A socket **dropped mid-spin on a live server** resumes correctly: the round is found by its `clientRoundId` and the presentation plays out late. Re-scoped from *"killing the server mid-spin"*, which this row cannot test and which **could not fail** — see the rule. **The balance clause moved to row 29** (the owner's re-scope before step 27) — see the [row 27–32 note](#rows27-32-note). |
| **28** | Persistence — **and the row-23 process-death case**<sup>[‡](#process-death-rule)</sup> | A real database behind the existing `Repository` interfaces. Sessions, rounds, balances survive a restart. | Swapping the implementation changes no calling code — **and the done-when moved here by the [process-death rule](#process-death-rule):** **(from row 23)** killing the platform mid-spin and restarting it resolves correctly both ways — a round settled before the crash returns its **recorded** result to a retry of the same `clientRoundId`, debited exactly once, and a round that never settled returns the balance untouched. A round that never settled is an OPEN round **held only by the live process** (step 28's ruling Q2), not a durable OPEN row: after a death there is no record, so it answers `UNKNOWN` (§7.6). **Row 27's process-death done-when moved on to row 29** — see the [note](#rows27-32-note). |
| **29** | Identity and bankroll | Anonymous identity (a player id the browser keeps, a `players` row, nothing else) and the **persistent bankroll**: the wallet belongs to the player, and the connection session only points at it. The bet ladder loses the word "placeholder". | **(1)** The balance survives **closing the browser**. **(2, from row 27)** A socket dropped mid-spin on a live server resumes with the balance shown being **the server's**: the one that round produced. **(3, from row 28)** `kill -9`, restart, reconnect: the balance is **exactly right**, and can now fail. |
| **30** | XP and levels | §9.7: `xpGained`, the `levelUp` event, `levels.json`, the badge and the track; bet levels gated by player level, enforced by the server. | A brand-new player spins at the default bet; `xpGained` equals `totalBet`; a level-up shows its event and the three numbers on both bars; a locked bet level is refused at the platform. |
| **31** | Profile | The profile panel: the level, a name, the avatar, and reserved space for what comes later. | Pressing the profile button opens a pop-up showing the current level, a name and an avatar, and the name survives a browser close. |
| **32** | Docker Compose | Both services plus the database, one command. | A fresh clone runs the whole stack with no manual setup |
| **34** | Compose in production's shape | The local stack mirrors production: `postgres:17` for Railway's managed Postgres; the slot service as its **packaged Lambda** (`pnpm deploy` at image build) behind `tools/lambda-local`, local only; one Dockerfile whose target-less build picks its stage from `RFS_SERVICE`. | From a fresh clone outside OneDrive, `docker compose up --build` serves the game with every gate firing inside the stack, and a plain `docker build` picks its image from `RFS_SERVICE` |
| **35** | The platform signs its slot calls | A hand-written SigV4 signer (node:crypto, no dependency) for the platform's two calls to a slot service; ON only when both AWS keys are set (plus `AWS_REGION`), fail closed on one without the other, unsigned and unchanged otherwise. | The signer reproduces AWS's published SigV4 test vectors (a GET and a POST with a body), the body hashed is the body sent (measured on the wire), and with no credentials the step 34 stack is unchanged |
| **36** | Dragon Run on AWS Lambda | The step-24 package, built in Docker, deployed as `rfs-dragon-run` (nodejs22.x, 256 MB, 3 s, no environment) in `ap-southeast-2` — the only region this Free-plan project allows Lambda in — behind a Function URL with `AWS_IAM` auth; an invoker IAM user with `lambda:InvokeFunctionUrl` and `lambda:InvokeFunction` on that function only. | An unsigned call to the Function URL is refused; the platform, running natively with the invoker's keys, plays a settled spin through it; a wrong secret, a wrong region and a missing permission are each refused by AWS |
| **37** | Dragon Run becomes Synth Run | The full rename — display name "Synth Run", id `synth-run` (folder, packages, routes, asset scope, `SLOT_SERVICES` keys, scripts, Docker, tools, tests) — and a new Lambda `rfs-synth-run` replacing `rfs-dragon-run`. No art change (step 38); old rounds keep `dragon-run` as history. | `/synth-run` plays a settled spin natively, in Compose and against the new Lambda; the golden moves only where text moved, proved; the old function is gone |
| **38** | Synth Run's art and the thicker reel frame | The owner's final game art (ten symbols, background, frame, hero) through `tools/assetgen/replace/`, with its source and licence in the manifest; `game.frame` 988 × 626 at (96, 96) with a 36px border and painted dividers, `FRAME_PADDING` 36, the grid area unchanged at 916 × 554 and 12px higher; the jackpot strip's region removed; the dragon art tooling deleted. | The generator reproduces the committed pack before the change (control) and changes only the replaced art after it; every atlas frame is its intended symbol; the boot refuses a stale frame size; the golden does not move |
| **39** | The featured card | The catalog's first entry is featured in the lobby's hero column under MOST POPULAR: its key art `lobby.hero.<id>` (found by convention in that game's own pack, JSON only) at the column's exact size, as a button into the game, with hover, press and an idle glow (off under reduced motion); no tile for it; a fallback tile and one warning if the art is missing. Reverses step 04's empty-hero ruling. | The card shows the art at its exact size at rest and hovered, opens the game by click and by keyboard, falls back to a tile when the manifest is blocked, and the lobby still downloads no Pixi |
| **40** | Railway: the site live | One Railway project, three services built from `main` by watch paths: `client` (nginx; Dockerfile stage `client` by `RFS_SERVICE`; `VITE_PLATFORM_URL` baked at build), `platform` (stage `platform`; `DATABASE_URL` over the private network; SigV4 to the Lambda `rfs-synth-run` in `ap-southeast-2`), and managed PostgreSQL pinned to 17. Settings in the dashboard, recorded in the step doc. No code change. | The public client plays a spin that settles in Railway's Postgres; the player keeps balance, level and name across a platform redeploy; a missing AWS secret fails the new deployment while the old keeps serving; a wrong region answers 502 with no debit |
| **41** | The boot sweep proves a process dead | Each platform process holds a lease in `platform_instances` (migration 005, additive) and stamps its sessions with its id; a socket session is swept only when its process's lease has expired, at boot and at every renewal. Storage opens after every config refusal. | A second platform booting beside a live one releases none of its sockets and that client still spins; a killed process's sockets are released by the lease rule; a lease of zero shows the check failing; a refused boot changes no row; the in-memory path is unchanged; the migration applies on an empty database and on one holding 001–004 rows |
| **42** | No upstream detail to the player | Every failure of a call to a slot service answers the player with what happened (could not be reached / did not answer in time / refused, HTTP class / answered wrongly) and what to do, and whether anything was debited — written once in `slot/upstreamFailure.ts`; the address, the upstream's body and the cause go to the operator's log only. Statuses unchanged. | Step 40's D8 reproduced locally answers 502 with no 'lambda-url', 'on.aws', 'amazonaws', the Function URL or its id in any response body, socket frame or client console, while the log keeps them; the same with the slot service down and with lambda-local; putting the URL back is caught |
| **43** | `pnpm deploy` and `pnpm slot:debug` on Windows | `tools/slot-deploy` spawns pnpm through cmd.exe on win32 only (Node 22 refuses a .cmd without a shell); `pnpm slot:debug` runs the service's new `start:debug`, `node --env-file=debug.env`, with a committed `debug.env` holding `SLOT_DEBUG=1`. No dependency; Linux and Docker unchanged. | On Windows `pnpm deploy` validates, packages and invokes the package from a copy (config 200, spin 200, forcedOffsets 400) with the real commit in `builtFrom`, file for file identical to the Docker-built package; Docker's slot stage still builds; `pnpm slot:debug` opens the gate and shouts, `pnpm slot` keeps it shut |
| **44** | The packer keeps transparency exactly | `pack.py`'s `shelf_pack` pastes each frame onto the empty atlas WITHOUT a mask, so a frame cut back out of an atlas equals its source in all four channels; the six atlases regenerated; `verify.py`'s six stale text baselines removed (those images hold no rendered text since step 38), re-measured across two CPU architectures. | Before the fix every atlas frame differs from its source (max alpha error per atlas shown); after it, every frame of every atlas equals its source exactly; every atlas JSON is byte-identical; the regenerated pack reproduces under the new `verify.py` |
| **45** | A STOP pressed before the answer uses that answer's switch row | `ReelSpin.landOn` sets `#switchRow` from the answer for EVERY landing, before choosing the profile or the slam (it was set inside `#scheduleProfile` only, so a STOP-first spin read the previous spin's value), and `start`, `placeAt` and `#finish` reset it with `#answeredAt`. The guard is unchanged. `pnpm drop-proxy` gains `/__delay?ms=N`, which holds every `slot.spin` reply. | With a late answer (~950 ms) followed by a STOP-first spin answered at ~550 ms, the old code throws the live error and sticks in `STOPPING`; with the fix, twenty spins of mixed delays and STOP timings never throw and land on the payload; undoing the fix brings the throw back; step 18's test D still throws; at the answer of a STOP-first spin no on-screen symbol changes (before the fix 14 of 15 visible cells did) |
| **46** | Player numbers and guest names | Two identifiers: the secret key stays the player UUID (the only thing the browser sends, never shown); a public **player number** (1, 2, 3 …) is an identity column in migration 006 (additive; existing players numbered in creation order; never reused). The default name is `GUEST<number>` (no space, no comma), made on read. The name guard refuses any chosen name starting with "guest" in any capitals; names chosen before stay. `session.open` and `POST /player/name` carry `playerNumber`; log lines show it. No money path changes. | 50 players created at once get 50 different numbers; existing players are numbered in creation order; a deleted player's number is never handed out again; a guessed number gets nothing; "Guest", " GUEST7" and "guestly" are refused and "Tiger" accepted; migration 006 applies on an empty database and on one holding 001–005 rows (with old code still serving), in Compose from a fresh clone; the in-memory path behaves the same |
| **47** | The profile redesign and DELETE ACCOUNT (placeholder art) | Platform UI, not slot UI: the profile panel and its popups belong to Royal Fortune Slots and open over the lobby and any game. A SHELL asset kit at exact sizes (`profile.*`, `ui.field`, `ui.button.*` in four states, `ui.icon.*`, `modal.plate`), generated placeholders, entering through `apply_overrides` like `replace/`; the panel redrawn on it (header, left card with ring and USERNAME / USER ID / LEVEL, right card holding the five reserved regions, DELETE ACCOUNT); a reusable `Button.ts` and `Modal.ts`. DELETE ACCOUNT is an eighth `LobbySource` question (`POST /player/delete`, `player.delete`): the platform RETIRES the player (migration 007: `status` and `deleted_at` tied by one CHECK; name, number, rounds and ledger stay; sessions released; the key becomes unknown), refused 409 while a round of theirs is unfinished. START A NEW GAME forgets the key and lands in the lobby as a new guest. | Placeholders at exactly the table's sizes in the shell pack, nothing under `games/`; a throwaway `replace/` file lands with no code change; `?debug=layout` passes; NO changes nothing; YES retires the account (the row deleted with `deleted_at` and the name kept; rounds and ledger still there by number); the old key gets a new guest; START A NEW GAME gives a new, higher number; refused during an unfinished round; a second tab becomes a new guest on reconnect; the CHECK refuses either half alone; 007 on an empty database and on one with data, in Compose from a fresh clone; the in-memory path matches |
| **48** | The profile kit's final art | The owner's 36 kit PNGs (@2x, named by step 47's ids) enter through `replace/` with no change to the atlas or manifest layout; source and licence in `manifest.py`; the kit's README kept under `docs/art/`. Titles and button labels in Orbitron Bold, shipped subset and RENAMED "RFS Display" (its Reserved Font Name; the owner's ruling) with its own licence file, loaded by manifest id like Poppins; field labels and values in Poppins, stacked as the mocks show; text colours and glows are CSS. `fonts.py`'s glyph sheets lose their self-masked paste (debt 126). | A control run on an LF clone reproduces step 47's pack; with the art only the profile, ui and modal images change, zero resize warnings, atlas JSON byte-identical; every state's outline identical to its normal; screenshots beside the mocks over the lobby and the game, every button and field state, the popup and the deleted screen; `?debug=layout` passes; golden unchanged; Compose from a fresh clone serves the new art |
| **49** | Fixes and loose ends from steps 41–48 | Debt 129: no whole player key or session id in any log line, error, response or frame but the session-open answer (`secrets.ts`). 128: a landing safety net above `landOn` (the guard still uncaught) puts the reels on the server's stops. 125: the load-failure screen says what happened and what to do. 131 / 133: every other tab is told "THIS ACCOUNT WAS DELETED" — the close code 4002 and a 401 with `reason: "account_deleted"` (a contract change). 132: ARCHITECTURE §7.1, §7.2, §9.4, §12.0. 99: `pnpm lint` runs `pnpm chars`. 123: kept open, with its reason. | A byte-search of every output and response finds no whole credential (and finds one when one is put back); a planted throw in `landOn` recovers on the server's stops (stuck with the net off); no raw text on the load-failure screen; the notice on three paths (same process, HTTP, another process); a planted NUL fails lint; golden unchanged; Compose from a fresh clone |
| **50** | One dark cover behind every popup; never show "undefined" | One shared near-black cover (`ui/cover.ts`, `rgba(0, 0, 0, 0.80)`), defined once; `createCover` makes every overlay root, and a popup over an overlay draws its own; `pnpm covers` (in lint) and a DEV runtime audit enforce it. Server values in live text show "—" and warn once when missing (`core/serverText.ts`); deploy the platform before the client. | Every overlay at the new darkness over the lobby and the game; the delete popup over the profile; 0.70 / 0.80 / 0.88 for the owner; the cover blocks a real press; the check fails on a throwaway overlay and passes without it; a platform without `playerNumber` shows "—" |
| **51** | Kit 2's art into the pipeline | Kit 2's 32 shell ids (the other popups' icons, the level-up burst, the credit glow, the avatar chooser's ring and the eight avatars at three sizes) in the generator with placeholders; a third shell atlas `kit2` and a loose burst; the owner's files through `replace/`; source and licence in `manifest.py`. No feature code. | A control run reproduces the previous pack; only the new ids change; zero resize warnings; every id at its exact size; each frame equals its source, downscaled independently; golden unchanged |
| **52** | The platform's popups on the kit | CONNECTION LOST and OUT OF COINS rebuilt on `Modal.ts` with kit 2's icons; LEVEL UP (`ui/LevelUpPopup.ts`) on the `levelUp` event with the burst behind the plate, at the next moment a popup may open (never over a round or during autoplay), several levels as one popup, a line for any bet rung opened; the credit glow art in both top bars (the tint removed), still under reduced motion. | Each popup over the lobby and the game beside its mock; one level, several levels, a rung, during autoplay; the burst's rays; the glow in both views and under reduced motion; every popup on the cover; golden unchanged |
| **53** | The avatar chooser | Migration 008 (`players.avatar`, 1–8 or NULL for the default, one CHECK); two new `LobbySource` questions on both transports — set avatar (`POST /player/avatar`, `player.avatar`) and the profile read (`GET /player`, `player`, asked on every profile open); `session.open` carries the avatar. The right card's TABS: the chooser (CHOOSE AVATAR, eight `ui.avatar.choice` rings in rows of 3, 3, 2, normal / hover / selected), and stats, achievements, settings and history reserved; the audit checks each tab within the tab. The chosen avatar in the profile ring (136) and both top bars (56). | Each avatar chosen, agreeing in the model, the profile, the chooser, both bars and the row; survives a reload, a platform restart and, in Compose, a database restart; a second tab shows it on its next profile open; 0, 9 and "x" refused by the server and by the CHECK in direct SQL; 008 on an empty database and on one with data; NOT SAVED with the platform down; screenshots beside the mock; golden unchanged |
| **54** | Kit 3: the chrome's final art | The owner's kit 3 ("Dark glass", drawn procedurally by `tools/assetgen/chrome.py`, reproduced pixel for pixel in the container) through `replace/`: new art for the 29 shell ids; the chrome buttons' STATES in `shell`; the settings and paytable pieces in a fourth atlas `kit3` and a loose `ui.panel`. No word in the art: SPIN / STOP / AUTO become live text on the button (`bitmapfont.bold`, shrinking to fit), MOST POPULAR live text on the lobby badge, STORE white in the display face in both bars (the owner's ruling). | A control run reproduces the previous pack; chrome.py reproduces the 68 files; zero resize warnings; every frame equals its source at both scales; the label follows the face and shrinks; golden unchanged |
| **55** | The approved layout | From the owner's approved wireframe (2026-12-03): the balance pill at x 269 and the coin at 170, concentric with the pill's left end; the balance's room derived (the coin's right edge + 8 to the pill's right end − 16), the same box in both bars; MOST POPULAR at x 222, centred over the hero; `bar.info` at (40, 761), inert; four RESERVED slots (top bar 44 × 44 at x 438 and 1054; game bottom bar 64 × 50 at x 365 and 789) held open, drawn by nothing, refused at load if they touch a neighbour (`CHROME_SLOTS_CLEAR`), the neighbours' declared sizes held to the manifest at boot (`assertChromeArt`); the menu button's name "Settings". `lobby.playButton` stays unplaced. | Both bars measured: the balance centred at 286.5 in each; a slot moved onto the store refuses to load; a wrong declared size refuses at boot; `?debug=layout` outlines the slots; golden unchanged |
| **56** | The chrome buttons' states | ONE state rule for both renderers (`ui/buttonStates.ts`: disabled → `.disabled` and no presses; pressed while a pointer is down until up or leave; hover while over, never on touch; else the normal art), and only the states a button declares, each checked against the manifest. The DOM bar paints it with a sprite swap, the Pixi screens with a texture swap (`ui/pixiButton.ts`). Home (its `.disabled` replaces the filter and tint), menu, store, info, minus and plus (`.disabled` at the ladder's ends, by the existing rule), SPIN (`.disabled` by the existing rule; STOP and AUTO keep the dim, having no disabled art), turbo (hover only). | Every button hovered with a real mouse and pressed; touch never hovers; minus disabled at the minimum; SPIN through a round; a missing state frame and an undeclared disable both throw; in and out of the game with the shared sheets intact; golden unchanged |
| **57** | The SETTINGS popup (☰) | `topbar.menu` opens SETTINGS in the lobby and in any game: kit 1's `modal.plate` on the shared dark cover (pressing the cover does nothing; only the close X closes it), SETTINGS live in the band, one row — SOUND, live text, with `ui.toggle.off/on`, which flips AT ONCE — and two reserved rows, held and audited, not drawn. The setting lives ON THE DEVICE (`core/settings.ts`: one localStorage key `rfs.sound`, default ON, get / set / subscribe, in memory for the page if storage throws). No server, contract or migration change. | Opened from the lobby and the game; flipped, reloaded, remembered; the cover pressed and nothing closes; cleared storage defaults to ON; a throwing storage still works for the page; the group refused at load when the close button meets the title; golden unchanged |
| **58** | The PAYTABLE's frame (`i`) | `bar.info` opens the PAYTABLE over the game: `ui.panel` 800 × 600 at (190, 100) on the shared dark cover (only the close X closes it); PAYTABLE live, left-aligned; three `ui.tab`s (PAYS · LINES · RULES, live labels; the pressed one `.selected`, PAYS on open) and a reserved fourth; `ui.panel.inset`, EMPTY; the pager's two arrows `.disabled` (one page) and "PAGE 1 / 1". `i` is disabled while a round runs (anything but IDLE or PRESENTING, or autoplay on). Platform UI: no game named. The content (pays from the server's config, the lines, the rules) is a later step. | Opened by `i`; tabs switch; the cover pressed and nothing closes; reopened on PAYS; `i` dead mid-spin and in autoplay, live after; a long title shrinks; the group refused at load when the reserved tab meets RULES; golden unchanged |
| **59** | A hold in PRESENTING turns autoplay on | The owner's ruling (2026-12-03, option a), an AMENDMENT of §10.4: `SPIN_BUTTON_INTENTS.hold.PRESENTING` `null` → `'AUTOPLAY'`; `Autoplay.start` fires from `PRESENTING` as from `IDLE` (through `mayPress`), so a hold during Stage B ends it and starts the first autoplay spin, as a tap there spins once. Nothing else follows: the face and the enablement already read the table. The client's first tests (`client/test`, Node's `node:test`, no runner added). No bisect: not a regression (`92a17f3`, 2026-09-26). | `intentFor('hold', 'PRESENTING')` → autoplay, failing before the change; in the browser: hold from a win and from IDLE (mouse and touch) runs five rounds, a tap stops it, turbo toggles mid-run, a tap in PRESENTING spins once, `i` grey throughout |
| **60** | `pnpm chars` skips binaries, never text (debt 136) | The owner's ruling (2026-12-03): a file whose extension is a TEXT type (13, taken from `git ls-files --eol`, written in `tools/control-chars/index.ts` with that provenance) is ALWAYS read and a NUL in it FAILS; any other file is read only if its first 8,000 bytes hold no NUL (git's rule), else skipped as binary and counted. The old picture/font extension list is gone: those files are now found binary by their bytes. | An untracked 20 MB random zip: 0.36 s, counted skipped (the old code still running at 61 s); an untracked `.txt` with U+0007 and an untracked `.ts` with a NUL on line 1 both FAIL; without `.ts` in the list that NUL passes |
| **61** | One button rule for the kit (debt 137) | The kit's DOM buttons (`ui/Button.ts`, step 47: the profile's close X and DELETE ACCOUNT, every popup's buttons, the paytable's X and arrows, SETTINGS' X) take their look from the ONE shared rule (`ui/buttonStates.ts`, step 56), through `domStateButton` (step 56's DOM glue, moved from `TopBarDomView` into `Button.ts` and used by both): hover never on touch, pressed until up or leave, disabled ignores presses. Step 47's own copy of the four states is deleted. The avatar chooser's ring hovers only under a mouse, as the paytable's tabs already did. Same art ids; nothing moves. **Rows 59, 60 and 62 of the same brief were not built in this session** (`docs/run-59-62-close.md`). |
| **62** | A redeploy no longer needs a tap (debt 122) | The owner's rulings (2026-12-03): on SIGTERM / SIGINT the platform stops accepting, closes every socket with the new `CLOSE_SERVER_RESTART` (4003) once its in-flight frames are answered, waits for the session releases, closes storage and exits 0, within `SHUTDOWN_LIMIT_MS` (8 s). The client reconnects BY ITSELF after a 4003 or an abnormal close (1006) while READY: a new connection state RECONNECTING, backoff 0.5 … 8 s for 30 s (`core/net/reconnect.ts`), RECONNECTING... in the win box, SPIN dark, no popup, no remount; the window running out is step 26's CONNECTION LOST. Autoplay stops; 4001 and 4002 unchanged. Reverses step 26's "never silently" for these two closes only. Railway gives 0 s between SIGTERM and SIGKILL unless `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` is set (the owner's setting). | tests: an in-flight reply before the 4003, 503 during the shutdown, sessions released (each mutation fails); the rule, the backoff and the table. Compose: idle restart, a spin in flight, autoplay, 60 s down, idle timeout; `main`'s client on the new platform (one tap) and the new client on `main`'s platform (by itself) |
| **63** | No stale art (debt 139) | The owner's ruling (2026-12-04): every response the client's nginx serves carries `Cache-Control: no-cache` — one `add_header … always` at server level in `client/nginx.conf`, inherited by every location (none has its own `add_header`; the trap is written beside it). The browser keeps a copy but revalidates; unchanged files answer 304 from nginx's ETag. Content-hashed file names: a later option, not built. The dev server is unaffected. | the image built as Railway builds it: eleven paths (pages, manifests, sheets, a bundle, a `.fnt`, a 404) carry `no-cache` and answer 304; `main`'s image shows none; a location with its own `add_header` loses it. Closed only by the live headers after release |
| **64** | `wilds` in the slot definition | The owner's ruling R3: `SlotDefinition.wilds` (the ids whose `substitutes` is true in `symbols.json`), projected by the slot service beside `symbols`, forwarded by the platform's existing spread; §12.1's example gains it. An older slot service sends none and the platform invents none. No maths changed; the golden hashes are unchanged. **The slot service changed: the Lambda is redeployed FIRST.** | `DEFINITION.wilds` = `['WILD']`, failing on a mutated projection; the platform forwards it and forwards an old definition unchanged, each failing on its own mutation; old/new mixes played a round (new slot + old platform and client; old slot + new platform and client); the packaged Lambda answers `wilds ["WILD"]` |
| **65** | The paytable's art | `pack.py` derives `symbol.thumb.*` (120 × 120, all ten, the wild included) from the symbols after the overrides, as it derives the blur, into the game's own `symbols-thumb` atlas; `chrome.py` gains `ui.payline.cell` and `ui.payline.cell.on` (18 × 12) in kit 3's style, added to `kit3` (15 → 17 frames). Art only: no client change. | control run on an LF clone of `035bae0` reproduces the committed pack; the other 68 kit-3 files still pixel-identical to `replace/` (able to fail: one file swapped → delta 46); every new frame equals its source (able to fail: thumbs' sources swapped → 20 mismatches); `shell`, `kit`, `kit2`, `symbols`, `symbols-blur`, `ui-panel` byte-identical; no size warning |
| **66** | The PAYTABLE's content | The owner's rulings R1–R5: an INFORMATION screen reading the config the client already holds (`paytable`, `paylines`, `reelset`, `symbols`, `wilds`), scoring nothing. PAYS: paying symbols by their 5-of-a-kind pay, pages of at most 5 without splitting identical rows, each count's pay × the total bet with a live caption; LINES: 25 a page as 5 × 3 diagrams of `ui.payline.cell` / `.on`; RULES: the wild's thumb and sentences generated from the data; no `wilds` (an older slot service) → no wild section, one warning. The pager moves within a tab; a tab press → page 1; open → PAYS page 1. What is shown is worked out in `ui/paytablePages.ts`; every rectangle in `core/layout.ts`, audited. | every shown value equals `paytable.json` × the bet (computed in the test) at all six bets, failing on one changed multiplier; Synth Run's pages PIC1–PIC4 / A K Q 10 9, PAYS 2, LINES 2, RULES 1; line 1 the middle row, five lines equal Appendix A; the layout refuses overlaps; screenshots at two bets, both LINES pages and RULES; against `main`'s slot service RULES shows no wild and warns once |
| **67** | The loader, and the loading bar's art | The owner's rulings L1–L8 (2026-12-10). `core/preload.ts` (kernel, no game named, no DOM tree): a list of picture URLs on the lane `core/assets.ts` chose is downloaded (bytes counted where `Content-Length` is said), DECODED (`Image.decode()` of an in-memory `blob:` copy, which every painter then uses, so nothing is downloaded twice), and kept for the visit; one progress number per request, by bytes where known, never backwards, exactly 1 only after the last decode; two retries, then a `PreloadFailure` naming the files; an urgent request jumps the queue; `listFor` builds a screen's list from the manifest (each sheet once). `ui/pixiAssets.ts`: a sheet becomes a texture from the decoded picture, and `uploadToGpu` uses Pixi v8's `prepare` system. `chrome.py` gains `ui.loading.track` and `ui.loading.fill` (600 × 16) in kit 3's style, in `kit3`. | 12 Node tests, each shown failing under a mutation; the other 70 kit-3 files re-run pixel-identical; every sheet's file and decoded size measured on both lanes |
| **68** | The opening cover | The owner's L1–L4, L7. The fonts and the bar's pieces first; then an opaque cover (ROYAL FORTUNE SLOTS, live; the bar at (290, 720)) over the page as it is built; every DOM picture paints only once decoded, from the in-memory copy, and never fetches itself; the lobby's list is read off the page (top bar and lobby, the featured art once the catalog arrives); ≥ 0.8 s (`timing.coverMinimumMs`); the lobby in one frame; then the popups' and the games' splashes in the background; every popup shows only when its own pictures are in, asking for them ahead of the background. Step 03's `image-set` reversed. | Throttled first loads (Fast 4G, Slow 4G, cache disabled): 0 PARTIAL frames of 345 and 1,701; no lobby picture after the reveal; the profile and the level-up open complete after waiting; a warm reload's cover ≥ 0.8 s; a blocked sheet → retry → the lobby; each check shown failing |
| **69** | The slot's cover | The owner's L5, L6 (2026-12-10). `game.splash` (1180 × 800, JPG, (0, 0)) in Synth Run's manifest — the owner's file, a generated placeholder without it. Tapping a game: the cover at once (dark, the bar running), the splash fading in when decoded; the whole slot's list (the game's `game.`/`symbol.` ids, the shell's `bar.`/`topbar.`/`overlay.` and every popup family) loaded urgently, splash first; only then the scene built beneath the cover, uploaded to the GPU (Pixi's prepare), held to 0.8 s, revealed in one frame. The same on every entry. An urgent request now keeps its order (a step-67 defect). | Fast 4G / Slow 4G, cache disabled: 0 PARTIAL frames (435, 502); tap → game 12.3 s / 66.3 s; `i` at once: three tabs complete in under 0.1 s; re-entry 0.8 / 1.5 s, 0 pictures downloaded; a blocked sheet → retry → the game; each check shown failing |
| **70** | Hotfix: the GPU upload broke every BitmapText | Production went black at the first SPIN (the owner, 2026-12-11): `uploadToGpu` gave Pixi's prepare system the whole stage, whose BitmapText upload (`initGpuText`) replaces a text's existing GPU proxy; at SPIN the win box's text changed and the batcher threw. Now only the preloaded sheets are uploaded. | Reproduced live and locally; the broken build black at the first SPIN, the fixed build clean through first entry, 3 re-entries, the paytable, autoplay and a reload (production builds) |
| **71** | Leaving the game no longer throws | The owner's request: the Pixi home button tore the renderer down inside Pixi's own pointerup, whose next line (`setCursor`) read the destroyed `domElement` (pre-existing since step 08). Home's intent is now handed on in a microtask, after Pixi's handler returns. | The same browser run on production builds: 3 `setCursor` exceptions before, 0 after; 12 spins, re-entries, the paytable, autoplay, a reload |
| **72** | Back to the lobby behind a loading cover | The owner's ruling: a return from a game (HOME, or the browser's back) shows the lobby's cover first, tears the game down beneath it, waits for the lobby's data and pictures, holds 0.8 s, reveals in one frame. The cause of the late key art: the catalog and the featured game's manifest are fetched on every lobby mount (no picture is requested again); the owner kept both requests. The order lives in `core/coverSequence.ts`, shared with the page's opening. | 5 Node tests on the order and L2, each shown failing; frames before (a PARTIAL lobby) and after (GAME → COVER → LOBBY, 0 PARTIAL) on Fast and Slow 4G; 3 returns each, 0.8 s, no exception; L7 on a return; HOME mid-spin |

<a name="row34-note"></a>
> **Row 34 was added by step 34** (2026-11-22), from the owner's brief, after the deployment rulings
> of the same date (`docs/decisions.md`). Row 32 is unchanged: its done-when was first measured by
> step 34 (debt 102), with the slot service in its Lambda shape rather than step 32's
> `node dist/index.js`. **There is no row 33 in this table**; the number was the owner's and
> nothing was invented for it.

<a name="row33-note"></a>
> **Row 33 is unused because the Dragon Run art pass (commit `9e074d1`, 2026-11-02) was a
> maintenance pass, not a step** — the owner's statement, recorded in the maintenance pass after
> step 44 (2026-11-26). Its after-the-fact record is `docs/maintenance/dragon-art-pass.md`. The
> note above, from step 34, is kept as written.

<a name="rows27-32-note"></a>
> **Rows 27–32 were rewritten at the maintenance pass after step 29**, recording three re-scopes
> and one split, each taken by the owner and measured by the step named:
>
> - **Row 27 (step 27).** It read *"…fresh slot idle screen **with the balance already correct**"*
>   and its done-when ended *"…the presentation plays out late, **and the balance shown is the
>   server's — not one the client computed**."* Step 26 measured that the clause could not fail
>   there: a session release closed its wallet, so the win settled during a drop was gone and the
>   reconnect showed a fresh bankroll (debt 71). The owner moved the balance clause to row 29, where
>   the persistent bankroll is what can make it wrong. Step 27 built the round half.
> - **Row 28 (step 28).** Its done-when carried two moved clauses; it read *"…**(from row 27)**
>   killing the server mid-spin and reconnecting leaves the balance exactly right — and can now
>   fail…"*. The owner deferred that clause to row 29 (every reconnect was still a new session at the
>   starting bankroll, step 28's test J). And step 28 met row 23's "a round that never settled" with
>   an OPEN round that lives in the process (its ruling Q2), which the old wording did not say.
> - **Rows 29–32 (step 29, the owner's split).** Row 29 read *"Profile and real bets · Player
>   identity, persistent bankroll, the real bet ladder replacing the placeholder values · The balance
>   survives closing the browser"* — three sessions of work. The owner split it into 29 (identity
>   and bankroll, carrying rows 27's and 28's deferred clauses), 30 (XP and levels), 31 (profile),
>   and moved Docker Compose from 30 to **32**. Row 30's and row 31's done-whens are the owner's
>   brief for the run that built them.

**Storage is behind an interface from step 04**, with an in-memory implementation, precisely
so step 28 is one new class and no changes anywhere else — the same trick as `SpinSource`
and `Rng`. That is how the database decision gets deferred without blocking anything.

**Step 14 tested that claim and it held**: `RoundRepository` joined `SessionRepository` and
`WalletRepository` without either of them changing a line, and no file outside `src/storage/`
names a concrete class. But it also found the limit of deferring it. **Persistence is not only a
convenience here — it is the thing that makes a round record a RECORD rather than a variable**,
and until step 28 arrives, "the server remembers what happened" is true only for as long as the
process lives. That is why the process-death halves of rows 23 **and 27** are parked on this row (see the
[process-death rule](#process-death-rule)) and why row 28's done-when now names both.

---

## 15. Phase 2 — the agent system

Not started until the owner says so. Recorded here so phase 1 builds *into* it.

> **2026-12-11 — phase 2 began, by the owner's word** (step 73). His rulings P1–P9 — the five-agent
> start, pairs tested by a first real job, a markdown board first, Viking Raid at 93–94 %, Synth Run's
> RTP measured not tuned, the Lambda staying in Sydney, one new mechanic, the step numbering — are
> in `docs/decisions.md` (2026-12-11, step 73); the game's brief is `docs/phase-2/viking-raid-brief.md`.

### 15.1 What carries over

Everything structural. The eight-agent roster maps onto this repository through the
[ownership map](#ownership-map) — every agent gets a set of path prefixes, and
`git diff --name-only` says whether it stayed inside them.

### 15.2 What must be adapted from *Eight Agents, One Slot*

| The doc says | Why it does not fit | What replaces it |
|---|---|---|
| One repo per slot, top-level `math/ server/ client/` | Several games share one repo; a game is a vertical slice | The [ownership map](#ownership-map), prefixes not top-level folders |
| `gate.sh` fails a diff spanning two top-level folders | `games/synth-run/` legitimately holds four owners' work | A prefix → owner lookup; a violation is a diff touching more than one owner |
| `math/math-spec.json` as the single maths contract | The maths is already six files plus a manifest | `math-spec.json` becomes the RTP/simulation contract; the six data files stay as they are |
| The RTP gate blocks any ticket touching `math/` | There is no RTP target in phase 1 | The gate activates only for games whose `math-spec.json` declares `target_rtp` |
| Its step 3 — test a role file against an existing game | There was no existing game | Synth Run is now that game |
| Its step 5 — a two-agent huddle finds a spec/engine mismatch | Same | Run it against Synth Run's real maths |

### 15.3 What phase 2 adds that phase 1 does not have

RTP targets and tolerance · the reel-strip simulation that proves them · a second slot ·
Tier 2 capability packages extracted from what the two slots genuinely share · AWS
deployment · Jira and Confluence (or a markdown board first — undecided, and deliberately
so).

### 15.4 The rule that does not change

Every agent action is explained to the owner, in the same detail as phase 1. The point of
phase 2 is to learn how the agent system works — not to stop watching.

---

## 16. Phase 3 — automation

Scheduled RTP regressions across every published slot. Tickets opened automatically from CI
failures. A durable system of record. Staged rollout with a kill switch.

**Deliberately undesigned.** Automating coordination before the coordination works with a
human present is how you end up rebuilding it twice.

---

## 17. Deferred, and why

Everything below is deliberately absent, not forgotten. Each has a phase.

| Deferred | To |
|---|---|
| RTP, volatility, hit frequency, the simulation | phase 2 — needs the mathematician agent. Target: **not more than 94–95%** over millions of spins |
| Free spins · scatter · bonus symbol · expanding or sticky wild · hold & respin | phase 2+ (a second reelset key already exists for it) |
| Jackpot mechanics | later — **display space is reserved now** so adding the meter moves nothing |
| The paytable / info screen | phase 1 part 2+ — the `i` button is drawn and logs a click |
| Sound | phase 1 part 2+ — a silent slot feels dead, so it comes early in the deferred list |
| The hamburger menu, the lobby bottom bar | later — space reserved |
| Level and XP progression, the store | step 13+ — designed in §9.7, drawn and inert before then |
| Portrait layout | later |
| Database, profile, persistent bankroll | phase 1 part 2 |
| AWS deployment | phase 2 |
| Tier 2 capability packages | slot #2 — one example is never enough to design an interface from |
| A `Feature` interface, hook lists, plugin lifecycle, CI matrix, staged rollout | not before two real features exist to compare |

---

## 18. Quick reference

```
Platform          Royal Fortune Slots        First slot   Synth Run (synth-run)
Repo              one monorepo, pnpm workspaces
Stack             TypeScript everywhere · Vite + Pixi.js client · Node services

Canvas            1180 × 800 logical, scale-to-fit + letterbox
Grid              3 rows × 5 reels
Symbol cell       178 × 180, 6px gap    (art at 180×180 / 360×360 @2x)
Reel frame        988 × 626 at (96, 96), 36px border   (step 38; the brief said 936 × 574 at (94, 134))
Grid area         916 × 554 at (132, 132)
Column centres x  222 · 406 · 590 · 774 · 958         (frame centring; the brief said 194 · 378 · 562 · 746 · 930)
Row centres y     223 · 409 · 595                     (step 38; the brief said 235 · 421 · 607)
Top bar           1180 × 66 at (0, 0)        both screens, shared model + controller
Bottom bar        1180 × 78 at (0, 722)      game only

Symbols           PIC1–4 · A K Q 10 9 · WILD (substitute only, never pays)
Strips            17 / 19 / 19 / 11 / 11 (step 86; 30/60/60/40/40 at step 83).  NO WILD IN REEL 1.  Reels 2–5 hold two each.
Paylines          50 fixed · row 0 = top · line 1 = MIDDLE row · scored left to right
Line reading      reel 1's symbol decides the line; exactly one combination per line
Line win          round(paytable[symbol][count] × TOTAL bet)    (never bet ÷ 50; a pay may be 0.1, step 85)
Money             whole coins, plain integers · maxBet must stay under 3.6 trillion
Wallet (part 1)   real debit/credit on the server session · resets to default each session

Spin              5 offsets, one per reel; offset = index of the TOP visible symbol
Window            strip[o % n], strip[(o+1) % n], strip[(o+2) % n]
Who decides       THE SERVER. The client renders a payload and never scores a line.
Payload           { schemaVersion, roundId, reelStops, totalWin,
                    balanceAfterBet, balance, events[] }
Idempotency       client sends a clientRoundId UUID; a repeat returns the stored result

States            IDLE → SPINNING → STOPPING → EVALUATING → PRESENTING → IDLE
                  plus ERROR / RECOVERING.  SEVEN states; no SPIN_REQUESTED.
                  Illegal events are ignored, never thrown.
Reels start       ON THE PRESS.  The result only decides where they stop.
READY_TO_STOP     fires when minSpin has elapsed AND the result has arrived
minSpin           1400 ms — doubles as the network budget
Spin button       tap = spin · tap again = stop (button disables, reels keep turning
                  until the result lands) · hold 600 ms = auto (IDLE or PRESENTING)
Reel stops        normal & turbo: one by one (3.5 s / 2.5 s) · STOP: all five together
Turbo             a pure time scale, including on the presentation and the counters
Presentation      Stage A 900 ms — all winning icons + both counters on one 500 ms clock
                  Stage B one line at a time, LOOPS until spin is pressed
                  Autoplay plays Stage A only.

Balance           client shows a PREDICTION on the press; every server number overwrites it
On failure        ASK the server, never revert.  8 s timeout → ERROR → RECOVERING
Recovery          query the clientRoundId: SETTLED → land and play it out
                                           UNKNOWN → snap back, balance from the server
Counters          credit 500 ms (gold glow) · debit 250 ms (quick pop) · both flash for
                  exactly their own duration · target-based, interruptible, never queued
Numbers           full comma separators everywhere.  No abbreviation anywhere.
                  Nothing stretches: text shrinks to fit a fixed-size box.

Transport         part 1 HTTP · part 2 one site-wide WebSocket, behind SpinSource
Heartbeat         ping 15 s · dead after 30 s with no pong
Idle              5 minutes · reset ONLY by player input, never by animation or pongs
Reconnect         blocking overlay, one button, fresh session at the slot's idle screen
Stage             the WHOLE site is one 1180 × 800 stage, scaled with letterbox
Assets            loaded by manifest id, never by path; nothing is ever drawn in code
```

## 19. The player's state in a game, and free games

> **2026-12-12 · Step 78 · REVISED — FREE GAMES ARE VIKING RAID'S OWN FEATURE, NOT THE PLATFORM'S.**
> The owner's principle, overruling his own S7 and step 77's open question 1: *"FREE GAMES ARE A
> SLOT-SPECIFIC FEATURE OF VIKING RAID, NOT a platform capability. Synth Run has NO free games and
> never will: base game only. Each future game may have its own features, and its own state."*
> So the platform no longer knows what a free game is. It keeps, per (player, game), an **opaque
> state** that only that game's slot service writes and reads, and it enforces **only money**, from
> two generic facts the service declares about the **next** round. Step 77's design is kept below as
> **§19.S, SUPERSEDED**, so the reason for every change can be read. Every step-77 choice
> (C77-1 to C77-24) is re-checked in `docs/steps/78-answers-and-questions.md`. **Still design only:**
> nothing here is built.
>
> **2026-12-20 · Step 89 · THE SERVER SIDE IS BUILT** (board ticket PL-1): §19.1 (migration
> `009_game_state.sql`, exactly as specified, and `rounds.free`), §19.2 (`slot.state` on HTTP and the
> socket), §19.3 (the decision, the checks, the re-check under the locks, the free round with no
> debit and no XP, the row moved in the same transaction), §19.4's contract fields and §19.5's
> recovery. Two readings, recorded in `docs/steps/89-game-state-server.md` and `docs/decisions.md`:
> **`SpinResult`'s `free`, `state` and `nextRound` are OPTIONAL in the type** (the owner's "all
> additions optional" for run 87–90; a round settled before step 89 replays without them), though the
> platform always sends them; and **a game's state is at most 16,384 bytes** (`GAME_STATE_MAX_BYTES`,
> the owner's Q2). **2026-12-20 · Step 90:** §19.6's first generic bullet is built: the slot cover waits
> for the art, the config AND `slot.state`, an older platform's 404 reads as "no state, next round paid"
> (logged once per page), and the kernel KEEPS the state and declaration (`#entryState`) without acting
> on them. The kernel's reading of `nextRound` (locked bet controls, no prediction on a free round) and
> hooks H1–H7 are later steps. Still to revise here: §19.4–§19.6 for the owner's Q4
> and "Q4 FURTHER" (QUESTIONS.md Q51), and §19.3 step 5.3 if Q54 removes the level gate on free rounds.

**The problem.** A game may need state that outlives a spin. Viking Raid's free games need the games
left, the bet they are locked to, and the feature's running total. Nothing on the server remembered
anything about a player *in a game*. The slot service remembers nothing (§5.2).

**The answer, in one paragraph.** The platform keeps one row per (player, game) in Postgres (S1, S2):
the game's **opaque state** (JSON the platform never reads), and the **next round's money facts**,
paid or free and, when free, the locked bet. On every spin it hands the state back to that game's
slot service unchanged and tells it whether the round is free. The service answers with the result,
the new state and the facts about the round after. The platform enforces the money: no debit on a
free round, the locked bet whatever the client sends. It moves the row **in the same transaction**
as the wallet and the round (S2). The feature's rules (Viking Raid's scatters, the 8 and the 5, the
counter, the totals) live in Viking Raid's slot service. Its screens live in Viking Raid's client
code. The platform and the kernel never name a feature, and Synth Run has no state at all.

**The rule this keeps, and the one it no longer needs to bend.** CLAUDE.md: "Any `if` in the kernel
naming a game or a feature is a bug." Under this design, no platform or kernel `if` names free
games. The kernel reads one generic money fact, "is the next round free, and at which bet", in the
way it already reads a balance. Everything else is the game's.

### 19.1 The table — `game_state` (migration `009_game_state.sql`, a specification)

```sql
CREATE TABLE game_state (
  player_id         uuid     NOT NULL REFERENCES players (id),
  game_id           text     NOT NULL CHECK (game_id <> ''),
  state             json,                               -- OPAQUE: written and read only by that game's slot service; NULL = none
  next_round        text     NOT NULL CHECK (next_round IN ('paid', 'free')),
  locked_bet_level  integer  CHECK (locked_bet_level >= 0),   -- an index, as on rounds
  locked_total_bet  bigint   CHECK (locked_total_bet > 0),    -- whole coins (§9.1)
  last_round_id     text     NOT NULL REFERENCES rounds (round_id),  -- the round that last wrote this row: its VERSION
  created_at        bigint   NOT NULL,
  updated_at        bigint   NOT NULL,
  CONSTRAINT game_state_key   PRIMARY KEY (player_id, game_id),
  CONSTRAINT game_state_lock  CHECK (
       (next_round = 'paid' AND locked_bet_level IS NULL     AND locked_total_bet IS NULL)
    OR (next_round = 'free' AND locked_bet_level IS NOT NULL AND locked_total_bet IS NOT NULL)),
  CONSTRAINT game_state_times CHECK (created_at <= updated_at)
);
```

- **`json`, not `jsonb`**, as for `rounds.result`. `json` keeps the exact text, so the service gets
  back byte for byte what it wrote. The platform never queries inside it.
- **A row is created only when a service first returns a state, or declares a free next round.**
  Synth Run never does, so it never has a row (Q8). A row whose state goes back to none and whose
  next round is paid is **kept** (step 77's C77-2), with `state` NULL.
- **`last_round_id` is the row's version.** The settlement's re-check (§19.3) compares it with what
  the decision read, so a spin computed from a stale state can never settle.
- **No ceiling column, and no ceiling anywhere (Q5).** The maths keeps free games balanced: the
  mathematician designs the scatter frequency inside the 93 %–94 % target, and reports the expected
  and the rare worst-case feature length at gate 2.
- **No expiry (S1).** There is no time the server acts on, and no sweep.
- **`rounds` gains `free boolean NOT NULL DEFAULT false`** (step 77's C77-5, kept). A free round
  records its locked bet as `total_bet` and has no debit entry.
- **DELETE ACCOUNT loses the state and never waits for it** (S1; the owner, 2026-12-12: "Game states
  are separate entities and never block account actions"). Retiring a player leaves the rows
  unreachable, as it leaves the wallet (step 47). There is no warning (Q7).
- **The in-memory repository** gets the same shape and checks, as a `Map` (step 28's rule).

### 19.2 The new request — `slot.state` and `GET /slot/:gameId/state`

Asked **when the client enters a game** (S3). The slot cover waits for it, as well as for the art and
the config. It is one frame per route, as the envelope requires.

```ts
/** The money facts about the NEXT round. Generic: no game or feature is named. */
type NextRound =
  | { readonly kind: 'paid' }
  | { readonly kind: 'free'; readonly betLevel: number; readonly totalBet: number };  // the LOCKED bet

/** 200 — `GET /slot/:gameId/state` · frame `slot.state` { gameId }. */
interface SlotStateResponse {
  readonly schemaVersion: number;
  readonly gameId: string;
  /** The game's own state, exactly as its slot service wrote it; null when it has none. The platform never reads it. */
  readonly state: unknown;
  readonly nextRound: NextRound;
}
```

For Synth Run it always answers `{ state: null, nextRound: { kind: 'paid' } }`: "no state, next
round paid". Refusals are unchanged: **401** for no session or an unknown one (with
`account_deleted` when that is why), **404** for an unknown game (no `SLOT_SERVICES` address). It is
a plain read that never calls the slot service, so it answers even when a Lambda is down (C77-7).

### 19.3 The spin, step by step — the existing reserve / settle / release pattern, checked twice (Q10)

**The external call follows the EXISTING spin route's reserve / settle / release pattern exactly**
(`spinProxy.ts`, §7.4). The decision is made before the AWS call without a lock. It is **re-checked
under the locks** at settlement, and if anything changed the round is **cancelled cleanly with no
money moved**. No lock is held across the AWS call (the owner's Q10, keeping C77-8).

1. **Reserve** the round, unchanged. A settled id returns the stored `SpinResult` byte for byte,
   its `state` and `nextRound` included (S2).
2. **Decide, without a lock.** Read the `game_state` row, if any, and note its `last_round_id` (or
   its absence). If `next_round = 'free'`, the round is **FREE** at the locked bet, and the client's
   `betLevel` is ignored (Q3: the client's bet controls are locked anyway, so this is only a safety
   net). Otherwise it is **PAID** at the client's `betLevel`.
3. **Call the game's slot service** with the bet level, `free: true` when free, and the row's
   `state` when it has one (§19.4). Every failure releases the round with nothing written, as today.
4. **Check the outcome**, as today, plus: `next`, when present, is a well-formed `NextRound`, and a
   free `next` names a level and a whole-coin bet greater than 0. A FREE round's `totalBet` must equal
   the locked bet. Under Q4 ("a game's bet ladder only grows") that can never fail, so it is a safety
   net (C77-24 kept). A failure releases the round, 502.
5. **Settle — ONE transaction**, in the lock order players → game_state → wallets (C77-9):
   1. the player row `FOR UPDATE`; a retired player is refused, nothing written (unchanged);
   2. **the `game_state` row `FOR UPDATE`, and the re-check:** its `last_round_id` (or its absence)
      must be what step 2 read. If not, another tab settled a round in this game in between, and
      this round was computed from a state that is no longer true. Nothing is written:
      `refused: 'stateChanged'`, the round is **released**, and the reply is **409** "ask
      `slot.state`". (Synth Run never has a row, so its spins never meet this check.)
   3. the level gate, on a PAID round only (step 95, the owner's Q54 a: a free round stakes nothing and is
      owed at the bet that won it);
   4. **the wallet:** PAID → today's guarded debit and credit (402 if it cannot cover it); FREE →
      the win is credited and nothing is debited;
   5. XP: PAID → `xpFor(totalBet)`; FREE → none (XP is coins staked, and a free round stakes none);
   6. the round row (with `free`) and its ledger entries;
   7. **the `game_state` row:** if the outcome carries a state or a free `next`, upsert it with that
      `state`, `next_round`, the locked bet, `last_round_id` = this round and `updated_at`. If the
      row exists and the outcome carries neither, write `state` NULL and `next_round = 'paid'`.
      Otherwise (no row, nothing declared) touch nothing;
   8. the payload, built inside the act: `free`, the new `state` and `nextRound`, and the service's
      events unchanged (§19.4), stored as the reply's exact text;
   9. **COMMIT.**
6. **Send.**

**What the platform never does:** read the state, count games, know that 8 or 5 exist, add a total,
or decide that a feature started or ended. The service declares the next round; the platform
believes it only about money it can check (a level on the ladder, a bet greater than 0), and moves
the money accordingly.

### 19.4 The new fields

> **2026-12-22 · Step 95 · the owner's Q4 ("no there is no need for this we can just send the data in the
> same spin packet") and Q51 a, applied here and in §19.5–§19.6:**
> - **a game's own `state` IS the entry the owner asked for.** Viking Raid's service sends it with EVERY
>   reply: the feature's figures while free games are pending or uncollected, `{}` when there are none,
>   never null and never absent. The platform stores it as it stores any state, and still names no feature.
>   So every player who has spun Viking Raid once has a row;
> - **`null` keeps its one meaning: this game holds no state for this player** (Synth Run always; a new
>   player in Viking Raid until the first spin);
> - **a game sends NO events of its own.** The moments (a trigger, a retrigger, the end) are read from the
>   state. "Viking Raid's own events" below, and §12.4's "first real case", are superseded. `events` holds
>   `lineWin`s, as it does today;
> - `slot.state` is asked on entering a slot, from the lobby (Q18 b).

**`SlotSpinRequest` (platform → slot service), two OPTIONAL fields**, each sent only when it has a
value, so a Synth Run request is byte for byte today's:

```ts
readonly free?: boolean;   // true: the platform takes no bet for this round
readonly state?: unknown;  // the game's own state, exactly as it last returned it
```

**`SlotSpinOutcome` (slot service → platform), two OPTIONAL fields.** Absent means "no state, next
round paid", which is exactly what Synth Run's live Lambda sends today without knowing it (Q8):

```ts
readonly state?: unknown;        // the game's new state; null or absent = none
readonly next?: NextRound;       // the money facts about the NEXT round; absent = { kind: 'paid' }
```

**`SpinResult` (platform → client), three fields, REQUIRED in the type** (D64-1). A client guards
their absence and reads it as `false` / `null` / paid (D64-2):

```ts
readonly free: boolean;          // this round took no bet
readonly state: unknown;         // the game's state after this round, for the game's client code; null = none
readonly nextRound: NextRound;   // the kernel reads this: bet controls, the out-of-coins check, the balance prediction
```

**`SlotDefinition` (the config), one OPTIONAL field**, the game's own definition data, which only that
game's client code reads. The platform forwards it in the config's existing spread, as it forwards
`wilds` (step 64):

```ts
readonly gameData?: unknown;     // Viking Raid: its scatter id and the awards (8, 5) for its RULES section
```

**No new kernel events.** The feature's moments (trigger, retrigger, end) are **Viking Raid's own
events**. Its slot service puts them in `events` beside the `lineWin`s, the platform passes them
through unchanged, and §12.4's registry routes them to Viking Raid's client handler. That is the
registry's **first real case** (§9.7 said it had none). `ResultEvent` gains no member: a game's
event is typed in the game's own code.

`SCHEMA_VERSION` is not raised; every addition is optional on the far side (C77-14).

### 19.5 Recovery and reconnect

- **A lost reply.** `round` (§7.6) is unchanged. SETTLED gives the stored result, its `state` and
  `nextRound` as they were after that round. UNKNOWN means no money moved and the state was never
  touched. Either way the client then asks `slot.state` once (C77-19).
- **A redeploy mid-feature** (steps 41, 62). Nothing about the feature lived in the process. After the
  silent reconnect the client asks `slot.state`, and Viking Raid's client code resumes the free
  games by itself (S6, D39).
- **Two tabs, one player, one game.** Every round is re-checked against the row's version. The second
  of two concurrent rounds is **released with 409**, nothing moved, and that tab asks `slot.state`.
  This includes two concurrent PAID rounds in Viking Raid: the state is the game's, so a round
  computed from a state another round has just replaced must not settle. Two tabs in two different
  games share only the wallet, and Synth Run, with no row, is never refused this way.
- **Idle timeout** (§7.2, D30 a): unchanged; a return resumes (S6).

### 19.6 The client flow — the kernel's generic part, and Viking Raid's own

> **2026-12-22 · Step 93:** how a game's own client code joins the kernel is **§6.7**. It replaces this
> section's and §19.9's hooks H1–H7 (H6, the RULES section, since step 97), and the kernel's
> generic reading of `nextRound` below is built with it.

**The kernel (lead-owned), generic, reading only `nextRound`:**
- entering a game: the slot cover waits for **the art, the config and `slot.state`** (S3); a 404 on
  `slot.state` from an older platform reads as `{ state: null, nextRound: paid }` (C77-21);
- while `nextRound.kind === 'free'`: the **bet controls are LOCKED** (Q3), the bet box shows the locked
  `totalBet`, the balance is **not** predicted down on a spin, and the out-of-coins check (step 29)
  does not apply. These are money facts, so the kernel may read them;
- after every result, and after `slot.state`, it hands `state` and `nextRound` to the game's client
  code (hook H1, §19.9).

**Viking Raid's client code** (`games/viking-raid/client/`, the frontend's), built on the kernel's
shared popup and cover pieces (Q6: **ordinary popups on the shared dark cover, not spin-FSM states**):
- the START popup on a trigger (D19); a retrigger popup (D22); the **FEATURE COMPLETED** popup with the
  free games' total and **COLLECT** (D37, replacing D23's CONTINUE);
- the counter of games **remaining**, dropping as each free game **starts** (D38; the state's `remaining` is
  the count AFTER the round it came with, so while a game plays the counter shows one less), in the strip
  above the frame (F3; a region named in `core/layout.ts`, H4);
- the free games played by themselves (D25) by asking the kernel for the next spin (H2), and
  autoplay stopped on a trigger (D26, H5);
- the win box: **FREE GAMES WIN** with the running total during the feature, then after COLLECT the
  **combined win**, the trigger spin's win plus the free games' total (THE TOTALS). Every figure comes
  from Viking Raid's state, which its service computed (the server decides money); the client adds
  nothing;
- on any return (the lobby, a reload, a new login, a reconnect; D39): **no popup**. The remaining
  free games start by themselves, and the totals carry over as if the player never left (D37);
- the RULES section, from `gameData` (D31, H6).

### 19.7 Compatibility — to be proved later in both directions, as step 64 did

| case | what must happen |
|---|---|
| **Synth Run's live Lambda, untouched (Q8)** behind the new platform | no `state`, no `next`: no state, every round paid, no row. **The golden hashes stay the same** |
| **the old platform** in front of Viking Raid's Lambda | not possible to reach: Viking Raid is not in the old platform's `SLOT_SERVICES` or catalog |
| **an old client** against the new platform | ignores `free`, `state`, `nextRound` and `gameData`; Synth Run plays exactly as today. Viking Raid enters the catalog only after the new client is live (§19.8) |
| **a new client** against the old platform | reads absent fields as `false` / `null` / paid; a 404 on `slot.state` reads as "no state, next round paid" and logs §5.4's warning |
| **Synth Run, end to end** | the same requests and money; replies gain `free: false`, `state: null`, `nextRound: { kind: 'paid' }` |

### 19.8 The release order

1. **Viking Raid's Lambda** (`rfs-viking-raid`, ap-southeast-2, P7). **Synth Run's Lambda is not
   redeployed** (Q8).
2. **The platform, with migration 009**. Viking Raid goes into `SLOT_SERVICES`, but not yet into the
   catalog.
3. **The client** (the kernel and Viking Raid's client code).

> **Step 95:** the lobby now offers a game exactly when the platform has its slot service's address
> (`catalog/games.ts`), so points 2 and 4 are ONE act: the address goes into production's `SLOT_SERVICES`
> LAST, after the new client is live. **And not before Viking Raid's own art exists (ticket VR-ART).**

4. **Viking Raid enters the catalog, after Synth Run** in `GET /games`' order (Q9), as its own
   placeholder tile beside Synth Run's featured card.

### 19.9 Who builds what (`docs/team/ownership.json`)

| # | build step | owner | paths |
|---|---|---|---|
| 1 | the contract: `NextRound`, `SlotStateResponse`, the optional fields on `SlotSpinRequest`, `SlotSpinOutcome`, `SpinResult` and `SlotDefinition`, the `slot.state` frame | **lead** | `packages/contracts/` |
| 2 | the generic state storage: migration 009 (`game_state`, `rounds.free`), both repositories, the settlement extended with the re-check | **lead** | `services/platform/src/storage/` |
| 3 | the money enforcement in the spin route (§19.3), and `slot.state` on both transports | **lead** | `services/platform/src/` |
| 4 | **kernel hooks the game's client code needs** (each its own lead step): **H1** hand `state` and `nextRound` to the game's client code on entry and after each result, and route the game's own events through §12.4's registry · **H2** let game code ask for the next spin, under the machine's rules · **H3** let game code open the shared popups on the shared cover and hold the next spin while one is open · **H4** a named region in `core/layout.ts` for a game's overlay (the counter's strip), so no coordinate leaves `layout.ts` · **H5** let game code stop autoplay · **H6** let the paytable's RULES page show a section the game's client code supplies · **H7** let game code set the win box's label and amount from figures the server sent · the kernel's generic reading of `nextRound` (§19.6) | **lead** | `client/src/` |
| 5 | Viking Raid's numbers: the scatter frequency, the awards 8 and 5, the strips, the pays; the expected and worst-case feature length at gate 2 (Q5) | **mathematician** (VR-2) | `games/viking-raid/math/` |
| 6 | Viking Raid's slot service: the evaluator, the scatters, the feature logic, its opaque state, the next-round declaration, the totals (the free games' total, and the combined win), its own events, `gameData` | **backend** | `games/viking-raid/service/` |
| 7 | Viking Raid's screens: the counter, the START, retrigger and FEATURE COMPLETED / COLLECT popups, the win box's figures, the RULES section, on stand-in art | **frontend** (VR-3) | `games/viking-raid/client/` |
| 8 | the maths validator learns "a bet ladder only grows" (Q4): a live level's value never changes, and new levels are only appended | **lead** (a later step) | `tools/math-validate/` |
| 9 | the animated symbol sprite sheets for winning lines, for every slot (the owner's new requirement): how they are produced is QUESTIONS.md Q1 | to be decided | — |
| 10 | the release (§19.8) and the compatibility proofs (§19.7) | **lead** | — |

### 19.10 Open questions this revision cannot answer

They are in `docs/board/QUESTIONS.md` (step 78), each with options and a recommendation:
- **the size of a game's state:** should the platform refuse a state larger than a fixed size?
- **two tabs, one game, two PAID rounds:** the version check cancels the second (§19.5). Is a 409 and
  "ask `slot.state`" acceptable there too?
- **naming a game's events:** should a game's event types carry its id (for example
  `viking-raid.freeGamesTriggered`), so two games can never collide in the registry?

Step 77's ten questions were answered by the owner on 2026-12-12 (Q1–Q10, `docs/decisions.md`).

### 19.S Step 77's design — SUPERSEDED on 2026-12-12 (step 78)

> **Superseded by the owner's principle (above): free games are Viking Raid's own feature, not a
> platform capability.** Kept, unchanged apart from its headings (renumbered 19.S.1–19.S.10 so they
> do not collide with the live ones), because the reason for each change is read against it. What
> was kept, adapted or superseded is the C77 table in `docs/steps/78-answers-and-questions.md`.
> **Do not build from this text.**

> **2026-12-12 · Step 77 · DESIGN ONLY.** Nothing in this section is built yet. The types, the table
> and the order of the spin below are **specifications** for later steps (§19.9). They hold the
> owner's rulings S1–S7 of 2026-12-12 (`docs/decisions.md`). Every choice made here without the owner
> is listed in `docs/steps/77-free-games-state-design.md`, and every question this design cannot
> answer is in §19.10. Viking Raid's GDD (`docs/gdd/viking-raid/GDD.md`) says what the player SEES;
> this section says where the state lives and how a spin moves it.

**The problem.** Viking Raid's free games need state that outlives a spin: how many games are left,
the bet they are locked to, and the feature's running win. Until now nothing on the server
remembered anything about a player *in a game*. The wallet, the level and the rounds are the
player's across every game (§9.4, §9.7). The slot service remembers nothing (§5.2).

**The answer, in one paragraph.** The state is a row in Postgres, one per (player, game), kept by
the **platform** (S1, S2). It is read and written **inside the round's settlement transaction**,
the same one that already moves the wallet, awards the XP and records the round (§9.4, step 29;
step 30). So no spin can move money without moving the free games, or the reverse. The slot service
stays stateless (S4): the platform tells it whether a spin is free and at which bet; it answers with
the result, where the scatters landed, and how many free games the maths awards. The platform does
the counting. A new request, `slot.state`, lets the client ask for the state when it enters a game
(S3), and every spin's reply carries the state after it (S5).

**Free games are a PLATFORM capability, concrete, not a plugin (S7).** Any game may award free
games by answering with a non-zero award. No platform or kernel code names a game. There is no
`Feature` interface: CLAUDE.md forbids one until two real features exist to compare, and this is
the first. (How S7 sits beside CLAUDE.md's "any `if` in the kernel naming … a feature is a bug" is
open question 1, §19.10.)

#### 19.S.1 The table — `free_games` (migration `009_free_games.sql`, a specification) — SUPERSEDED

```sql
CREATE TABLE free_games (
  player_id           uuid     NOT NULL REFERENCES players (id),
  game_id             text     NOT NULL CHECK (game_id <> ''),
  games_left          integer  NOT NULL CHECK (games_left >= 0),
  bet_level           integer  NOT NULL CHECK (bet_level >= 0),   -- the LOCKED level: an index, as on rounds
  total_bet           bigint   NOT NULL CHECK (total_bet > 0),    -- the LOCKED bet in whole coins (§9.1)
  feature_win         bigint   NOT NULL CHECK (feature_win >= 0), -- this feature's running win
  awarded             integer  NOT NULL CHECK (awarded > 0),      -- free games awarded in THIS feature: 8, 13, 18 …
  last_round_id       text     NOT NULL REFERENCES rounds (round_id),  -- the round that last changed this row
  created_at          bigint   NOT NULL,   -- first award ever, for this player in this game
  feature_started_at  bigint   NOT NULL,   -- the trigger of the current (or last) feature
  updated_at          bigint   NOT NULL,   -- the last spin that changed it
  CONSTRAINT free_games_key        PRIMARY KEY (player_id, game_id),
  CONSTRAINT free_games_left_fits  CHECK (games_left <= awarded),
  CONSTRAINT free_games_times      CHECK (created_at <= feature_started_at AND feature_started_at <= updated_at)
);
```

- **One row per (player, game), created only when free games are first awarded** (an `INSERT …
  ON CONFLICT (player_id, game_id) DO UPDATE`, inside the settlement). A player who never triggers
  has no row, and Synth Run, which never awards, never has one.
- **`games_left = 0` means "no feature running".** The row is not deleted when a feature ends: it
  keeps the last feature's figures until the next trigger resets them. So the state of a game
  always reads from one place, and nothing needs `DELETE` on a table next to the append-only ledger.
- **What is NOT a column, on purpose.** The games *played* (it is `awarded − games_left`, derived,
  §9.7's rule: storing a derived value is how two things that must agree stop agreeing). A mode or
  status (it is `games_left > 0`). An expiry time (below).
- **`rounds` gains one column, `free boolean NOT NULL DEFAULT false`**, in the same migration. A
  free round is recorded with `total_bet` = the locked bet it was played at (so `total_bet > 0`
  stays true) and **no debit entry** in `wallet_entries`; its credit entry is written as today when
  it wins. `wallet_matches_ledger` holds unchanged: no money left the wallet, and none is in the
  ledger. Adding a column with a constant default fires no `UPDATE` trigger, so `rounds_append_only`
  is not tripped by the migration.
- **No expiry (S1).** Pending free games are played first, in that game only, however long the
  player is away: a year later included. There is therefore no timestamp the server acts on and no
  sweep; the three times are a record, for a person reading the table.
- **Deleting the account loses them (S1).** DELETE ACCOUNT retires the player (step 47): `find`
  reads active players only, so the retired key opens a new guest with no rows, and settlement
  refuses a retired player under the player row's lock. The retired player's `free_games` rows are
  **kept and unreachable**, exactly like their wallet's balance: "retired, not erased" (§9.4). Pending
  free games do **not** make DELETE ACCOUNT refuse (its 409 stays "a round of theirs is unfinished").
- **The in-memory repository** (`InMemoryRepository.ts`, used with no `DATABASE_URL`) gets the same
  shape as a `Map` keyed by player and game, with the same checks in code. Nothing outside
  `src/storage/` can tell which is mounted (step 28's rule).

#### 19.S.2 The new request — `slot.state` and `GET /slot/:gameId/state` — SUPERSEDED

The player's state in one game, asked for **when the client enters that game** (S3). One frame per
route, as the envelope requires (§12.0's socket rule): the frame `slot.state` and the HTTP route
`GET /slot/:gameId/state` (session in the `x-session-id` header, as for the config) carry the same
payload and the same statuses.

```ts
// SocketRequestPayloads gains:
readonly 'slot.state': { readonly gameId: string };

/** The free games pending in ONE game for ONE player, as the server holds them. */
interface FreeGamesState {
  readonly gamesLeft: number;    // > 0 always: a state with none left is sent as null
  readonly betLevel: number;     // the LOCKED level (an index), not the stepper's
  readonly totalBet: number;     // the LOCKED bet in whole coins: what the bet box shows
  readonly featureWin: number;   // this feature's running win, whole coins
  readonly awarded: number;      // free games awarded in this feature so far (8, 13 …)
}

/** 200 — `GET /slot/:gameId/state` · frame `slot.state`. */
interface SlotStateResponse {
  readonly schemaVersion: number;
  readonly gameId: string;
  /** null: nothing pending in this game (no row, or games_left = 0). */
  readonly freeGames: FreeGamesState | null;
}
```

**Refusals**, the same bodies the other routes already use:
- **401** — no session, or an unknown one: `SessionRefusalBody`, with `reason: 'account_deleted'`
  when the session ended because its account was deleted (step 49).
- **404** — an unknown game: the platform has no `SLOT_SERVICES` address for that id, the test the
  spin route already makes. Nothing is read.

It reads the platform's own table and **never calls the slot service**, so it answers even when a
game's Lambda is cold or down. It is a plain read (no lock): the spin's settlement is the only
writer, and a read between two settlements is a true state.

#### 19.S.3 The spin, step by step — SUPERSEDED

**The external call to AWS follows the EXISTING spin route's reserve / settle / release pattern
exactly** (`services/platform/src/slot/spinProxy.ts`, §7.4, steps 14, 23, 28–30). No new pattern:
the round is RESERVED in the process, the slot service is called **outside any transaction**, and
then ONE transaction SETTLES everything or the round is RELEASED with nothing written. So the
owner's order — read the state, decide free or paid, call, credit, update, settle, commit — is
done in two halves: a **decision** before the call, and the same decision **re-checked under the
row locks** inside the settlement. No lock is held across the call to AWS (a row lock held over a
network call of up to `UPSTREAM_TIMEOUT_MS` would queue every other spin of the player behind it).

```mermaid
sequenceDiagram
    participant C as client
    participant P as platform
    participant D as Postgres
    participant S as slot service (Lambda)
    C->>P: slot.spin { clientRoundId, betLevel }
    P->>P: reserve the round (test-and-set; a replay returns the stored result)
    P->>D: read free_games (player, game) — no lock
    Note over P: games_left > 0 → FREE at the locked bet (the client's betLevel is ignored)<br/>otherwise → PAID at the client's betLevel
    P->>S: spin { betLevel, free? }
    S-->>P: reelStops · totalWin · events · totalBet · scatterCells · freeGamesAwarded
    P->>D: BEGIN · lock player · lock free_games · re-check · wallet · round · free_games · COMMIT
    P-->>C: SpinResult (+ free, freeGames, free-games events)
```

1. **Reserve** the round, unchanged (`rounds.reserve`). A settled id is the replay: the stored
   `SpinResult`, byte for byte, **its free-games state included** (S2). A fenced id is refused 409,
   unchanged.
2. **Decide, without a lock.** Read the player's `free_games` row for this game. If `games_left > 0`
   the spin is **FREE**, at the row's locked `bet_level`, **whatever `betLevel` the client sent**
   (S5). Otherwise it is **PAID** at the client's `betLevel`, as today. (A paid spin is never sent
   while free games are pending: the decision makes it free instead.)
3. **Call the slot service** with `SlotSpinRequest` (§19.4): the chosen `betLevel`, and
   `free: true` only for a free spin. Every failure on this side (timeout, unreachable, an HTTP
   error, a body that is not JSON, an outcome that fails the checks) **releases** the round with
   nothing written, unchanged.
4. **Check the outcome**, as `checkOutcome` does today, plus: `freeGamesAwarded`, when present, is a
   safe whole number ≥ 0; `scatterCells`, when present, is a list of `[reel, row]` pairs inside the
   grid. A free spin's `totalBet` must equal the row's locked `total_bet` (open question 4). A
   failure releases the round, 502, unchanged.
5. **Settle — ONE transaction** (`rounds.settle`, extended). The lock order is the order every
   settlement takes, so two settlements of one player queue and never deadlock:
   1. `players` row `FOR UPDATE` — unchanged (step 30): a retired player is refused, nothing written.
   2. **`free_games` row `FOR UPDATE`** — new. **Re-check the decision:** a FREE spin needs
      `games_left > 0` and the same locked `bet_level`; a PAID spin needs no row or `games_left = 0`.
      If the check fails — another tab changed the state between steps 2 and 5 (§19.5) — nothing
      is written: `refused: 'freeGamesChanged'`, the round is **released**, and the reply is **409**
      with a body saying the state changed and to ask `slot.state`.
   3. The level gate, unchanged (a free spin's locked level was open at the trigger, and a level
      never falls, so it passes).
   4. **The wallet:** a PAID spin is today's guarded `balance - bet + win … WHERE balance >= bet`
      (402 when it cannot cover it). A FREE spin **debits nothing**: `balance + win`, and the guard
      cannot fail. Wins are credited per game (D21 a).
   5. XP: a PAID spin awards `xpFor(totalBet)`, unchanged. A FREE spin awards **none** (D17 a).
   6. **The round row**, with `free`, and its ledger entries: a debit only when PAID, a credit when
      it won.
   7. **The free-games row** (`last_round_id` = this round):
      - PAID and `freeGamesAwarded > 0` (a **trigger**): upsert `games_left = awarded =
        freeGamesAwarded`, the lock = this spin's `bet_level` and `totalBet`, `feature_win = 0`,
        `feature_started_at = updated_at = now` (`created_at` set only on the first insert). The
        trigger spin's own win is a base-game win: it is not part of `feature_win`.
      - FREE: `games_left = games_left − 1 + freeGamesAwarded`; `awarded += freeGamesAwarded`;
        `feature_win += totalWin`; `updated_at = now`. `freeGamesAwarded > 0` here is a
        **retrigger**. `games_left` reaching 0 **ends** the feature.
      - PAID with no award: the row is not touched (no row is created).
   8. **The payload** is built inside the act, from the numbers the act produced (as today): the
      balances, the XP, the free-games state after the spin, and the events (§19.4). It is stored
      in `rounds.result` as the exact text the reply is made of.
   9. **COMMIT.** `wallet_matches_ledger` checks the ledger, as today.
6. **Send** the stored payload. Settling precedes sending (§7.4): a lost reply costs a reply, never
   a free game.

**The counting is the platform's; the numbers are the maths' (S4).** The platform never knows that
Viking Raid gives 8 and 5: it adds what the slot service awards. A game that answers `0` (or
nothing) never has a row.

#### 19.S.4 The new fields — SUPERSEDED

**Platform → slot service — `SlotSpinRequest` gains one OPTIONAL field.**

```ts
readonly free?: boolean;   // true: a free game. Absent: a paid spin — exactly today's body.
```

*Optional, and sent only when true,* so that every paid spin's request is byte-for-byte today's,
and an older platform (which never sends it) asks for a base-game spin — which is what it means.
`betLevel` keeps its meaning: for a free game it is the LOCKED level, which the platform chose.
**`SCHEMA_VERSION` is not raised:** both ends refuse a version that differs (the slot service's
`spin()` and the platform), so raising it would make every older end refuse every newer one; the
additions are optional instead.

**Slot service → platform — `SlotSpinOutcome` gains two OPTIONAL fields.**

```ts
/** Every scatter in the 15 visible cells, [reel, row] (row 0 = top), whatever the line wins. */
readonly scatterCells?: readonly (readonly [number, number])[];
/** Free games this spin awards. From the game's maths: Viking Raid 8 (base game) or 5 (free game)
    on 3 or more scatters, else 0. Synth Run: always 0. */
readonly freeGamesAwarded?: number;
```

*Optional, absent = none and 0,* because an older slot service (Synth Run's live Lambda today)
sends neither, and it must go on working unchanged (§19.7). The scatter **count** the owner named
is `scatterCells.length`: carrying the cells as well as a count would be two sources for one fact,
and the client needs the cells to light them (§12.2: "every question the presentation could ask is
already answered"). Which symbol is a scatter, how many make a trigger, and what they award are
the maths' (`games/<id>/math/`, the mathematician's), read at load like everything else (§5).

**Platform → client — `SpinResult` gains two fields, REQUIRED in the type.**

```ts
/** True when this spin was a free game: no bet was taken, whatever the bet box showed. */
readonly free: boolean;
/** The free games pending in THIS game after this spin, or null when none are. */
readonly freeGames: FreeGamesState | null;
```

*Required in the type, because this platform always sends them* (D64-1's rule: the type describes
what the code sends). **A client must still guard the wire** and read an absent field as `false` /
`null`: that is an older platform, which has no free games (D64-2's rule, and §5.4's runbook).

**The events — three new KERNEL events, appended by the platform** after the slot service's
`lineWin`s and before any `levelUp`, exactly as `levelUp` is (§9.7: a platform-wide event is the
kernel's, not §12.4's registry):

```ts
interface FreeGamesTriggeredEvent   { readonly type: 'freeGamesTriggered';   readonly awarded: number; readonly cells: readonly (readonly [number, number])[]; readonly totalBet: number; }
interface FreeGamesRetriggeredEvent { readonly type: 'freeGamesRetriggered'; readonly awarded: number; readonly cells: readonly (readonly [number, number])[]; }
interface FreeGamesEndedEvent       { readonly type: 'freeGamesEnded';       readonly featureWin: number; readonly played: number; }
// ResultEvent = LineWinEvent | LevelUpEvent | FreeGamesTriggeredEvent | FreeGamesRetriggeredEvent | FreeGamesEndedEvent
```

- `freeGamesTriggered`: a paid spin awarded free games. The intro popup (D19 a) reads `awarded`
  and `totalBet`; the scatters to light are `cells`.
- `freeGamesRetriggered`: a free game awarded more (the retrigger popup, D22 a).
- `freeGamesEnded`: this free game was the last. `featureWin` is the whole feature's win, for the
  end popup (D23 a); `played` = the games played in it. On this spin `freeGames` is `null`. A last
  game that retriggers does not end the feature, so no spin carries both a retrigger and an end.
- Events are how the client knows a moment happened. It never infers one by comparing two states
  (§9.7's rule for `levelUp`).

**`SlotDefinition` (the config) gains one OPTIONAL field**, for the RULES section the owner asked for
(GDD D31: "GENERATED from the game's data like the wild's sentences") and for nothing else:

```ts
readonly freeGames?: {
  readonly scatter: string;       // the scatter's symbol id
  readonly minScatters: number;   // 3
  readonly awardBase: number;     // 8 — in the base game
  readonly awardFree: number;     // 5 — during free games
};
```

*Optional:* absent means the game has no free games (Synth Run), and an older slot service sends
none. Like `wilds` (step 64) it is for an information screen; the client never decides a trigger
from it. The platform forwards it in the config's existing spread, as it forwards `wilds`.

#### 19.S.5 Recovery and reconnect — SUPERSEDED

- **A lost reply, mid-feature.** The client cannot tell a lost request from a lost reply (§7.5). It
  asks `round` (§7.6), unchanged. **SETTLED:** the stored result, byte for byte, its `freeGames` as
  it was after that spin — the reels land, the presentation plays. **UNKNOWN:** no money moved and
  **no free game was used**: the state was never touched, because it changes only inside the
  settlement. Either way the client then asks **`slot.state`** once, and carries on from what the
  server holds (§19.6). A free game is never lost and never played twice: the settlement that uses
  one is the settlement that records its round, and a replay returns that round instead of playing
  again.
- **A redeploy mid-feature** (steps 41, 62). A spin in flight at SIGTERM settles and replies before
  the 4003 close, as today; if its reply is lost, the case above. A process killed inside the
  settlement writes nothing (step 28): the round was OPEN in that process only, the state is
  untouched, and recovery answers UNKNOWN. After the silent reconnect (step 62) the client is on a
  new session for the same player, asks `slot.state`, and the remaining free games start by
  themselves (S6). Nothing about the feature lived in the process.
- **Two tabs, one player, one game.** Both may enter; both are told the same state; both may send
  spins. Every spin is decided again under the row lock (§19.3 step 5.2), so:
  - two free games from two tabs each use one game, in the order they settle — the counter in each
    tab follows the server's number after its own spin, and may jump;
  - two tabs racing for the LAST free game: the first settles it; the second finds `games_left = 0`
    under the lock and is refused **409, released, nothing written**; that tab asks `slot.state`;
  - a paid spin in tab B while tab A's spin triggers: if A settles first, B's settlement finds games
    pending and is refused 409 the same way — B never charges for a spin while free games are
    pending (S5), and after asking `slot.state` it enters the free games.
  - Two tabs in two DIFFERENT games share nothing but the wallet, as today: the state is per game.
- **Idle timeout** (§7.2, D30 a): free games that play themselves are not input and do not reset
  the timer. A session that expires mid-feature loses nothing; the next entry resumes (S6).

#### 19.S.6 The client flow — SUPERSEDED

- **Entering a game.** The slot cover (step 69) holds until **the art, the config AND `slot.state`**
  have all arrived (S3); the game does not open on two of the three. A failure of `slot.state`
  lifts the cover onto the existing error box, as a config that never came does today (D69-8).
- **The free-games driver** — a small controller, like autoplay (§10.4), **not a state**. When the
  machine returns to `IDLE` (or `PRESENTING` ends) and the server's last word says `freeGames !==
  null`, it fires the next spin by itself, sending the locked `betLevel` it was told. It stops the
  moment the server says `null`. It is driven by the server's state, never by a local count: each
  spin's reply carries the state after it (S5), so the client never has to ask again after a spin.
- **The bet controls are DISABLED, and the counter shows the games REMAINING** (D13 a, D20 a), for
  as long as the server's state is not `null`. Both are derived from that state (§10.3's rule:
  "every button's enabled state derives from" something the client was told). The bet box shows
  the locked `totalBet`. Whether the counter drops when a free game starts or when it ends is the
  GDD's open D38: the server's `gamesLeft` is the count AFTER a spin settles, and a drop "as each
  starts" is the client's prediction, overwritten by the reply like the balance (§7.5). The balance is not predicted down on a free spin (no bet is taken); the
  server's number overwrites it as always (§7.5).
- **The out-of-coins check (step 29) never stops a free game:** it applies to paid spins only.
- **Autoplay stops on a trigger** (D26 a): `freeGamesTriggered` cancels it, as `REQUEST_FAILED`
  does. The intro popup waits for START (D19 a); after the end popup's CONTINUE autoplay stays off.
- **Leaving mid-feature and returning (S6).** Home stays live (D28 a). On return the cover waits for
  `slot.state`; with free games pending the game opens with the bet controls disabled and the
  counter showing, and **the free games start by themselves — no popup**, not even the intro. The
  state carries `featureWin`, so the win box CAN show the feature's total so far; whether it does,
  or restarts at 0, is the GDD's open D37. This design treats a reload and RECONNECT exactly like
  a return from the lobby; that reading is the GDD's open D39.
- **The popups' place in the spin machine** (§10.5 names `FREE_SPINS_INTRO` and `FREE_SPINS_OUTRO`
  as future states; §10.5 also says open overlays are never states) is open question 6.

#### 19.S.7 Compatibility — to be proved later in both directions, as step 64 did — SUPERSEDED

| case | what must happen |
|---|---|
| **an old Lambda** (no `scatterCells`, no `freeGamesAwarded`) behind the new platform | read as no scatters and 0 awarded: every spin is a plain paid spin, no row is ever created. Synth Run's live Lambda is this case until it is redeployed, and may stay so |
| **a new Synth Run Lambda** | always awards 0 and sends no `freeGames` in its definition: behaviour unchanged. **The golden hashes must stay the same** (spin `bfa6abac…b382`, maths `4c1d4ed8…452c` since step 86's retune, SR-3; `a0531e79…b07a` and `6d1797ee…2bcc` from step 83's RTP tuning; `f12a8c24…d1d2` and `849001ae…4e05` from step 82's new bet ladder; `1f1cf5f8…b984` and `d15b7f71…476f` before that): adding absent-or-zero fields to the outcome must not change the roll |
| **the old platform** in front of a new Lambda | never sends `free`, so every spin is a base-game spin; it ignores the new outcome fields. Viking Raid is not in its catalog, so no player can reach the case where that is wrong |
| **an old client** against the new platform | ignores `free`, `freeGames`, the new events and `freeGames` in the config; Synth Run plays exactly as today. Viking Raid is not in the catalog until the new client is live (§19.8), so an old client never shows its tile |
| **a new client** against the old platform (the release order broken) | reads absent `free` / `freeGames` as `false` / `null`; `slot.state` is answered **404** by an old platform: the client treats a 404 on `slot.state` as "no free games" rather than lifting the cover, and logs §5.4's one warning ("the platform is older than this client") |
| **Synth Run, end to end** | the same requests, the same replies apart from `free: false` and `freeGames: null`, the same money, no row in `free_games` |

#### 19.S.8 The release order for the build steps — SUPERSEDED

1. **The Lambda(s) first.** Viking Raid is a **second Lambda function** in `ap-southeast-2` (P7),
   `rfs-viking-raid`, behind its own Function URL with `AWS_IAM` auth, deployed by hand as Synth
   Run's is (§5.4). Synth Run's Lambda is redeployed only if its code changed.
2. **Then the platform, with the migration** (`009_free_games.sql`, applied at boot in one
   transaction as every migration is). Viking Raid is registered in `SLOT_SERVICES`
   (`viking-raid=<its Function URL>`) in the same release, so the platform can answer for it — but
   **not yet in the catalog** (`GET /games`).
3. **Then the client.**
4. **Last, Viking Raid enters the catalog** (§12.0: "adding an entry … makes a tile appear"), with
   its own placeholder tile beside Synth Run's featured card (the owner's answer 35). Only now can a
   player reach it, and only a client that knows free games is live.

Each step is safe alone, because every addition is optional on the far side (§19.7): §5.4's
runbook rule, "deploy the PLATFORM before the client", extended by one step at each end.

#### 19.S.9 Who builds what (`docs/team/ownership.json`) — SUPERSEDED

| # | build step | owner | paths |
|---|---|---|---|
| 1 | the contract: the new fields, `FreeGamesState`, `SlotStateResponse`, the three events, the `slot.state` frame | **lead** | `packages/contracts/` |
| 2 | the migration `009_free_games.sql`, the repositories (Postgres and in-memory), the settlement extended | **lead** | `services/platform/src/storage/` |
| 3 | the spin route (§19.3) and `slot.state` on both transports | **lead** | `services/platform/src/` |
| 4 | Viking Raid's maths: the scatter symbol, `minScatters`, the awards 8 and 5, the strips | **mathematician** (VR-2, gate 2) | `games/viking-raid/math/` |
| 5 | the slot service's side: read `free`, count the scatters, answer `scatterCells` and `freeGamesAwarded`, project `freeGames` into the definition | **backend** | `games/viking-raid/service/` (and `games/synth-run/service/` only if Synth Run's Lambda must send the fields explicitly — §19.10, question 8) |
| 6 | the client flow (§19.6): `slot.state` in the cover, the driver, the disabled controls, the counter, the popups, autoplay's stop | **lead** (A74-1: `client/src/` is the lead's) | `client/src/` |
| 7 | Viking Raid's screens and art on stand-ins | **frontend** (VR-3, gate 3) | `games/viking-raid/client/` |
| 8 | the release (§19.8) and the compatibility proofs (§19.7) | **lead** | — |

Steps 1–3 can be built and proved against an in-memory fake that awards free games, before any
Viking Raid maths exists. Each is its own numbered step (CLAUDE.md rule 1).

#### 19.S.10 Open questions this design cannot answer — for the owner — SUPERSEDED

1. **S7 and CLAUDE.md.** S7 makes free games a platform capability that the kernel plays (three
   kernel events, a driver, the counter). CLAUDE.md says "any `if` in the kernel naming a game or a
   feature is a bug". This design follows S7, treating free games like `levelUp`, a platform
   capability named by no game. Is that the reading you want, and should CLAUDE.md say so?
2. **The trigger spin's own win and the feature's total.** This design keeps them apart: `featureWin`
   counts only the free games, and the end popup's YOU WON shows that. Should the trigger spin's win
   be included?
3. **A paid spin's bet while free games are pending.** The server ignores the client's `betLevel`
   for a free game (S5). Should a client that sends a DIFFERENT level during free games be refused
   (400), rather than quietly played at the locked one? This design plays it at the locked one.
4. **The bet ladder changing mid-feature.** The row locks the level AND the coins. If a redeploy
   changed `betLevels.json`, the slot service would price the locked level differently. This design
   refuses the free spin (502, released) when `totalBet` ≠ the locked coins, which leaves the
   feature waiting until the ladder is put back. Refuse, play at the new price, or forbid changing
   a ladder while any feature is pending?
5. **Unbounded retriggers (D16 a) and the size of a feature.** `games_left`, `awarded` and
   `feature_win` have no upper bound. Gate 2 is to prove the expected number of free games per
   trigger is finite; should the platform also assert a ceiling (a CHECK, or §9.3's discipline at
   load) once gate 2 reports?
6. **The popups in the spin machine.** §10.5 names `FREE_SPINS_INTRO` / `FREE_SPINS_OUTRO` as real
   future states, and also says open overlays are never states. Which is it for the intro, the
   retrigger and the end popup?
7. **DELETE ACCOUNT with free games pending.** It is allowed and loses them (S1). Should the profile's
   delete popup say so ("your free games will be lost"), or say nothing?
8. **Synth Run's Lambda.** It works unchanged with the new platform (absent = 0). Should it still be
   redeployed to send `freeGamesAwarded: 0` explicitly, or left alone (the golden hashes then cannot
   move)?
9. **Viking Raid's catalog position.** This design adds it after Synth Run, as a placeholder tile
   (answer 35). Confirm that "next to it" means after it in `GET /games`' order.
10. **The GDD's D37, D38 and D39**, raised by the product manager at the rework and not yet
    answered, touch this design: what the win box shows after a return (the state keeps
    `featureWin` either way), when the counter drops (a client prediction either way), and whether
    RECONNECT and a reload count as a return (this design: yes). None changes the table or the
    spin; each changes what the client shows.

---

## Appendix A — the 50 paylines

Five row indices, one per reel. Row 0 = top, row 1 = middle, row 2 = bottom. Scored left to
right. `*` marks the four lines that differ from the owner's reference sheet.

**What those four corrections actually were**, rewritten by the maintenance pass after step 14
because the old one-line summary — *"line 4 was absent from it, lines 14 and 15 duplicated line
5, and line 50's final reel was unreadable"* — was wrong in two of its three clauses. Step 09
decoded the pre-correction render (`docs/reference/paylines-transcription-check.png`) and
measured:

| line | what the summary said | what actually happened |
|---|---|---|
| **4** | absent from the sheet | **Correct.** Slot 4 was empty. |
| **14** | duplicated line 5 | **No.** Position 14 carried `[0,1,2,1,0]`, a shape appearing **nowhere else** on the sheet. The correction **moved that orphan into the empty slot 4** — which is why line 4 reads `[0,1,2,1,0]` today — and gave 14 a new shape. |
| **15** | duplicated line 5 | **Correct, and it was the only one.** Position 15 held `[2,1,0,1,2]`, identical to line 5. It was given a new shape. |
| **50** | its final reel was unreadable | **Understated.** The sheet draws `[2,1,2,0,0]`; the data holds `[2,0,1,0,2]`. **Reels 2, 3 and 5 differ** — three of the five, not one. It was a redraw, not a one-reel repair. |

So the four corrections are really: **one orphan moved, two lines newly drawn, and one line
redrawn across three reels.** Only one of the four was a duplicate removal.

> **Two separate things on the line-50 row, and only one of them was settled here.**
>
> **The COUNT is corrected, and no decoder is involved in correcting it.** It is arithmetic on
> step 09's own two published arrays: `[2,1,2,0,0]` against `[2,0,1,0,2]`, reel by reel, gives
> `= ✗ ✗ = ✗` — reels **2, 3 and 5** differ, reels 1 and 4 match. Step 09's own Finding 2 says
> *"reels 2, 3, 4 AND 5"* and is wrong by one reel, which is the same class of error it was
> correcting.
>
> **The DECODE is NOT re-derived and remains step 09's.** `[2,1,2,0,0]` is step 09's reading of
> `docs/reference/paylines-transcription-check.png`, not a reading of the owner's original sheet,
> which is not in this repository. A re-decode was attempted during the maintenance pass and
> **abandoned**: under a saturation-threshold decode that render resolves into a clean 5 × 5 grid
> of **twenty-five** panels, which does not obviously accommodate fifty lines — so the instrument
> did not fit the image. Overturning a careful decode with a cruder one is how a correct result
> gets replaced by a confident wrong one, so the limit is reported rather than papered over. The
> image is still in the repository if the decode is ever re-checked properly.

**`paylines.json` is not in question and was not touched.** These are documentation defects: the
data matches the corrected sheet exactly, and the corrected sheet is what the owner approved.

```
 1  [1,1,1,1,1]     18  [0,0,2,0,0]     35  [2,1,2,1,0]
 2  [0,0,0,0,0]     19  [2,2,0,2,2]     36  [2,0,0,1,2]
 3  [2,2,2,2,2]     20  [0,2,2,2,0]     37  [1,2,2,1,0]
 4  [0,1,2,1,0]  *  21  [2,0,0,0,2]     38  [0,0,1,1,2]
 5  [2,1,0,1,2]     22  [1,0,2,0,1]     39  [2,2,0,1,0]
 6  [1,0,0,0,1]     23  [1,2,0,2,1]     40  [0,0,2,2,2]
 7  [1,2,2,2,1]     24  [0,2,0,2,0]     41  [2,2,0,0,0]
 8  [0,0,1,2,2]     25  [2,0,2,0,2]     42  [1,2,0,1,2]
 9  [2,2,1,0,0]     26  [0,2,1,0,2]     43  [1,0,2,1,0]
10  [1,0,1,2,1]     27  [2,0,1,2,0]     44  [0,1,2,1,1]
11  [1,2,1,0,1]     28  [1,0,2,1,2]     45  [2,1,0,2,1]
12  [0,1,1,1,0]     29  [0,2,1,2,0]     46  [1,0,1,2,2]
13  [2,1,1,1,2]     30  [2,1,0,0,1]     47  [1,2,1,0,0]
14  [0,1,0,2,1]  *  31  [0,1,2,2,1]     48  [2,2,1,2,2]
15  [2,1,2,0,1]  *  32  [1,0,1,0,1]     49  [0,0,1,0,0]
16  [1,1,0,1,1]     33  [1,2,1,2,1]     50  [2,0,1,0,2]  *
17  [1,1,2,1,1]     34  [0,1,0,1,2]
```

Verified: 50 entries, all distinct, every value in {0,1,2}, lines 1–3 the three straight
rows. Cell coverage runs 15–18 out of 50 across all fifteen positions.

The rendered sheet is `dragon-run-paylines.png`; the data is `paylines.json`.

---

## Appendix B — the reel strips

One reelset, `base`. **Step 86 (2026-12-15, SR-3): the strips below are the retuned ones**, written
by the mathematician with every three of a kind at 0.1 × the bet (exact RTP 695,000 / 742,577 =
93.592988 %; `tools/sim/reports/synth-run-rtp.md`). They are 17, 19, 19, 11 and 11 long and even:
each paying symbol has the same number of copies on a reel, PIC1 half as many on reels 1–3. Reels
1–3 are built from the same four pairs (PIC2 + A, PIC3 + K, PIC4 + Q, 10 + 9), laid X Y X Y, which
gives the one-in-three hit frequency the owner chose (spreading the copies apart would give 61 %
at the same RTP). On reels 4 and 5 a `WILD` is in view on 6 of 11 stops; the owner accepted it. No
symbol repeats in an adjacent position, including across the wrap. `reelStrips.json` is the
authority; this copy is for reading.

```
reel 1  PIC2 A PIC2 A PIC3 K PIC3 K PIC4 Q PIC4 Q 10 9 10 9 PIC1

reel 2  PIC4 Q PIC4 Q WILD 10 9 10 9 PIC1 PIC2 A PIC2 A WILD PIC3 K PIC3 K

reel 3  PIC3 K PIC3 K WILD PIC2 A PIC2 A PIC1 10 9 10 9 WILD PIC4 Q PIC4 Q

reel 4  WILD PIC1 PIC4 Q PIC3 K WILD PIC2 A 10 9

reel 5  WILD PIC2 9 PIC1 A Q WILD PIC3 10 PIC4 K
```

| | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| `WILD` | 0 | 2 | 2 | 2 | 2 |
| `PIC1` | 1 | 1 | 1 | 1 | 1 |
| `PIC2` | 2 | 2 | 2 | 1 | 1 |
| `PIC3` | 2 | 2 | 2 | 1 | 1 |
| `PIC4` | 2 | 2 | 2 | 1 | 1 |
| `A` | 2 | 2 | 2 | 1 | 1 |
| `K` | 2 | 2 | 2 | 1 | 1 |
| `Q` | 2 | 2 | 2 | 1 | 1 |
| `10` | 2 | 2 | 2 | 1 | 1 |
| `9` | 2 | 2 | 2 | 1 | 1 |
| **total** | **17** | **19** | **19** | **11** | **11** |

**Until step 86** the strips were step 83's (kept below as history, with their own text):

One reelset, `base`. **Step 83 (2026-12-14): the strips below are the tuned ones**, written by
the mathematician to bring Synth Run's RTP into 93 %–94 % (exact 100,901 / 108,000 = 93.426852 %;
`tools/sim/reports/synth-run-rtp.md`). They are 30, 60, 60, 40 and 40 long; reel 1 favours A, K
and PIC2, reel 2 Q, 10 and PIC3, reel 3 9, PIC4 and PIC1; reels 4 and 5 are near even. No symbol
repeats in an adjacent position, including across the wrap. `reelStrips.json` is the authority;
this copy is for reading.

```
reel 1  A K PIC2 Q K A PIC2 10 PIC2 K A 9 PIC1 A PIC2 K PIC3 K PIC2 A
        Q PIC2 A K 10 9 A K PIC2 PIC4

reel 2  Q 10 PIC3 WILD Q 10 PIC3 Q A 10 PIC3 Q K PIC3 Q 10 9 10 Q PIC3
        10 PIC1 Q PIC3 10 PIC2 PIC3 10 Q PIC4 10 Q PIC3 WILD Q PIC3 10 Q A PIC3
        Q 10 K Q 10 PIC3 9 PIC3 Q 10 PIC3 PIC1 10 PIC3 Q PIC2 Q PIC3 10 PIC4

reel 3  9 PIC4 PIC1 WILD 9 PIC4 9 PIC4 A PIC1 9 PIC4 K PIC4 PIC1 9 Q PIC1 9 PIC1
        10 9 PIC4 9 PIC4 PIC2 PIC4 9 PIC1 PIC3 9 PIC1 PIC4 WILD PIC4 9 PIC4 9 A PIC1
        PIC4 9 K 9 PIC4 PIC1 Q PIC1 9 PIC1 10 PIC4 9 PIC4 9 PIC2 PIC1 PIC4 9 PIC3

reel 4  A PIC2 K 9 PIC3 Q WILD 10 PIC4 A PIC1 K PIC2 Q 9 PIC3 A 10 PIC4 K
        Q PIC1 PIC2 9 A WILD PIC3 10 K PIC4 Q PIC2 A 9 PIC1 10 PIC3 K PIC4 Q

reel 5  K PIC3 A 10 PIC1 Q PIC2 9 WILD K PIC4 A Q PIC3 10 K PIC2 9 A PIC4
        Q PIC1 K 10 PIC3 A WILD 9 PIC2 Q PIC4 K A PIC1 10 PIC3 9 PIC2 Q PIC4
```

| | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| `WILD` | 0 | 2 | 2 | 2 | 2 |
| `PIC1` | 1 | 2 | 12 | 3 | 3 |
| `PIC2` | 7 | 2 | 2 | 4 | 4 |
| `PIC3` | 1 | 15 | 2 | 4 | 4 |
| `PIC4` | 1 | 2 | 16 | 4 | 4 |
| `A` | 7 | 2 | 2 | 5 | 5 |
| `K` | 7 | 2 | 2 | 5 | 5 |
| `Q` | 2 | 16 | 2 | 5 | 5 |
| `10` | 2 | 15 | 2 | 4 | 4 |
| `9` | 2 | 2 | 18 | 4 | 4 |
| **total** | **30** | **60** | **60** | **40** | **40** |

**Until step 83** the strips were five of 30, generated with seed `20260828` (kept below as the
history; SR-1 measured them, with §8.5's original pays, at 639.288066 %).

```
reel 1  PIC3 PIC2 A 10 PIC1 PIC2 A PIC3 Q 9 Q PIC4 9 PIC4 PIC1 A K PIC4 Q K
        A 10 Q 10 PIC2 K 10 PIC3 9 K

reel 2  9 PIC1 Q PIC4 9 PIC1 10 PIC3 A Q K 10 PIC4 A PIC2 A Q 9 Q PIC3
        PIC2 PIC3 10 K WILD PIC2 WILD K A PIC4

reel 3  A 10 PIC2 PIC4 Q 9 K 10 PIC3 9 A PIC1 Q A Q PIC2 9 PIC4 Q PIC4
        WILD PIC3 PIC2 10 A PIC3 K WILD PIC1 K

reel 4  PIC3 A PIC1 A PIC4 PIC2 K PIC3 10 PIC2 Q 9 10 WILD Q PIC4 PIC3 9 PIC1 K
        A 9 Q 10 PIC4 PIC2 Q K WILD A

reel 5  PIC2 9 K PIC1 PIC3 Q A PIC4 PIC3 Q 10 WILD A 10 PIC1 A 9 PIC4 K Q
        PIC3 WILD Q K 9 PIC4 PIC2 A PIC2 10
```

| | reel 1 | reels 2–5 |
|---|---|---|
| `WILD` | **0** | 2 |
| `PIC1` | 2 | 2 |
| `PIC2` `PIC3` `PIC4` | 3 each | 3 each |
| `A` | 4 | 4 |
| `K` | 4 | 3 |
| `Q` | 4 | 4 |
| `10` | 4 | 3 |
| `9` | 3 | 3 |
| **total** | **30** | **30** |

These were placeholders in the sense that no RTP was targeted — but they were real data, and
"edit a strip, restart the service, the game changes" was true of them from step 11 onward.
Step 83 replaced them with the tuned strips above, and step 86 replaced those.

**The validator must fail if `WILD` ever appears in strip 1.** That constraint is what
guarantees one reading per payline (§8.3), so it is load-bearing and belongs in a test
rather than in someone's memory.
