# Step 42 — A failed slot call no longer sends the Lambda's address to the browser (debt 111)

**§14 row 42** (added by this step): *"Every failure of a call to a slot service answers the player
with what happened (could not be reached / did not answer in time / refused, HTTP class / answered
wrongly) and what to do, and whether anything was debited — written once in `slot/upstreamFailure.ts`;
the address, the upstream's body and the cause go to the operator's log only. Statuses unchanged."*
Done-when: ***"Step 40's D8 reproduced locally answers 502 with no 'lambda-url', 'on.aws',
'amazonaws', the Function URL or its id in any response body, socket frame or client console, while
the log keeps them; the same with the slot service down and with lambda-local; putting the URL back
is caught."***

**Unit 2 of the run of steps 41–44.** **Branch:** `dev`, committed as "Step 42: …"; not pushed.
**Measured on:** Windows 11 Home, Node 22.17.1; local platforms on :4680 / :4681 (in memory); the
real Lambda `rfs-synth-run` (ap-southeast-2) for the AWS case; `tools/lambda-local` on :4790 serving
a Docker-built package; a Vite dev client on :5181 in the in-app browser.

---

## 1 · EVERY PLACE AN UPSTREAM DETAIL COULD REACH THE PLAYER (listed before any change)

The platform calls a slot service in two places (step 35), and the socket carries the same bodies
as HTTP (`answers.ts`), so these are all of them:

| file | failure | what the body carried before step 42 |
|---|---|---|
| `slot/configProxy.ts` | could not connect | "Nothing answered at **<url>** … Start it with `pnpm slot`" |
| | HTTP error status | `upstream: { status, body: <the upstream's body> }` + "Asked **<url>**" — in production AWS's own message |
| | not JSON | "Asked **<url>**" |
| | no `gameId` / another game's | "Asked **<url>** …", and the other game's id |
| | timeout | "Asked **<url>** and gave up after …" |
| `slot/spinProxy.ts` | could not connect | "Nothing answered at **<url>** …" |
| | HTTP 400 | `upstream: <the upstream's body, parsed>` |
| | any other HTTP error | "Asked **<url>** and it answered HTTP 403: **<body>**" — step 40's D8 |
| | not JSON | "Asked **<url>**" |
| | `checkOutcome`'s four refusals | each hint began "Asked **<url>**" |
| | timeout | "Asked **<url>** and gave up …" |

Nothing else carries one: the platform's other errors describe the caller's own request (an
unreadable body, an unknown session, no such game), and `roundQuery.ts` calls nothing.

## 2 · DECIDED WITHOUT THE OWNER

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D42-1 | **One new module, `slot/upstreamFailure.ts`**, writes every player-facing body for both proxies | the two fail in the same four ways; two copies of the wording would drift and the leak would come back in whichever was edited last | inline the strings again |
| D42-2 | **The maths' own HTTP 400 keeps status 400 but no longer carries its body** (now in the log) | through a Function URL nothing can tell our handler's 400 from AWS's; the player is told what kinds of request the maths refuses | put `upstream` back for 400 only |
| D42-3 | **The HTTP CLASS (`4xx` / `5xx`), not the exact status**, in the error text | the owner's rule names "the HTTP class"; 403 vs 401 says something about AWS auth | `httpClass` → the status |
| D42-4 | **The `upstream` field is gone from every body**; bodies are `{ error, hint }`, the `SocketError` shape | it existed only to quote the upstream; no client code read it (searched) | — |
| D42-5 | **The operator's advice moved to the log line** ("is its process running? Locally: `pnpm slot`", "that address comes from SLOT_SERVICES", the other game's id, the §9.1 / step 30 reasons) | the detail is for whoever reads the log; nothing of it was removed | — |
| D42-6 | **The error text keeps the game id the client asked for** | it is the client's own request, not an upstream detail | — |
| D42-7 | **The platform's own address is not hidden** (the client's console says "WS slot.config to ws://localhost:4680/socket") | the browser already connects to it; it is public by necessity | — |
| D42-8 | **Statuses unchanged** (502 / 504 / 400) and every money path unchanged — only bodies and log lines | the run's stop rule: no money behaviour changes | — |
| D42-9 | **No test in `pnpm test`**; the byte search is §3's script | the platform's suite has no HTTP harness; adding one is its own decision | add one |

## 3 · THE PROOFS — raw output (hints with every needle replaced by `<REDACTED>`)

The AWS case ran in a **separate PowerShell process** that dot-sourced the invoker file
(`C:\Users\psarv\.rfs\aws-invoker.ps1`), set `AWS_REGION=us-east-1` (step 40's D8), started the
platform and ran the checker; its values were never printed. The checker derives its needles from
the environment — `lambda-url`, `on.aws`, `amazonaws`, the Function URL's origin, its host, its id,
and AWS's words `Credential should be scoped`, `signature` — and prints only counts and redacted
hints. Each run: HTTP config, HTTP spin, HTTP spin with `forcedOffsets`, and the same over the socket.

### AWS, wrong region — BEFORE (`ef181db`)

```
HTTP config   502  needles 5  the slot service for 'synth-run' refused the request | Asked https://<REDACTED>.<REDACTED>.ap-southeast-2.<REDACTED>/slot/synth-run/config. … | upstream: {"status":403,"body":"{\"message\":\"Credential …
HTTP spin     502  needles 5  the slot service for 'synth-run' failed this spin | Asked https://<REDACTED>…/slot/synth-run/spin and it answered HTTP 403: {"message":"Credential should be scoped to a valid region. "}. …
WS slot.spin  502  needles 5  (the same)
balance 50,000,000 → 50,000,000
ALL bodies + socket frames: 2,722 bytes · hits [7, 7, 0, 7, 7, 7] · platform LOG: hits [5, 5, 0, 5, 5, 5]
```

### AWS, wrong region — AFTER

```
HTTP config   502  needles 0  the slot service for 'synth-run' refused the request (HTTP 4xx) | The game's server turned this request down. Nothing was charged. Try opening the game again in a moment.
HTTP spin     502  needles 0  … (HTTP 4xx) | The game's server turned this request down. Nothing was debited: the round was released, so you can spin again.
WS slot.config / WS slot.spin  502  needles 0  (the same)
balance 50,000,000 → 50,000,000
ALL bodies + socket frames: 1,827 bytes · hits [0, 0, 0, 0, 0, 0, 0, 0] · platform LOG: hits [5, 5, 0, 5, 5, 5, 5, 0]
```

### The slot service down (`SLOT_SERVICES=synth-run=http://localhost:4799`, nothing listening)

```
BEFORE  502  needles 4  the slot service for 'synth-run' did not answer | Nothing answered at <REDACTED>/slot/synth-run/config. The game EXISTS … Start it with `pnpm slot`. …
        ALL bodies + frames hits [0, 0, 0, 7, 7, 7, 0, 7]
AFTER   502  needles 0  the slot service for 'synth-run' could not be reached | The game's server is unreachable right now. Nothing was debited: the round was released, so you can spin again.
        ALL bodies + frames hits [0, 0, 0, 0, 0, 0, 0, 0] · LOG keeps them [0, 0, 0, 5, 5, 8, 0, 5] · balance unchanged
```

### `tools/lambda-local` on :4790, serving the Docker-built package

```
BEFORE  config 200 · spin 200 · spin with forcedOffsets 400 | … | upstream: {"error":"forcedOffsets was sent but this service's …   ← the maths' own words
AFTER   config 200 · spin 200 · spin with forcedOffsets 400 | the slot service for 'synth-run' refused this spin (HTTP 4xx) | The maths refused the request itself (a bet level it does not have, or forced offsets with its debug gate shut). Nothing was debited: …
        ALL bodies + frames hits: 0 (host, port, 127.0.0.1 included)
```

### The client console (after, AWS wrong region, dev client on :5181 → platform :4680)

```
screen:  Could not load "synth-run" · platform: WS slot.config #2 to ws://localhost:4680/socket returned HTTP 502. {"error":"the slot service for 'synth-run' refused the request (HTTP 4xx)","hint":"The game's server turned this request down. Nothing was charged. …"}
console: ← 502 WS slot.config #2  2324 ms  error: the slot service for 'synth-run' refused the request (HTTP 4xx) · [game] could not start 'synth-run' …
hits in the page text and the console: lambda-url 0 · on.aws 0 · amazonaws 0 · Credential 0 · signature 0
```

**The client's copy did not change** — no client file was touched. It prints the platform's error
text as it arrives, so what it now shows is the new wording (debt 125).

### Break it: the URL put back into the config refusal's hint

```
HTTP config   502  needles 5  … (HTTP 4xx) | Asked https://<REDACTED>.<REDACTED>.ap-southeast-2.<REDACTED>/slot/synth-run/config.
WS slot.config 502  needles 5  (the same)
ALL bodies + frames hits [3, 3, 0, 3, 3, 3, 0, 0]        ← caught
restored, rebuilt: hits [0, 0, 0, 0, 0, 0, 0, 0]
```

### The gates

```
pnpm -r build · lint · test · math:validate (34 rules) · chars (229 files) — all EXIT=0
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same · no w/mixed
```

## 4 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `services/platform/src/slot/upstreamFailure.ts` | The player-facing bodies for a failed slot call — unreachable, timed out, refused (HTTP class), answered wrongly — with the advice for a config or a spin. Today both proxies use it; later a second game uses the same words. Its own file so the two callers cannot drift apart and reopen the leak. Imports nothing. |
| `docs/steps/42-no-upstream-detail.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `services/platform/src/slot/configProxy.ts` | its five upstream failures return `upstreamFailure`'s bodies; the address, the upstream body, the other game's id and the advice are in `log.error` lines (two of which are new: the wrong-shape and wrong-game refusals were not logged before) | the Function URL and AWS's message reached the browser (step 40, D8) |
| `services/platform/src/slot/spinProxy.ts` | the same for its unreachable, refused (400 and other), non-JSON, timeout and four `checkOutcome` refusals; `checkOutcome` logs each reason through one `wrong()`; `safeJson` removed (it only served the 400 quote). The rounds are released exactly where they were. | the same |
| `ARCHITECTURE.md` | §14 row 42 | rule |
| `docs/decisions.md` | step 42's lines | rule 4 |

## 5 · THE DEBT LIST

**Closed:** **111** — no slot-service address, host, AWS message or upstream body reaches a response,
a socket frame or the client console (measured for the real Lambda, a dead service and lambda-local).

**Added:**

| # | item | who owns it |
|---|---|---|
| **125** | **The game's load-failure screen prints the platform's raw text and JSON** ("platform: WS slot.config #2 to ws://… returned HTTP 502. {"error":…}") — a developer's message on the player's screen. Pre-existing; now it at least holds nothing secret. A player-facing error screen is a client step. | the owner |

## WHAT WAS PROVED

- Before: the Function URL, its host and id, and AWS's own message were in every failed body and
  frame. After: none of them, in HTTP, socket or the client console — still 502, no coin moved — and
  the log has all of it.
- The same for a dead slot service (its host and port) and for lambda-local (the maths' 400 text).
- Putting the URL back in one hint is caught by the same search.

## WHAT WAS NOT

- **Railway** — the live platform gets this at the owner's release (run close).
- **A real timeout (504)** and **a 200 with a wrong body** — not produced; the code paths are the
  same helper with a different function.

## WHAT TO RUN, AND WHAT TO TRY BREAKING

`pnpm platform` and `pnpm dev`, with **no** `pnpm slot` running. Open the game.

| try this | what should happen |
|---|---|
| open the game with the slot service stopped | "Could not load" with "the slot service for 'synth-run' could not be reached … Try opening the game again" — no `localhost:4100` anywhere; the platform's window prints the address |
| start `pnpm slot`, reload | the game plays |
| in `upstreamFailure.ts`, add the word `localhost` to `slotUnreachable`'s hint and rebuild; stop the slot service | the screen now shows it — that is what the step removed |
