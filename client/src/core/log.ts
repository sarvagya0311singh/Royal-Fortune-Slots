// client/src/core/log.ts — THE CLIENT'S LOGGER (tooling pass, after step 24).
//
// Today: eleven channels that print what the game is doing to the Chrome
// console, each with an extra `trace` level for per-frame detail, switched from
// the console with `window.log` and remembered across reloads. Plus `log.error`
// and `log.warn`, which are not channels at all (see below). Later: every step
// adds its lines here, in the shape `docs/logging-conventions.md` sets.
//
// ---------------------------------------------------------------------------
// TWO LOGGERS, NOT A SHARED PACKAGE — a decision, not an oversight.
// ---------------------------------------------------------------------------
//
// The server's logger is `@rfs/server-log`. The two do not share code, on
// purpose. This one styles a channel tag with CSS and folds payloads behind
// `console.groupCollapsed`, one click away. The server's writes plain prefixed
// lines a terminal can grep. The only thing the two have in common is the
// network, seen from opposite ends. CLAUDE.md: a mechanism built before two real
// cases exist is a guess. Here two cases exist AND THEY DIFFER, which argues for
// two small files rather than one abstraction over both.
//
// ---------------------------------------------------------------------------
// THE RULE THAT MAKES IT SAFE TO LEAVE IN: A LINE IS A THUNK.
// ---------------------------------------------------------------------------
//
// `log.net(() => \`… ${x}\`)`, never `log.net(\`… ${x}\`)`. The template is
// inside a function, and `emit` checks the channel BEFORE it calls that
// function. So a disabled channel builds no string, runs no `JSON.stringify` and
// formats no number. A hot path, where even allocating the arrow per frame
// would count, checks `log.reels.tracing` first and does not reach the call.
//
// ---------------------------------------------------------------------------
// `log.error` / `log.warn` ARE NOT CHANNELS.
// ---------------------------------------------------------------------------
//
// They are the reports this client made before the logger existed: a session
// that would not open, §12.4's "logged in production" fault. They print in
// EVERY build, with their text unchanged, and nothing can switch them off,
// because silencing a fault is a behaviour change. The channels are
// development-only: `import.meta.env.DEV` is false in a production build, so
// `emit` is empty there and Rollup drops the calls.

/** Every channel, in the order `window.log.channels()` lists them. */
// `socket` (step 25): the site-wide connection's own life — opened, closed,
// requests rejected because it closed. The frames themselves are requests and
// replies, so they go on `net` beside the HTTP lines, in the same shape.
// `conn` (step 26): the connection machine's transitions and ignored events,
// in the shape `fsm` uses — `READY --SOCKET_CLOSED--> LOST`, `[conn] ignored
// INPUT in LOST`. Its own channel because it is its own machine (§10).
// `level` (step 30): every progress the server sends — §9.7's three numbers as
// the top bar's model receives them — and every `levelUp` event as it is
// played. On by default: one line per spin, and a level-up is the line a player
// would ask about.
const CHANNELS = ['net', 'fsm', 'spin', 'reels', 'present', 'money', 'scene', 'input', 'socket', 'conn', 'level'] as const;
export type Channel = (typeof CHANNELS)[number];

/**
 * ON IN A FRESH BROWSER: `net`, `fsm`, `spin`, `scene`, `socket`, `conn`. That is enough to read
 * what happened to a round without drowning. Everything else is off, and every
 * `trace` is off.
 */
// `socket` is on by default (step 25): it prints a handful of lines per page
// load, and "the connection closed" is the one line a player-visible stall needs.
const DEFAULT_ON: readonly Channel[] = ['net', 'fsm', 'spin', 'scene', 'socket', 'conn', 'level'];

const COLOUR: Record<Channel, string> = {
  net: '#2b8a3e', fsm: '#7048e8', spin: '#e8590c', reels: '#1971c2',
  present: '#c2255c', money: '#b08900', scene: '#495057', input: '#0c8599',
  socket: '#5c940d', conn: '#9c36b5', level: '#d6336c',
};

const on = new Set<Channel>(DEFAULT_ON);
const tracing = new Set<Channel>();

type Line = () => string;
type Payload = () => unknown;

function emit(ch: Channel, line: Line, payload: Payload | undefined, trace: boolean): void {
  if (!import.meta.env.DEV) return;
  if (!(trace ? tracing : on).has(ch)) return; // THE CHECK COMES FIRST. Nothing is built above it.
  // AN INSTRUMENT MUST NOT BE ABLE TO CRASH WHAT IT WATCHES. A line that
  // throws while being built is reported here and goes no further: the caller
  // carries on exactly as it would with the channel off.
  let text: string;
  let detail: unknown;
  try {
    text = line();
    detail = payload === undefined ? undefined : payload();
  } catch (error) {
    console.error(`[log] a ${ch} line threw while it was being built, and was dropped:`, error);
    return;
  }
  const head = `%c${trace ? `${ch}.trace` : ch}%c ${text}`;
  const css = `color:${COLOUR[ch]};font-weight:bold`;
  if (payload === undefined) {
    (trace ? console.debug : console.log)(head, css, '');
    return;
  }
  console.groupCollapsed(head, css, '');
  console.log(detail);
  console.groupEnd();
}

export interface ChannelLog {
  /** One line; `payload`, when given, is folded behind `groupCollapsed`. Both are thunks. */
  (line: Line, payload?: Payload): void;
  /** Per-frame detail. Off by default; `window.log.trace('reels')` turns it on. */
  trace(line: Line): void;
  /** For a hot path: check this BEFORE building the thunk, so nothing is allocated. */
  readonly tracing: boolean;
}

function channel(ch: Channel): ChannelLog {
  const fn = (line: Line, payload?: Payload): void => { emit(ch, line, payload, false); };
  // defineProperty, not Object.assign: assign would copy the getter's VALUE once.
  return Object.defineProperties(fn, {
    trace: { value: (line: Line): void => { emit(ch, line, undefined, true); } },
    tracing: { get: (): boolean => import.meta.env.DEV && tracing.has(ch) },
  }) as ChannelLog;
}

// In a production build every call site is behind `import.meta.env.DEV` and
// never reaches a channel, so the ten are one shared silent one there, and no
// channel name ships.
// Written out per channel, NOT through a helper: `false ? channel('net') : SILENT`
// folds at build time and the name goes with it; a helper's argument does not
// (measured — the first version shipped all eight names as dead arguments).
const SILENT: ChannelLog = Object.defineProperties((): void => {}, {
  trace: { value: (): void => {} },
  tracing: { get: (): boolean => false },
}) as unknown as ChannelLog;

export const log = {
  net: import.meta.env.DEV ? channel('net') : SILENT,
  fsm: import.meta.env.DEV ? channel('fsm') : SILENT,
  spin: import.meta.env.DEV ? channel('spin') : SILENT,
  reels: import.meta.env.DEV ? channel('reels') : SILENT,
  present: import.meta.env.DEV ? channel('present') : SILENT,
  money: import.meta.env.DEV ? channel('money') : SILENT,
  scene: import.meta.env.DEV ? channel('scene') : SILENT,
  input: import.meta.env.DEV ? channel('input') : SILENT,
  socket: import.meta.env.DEV ? channel('socket') : SILENT,
  conn: import.meta.env.DEV ? channel('conn') : SILENT,
  level: import.meta.env.DEV ? channel('level') : SILENT,
  /** Always printed, every build, text unchanged. Not a channel; see the header. */
  error: (...args: unknown[]): void => { console.error(...args); },
  warn: (...args: unknown[]): void => { console.warn(...args); },
};

/** The first 8 characters of a round id: what lines a Chrome line up with a terminal line. */
export function rid(id: string | null | undefined): string {
  return id === null || id === undefined ? '--------' : id.slice(0, 8);
}

// ---------------------------------------------------------------------------
// THE CONTROLS — `window.log`, development only.
// ---------------------------------------------------------------------------
//
// ALL OF IT IS INSIDE ONE FUNCTION, called only under `import.meta.env.DEV`.
// `log.error` keeps this module alive in a production build, so anything at
// module level would ship with it: the help text, the storage key, the panel.
// Inside an uncalled function it is dead code, and the bundler drops it —
// measured, not assumed (docs/maintenance/logging.md, test F).

function makeControls() {
  const KEY = 'rfs.log';
  /** Every read and write is wrapped: storage can be absent or refuse (private windows). */
  function load(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return;
      const saved = JSON.parse(raw) as { on?: unknown; trace?: unknown };
      const valid = (v: unknown): Channel[] => (Array.isArray(v) ? v.filter(isChannel) : []);
      on.clear();
      for (const c of valid(saved.on)) on.add(c);
      for (const c of valid(saved.trace)) tracing.add(c);
    } catch {
      // Unreadable settings are not worth a fault: the defaults stand.
    }
  }
  function save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify({ on: [...on], trace: [...tracing] }));
    } catch {
      // The filter works for this page; it just will not survive the reload.
    }
  }
  function isChannel(c: unknown): c is Channel {
    return typeof c === 'string' && (CHANNELS as readonly string[]).includes(c);
  }

  const HELP = [
    'window.log.channels()         list every channel and whether it is on',
    "window.log.only('net','fsm')  only these channels",
    'window.log.all()              every channel (trace stays off)',
    "window.log.trace('reels')     per-frame detail for one channel; trace('reels', false) to stop",
    'window.log.off()              silence every channel and every trace',
    'window.log.defaults()         back to net, fsm, spin, scene, socket, conn',
    'window.log.help()             this',
    'Settings survive a reload (localStorage key "rfs.log"). log.error / log.warn are never filtered.',
  ].join('\n');

  const controls = {
    channels(): Record<string, string> {
      const rows: Record<string, string> = {};
      for (const c of CHANNELS) rows[c] = `${on.has(c) ? 'on ' : 'off'}${tracing.has(c) ? ' + trace' : ''}`;
      console.table(rows);
      return rows;
    },
    only(...chs: string[]): Record<string, string> {
      const bad = chs.filter((c) => !isChannel(c));
      if (bad.length > 0) {
        console.warn(`[log] no channel named ${bad.join(', ')}. Channels: ${CHANNELS.join(', ')}`);
        return controls.channels();
      }
      on.clear();
      for (const c of chs) on.add(c as Channel);
      save();
      return controls.channels();
    },
    all(): Record<string, string> { return controls.only(...CHANNELS); },
    trace(ch: string, enabled = true): Record<string, string> {
      if (!isChannel(ch)) return controls.only(ch);
      if (enabled) tracing.add(ch); else tracing.delete(ch);
      save();
      return controls.channels();
    },
    off(): Record<string, string> { on.clear(); tracing.clear(); save(); return controls.channels(); },
    defaults(): Record<string, string> { tracing.clear(); return controls.only(...DEFAULT_ON); },
    help(): string { console.log(HELP); return HELP; },
  };

  load();
  return controls;
}

declare global {
  interface Window {
    /** The logger's controls, development only. `window.log.help()`. */
    log?: ReturnType<typeof makeControls>;
  }
}

if (import.meta.env.DEV) window.log = makeControls();
