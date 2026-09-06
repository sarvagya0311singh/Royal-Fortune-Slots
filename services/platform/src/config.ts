// services/platform/src/config.ts — the service's few tunable numbers.
//
// Today: the port, the starting bankroll, and which browser origins may call
// in. Later: the heartbeat and idle-timeout intervals (§7.2) at step 26, and
// the §9.3 ceiling assertion at step 22.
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
 * §9.4: part 1 gives every session a fresh bankroll and persists nothing.
 */
export const STARTING_BANKROLL = 50_000_000;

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
