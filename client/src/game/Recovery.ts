// client/src/game/Recovery.ts — §7.6's recovery question, asked until it is
// answered. Step 23.
//
// Today: one function, `recoverRound`, that asks "what is the state of round
// <clientRoundId>?" and reports back when the answer can settle the round —
// `SETTLED` or `UNKNOWN`. It keeps asking, on `timing.recoveryBackoff`, while
// the answer cannot: the query failed, or timed out, or the round was `OPEN`.
// `GameScreen` starts it on entering `RECOVERING` and turns its two answers into
// the machine's two exits, `RESULT_FOUND` and `NO_ROUND`. Later: unchanged in
// shape at step 25 — it is handed an `ask` function, and the socket supplies a
// different one.
//
// ---------------------------------------------------------------------------
// STEP 27: IT ASKS ONLY WHILE THE CONNECTION IS READY (debt 69)
// ---------------------------------------------------------------------------
//
// Until step 27, a socket drop left recovery asking on its 500 / 1,000 / 2,000
// … backoff into a connection that no longer existed — every ask refused at
// once, "could not be sent — the socket is closed" — until RECONNECT tore the
// screen down (debt 69, step 27's report (b)). Now it is handed the
// connection's gate. While the gate is not READY it does not ask and arms no
// retry: it WAITS, and the wait is recorded (`pauses`). When the gate returns
// to READY — a RECONNECT's new session — it asks once, at once, down the new
// connection: `ask` goes through the same `SpinSource`, whose socket is the
// same object with a new connection inside it.
//
// What did NOT change, on the owner's ruling: the question, the three answers,
// the backoff between asks on a live connection, each ask's deadline, the
// abandon signal, and the fact that only `SETTLED` and `UNKNOWN` end it. Over
// HTTP the gate is `alwaysReady()` and nothing here behaves differently.
//
// ---------------------------------------------------------------------------
// WHY IT RETRIES, AND WHY THAT IS NOT A NEW ROW
// ---------------------------------------------------------------------------
//
// §10.1's `RECOVERING` has exactly two exits and NO row for "the query itself
// failed". Stopping there would strand the machine in `RECOVERING` — debt 23
// moving house rather than closing. Ruling 3: retry, with a bounded backoff,
// and stay in `RECOVERING` while it does. Retrying is not guessing: the question
// stays valid and correct however long the answer takes, which is exactly why
// §7.6 asks it instead of assuming.
//
// `OPEN` IS RETRIED TOO, AND IT IS THIS STEP'S DECISION RATHER THAN THE BRIEF'S.
// §7.6 names two answers; step 14's contract has three, because a round can be
// reserved and not yet settled — mid-settlement right now, or orphaned by a
// process that died between the two. Neither exit is honest for it: `NO_ROUND`
// would return money for a round that may have been paid for, and
// `RESULT_FOUND` has no result to land on. So an `OPEN` answer is treated as
// "not answerable yet" and asked again.
//
// ---------------------------------------------------------------------------
// WHY ITS OWN FILE
// ---------------------------------------------------------------------------
//
// It owns a TIMER, and a timer that outlives its screen fires into a destroyed
// scene — the class of bug step 18's hold timer was built to avoid. One object
// with one `cancel()` is something `GameScreen.teardown` can call once and a
// test can count; the same loop written inline in `#onEnterState` would be a
// timer handle in a field and a cancelled flag in another, in a 2,000-line file.
// It is Pixi-free and imports only a contracts TYPE and the kernel's timing, so
// it rides in the entry chunk without dragging the renderer in.
import type { RoundStateResponse, RoundStateSettled, RoundStateUnknown } from '@rfs/contracts';

import type { ConnectionGate } from '../core/net/connection';
import { timing } from '../core/timing';
// THE `spin` CHANNEL (logging pass): one line per ask and per scheduled retry.
import { log, rid } from '../core/log';

/** One ask, as it happened. For the debug handle and step 23's test E. */
export interface RecoveryAttempt {
  /** 1-based. */
  readonly n: number;
  /** Wall-clock ms from the start of recovery to the moment this ask was sent. */
  readonly atMs: number;
  readonly outcome: 'SETTLED' | 'UNKNOWN' | 'OPEN' | 'failed' | 'timed out';
  /** Why it failed, when it did. */
  readonly detail: string | null;
}

/**
 * One wait for the connection (step 27): from the moment recovery found the
 * gate not READY to the moment it came back. `resumedAtMs` is null while it is
 * still waiting. Same clock as `RecoveryAttempt.atMs`.
 */
export interface RecoveryPause {
  readonly atMs: number;
  resumedAtMs: number | null;
}

/** The two answers that end recovery. Each is called at most once. */
export interface RecoveryAnswers {
  settled(answer: RoundStateSettled): void;
  unknown(answer: RoundStateUnknown): void;
}

export interface Recovery {
  /** Stop asking. Clears the pending timer; an answer already in flight is ignored. */
  cancel(): void;
  attempts(): readonly RecoveryAttempt[];
  /** Step 27: every wait for the connection, in order. Empty over HTTP. */
  pauses(): readonly RecoveryPause[];
  /** Timers still armed: a scheduled retry and/or an ask's deadline. 0 after `cancel`. The teardown test reads it. */
  pendingTimers(): number;
  /** True once an answer has ended it or `cancel` has. */
  finished(): boolean;
}

/**
 * Ask until answered.
 *
 * **EACH ASK HAS ITS OWN DEADLINE, `timing.spinTimeout`, ON THE WALL CLOCK.**
 * Without one, a platform that accepted the connection and never replied would
 * leave the first ask pending forever and recovery would never retry — the
 * stall ruling 3 exists to prevent, one layer down. The spin's budget is reused
 * rather than a second number invented: it is the same question ("has the
 * network answered?") and the same reason it is not scaled by turbo. A late
 * answer to a superseded ask is ignored; the next ask will get the same one.
 *
 * **A TIMED-OUT ASK IS ABORTED, NOT MERELY STOPPED WAITING FOR — found by test
 * E.** The first version raced the ask against the deadline and walked away.
 * The fetch stayed pending, and Chromium serialises identical in-flight GETs
 * behind its HTTP-cache lock, so every retry of the same `/round?clientRoundId=`
 * URL queued behind the hung first one: attempt 2 left the page at 16.5 s and
 * reached the server only when the first socket was finally closed, 10 s
 * later. Stalling one layer down is the thing ruling 3 exists to prevent. So
 * each ask gets its own `AbortController`, fired at its deadline and by
 * `cancel`.
 */
export function recoverRound(
  /**
   * Ask once. Handed an `AbortSignal` that fires when this ask's deadline
   * passes or recovery is cancelled — and the ask MUST pass it on to its
   * transport. See the note on the deadline below for what happened when it
   * did not.
   */
  ask: (abandon: AbortSignal) => Promise<RoundStateResponse>,
  answers: RecoveryAnswers,
  /** The round being asked about, for the log only (logging pass). Nothing here reads it. */
  clientRoundId?: string,
  /**
   * STEP 27: may it ask now? Asked before every ask; watched for the moment
   * the answer changes. Omitted, it always may — step 23's behaviour.
   */
  gate?: Pick<ConnectionGate, 'state' | 'onChange'>,
): Recovery {
  const started = performance.now();
  const attempts: RecoveryAttempt[] = [];
  const pauses: RecoveryPause[] = [];
  const now = (): number => Math.round(performance.now() - started);
  const ready = (): boolean => gate === undefined || gate.state === 'READY';
  /**
   * Which connection an ask went out on. Bumped whenever the gate leaves
   * READY, so an ask that was in flight then — it fails when the socket closes
   * — records its outcome and schedules nothing: the wait owns what happens
   * next, not the backoff.
   */
  let epoch = 0;
  /** The scheduled retry, if one is waiting. */
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** The deadline of the ask in flight, if one is. Cleared by `cancel` too, so nothing fires after it. */
  let deadline: ReturnType<typeof setTimeout> | null = null;
  /** Aborts the ask in flight. Fired by its deadline and by `cancel`. */
  let inFlight: AbortController | null = null;
  let done = false;

  const clearDeadline = (): void => {
    if (deadline !== null) clearTimeout(deadline);
    deadline = null;
  };

  /** Start a wait, unless one is already open. Clears a scheduled retry: it would ask a dead connection. */
  const pause = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const open = pauses.at(-1);
    if (open !== undefined && open.resumedAtMs === null) return;
    pauses.push({ atMs: now(), resumedAtMs: null });
    if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] recovery: connection ${gate?.state ?? '?'} — NOT asking; waiting for it to be READY (after ${String(attempts.length)} ask(s))`);
  };

  const retryLater = (): void => {
    if (done) return;
    if (!ready()) {
      pause();
      return;
    }
    const delays = timing.recoveryBackoff;
    const delay = delays[Math.min(attempts.length - 1, delays.length - 1)];
    if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] recovery: ask #${String(attempts.length + 1)} in ${String(delay)} ms`);
    timer = setTimeout(() => {
      timer = null;
      void attempt();
    }, delay);
  };

  const attempt = async (): Promise<void> => {
    if (done) return;
    if (!ready()) {
      pause();
      return;
    }
    const mine = epoch;
    const n = attempts.length + 1;
    const atMs = now();
    const record = (outcome: RecoveryAttempt['outcome'], detail: string | null = null): void => {
      attempts.push({ n, atMs, outcome, detail });
      if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] recovery: ask #${String(n)} (at ${String(atMs)} ms) → ${outcome}${detail === null ? '' : ` · ${detail}`}`);
    };

    let answer: RoundStateResponse | 'timed out';
    const abandon = new AbortController();
    inFlight = abandon;
    try {
      answer = await Promise.race([
        ask(abandon.signal),
        new Promise<'timed out'>((resolve) => {
          deadline = setTimeout(() => {
            deadline = null;
            // Resolve FIRST, so the race is decided as a timeout, then abort
            // the fetch so it releases its socket and the cache lock.
            resolve('timed out');
            abandon.abort();
          }, timing.spinTimeout);
        }),
      ]);
    } catch (error) {
      clearDeadline();
      if (inFlight === abandon) inFlight = null;
      if (done) return;
      record('failed', error instanceof Error ? error.message.split('\n')[0] : String(error));
      if (mine === epoch) retryLater();
      return;
    }
    clearDeadline();
    if (inFlight === abandon) inFlight = null;
    if (done) return;

    if (answer === 'timed out') {
      record('timed out', `no answer in ${String(timing.spinTimeout)} ms`);
      if (mine === epoch) retryLater();
      return;
    }
    if (answer.state === 'SETTLED') {
      record('SETTLED');
      finish();
      answers.settled(answer);
      return;
    }
    if (answer.state === 'UNKNOWN') {
      record('UNKNOWN');
      finish();
      answers.unknown(answer);
      return;
    }
    record('OPEN');
    if (mine === epoch) retryLater();
  };

  // STEP 27: THE GATE, WATCHED FOR RECOVERY's WHOLE LIFE — one subscription,
  // removed by `cancel` and by the answer that ends it. Leaving READY opens a
  // wait (and orphans the ask in flight, which the socket's close is about to
  // fail); returning to READY closes it and asks once, at once.
  const unwatch = gate?.onChange((to) => {
    if (done) return;
    if (to !== 'READY') {
      epoch += 1;
      pause();
      return;
    }
    const open = pauses.at(-1);
    if (open === undefined || open.resumedAtMs !== null) return; // READY → READY (INPUT): nothing was waiting
    const resumedAtMs = now();
    open.resumedAtMs = resumedAtMs;
    if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] recovery: connection READY again after ${String(resumedAtMs - open.atMs)} ms of waiting — asking once, on the new connection`);
    void attempt();
  });
  const finish = (): void => {
    done = true;
    unwatch?.();
  };

  void attempt();

  return {
    cancel(): void {
      finish();
      if (timer !== null) clearTimeout(timer);
      timer = null;
      clearDeadline();
      inFlight?.abort();
      inFlight = null;
    },
    attempts: () => attempts,
    pauses: () => pauses,
    pendingTimers: () => (timer === null ? 0 : 1) + (deadline === null ? 0 : 1),
    finished: () => done,
  };
}
