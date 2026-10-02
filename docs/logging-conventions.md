# Logging conventions

Every step from here adds its log lines in this shape. The reasons and the measurements are in
`docs/maintenance/logging.md`.

## Which logger

| code | import | prints to |
|---|---|---|
| `client/src/**` | `import { log, rid } from '…/core/log'` | the Chrome console; development only |
| `services/**`, `games/*/service/**` | `import { createLogger, rid } from '@rfs/server-log'`, then `const log = createLogger('platform')` | the terminal, by `LOG=` |
| `tools/**`, test output | plain `console.*` | it IS the program's output, not observation |

There are two loggers, on purpose. Do not build a shared one.

## Which channel

| the line is about… | client | server |
|---|---|---|
| a request or a reply | `net` | `http` |
| a state-machine transition or an ignored event | `fsm` | — |
| a round's life (press, result, failure, recovery) | `spin` | `round` |
| money moving | `money` | `wallet` |
| the reels | `reels` | — |
| the win presentation | `present` | — |
| a screen entering, leaving or loading | `scene` | `boot` (startup) |
| what the player pressed | `input` | — |
| the roll | — | `rng` |
| **something per frame** | `<channel>.trace`, never the channel itself | `<channel>.trace` |

If a line fits none of these, the question is whether it is a seam at all. Log at the seams, not at
every function. A new channel is a decision, recorded in `docs/decisions.md`.

**Faults are not channels.** `log.error(...)` / `log.warn(...)` always print, in every build. Use them
for anything that was a `console.error` or `console.warn`, and keep its text.

## The three rules

**1 · A line costs nothing when its channel is off.** The line is a **thunk**, and on the client the
call is **guarded**:

```ts
if (import.meta.env.DEV) log.spin(() => `[${rid(id)}] landed · stops [${stops.join(',')}]`);
if (import.meta.env.DEV && log.reels.tracing) log.reels.trace(() => `t ${t.toFixed(1)}`);   // per frame
```

- **The thunk** means a disabled channel builds no string.
- **The guard** means a production build contains no trace of the line. Measured: without it every
  string ships.
- **The `tracing` check** means a frame with trace off allocates nothing.
- **Never call `formatCoins` or `fitText` in a log line.** Step 21 counts them. Use
  `toLocaleString('en-US')`, which keeps the full comma separators.

**2 · A summary prints what ARRIVED, never what was expected.** Name the payload's shape from its own
fields, not from the route that was called. Name what you do not recognise as UNRECOGNISED, with its
keys. A summary built from what the client sent or meant cannot report a surprise, and a surprise is
the only reason to read a log.

**3 · A line that belongs to a round carries `[${rid(clientRoundId)}]`**: the id's first 8 characters,
in brackets, right after the channel. That is how a Chrome line and a terminal line pair by eye. The
slot service never sees the id; its `rng` line pairs on seed and stops.

## The summary-line format

```
<channel> <what happened> · <key fact> · <key fact> → <the event or the consequence>
net       ← 200 POST /slot/dragon-run/spin  43 ms  [908f8737]  SpinResult  round r_18c8255b · stops [25,23,26,19,18] · win 940,000 · events 9
spin      [908f8737] result after 46 ms · stops [25,23,26,19,18] · win 940,000 · 9 events → READY_TO_STOP
[platform] wallet [908f8737] debit 20,000 · 50,000,000 → 49,980,000
```

- One line.
- ` · ` between facts, and ` → ` for what follows.
- Money with full separators.
- A whole payload goes in the second thunk: `log.net(() => summary, () => payload)`. It is folded behind
  `groupCollapsed`, one click away, never printed inline.
