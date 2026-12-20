// services/platform/src/config.ts — the service's few tunable numbers.
//
// Today: the port, the starting bankroll, which browser origins may call in,
// and (step 23) how long the platform waits for a slot service. Later: the
// heartbeat and idle-timeout intervals (§7.2) at step 26.
//
// (Until step 22 this header also promised "the §9.3 ceiling assertion at step
// 22". It was never going to live here: §9.3 computes it from `paytable.json`
// and `betLevels.json`, and this process cannot open `games/` — the tier rule.
// It lives in the slot service's `math.ts`, beside the files it reads.)
//
// It is a file rather than three literals scattered through `index.ts` for the
// same reason `core/layout.ts` exists on the client: a number you have to go
// looking for is a number that gets duplicated.

/** Where the service listens. Overridable so two checkouts can run at once. */
export const PORT = Number(process.env.PORT ?? 4000);

/**
 * Every new session's opening balance, in whole coins (§9.1).
 *
 * 50,000,000 is not an arbitrary pick, and it is not merely "whatever the
 * client happened to show". Two independent places already name it:
 *
 *   - ARCHITECTURE §12.1's `SlotConfig` example carries `balance: 50000000`.
 *   - `TopBarModel` has held `#balance = 50_000_000` since step 02, with a
 *     comment reading "the balance becomes real at step 04".
 *
 * Matching it means step 04 wires the bar to the server WITHOUT changing the
 * number on screen. That is deliberate: a visible change would be indexed to
 * the wiring rather than to the value, and the point of this step is the
 * plumbing, not a new bankroll. The way to SEE the wire is to change this
 * constant and restart — which is one of the step's break tests.
 *
 * §9.4: part 1 gave every session a fresh bankroll and persisted nothing.
 * STEP 29: it is what a NEW PLAYER's wallet opens with — once, when the server
 * mints the player — and never again for that player. A reconnect, a reload or
 * a closed browser keeps the wallet; only a browser that lost its player id
 * (cleared storage, a private window, another device) starts here again.
 */
export const STARTING_BANKROLL = 50_000_000;

/**
 * How long the platform waits for a slot service before giving up. Step 23,
 * debt 11 ("the platform proxy has no upstream timeout, on either route",
 * named for step 23 since step 14). Both proxies — config and spin — use it.
 *
 * **5,000 ms, AND THE NUMBER IS CHOSEN AGAINST THE CLIENT's 8,000.** The client
 * gives a spin `timing.spinTimeout` = 8 s of wall clock before it fails the
 * round and asks what happened. This must be SHORTER, so that when the slot
 * service is the thing that is stuck the platform always answers FIRST — a
 * clean 504 with the round released and nothing debited — and the client's
 * timeout is left for what only it can see, a network that lost the reply. A
 * proxy that waited longer than its own client would turn a definite "the maths
 * did not answer" into an ambiguous silence, and pay for it with a recovery.
 *
 * It is two orders of magnitude above a healthy slot service (a few ms locally)
 * and leaves room for step 24's Lambda cold start, which is the only slow
 * answer a working slot service will ever give. No environment override: it is
 * a property of the contract with the client's number, not of a deployment.
 */
export const UPSTREAM_TIMEOUT_MS = 5_000;

// ---------------------------------------------------------------------------
// LIVENESS — §7.2's three numbers (step 26). HERE, beside the upstream timeout,
// because all three are the SERVER's timers: the platform pings, the platform
// counts the misses, the platform closes an idle session. The client keeps no
// copy of any of them (it answers pings and reads close codes), so a second
// copy in `client/src/core/timing.ts` would be a number that could disagree
// with the one that actually decides. `timing.ts` is the client's clock.
//
// §7.2: "All three numbers live in config so they can be dropped to seconds
// while testing the reconnect flow, and restored afterwards." So each takes an
// ENVIRONMENT OVERRIDE, read once at start — `PING_INTERVAL_MS=1000
// IDLE_TIMEOUT_MS=20000 pnpm platform` — and the values written below are the
// real ones, which is what this file always says. Restoring is restarting
// without the variables; nothing has to be edited back.
// ---------------------------------------------------------------------------

/**
 * An override must be a whole positive number of ms; anything else is refused
 * loudly at start. `min` is 1 for every timer — STEP 41 lets the instance lease
 * alone accept 0, because "a lease of zero" is that step's break-it test (every
 * process then reads as dead at once) and a timer of zero is meaningless.
 */
function msFromEnv(name: string, fallback: number, min = 1): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min) {
    throw new Error(`${name}=${raw} is not a whole number of milliseconds of at least ${String(min)}.`);
  }
  return value;
}

/** §7.2: the server sends `{t:"ping"}` every 15 s. */
export const PING_INTERVAL_MS = msFromEnv('PING_INTERVAL_MS', 15_000);

/**
 * §7.2: "Two consecutive misses (30 seconds) and the server declares the
 * connection dead." A miss is a ping still unanswered when the next one is due,
 * so the connection is declared dead `PING_MISSES_ALLOWED × PING_INTERVAL_MS`
 * after the FIRST ping that went unanswered — 30 s at the real numbers. A
 * count, not a time: it has no override, because "two" is the rule and the
 * interval is the dial.
 */
export const PING_MISSES_ALLOWED = 2;

/**
 * §7.2: five minutes with no GENUINE PLAYER INPUT (a `{t:"input"}` message —
 * see `@rfs/contracts`' `SocketControl`) and the server closes the session with
 * `CLOSE_IDLE_EXPIRED`. Not reset by pongs, frames or spins.
 */
export const IDLE_TIMEOUT_MS = msFromEnv('IDLE_TIMEOUT_MS', 300_000);

/**
 * STEP 41 (debt 122) — HOW LONG A PLATFORM PROCESS COUNTS AS ALIVE WITHOUT
 * RENEWING. Each process holds a row in `platform_instances` whose `lease_until`
 * it pushes forward every `INSTANCE_RENEW_MS`; a socket session is released by
 * another process's sweep only when the lease of the process that opened it has
 * expired. 45 s = three renewals, so two consecutive failed renewals (a slow
 * database, a GC pause) do not make a live process look dead; the price is that
 * a `kill -9`'d process's sockets are released up to ~60 s later (the lease plus
 * one sweep interval) instead of at the next boot. Both numbers use the
 * DATABASE's clock, so two machines' clocks never have to agree.
 *
 * `INSTANCE_LEASE_MS=0` is the break-it test: every process is dead the moment
 * it renews, so a second process's boot sweeps the first one's live sockets —
 * exactly step 40's defect, which is how the test shows the rule can fail.
 */
export const INSTANCE_LEASE_MS = msFromEnv('INSTANCE_LEASE_MS', 45_000, 0);

/**
 * STEP 62 (debt 122) — THE HARD LIMIT ON A GRACEFUL SHUTDOWN. On SIGTERM or
 * SIGINT the process stops accepting connections, closes every socket with
 * `CLOSE_SERVER_RESTART` once its in-flight work is answered, waits for those
 * rounds and session releases, closes storage and exits 0. If that has not
 * finished in this long, it exits 1 anyway, so a hung upstream or database can
 * never keep a stopping process alive.
 *
 * 8 s: long enough for the slowest legitimate in-flight spin (the slot service's
 * `UPSTREAM_TIMEOUT_MS`, 5 s, plus its settlement), and shorter than the 10 s
 * Docker gives `docker compose restart/stop` before SIGKILL — so locally the
 * process always ends on its own terms. ON RAILWAY the wait before SIGKILL is
 * `RAILWAY_DEPLOYMENT_DRAINING_SECONDS`, which defaults to 0 (Railway's docs,
 * recorded in docs/steps/40-railway.md): unless the owner raises it above 8,
 * Railway kills the process before any of this can run, and the clients see an
 * abnormal close instead of 4003 — which they also reconnect from.
 */
export const SHUTDOWN_LIMIT_MS = msFromEnv('SHUTDOWN_LIMIT_MS', 8_000);

/** Renew (and sweep) three times per lease; never more often than once a second. */
export const INSTANCE_RENEW_MS = Math.max(1_000, Math.floor(INSTANCE_LEASE_MS / 3));

/** True for the error `AbortSignal.timeout` rejects a `fetch` (or its body) with. */
export function isUpstreamTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === 'TimeoutError';
}

/**
 * Browser origins allowed to call this service.
 *
 * An allowlist rather than `Access-Control-Allow-Origin: *`, and the reason is
 * about habit rather than about today. Right now both routes are harmless: one
 * creates a throwaway session, the other returns a public list. But this is the
 * service that will carry the session and the wallet, and `*` is incompatible
 * with credentialed requests anyway — a wildcard written now is a wildcard
 * someone has to remember to remove at step 29, and that is the kind of thing
 * nobody remembers.
 *
 * The Vite dev server's origin. Production adds its own and does not need code.
 */
export const ALLOWED_ORIGINS: readonly string[] = (
  process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173'
).split(',');

/**
 * **A DEV-ONLY CRASH POINT BETWEEN SETTLING AND SENDING.** Off unless set.
 *
 * §7.4's claim is that the round is debited, evaluated, credited and RECORDED
 * before the result message is sent, and that this is what makes a lost reply
 * cost nothing. That claim is only worth as much as the demonstration of it, and
 * the demonstration needs the one thing an ordinary run will never produce: a
 * process that dies in the window between the ledger being written and the bytes
 * leaving.
 *
 * With `PLATFORM_CRASH_AFTER_SETTLE=1`, `slot/spinProxy.ts` calls
 * `process.exit()` at exactly that point — after the wallet has moved and the
 * round record says SETTLED, before the response is written. The client sees a
 * dropped connection, which is indistinguishable from a lost reply, and the
 * recovery is the whole point: re-send the same `clientRoundId` and the recorded
 * result comes back, debited exactly once.
 *
 * ---------------------------------------------------------------------------
 * WHY A FAULT INJECTOR SHIPS IN THE SOURCE RATHER THAN BEING ADDED AND REMOVED
 * ---------------------------------------------------------------------------
 *
 *   * A demonstration that exists only in a step document is a demonstration
 *     nobody can repeat. Step 23 builds the client half of this recovery and
 *     will need to crash the server on demand; a flag deleted at the end of step
 *     14 is a flag step 23 re-invents slightly differently.
 *   * It is strictly less dangerous than the alternative way of producing the
 *     same state, which is `kill -9` at a moment you cannot aim. This one is
 *     aimed.
 *   * It CANNOT pay anybody anything. Unlike §8.7's forced offsets — which a
 *     caller could use to choose a payout — the worst this flag can do is stop
 *     the service, which is a denial of service against oneself.
 *
 * It still defaults off, and the startup banner still says so, for the same
 * reason the slot service's debug gate does: the failure to guard against is
 * somebody leaving it on.
 */
export const CRASH_AFTER_SETTLE = process.env.PLATFORM_CRASH_AFTER_SETTLE === '1';

/** The exact string the banner and any message name. One spelling, one place. */
export const CRASH_ENV = 'PLATFORM_CRASH_AFTER_SETTLE=1';

/**
 * STEP 89 — THE LARGEST GAME STATE THE PLATFORM STORES, in bytes of its JSON
 * text (UTF-8). The owner's Q2 (2026-12-13): "yes", a fixed byte limit in the
 * platform's config, "the value chosen at the build step". Chosen here: 16,384
 * (16 KiB). Why that figure: the only state designed so far, Viking Raid's
 * (the backend's VR-2 review), is fixed-size, about 150 bytes, whatever the
 * feature's length: this leaves a hundredfold margin for a future game, while a
 * runaway service (a state that grows every spin) is refused long before a row
 * costs anything. A slot service whose new state is larger is treated as one that
 * answered wrongly: the round is released, nothing is debited, 502 (§19.3 step
 * 4). A constant, not an environment variable: it is a property of the data the
 * platform agrees to keep, not of a deployment.
 */
export const GAME_STATE_MAX_BYTES = 16_384;
