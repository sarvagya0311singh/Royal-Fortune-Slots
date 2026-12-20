// client/src/core/netSummary.ts — "WHAT KIND OF PACKET IS THIS?", in one line.
//
// Today: `describeRequest` and `describeReply` turn what `http.ts` sent and
// received — and, since step 25, what `net/Socket.ts` sent and received — into
// the `net` channel's one-line summaries. ONE describer for both transports is
// what makes a socket frame and an HTTP request read as one format: the socket
// passes `WS` where HTTP passes a method, and `slot.spin #7` where HTTP passes a
// path. A `SpinResult` with
// nine line wins becomes `SpinResult round r_67178f93 · stops [25,23,26,19,18]
// · win 940,000 · events 9 · bal 50,920,000`, and the whole object goes behind
// `groupCollapsed`. Later: a new payload shape gets one more branch here, and
// nowhere else.
//
// WHY ITS OWN FILE: `http.ts` is the transport and `log.ts` is the logger. What
// a `SlotConfig` looks like belongs to neither, and keeping it here means the
// logger names no contract and the transport stays readable.
//
// ---------------------------------------------------------------------------
// THE SHAPE IS READ OFF WHAT ARRIVED. NEVER OFF THE ROUTE THAT WAS CALLED.
// ---------------------------------------------------------------------------
//
// A summary keyed on "I asked /round, so this is a RoundState" would print
// what the client EXPECTED. That is the one summary that cannot report a
// surprise, and a surprise is the only reason to read a log. So every branch
// tests the payload's own fields, and anything it does not recognise is called
// exactly that, with the keys it had. The one fact taken from the request is the
// clientRoundId the client SENT, printed on the reply line in the same brackets,
// so the two lines pair by eye. It is what was sent, not a guess about the
// reply.
//
// Numbers are formatted with `toLocaleString('en-US')`, NOT `formatCoins`.
// Step 21 counts `formatCoins` calls, and a log line must not move a count.

import { rid } from './log';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown): string => (typeof v === 'number' ? v.toLocaleString('en-US') : `?${String(v)}`);
const len = (v: unknown): string => (Array.isArray(v) ? String(v.length) : '?');

/** The clientRoundId a request carried, in its body or its query, or null. */
export function sentRoundId(path: string, body: unknown): string | null {
  if (isObj(body) && typeof body.clientRoundId === 'string') return body.clientRoundId;
  const q = /[?&]clientRoundId=([^&]*)/.exec(path);
  return q === null ? null : decodeURIComponent(q[1]);
}

/** `→ POST /slot/synth-run/spin [b00e4d10] level 2`, from the body that was SENT. */
export function describeRequest(method: string, path: string, body: unknown): string {
  const id = sentRoundId(path, body);
  const parts = [`→ ${method} ${path.split('?')[0]}`];
  if (id !== null) parts.push(`[${rid(id)}]`);
  if (isObj(body)) {
    if (body.betLevel !== undefined) parts.push(`level ${String(body.betLevel)}`);
    if (Array.isArray(body.forcedOffsets)) parts.push(`FORCED [${body.forcedOffsets.join(',')}]`);
  }
  return parts.join('  ');
}

/**
 * STEP 49 (debt 129): a payload as the CONSOLE may see it. The player key
 * (`playerId`, the secret since step 46) and the session id are bearer
 * credentials; a reply's expandable detail used to show both whole. A shallow
 * copy with each cut to 8 characters; anything that is not an object passes
 * through. The page still HOLDS both (it must); only what is printed changes.
 */
export function forConsole(payload: unknown): unknown {
  if (!isObj(payload)) return payload;
  const out: Record<string, unknown> = { ...payload };
  for (const key of ['playerId', 'sessionId']) {
    const value = out[key];
    if (typeof value === 'string' && value.length > 8) out[key] = `${value.slice(0, 8)}…`;
  }
  return out;
}

/** The payload's own shape and key facts. */
function shapeOf(body: unknown): string {
  if (!isObj(body)) return `non-object payload (${typeof body})`;
  if ('error' in body) return `error: ${String(body.error).slice(0, 120)}`;
  if ('reelStops' in body && 'events' in body) {
    const stops = Array.isArray(body.reelStops) ? body.reelStops.join(',') : '?';
    return (
      `SpinResult  round ${String(body.roundId).slice(0, 10)} · stops [${stops}] · win ${num(body.totalWin)} · ` +
      `events ${len(body.events)} · afterBet ${num(body.balanceAfterBet)} · bal ${num(body.balance)}`
    );
  }
  if ('state' in body && 'clientRoundId' in body) {
    return `RoundState  [${rid(String(body.clientRoundId))}] ${String(body.state)} · bal ${num(body.balance)}`;
  }
  // STEP 90: `slot.state`. The state itself is the game's: only whether there is one is printed.
  if ('nextRound' in body && 'gameId' in body && !('reelStops' in body)) {
    const n = isObj(body.nextRound) ? body.nextRound : {};
    return (
      `SlotState  ${String(body.gameId)} · ${body.state === null ? 'no state' : 'a state'} · next round ` +
      (n.kind === 'free' ? `FREE at ${num(n.totalBet)}` : String(n.kind))
    );
  }
  if ('grid' in body && 'paylines' in body) {
    const g = isObj(body.grid) ? `${String(body.grid.reels)}×${String(body.grid.rows)}` : '?';
    return (
      `SlotConfig  ${String(body.gameId)} · grid ${g} · ${len(body.paylines)} lines · ${len(body.symbols)} symbols · ` +
      `${len(body.betLevels)} bet levels · bal ${num(body.balance)}`
    );
  }
  // The session id is a bearer credential for a wallet: deliberately not printed.
  if ('sessionId' in body) return `SessionOpen  bal ${num(body.balance)}`;
  if ('games' in body) {
    const ids = Array.isArray(body.games) ? body.games.map((g) => (isObj(g) ? String(g.id) : '?')).join(', ') : '?';
    return `GamesList  ${len(body.games)} game(s): ${ids}`;
  }
  if ('balance' in body) return `Balance  ${num(body.balance)}`;
  return `UNRECOGNISED payload, keys: ${Object.keys(body).join(', ')}`;
}

/** `← 200 POST /slot/synth-run/spin 14 ms [b00e4d10] SpinResult …`, from what ARRIVED. */
export function describeReply(method: string, path: string, sent: unknown, status: number, ms: number, body: unknown): string {
  const id = sentRoundId(path, sent);
  return [
    `← ${String(status)} ${method} ${path.split('?')[0]}`,
    `${String(ms)} ms`,
    ...(id === null ? [] : [`[${rid(id)}]`]),
    shapeOf(body),
  ].join('  ');
}

/**
 * A request that got no answer at all: refused, unreachable, or abandoned by the caller.
 *
 * `reason` (step 25) replaces the "could not be reached" wording when the caller
 * knows more — the socket says WHICH thing happened ("the socket closed, code
 * 1006", "not sent: the screen was left"), in the same position in the same line,
 * so an HTTP failure and a socket failure still read as one format.
 */
export function describeNoReply(method: string, path: string, sent: unknown, ms: number, abandoned: boolean, reason?: string): string {
  const id = sentRoundId(path, sent);
  return [
    `✗ ${method} ${path.split('?')[0]}`,
    `${String(ms)} ms`,
    ...(id === null ? [] : [`[${rid(id)}]`]),
    abandoned ? 'ABANDONED by the caller (the request was aborted)' : (reason ?? 'NO ANSWER — the platform could not be reached'),
  ].join('  ');
}
