// packages/server-log — THE SERVER'S LOGGER (tooling pass, after step 24).
//
// Today: `createLogger('platform')` returns six channels, `http`, `round`,
// `wallet`, `rng`, `boot` and (step 25) `socket`. Each has a `trace` level, and each writes one
// plain line, `[platform] round  [b00e4d10] …`, that a terminal can grep. The
// `LOG` environment variable picks the channels. `error` and `warn` always
// print. Later: every step's server lines go here, in the shape
// `docs/logging-conventions.md` sets.
//
// ---------------------------------------------------------------------------
// TWO LOGGERS, NOT A SHARED PACKAGE — a decision, not an oversight.
// ---------------------------------------------------------------------------
//
// The client's logger is `client/src/core/log.ts`, and the two share nothing.
// That one styles a browser console and folds payloads; this one writes lines a
// terminal greps. The only thing they have in common is the network, seen from
// opposite ends. Two real cases exist and they DIFFER, so they are two small
// files, not an abstraction over both. THIS is a package only because two
// SERVER processes, the platform and a game's slot service, import the same
// thing and cannot reach each other's files.
//
// ---------------------------------------------------------------------------
// LOG — a service has no console to type into.
// ---------------------------------------------------------------------------
//
//   (unset)                 boot,round   — exactly what the terminal printed before this pass
//   LOG=all                 every channel, no trace
//   LOG=off                 no channels (errors still print)
//   LOG=http,round,wallet   these
//   LOG=all,round.trace     `.trace` turns on a channel's trace level as well
//
// Read once, at load. The rule for a line is the client's: it is a THUNK, and
// the channel is checked before it is called, so a disabled channel builds
// nothing.

// `socket` (step 25): a connection opening, closing, or being refused — the
// CONNECTION's life, which no request line can say. The frames themselves are
// requests and replies, so they go on `http` like every other one (the
// conventions table: "a request or a reply"). Opt-in, like `http`: the owner's
// ruling is that an unset LOG prints exactly what it printed before.
const CHANNELS = ['http', 'round', 'wallet', 'rng', 'boot', 'socket'] as const;
export type ServerChannel = (typeof CHANNELS)[number];

/** Today's terminal, unchanged: the banner and the gate (boot), and the SETTLED line (round). */
const DEFAULT_ON: readonly ServerChannel[] = ['boot', 'round'];

type Line = () => string;

export interface ServerChannelLog {
  (line: Line): void;
  trace(line: Line): void;
  readonly tracing: boolean;
}

const isChannel = (c: string): c is ServerChannel => (CHANNELS as readonly string[]).includes(c);

/** `LOG`, parsed. Unknown names are reported once, not ignored silently. */
function parse(raw: string | undefined): { on: Set<ServerChannel>; trace: Set<ServerChannel>; bad: string[] } {
  const on = new Set<ServerChannel>();
  const trace = new Set<ServerChannel>();
  const bad: string[] = [];
  if (raw === undefined || raw.trim() === '') {
    for (const c of DEFAULT_ON) on.add(c);
    return { on, trace, bad };
  }
  for (const word of raw.split(',').map((w) => w.trim()).filter((w) => w !== '')) {
    if (word === 'off') continue;
    if (word === 'all') { for (const c of CHANNELS) on.add(c); continue; }
    const [name, level] = word.split('.');
    if (!isChannel(name) || (level !== undefined && level !== 'trace')) { bad.push(word); continue; }
    if (level === 'trace') trace.add(name); else on.add(name);
  }
  return { on, trace, bad };
}

const SETTINGS = parse(process.env.LOG);

/** The setting, as one line, for each service's boot banner. */
export const LOG_SUMMARY =
  `log channels: ${[...SETTINGS.on].join(', ') || 'none'}` +
  (SETTINGS.trace.size > 0 ? ` · trace: ${[...SETTINGS.trace].join(', ')}` : '') +
  (process.env.LOG === undefined ? ' (LOG unset; LOG=all for every channel, LOG=off for none)' : ` (LOG=${process.env.LOG})`) +
  (SETTINGS.bad.length > 0 ? ` · IGNORED, not channels: ${SETTINGS.bad.join(', ')} (channels: ${CHANNELS.join(', ')})` : '');

/** The first 8 characters of a round id: what lines a terminal line up with a Chrome line. */
export function rid(id: string | null | undefined): string {
  return id === null || id === undefined ? '--------' : id.slice(0, 8);
}

export function createLogger(service: string) {
  const prefix = `[${service}]`;
  /** An instrument must not be able to crash what it watches: a line that throws is reported and dropped. */
  const write = (tag: string, line: Line): void => {
    let text: string;
    try {
      text = line();
    } catch (error) {
      console.error(`${prefix} [log] a ${tag} line threw while it was being built, and was dropped:`, error);
      return;
    }
    console.log(`${prefix} ${tag.padEnd(6)} ${text}`);
  };
  const channel = (ch: ServerChannel): ServerChannelLog => {
    const fn = (line: Line): void => {
      if (!SETTINGS.on.has(ch)) return; // THE CHECK COMES FIRST
      write(ch, line);
    };
    return Object.defineProperties(fn, {
      trace: {
        value: (line: Line): void => {
          if (!SETTINGS.trace.has(ch)) return;
          write(`${ch}.trace`, line);
        },
      },
      tracing: { get: (): boolean => SETTINGS.trace.has(ch) },
    }) as ServerChannelLog;
  };
  return {
    http: channel('http'), round: channel('round'), wallet: channel('wallet'), rng: channel('rng'), boot: channel('boot'),
    socket: channel('socket'),
    /** Always printed, text unchanged — a fault report, not a channel. Callers keep their own prefix. */
    error: (...args: unknown[]): void => { console.error(...args); },
    warn: (...args: unknown[]): void => { console.warn(...args); },
  };
}
