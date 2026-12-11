// client/src/main.ts — the browser entry point, and the only module index.html
// names. Everything the client does is reachable from here.
//
// Today: loads the asset manifest and the fonts, SCALES THE STAGE TO FIT THE
// WINDOW, builds the shared top bar, opens THE session, and hands the page to
// the router — which reads the URL and mounts either the lobby or the game
// shell. Later: unchanged in shape.
//
// STEP 12'S PREDICTION, AND WHAT ACTUALLY HAPPENED. This header used to say
// "step 12 fetches a slot config; nothing about the wiring below changes for
// it". The first half held and the second did not, and the reason is worth
// keeping because it is the same reason the session lives here at all: the
// config is PER-PLAYER, so the fetch needs the session id, and the session is a
// page-load fact that this file owns. Two lines changed. `openSession()` is now
// CALLED where it used to be called AND AWAITED — the call moved above
// `router.start()`, the await did not — and the resulting promise is handed to
// the game screen so it can start its own fetch the moment the session lands.
// The alternative, a module-level "current session" that the game screen looked
// up, would have been a lookup that finds nothing on a hard refresh onto a game
// URL and reports a MISSING session when the truth is "not yet".
//
// STEP 08's PREDICTION, AND WHAT ACTUALLY HAPPENED. This header used to say
// "step 08's `TopBarPixiView` is a second view built by the same controller, a
// few lines down". The second half held and the first half did not, and the
// reason is the whole shape of the step: the Pixi view IS built by the same
// controller's state, but it is not built HERE. It imports Pixi, so building it
// in this file would put the renderer in the lobby's bundle — the one thing
// this file's rule below forbids. It is built inside `game/GameScene.ts`, on the
// far side of the dynamic import, and this file's only change is that the route
// table hands `GameScreen` the controller.
//
// Step 06 predicted "step 07 changes nothing here". It changes two lines: one
// import and one call, both for the stage fit. The prediction was nearly right
// and the reason it was not is worth keeping — the stage belongs to the PAGE,
// not to a screen, so the one place it can be installed is the one file that
// runs once per page load. That is the same argument `openSession()` is in this
// file for — and as of step 12 it is called above the route table rather than
// at the bottom, for a reason that does not touch the ordering: see below.
//
// It sits outside core/ because it is the app's wiring, not kernel. The kernel
// is the parts a screen uses; THIS IS THE FILE THAT DECIDES WHICH SCREEN — and
// as of step 05 that sentence is literal rather than aspirational: `resolve`
// below is the whole route table, and it is the only place in the client that
// knows both what a path is and what a screen is.
//
// WHAT THIS FILE MUST NOT IMPORT, AND HOW THE RULE CHANGED AT STEP 06.
//
// Steps 03 to 05 could state it as a property of the WHOLE BUNDLE: "the built
// bundle contains no Pixi chunks at all", one chunk, zero occurrences of
// `pixi`, measurable with `ls`. That sentence cannot survive a step whose job
// is to render with Pixi, and it was not preserved by accident — it was
// replaced, deliberately, with the promise it was always standing in for
// (§6.1): A VISITOR WHO NEVER OPENS A GAME DOWNLOADS NO GAME ENGINE.
//
// So the rule is now about an EDGE rather than about a total. Nothing
// STATICALLY reachable from this file may reach the renderer. The renderer is
// reached by exactly one DYNAMIC `import()`, in `game/GameScreen.ts`, and that
// is what gives it its own chunk. `GameScreen` itself is statically imported
// below and is plain DOM on purpose — if it ever imports `GameScene` at the top
// of the file instead of inside `#boot`, the two chunks merge back into one and
// the lobby is downloading Pixi again with every test still green.
//
// THE IMPORT GRAPH IS THE BUNDLE, and step 03 measured twice that no lint rule
// catches this: adding a value import of `core/app.ts` leaves `pnpm lint` and
// `pnpm -r build` both at exit 0 while the bundle goes from one chunk to five.
// The measurement is the guard. Step 06's doc records both sides of it — which
// chunk holds Pixi, and the network panel showing `/` not fetching it.
import { loadGameArt, loadShellAssets } from './core/assets';
import { idsWithPrefix, listFor, preloader } from './core/preload';
import { runLobbyCover } from './core/coverSequence';
import { createLoadingCover } from './ui/LoadingCover';
import type { LoadingCover } from './ui/LoadingCover';
import { assertLayoutAnchors } from './core/layoutAudit';
import { currentFit, installStageFit } from './core/stageFit';
import { installFonts, paintUrlsIn } from './ui/domAssets';
import { openSession, reopenSession, sessionOpenCount, sessionReopenCount } from './core/session';
import { forgetPlayerId, readPlayerId } from './core/playerId';
import { LobbyScreen } from './lobby/LobbyScreen';
import { GameScreen } from './game/GameScreen';
import type { LobbySource } from './core/LobbySource';
import type { SpinSource } from './core/SpinSource';
import { HttpLobbySource } from './core/net/HttpLobbySource';
import { HttpSpinSource, spinSourceStats } from './core/net/HttpSpinSource';
import { platformSocketUrl, Socket } from './core/net/Socket';
import type { SocketStats } from './core/net/Socket';
import { SocketLobbySource } from './core/net/SocketLobbySource';
import { SocketSpinSource, socketSpinSourceStats } from './core/net/SocketSpinSource';
import type { SessionOpenResponse } from '@rfs/contracts';
import { CLOSE_ACCOUNT_DELETED } from '@rfs/contracts';
import { onAccountDeleted, reportAccountDeleted, accountDeletedReports } from './core/net/accountDeleted';
import { createAccountDeletedNotice } from './ui/AccountDeletedNotice';
import { createLevelUpPopup } from './ui/LevelUpPopup';
import type { LevelUpPopup } from './ui/LevelUpPopup';
import { watchCovers } from './ui/cover';
import type { AccountDeletedNotice } from './ui/AccountDeletedNotice';
import { alwaysReady, createConnection, detachedConnectionMachine } from './core/net/connection';
import type { ConnectionGate } from './core/net/connection';
import { CONN_EVENTS, CONN_STATES, CONN_TRANSITION_COUNT, connectionTransitions } from './core/net/connectionTransitions';
import { createConnectionOverlay } from './ui/ConnectionOverlay';
import { createOutOfCoinsPopup } from './ui/OutOfCoinsPopup';
import type { OutOfCoinsPopup } from './ui/OutOfCoinsPopup';
import { createProfilePanel } from './ui/ProfilePanel';
import { createSettingsPopup } from './ui/SettingsPopup';
import type { SettingsPopup } from './ui/SettingsPopup';
import { createSettings } from './core/settings';
import { createPaytablePopup } from './ui/PaytablePopup';
import type { PaytablePopup } from './ui/PaytablePopup';
import type { ProfilePanel } from './ui/ProfilePanel';
import { createDeleteAccountPopup } from './ui/DeleteAccountPopup';
import type { DeleteAccountPopup } from './ui/DeleteAccountPopup';
import type { KitButton } from './ui/Button';
import type { ConnectionOverlay, ResumeNotice } from './ui/ConnectionOverlay';
import { gameIdFromPath, LOBBY_PATH, Router } from './router/Router';
import type { ResolveScreen } from './router/Router';
import { TopBarModel } from './ui/topbar/TopBarModel';
import { TopBarController } from './ui/topbar/TopBarController';
import { TopBarDomView } from './ui/topbar/TopBarDomView';
import { log } from './core/log';

const mount = document.getElementById('stage-root');

// A missing mount point means index.html and this file disagree, which is a
// programmer error, not a runtime condition to recover from. Throwing gives a
// one-line stack trace pointing at the cause; the alternative is a silently
// blank page.
if (mount === null) {
  throw new Error('main.ts: no #stage-root element — index.html and main.ts disagree.');
}
/** STEP 72: the stage, narrowed, for the functions at the bottom of this file (they run after it is set). */
const stageRoot: HTMLElement = mount;

// Top-level await, not a floating promise. Vite targets browsers with native
// module-level await, so there is no reason to wrap this in an
// immediately-invoked async function. If any of these reject, the failure
// surfaces as an unhandled module error instead of being swallowed.
const assets = await loadShellAssets();

// Fonts before the first paint: the bar's numbers and labels are Poppins, and
// painting them in a fallback first would reflow the moment the real font
// lands. Awaiting here costs two small woff2 files.
await installFonts(assets);

// Before anything is positioned: re-do core/layout.ts's one written coordinate
// against the real manifest. Not dev-only, and it throws — a stale anchor means
// the page lays out wrongly, which is a defect rather than a pipeline lag, and
// the manifest lives in public/ so it can change without this bundle changing.
assertLayoutAnchors(assets);

// ---------------------------------------------------------------------------
// THE STAGE, SCALED TO FIT (§6.0). One transform, on the one element that is
// the parent of the top bar, the lobby's DOM and the game's canvas — so all
// three are scaled by the same number because there is only one number.
//
// INSTALLED ONCE PER PAGE LOAD, BEFORE THE FIRST SCREEN, and never by a screen.
// Before, so the page is never painted at the wrong size even for a frame;
// once, because the stage outlives every screen exactly the way the top bar
// does. A screen that fitted its own stage would be a second derivation of one
// number, and two derivations of one number is how they come to disagree.
//
// This is also why it is not torn down anywhere: the listener it adds belongs to
// the page and is created exactly once, so it is not the kind of listener step
// 06 was graded on. Ten laps of lobby -> game -> lobby add none.
installStageFit(mount);

// STEP 50: DEV ONLY — the standing rule's runtime half. Any element that covers
// the stage at a popup layer without the shared dark cover is reported the
// moment it appears (`ui/cover.ts`; the lint half is `pnpm covers`).
if (import.meta.env.DEV) watchCovers(mount);

// ---------------------------------------------------------------------------
// STEP 68 — THE OPENING COVER (the owner's L1–L4, 2026-12-10).
//
// FIRST THE FONTS (above) AND THE BAR'S TWO PIECES: the cover is drawn from
// them, so they are loaded and decoded before it is shown. They live in kit 3's
// sheet (the owner's ruling), so this is that one sheet. A failure here is not
// fatal: the same files are in the lobby's list below, so the cover's own retry
// (L7) asks for them again.
//
// THEN THE COVER: opaque, ROYAL FORTUNE SLOTS in the display face (live), the
// bar at the bottom. It is shown when the site opens ON THE LOBBY; a page opened
// on a game's address gets that game's cover instead (step 69). Beneath it the
// page is built as before — the top bar, the popups, the lobby — and every
// picture an element names is painted only once decoded (`ui/domAssets.ts`), so
// nothing beneath can be half-drawn when the cover lifts. `openTheLobby` at the
// bottom of this file follows the lobby's load and lifts it.
//
// STEP 72: THE SAME COVER IS THE WAY BACK. Returning to the lobby from a game
// (HOME, or the browser's back) shows it again over the game, tears the game
// down beneath it and lifts it when the lobby is complete (the owner's ruling,
// 2026-12-11). So it is now made on every page load — on a game's address too,
// where it stays hidden until the first return — and keeps its name.
const COVER_ART = listFor(assets, ['ui.loading.track', 'ui.loading.fill']);
await preloader.load(COVER_ART).done.catch(() => {});
const lobbyCover: LoadingCover = createLoadingCover(mount, assets, { name: 'opening-cover', title: 'ROYAL FORTUNE SLOTS' });
const opensOnLobby = gameIdFromPath(window.location.pathname) === null;
if (opensOnLobby) lobbyCover.show();
/** True from a lobby cover's `show` to its reveal (step 72: one at a time). */
let lobbyCoverRunning = false;

// ---------------------------------------------------------------------------
// The top bar. It is built BEFORE the router and outlives every screen, because
// it is the one thing on the page that does not belong to a screen (§6.3): one
// model, one controller, two views, identical across the lobby and the game.
// A bar that were torn down and rebuilt per route would be two bars wearing the
// same name, which is the exact thing §6.0 exists to prevent.
const model = new TopBarModel();

// ---------------------------------------------------------------------------
// THE ROUTE TABLE. Two lines, and both of them are here rather than in
// router/Router.ts on purpose: the router's job is deciding *when* a screen is
// swapped, and this file's job is deciding *which*. Step 06 edits one line.
//
// `navigate` arrives from the router and is passed straight through to the
// screen, so a screen depends on one function signature and never on the Router
// class. That is what keeps the import graph acyclic: main → router → screen,
// with no edge back.
// ---------------------------------------------------------------------------
// THE SESSION, STARTED BEFORE THE ROUTE TABLE AND AWAITED AFTER IT.
//
// `openSession()` is CALLED here and not awaited: calling it starts one fetch
// and returns a promise, which is not the same act as waiting for it. Nothing
// below blocks on it; the page is built and the first screen mounted while it
// is still in flight, which is the ordering step 04 chose and this step keeps.
//
// WHY IT MOVED UP FROM THE BOTTOM OF THE FILE. The route table below hands this
// promise to `GameScreen`, and a `const` cannot be referenced by a closure that
// RUNS before it is initialised — `resolve` is called by `router.start()`, so
// the promise has to exist by then. Two consequences, both good: the session
// request now starts a few milliseconds earlier, and a hard refresh straight
// onto `/synth-run` has a session to wait for instead of no session at all.
//
// IT IS STILL THE ONLY CALL TO openSession() IN THE CLIENT, still at module
// scope, so it still runs exactly once per page load however many times the
// player crosses between the lobby and a game. `core/session.ts` counts the
// calls and says so loudly if there is ever a second.
//
// ─────────────────────────────────────────────────────────────────────────────
// STEP 25 — THE TRANSPORT, CHOSEN ON ONE LINE, AND BOTH STAY MOUNTED.
// ─────────────────────────────────────────────────────────────────────────────
//
// `?transport=socket` (the default) or `?transport=http`, read ONCE, here, at
// page load. A query parameter rather than an environment variable because the
// two transports are compared SIDE BY SIDE: two tabs, one platform, no rebuild
// and no dev-server restart (a `VITE_` variable is baked in at build time). It
// is read before the router ever runs, so debt 2 (the router drops the query
// string on navigation) cannot change the transport mid-page — though a reload
// after a navigation falls back to the default. An unknown value is an error,
// said once, and the default is used.
//
// The default is the socket: row 25 says `SocketSpinSource` REPLACES
// `HttpSpinSource` (owner's ruling). The HTTP sources are not deleted — §7.1
// values HTTP because "every spin is reproducible with one `curl` line", and the
// HTTP column is what makes "nothing above the seam changed" measurable.
//
// **THE SITE-WIDE SOCKET OPENS HERE**, at page load, beside the session — not
// when a game is entered. The session's own frame travels on it, so it must
// exist first. §7.1 says "opened when the player reaches the lobby"; a deep link
// to `/synth-run` reaches the game without the lobby and still opens it here,
// because the socket is the SITE's, not a screen's. It outlives every
// navigation, and nothing ever reopens it (step 27).
const transport = chooseTransport(new URLSearchParams(window.location.search).get('transport'));
const socket = transport === 'socket' ? new Socket(platformSocketUrl()) : null;
// THE LOBBY'S SEAM (step 25, debt 17): one file per seam, two seams.
const lobbySource: LobbySource = socket === null ? new HttpLobbySource() : new SocketLobbySource(socket);
// THE PAGE LOAD's SESSION — still opened exactly once (`core/session.ts`). Held
// in a `let` since step 26, because RECONNECT replaces it: the socket source
// awaits WHICHEVER session is current, through the getter below.
let currentSession: Promise<SessionOpenResponse> = openSession(lobbySource);
const session = currentSession;

// ─────────────────────────────────────────────────────────────────────────────
// STEP 26 — THE CONNECTION MACHINE AND ITS OVERLAY, FOR THE SOCKET COLUMN ONLY.
// ─────────────────────────────────────────────────────────────────────────────
//
// §10's fourth machine (core/net/connection.ts). It opens the page load's
// session above as its CONNECTING work, and on RECONNECT opens a NEW one
// (`reopenSession`) on a new connection. Over HTTP there is no connection to
// lose: `alwaysReady()` is a gate that is always READY and sends nothing.
//
// WHEN A RECONNECT's SESSION IS BOUND, three things, in this order:
//   1. write the new session's balance — the server's, the authority (§7.5).
//      STEP 29: the PLAYER's, so the same wallet the dropped session spent;
//   2. tell the player the connection is back, with that balance (step 26's
//      ruling 1 showed "LAST SEEN x · NOW y" because the balance had been
//      RESET; step 29 removed the reset, and the owner's Q8 the pair), and
//      remount the current screen — §7.3's "fresh session, idle screen", and
//      the teardown that cancels everything the released session left in
//      flight.
//   STEP 27 — UNLESS THE SCREEN HOLDS AN UNRESOLVED ROUND. A game screen still
//      RECOVERING (the drop lost the reply) is KEPT: its recovery waited out the
//      drop and is, by the time this runs, asking once on the new connection.
//      A remount would cancel exactly the resume this step builds. When the
//      answer comes the screen replaces this notice with what the round was
//      (`ResumeNotice`), and the round plays after the player taps past it.
const connection: ConnectionGate =
  socket === null
    ? alwaysReady()
    : createConnection({
        socket,
        openSession: (kind) => (kind === 'first' ? currentSession : (currentSession = reopenSession(lobbySource))),
        sessionOpened: (opened, kind) => {
          if (kind === 'first') return; // the page load's is written at the bottom of this file, as always
          // STEP 29: the PLAYER's balance — the same wallet as before the drop,
          // plus whatever settled during it. One number, the server's; step
          // 26's "LAST SEEN x · NOW y" pair described a reset that is gone.
          model.balance = opened.balance;
          // STEP 30: the player's level and XP, the server's, beside the balance.
          model.progress = opened.progress;
          // STEP 31: the player's name, the server's — the same player, so the same name.
          // STEP 47: and their public number, for the USER ID field.
          profile.setPlayer(opened.name, opened.playerNumber);
          // STEP 53: and their avatar, the server's (null: the default picture).
          model.avatar = opened.avatar;
          window.topBar.sessionId = opened.sessionId;
          // STEP 62 (debt 122): an AUTOMATIC reconnect (after a 4003 or 1006) says
          // nothing and remounts nothing — no notice, no tap — and the screen
          // carries on where it was, with the server's balance written above. A
          // round that was in flight is the screen's own recovery's (step 27).
          if (kind === 'automatic') {
            if (import.meta.env.DEV) log.conn(() => `RECONNECTED by itself · session ${opened.sessionId.slice(0, 8)} · balance ${String(opened.balance)} (the server's) · the screen is kept as it was`);
            return;
          }
          overlay?.showNewSession(opened.balance);
          if (router.screen()?.holdsUnresolvedRound?.() === true) {
            if (import.meta.env.DEV) log.conn(() => 'RECONNECT: the screen holds an unresolved round — KEPT, not remounted; its recovery asks on this connection');
            return;
          }
          router.remount();
        },
      });

// THE SEAM, CONSTRUCTED ONCE FOR THE PAGE — §7.1, step 15.
//
// **THIS WAS THE ONE LINE STEP 25 CHANGES, AND IT DID.** The socket source is
// constructed here instead (on the transport chosen above), and nothing above
// the seam moved, because everything above the
// seam is typed against `SpinSource` and this is the only file that names an
// implementation. That is the claim §7.1 makes and this line is where it is
// either true or false.
//
// It is built HERE rather than inside `GameScreen` for the same reason the top
// bar is: choosing which implementation the site runs on is a page-load fact,
// and a screen that constructed its own transport would be a screen that had to
// be edited to change transports. It outlives every screen — one source, many
// entries — which is also what lets its `configs` and `spins` counters be a
// page-load total the ten-lap table can read.
//
// It takes the session PROMISE, not a session: a hard refresh onto `/synth-run`
// mounts the game screen before `POST /session/open` has answered, and the
// source awaits it inside each call, which is the earliest legal moment.
const spinSource: SpinSource & DebugForce =
  socket === null ? new HttpSpinSource(session) : new SocketSpinSource(socket, () => currentSession);

// DEV ONLY — §8.7's forced offsets, reachable from the console.
//
// `import.meta.env.DEV` is substituted with `false` in a production build and
// Rollup drops the branch, exactly as the debug outlines are dropped. It is
// installed HERE because this is the one file that holds the CONCRETE source;
// `debugForceOffsets` is deliberately not on `SpinSource`, so nothing above the
// seam can reach it. The SERVER's gate is what actually decides — step 14 put it
// on the slot service and made it refuse loudly — so this only asks.
if (import.meta.env.DEV) {
  (window as unknown as { spinSource: SpinSource & DebugForce }).spinSource = spinSource;
  // STEP 25: WHICH TRANSPORT, AND ITS NUMBERS. `window.slotStats()` reads the
  // HTTP source's counters by name (GameScreen imports them from
  // `HttpSpinSource.ts` — a leak through the seam, recorded as debt), so over
  // the socket its `spins` reads 0. These are the mounted source's real counts,
  // whichever it is, plus the socket's own when there is one.
  window.net = {
    transport,
    sourceStats: () => (socket === null ? spinSourceStats() : socketSpinSourceStats()),
    socket: () => socket?.stats() ?? null,
    // STEP 26: the connection machine, the overlay, and test C's pong switch.
    conn: {
      state: () => connection.state,
      history: () => connection.history(),
      ignoredTotal: () => connection.ignoredTotal(),
      listeners: () => connection.listenerCount(),
      input: (kind: 'tap' | 'hold' | 'bet' | 'enter' | 'continue') => connection.input(kind),
      reconnect: () => connection.reconnect(),
      detached: detachedConnectionMachine,
      table: connectionTransitions,
      states: CONN_STATES,
      events: CONN_EVENTS,
      transitionCount: CONN_TRANSITION_COUNT,
    },
    overlay: () => overlay?.read() ?? null,
    overlayNodes: () => overlay?.nodeCount() ?? 0,
    stopPonging: (stopped: boolean) => socket?.debugStopPonging(stopped),
    sessionReopens: sessionReopenCount,
    // STEP 29: the player id this browser keeps, and the ROC pop-up's state.
    player: readPlayerId,
    outOfCoins: () => outOfCoins.read(),
    // STEP 31: the profile panel's state, and the three layers' node counts.
    profile: () => profile.read(),
    profileNodes: () => profile.nodeCount(),
    // STEP 57: SETTINGS's state (shown, the switch's art, the setting).
    settings: () => settingsPopup.read(),
    // STEP 58: the PAYTABLE's frame.
    paytable: () => paytablePopup.read(),
    // STEP 47: the DELETE ACCOUNT popup's state, and every kit button on screen
    // (so a test can set `disabled` and screenshot the state).
    deleteAccount: () => deleteAccount.read(),
    // STEP 49: the other-tab notice, and how often the fact was heard.
    accountDeleted: () => ({ ...accountDeletedNotice.read(), reports: accountDeletedReports() }),
    // STEP 52: the level-up popup, and what it is waiting to show.
    levelUp: () => levelUp.read(),
    // STEP 68: queue a level-up by hand, so the proof can open it right after the
    // opening cover lifts (it waits for its pictures like every popup).
    queueLevelUp: (up: Parameters<LevelUpPopup['queue']>[0]) => {
      levelUp.queue(up);
    },
    kitButtons: () => ({ ...profile.buttons(), popup: deleteAccount.buttons() }),
  };
}

/**
 * STEP 27: the HTTP column's `ResumeNotice`. No connection to drop, so a round
 * is never `dropped` and this is never asked; if it were, there is no notice to
 * wait for. Declared HERE, above `resolve`, and not with the helpers at the
 * bottom: `router.start()` runs `resolve` before the top-level `await` below
 * lets the rest of the file initialise.
 */
const NO_RESUME_NOTICE: ResumeNotice = {
  announce: () => Promise.resolve(true),
  withdraw: () => {},
};

const resolve: ResolveScreen = (path, navigate) => {
  const gameId = gameIdFromPath(path);
  if (gameId === null) {
    const screen = new LobbyScreen(assets, navigate, lobbySource);
    // TEMPORARY DEBUG HANDLE, assigned where the screen is actually made.
    // `window.lobby.regions()` is how the reserved-region audit is measured
    // rather than eyeballed. It points at the CURRENT lobby; after leaving the
    // lobby it points at a torn-down one whose `regions()` is empty, which is
    // the honest answer rather than a stale list.
    window.lobby = screen;
    return screen;
  }
  // THE LINE STEP 05 PREDICTED, REPLACED. `PlaceholderGameScreen` was deleted
  // this step; `GameScreen` implements the same two methods of
  // `router/Screen.ts`, and nothing else in this file changed to accommodate
  // it — which was the whole test of whether that seam was in the right place.
  //
  // IT IS NOT HANDED `navigate`, AND THE PLACEHOLDER WAS. The placeholder drew
  // its own "Back to the lobby" button because it had nothing else; the real
  // shell's way back is the top bar's `home`, which is live on a game route and
  // already wired. A screen that takes a dependency it does not use is a
  // dependency somebody later assumes is meaningful, so it is dropped rather
  // than passed and ignored. It IS handed the shell assets, because the bottom
  // bar and the win box are shell art shared by every game; its own game's pack
  // it fetches itself, by the id, on mount.
  // THE CONTROLLER, HANDED TO THE GAME SCREEN. It is narrowed to
  // `TopBarViewHost` by the parameter's type — two methods and the four intents
  // — so the screen can attach a view and report a press and can reach nothing
  // else. The Pixi view itself is built two files further in, inside the
  // renderer chunk, because naming it here would undo the split above.
  //
  // `controller` IS DECLARED BELOW THIS FUNCTION AND THAT IS SAFE, not an
  // accident. `resolve` is not CALLED until `router.start()` at the bottom of
  // the file, by which time the `const` is initialised. The cycle is real —
  // resolve needs the controller, the controller needs the router, the router
  // needs resolve — and exactly one of the three edges has to be deferred; this
  // is the second, beside `onHome`. Moving the controller above the router would
  // simply move the deferral onto `onHome` and change nothing.
  //
  // STEP 12 ADDED TWO ARGUMENTS AND THE SECOND IS THE INTERESTING ONE. The
  // session promise is what lets the screen ask for a per-player config. The
  // callback is where a server's balance goes: the screen holds
  // `TopBarViewHost` and deliberately cannot reach `TopBarModel`, so rather
  // than widening that narrowing, the one assignment is passed in from the file
  // that owns the model. §7.5 — the number on screen before a server message
  // arrives is a prediction, and every server message overwrites it. This is
  // the SECOND such message in the project; the first is at the bottom of this
  // file, and they write the same field on purpose.
  return new GameScreen(
    gameId,
    assets,
    controller,
    // THE AUTHORITY. Every server balance the screen receives goes here.
    (coins) => {
      model.balance = coins;
    },
    // The seam, handed in. `GameScreen` is typed against `SpinSource` and
    // cannot name a URL — see `core/SpinSource.ts`.
    spinSource,
    // THE PREDICTION (step 22, §7.5). The press's optimistic debit, handed out
    // for the reason the authority above is: the screen cannot reach the model.
    // Two callbacks rather than one taking a flag, so that "this number is a
    // guess" and "this number is the server's" are two different lines of code
    // with two different names, and the one that computes money — `predictDebit`
    // subtracts — is visibly not the one every server message goes through.
    (bet) => {
      model.predictDebit(bet);
    },
    // STEP 26: "may a player act now?" — §10.3's third input and every
    // gesture's admission. The socket column's connection machine, or the HTTP
    // column's always-READY gate.
    connection,
    // STEP 27: where a resumed round says what it was before it plays — the
    // overlay (declared below; `resolve` runs after it exists, as `controller`
    // does). Over HTTP there is no overlay and nothing to wait for.
    overlay ?? NO_RESUME_NOTICE,
    // STEP 29: the last SERVER balance (the model's authority, never its
    // prediction), for the out-of-coins check at the press — and the pop-up
    // that check raises (declared below, like the overlay).
    () => model.balance,
    outOfCoins,
    // STEP 30: §9.7's three numbers from every result, into the model exactly
    // as the balance goes — and the level the stepper reads to PREDICT the bet
    // gate (the platform enforces it).
    (progress) => {
      model.progress = progress;
    },
    () => model.level,
    // STEP 31: whether a modal may open over the game now — one of the two
    // facts the profile ring's enablement is derived from (the model's getter).
    (allowed) => {
      model.screenAllowsProfile = allowed;
    },
    // STEP 52 (debt 92): a round's level-up, to the popup that waits for its moment.
    (up) => {
      levelUp.queue(up);
    },
    // STEP 58: the game bar's `i` → the PAYTABLE's frame (declared below, like the overlay).
    // STEP 66: with what it shows — the config, the game's pack, the bet now.
    (content) => {
      paytablePopup.open(content);
    },
  );
};

// The router is CONSTRUCTED here but not started: constructing it only attaches
// the popstate listener, so everything else can be wired against a router that
// exists before the first screen is mounted.
const router = new Router(mount, resolve, (path) => {
  // STEP 72: the browser's BACK from a game lands here with the lobby already
  // mounted (the router tears down and mounts in one go, in this same task, so
  // no frame has been painted yet): the lobby's cover goes up over it now. HOME
  // does the same thing the other way round — cover first, then the navigation
  // (`returnToLobby` below) — and is already covered when it reaches this line.
  const returning = model.route === 'game' && gameIdFromPath(path) === null;
  // THE TOP BAR'S ROUTE, WIRED FOR REAL. Step 02 built `homeEnabled` as a
  // getter derived from this field precisely so that this one assignment is the
  // whole of it — there is no `homeEnabled` to set and therefore no way for the
  // button's state and the actual URL to disagree. This is the only line in the
  // client that writes `model.route`.
  model.route = gameIdFromPath(path) === null ? 'lobby' : 'game';
  // STEP 31: a navigation closes the profile panel — a modal left open over a
  // screen the player did not open it on would be a surprise. (Declared below,
  // like the overlay; this runs only on navigations, after it exists.)
  profile.close();
  // STEP 47: and its DELETE ACCOUNT confirmation — never its "deleted" screen,
  // which only START A NEW GAME may leave (`DeleteAccountPopup.close`).
  deleteAccount.close();
  // STEP 26: ENTERING A SLOT IS GENUINE PLAYER INPUT (§7.2 names it). Here,
  // where every route change lands, rather than in the screen's `mount`.
  if (gameIdFromPath(path) !== null) connection.input('enter');
  if (returning && !lobbyCoverRunning) returnToLobby(() => {});
});

// STEP 26: §7.3's BLOCKING OVERLAY, site-wide, built once, above both screens.
// Socket column only — over HTTP nothing can raise it.
const overlay: ConnectionOverlay | null = socket === null ? null : createConnectionOverlay(mount, assets, connection);

// STEP 29: THE OUT-OF-COINS ("ROC") POP-UP — the owner's ruling on what a
// player sees when their bet is more than their balance, now that a new
// session no longer refills the bankroll. Built once, both columns, under the
// connection overlay. BACK TO LOBBY is the router's, so the game screen still
// cannot name a route (it is not handed `navigate`, step 06's decision).
// STEP 52: on the kit, with one OK (no BACK TO LOBBY box: the home button is the way back).
const outOfCoins: OutOfCoinsPopup = createOutOfCoinsPopup(mount, assets);

// STEP 52 (debt 92): LEVEL UP — shown at the next moment a popup may open, which
// is the profile ring's own fact (`model.profileEnabled`: the connection READY,
// the screen at rest, autoplay off), re-read on every change of the bar's model.
const levelUp: LevelUpPopup = createLevelUpPopup(mount, assets);
model.subscribe(() => {
  levelUp.release(model.profileEnabled);
});
levelUp.release(model.profileEnabled);

// STEP 31: THE PROFILE PANEL — the owner's pop-up with the level, a name and the
// avatar, and room left for more. Built once, page lifetime, both columns, under
// the other two layers. The rename goes through the LOBBY seam, so this file
// stays the only one that knows which transport is mounted.
// STEP 47: DELETE ACCOUNT's popup, above the profile panel (`Panel.ts`'s LAYER).
// START A NEW GAME FORGETS the old key and RELOADS into the lobby: the new page
// load opens its one session with no key, so the platform answers with a NEW
// guest (a new number, level 1, the starting bankroll). It forgets the key of
// THIS page's session (the retired one), and only if the browser still holds it.
// A reload rather than a
// new session in place: every model, screen and source on this page was built
// for the retired player, and a fresh page is the one path on which none of it
// can survive — `core/session.ts`'s one-session-per-page rule stays true. The
// query string is kept (the transport, `?debug=layout`).
// STEP 49: one START A NEW GAME for both screens that offer it — this tab's
// deleted screen, and the notice another tab's deletion brings (below).
const startNewGame = (): void => {
  void currentSession.then(
    (opened) => {
      forgetPlayerId(opened.playerId);
      window.location.assign(LOBBY_PATH + window.location.search);
    },
    () => {
      window.location.assign(LOBBY_PATH + window.location.search);
    },
  );
};
const deleteAccount: DeleteAccountPopup = createDeleteAccountPopup(mount, assets, () => lobbySource.deletePlayer(), startNewGame);

// STEP 49 (debts 131, 133): "THIS ACCOUNT WAS DELETED" for a tab that did not
// press YES — heard as the socket's CLOSE_ACCOUNT_DELETED, or a 401 carrying
// `reason: "account_deleted"` on either transport (`core/net/accountDeleted.ts`).
// Not over this tab's OWN deleted screen, which already says it and offers the
// same button.
const accountDeletedNotice: AccountDeletedNotice = createAccountDeletedNotice(mount, assets, startNewGame);
onAccountDeleted(() => {
  if (deleteAccount.mode === 'deleted') return;
  profile.close();
  accountDeletedNotice.show();
});
socket?.onClose((code) => {
  if (code === CLOSE_ACCOUNT_DELETED) reportAccountDeleted(`the socket closed with ${String(CLOSE_ACCOUNT_DELETED)} (CLOSE_ACCOUNT_DELETED)`);
});

const profile: ProfilePanel = createProfilePanel(
  mount,
  assets,
  model,
  (name) => lobbySource.setPlayerName(name),
  // STEP 47: DELETE ACCOUNT opens the popup.
  () => {
    deleteAccount.open();
  },
  // STEP 53: the avatar — saved through the seam, and the player re-read on every open.
  (avatar) => lobbySource.setPlayerAvatar(avatar),
  () => lobbySource.readPlayer(),
);

// STEP 31: the connection half of the profile ring's enablement (§10.3's "plus
// the connection machine"). Over HTTP the gate is always READY and never changes.
model.connectionReady = connection.state === 'READY';
connection.onChange((to) => {
  model.connectionReady = to === 'READY';
});

// The controller is told what "home" MEANS; it is not given the router. The bar
// must not be able to import `router/`, or it stops being liftable into a second
// view — and step 08 lifted it, so that constraint is now paid off rather than
// anticipated. The guard stays where it was: `home()` ignores a press while
// `homeEnabled` is false, so this never runs from the lobby.
//
// THE FACTORY BUILDS THE PAGE'S VIEW, AND ONLY THAT ONE. It has page lifetime
// and outlives every screen, which is step 06's decision unchanged. The game
// screen's view is attached and detached by the screen; the model and this
// controller never learn that a screen exists.
// STEP 57: THE DEVICE's SETTINGS (sound; localStorage) and the popup that shows
// them. One of each for the page, like the profile panel.
const settings = createSettings();
const settingsPopup: SettingsPopup = createSettingsPopup(mount, assets, settings);
// STEP 58: the PAYTABLE's frame, one for the page; the game screen opens it.
const paytablePopup: PaytablePopup = createPaytablePopup(mount, assets);

const controller = new TopBarController(
  model,
  (intents) => new TopBarDomView(mount, assets, intents),
  // STEP 72: HOME, from a game, is a RETURN: the lobby's cover goes up FIRST, and
  // only then is the game torn down (the navigation) beneath it.
  () => {
    returnToLobby(() => {
      router.navigate(LOBBY_PATH);
    });
  },
  // STEP 31: what the profile ring MEANS. The controller refuses it while
  // `profileEnabled` is false, so this runs only when the ring is lit.
  () => {
    profile.open();
  },
  // STEP 57: what ☰ MEANS — SETTINGS, over the lobby or any game.
  () => {
    settingsPopup.open();
  },
);

// TEMPORARY DEBUG HANDLE. `topBar.model.balance = 12_345_678` and
// `topBar.model.xp = 1900` still work; `topBar.model.route` no longer should be
// written by hand, because the router owns it now and the next navigation would
// overwrite whatever you typed. `sessionOpens()` is the step-05 invariant: it
// must read 1 no matter how many times you cross between the lobby and a game.
declare global {
  interface Window {
    topBar: {
      model: TopBarModel;
      controller: TopBarController;
      assetScale: number;
      sessionId?: string;
    };
    lobby: LobbyScreen;
    router: Router;
    sessionOpens: () => number;
    /**
     * TEMPORARY DEBUG HANDLE. What the stage is currently scaled by, and the
     * slack on each axis. `window.stageFit()` is how test A in
     * docs/steps/07-layout-config.md reads the number the top bar, a lobby tile
     * and the reel frame must all independently agree with.
     */
    stageFit: typeof currentFit;
    /**
     * DEV ONLY (step 25). Which transport this page mounted, the mounted spin
     * source's counters, and the socket's own numbers (`null` over HTTP).
     */
    net?: {
      readonly transport: Transport;
      readonly sourceStats: () => { configs: number; spins: number; balanceAsks: number; roundQueries: number };
      readonly socket: () => SocketStats | null;
      readonly conn: Record<string, unknown>;
      readonly overlay: () => ReturnType<ConnectionOverlay['read']> | null;
      readonly overlayNodes: () => number;
      readonly stopPonging: (stopped: boolean) => void;
      readonly sessionReopens: () => number;
      readonly player: () => string | null;
      readonly outOfCoins: () => ReturnType<OutOfCoinsPopup['read']>;
      readonly profile: () => ReturnType<ProfilePanel['read']>;
      readonly profileNodes: () => number;
      readonly settings: () => ReturnType<SettingsPopup['read']>;
      readonly paytable: () => ReturnType<PaytablePopup['read']>;
      readonly deleteAccount: () => ReturnType<DeleteAccountPopup['read']>;
      readonly accountDeleted: () => ReturnType<AccountDeletedNotice['read']> & { readonly reports: number };
      readonly levelUp: () => ReturnType<LevelUpPopup['read']>;
      readonly queueLevelUp: (up: Parameters<LevelUpPopup['queue']>[0]) => void;
      readonly kitButtons: () => { readonly close: KitButton; readonly deleteAccount: KitButton; readonly popup: readonly KitButton[] };
    };
  }
}
window.topBar = { model, controller, assetScale: assets.scale };
window.router = router;
window.sessionOpens = sessionOpenCount;
window.stageFit = currentFit;

// THE FIRST SCREEN, from the URL and from nothing else. A hard refresh on
// /synth-run lands on the game screen: there is no redirect to the lobby
// anywhere, which is what makes the URL shareable. `start()` does not push a
// history entry — the browser already has one for the page it just loaded.
router.start();

// STEP 68: the opening cover follows the LOBBY's load (L4: the lobby only), then
// the rest loads in the background. Not awaited: the session below is the page's,
// not the cover's.
if (opensOnLobby) void openTheLobby(lobbyCover, mount);

// ---------------------------------------------------------------------------
// The server, LAST and deliberately not awaited before the page is built.
//
// Everything above is on screen by now. That ordering is the point: if the
// platform service is down, the shell still renders — background, bar, reserved
// regions — and the failure is one loud console error rather than a blank page.
//
// THE CALL ITSELF IS ABOVE THE ROUTE TABLE as of step 12 (see the comment
// there); what is here is the AWAIT, which is the half the ordering argument was
// ever about. `core/session.ts` counts the calls and says so loudly if there is
// ever a second, because with a router in place the natural-looking mistake —
// opening a session in a screen's mount() — is a fresh wallet on every
// navigation, and the symptom would point at the top bar rather than at the
// cause.
//
// The catalog is NOT fetched here any more. It moved into `LobbyScreen`, which
// is the screen that needs it and the screen whose lifetime it shares. That
// split is the same one `core/session.ts` and `lobby/catalog.ts` (absorbed into
// the lobby's seam at step 25) were placed by at step 04: the site's data is opened once by the site, a screen's data is
// fetched by the screen.
//
// There is no retry and no error screen. Recovery is step 23; inventing a
// smaller version of it here would be the thing that step then has to unpick.
try {
  const opened = await session;
  // §7.5: the number shown before a server message arrives is a PREDICTION, and
  // every server message overwrites it. This is the FIRST message; step 12's
  // slot config is the second and writes this same field through the callback
  // in the route table above. From step 14 `SpinResult` writes it too.
  model.balance = opened.balance;
  // STEP 30: §9.7's three numbers, from the session — a player has one level
  // across every slot, so it arrives here and not with a game's config.
  model.progress = opened.progress;
  // STEP 31: the name the server holds for this player (chosen, or derived from the id).
  // STEP 47: and their public number (debt 130: now drawn, in USER ID).
  profile.setPlayer(opened.name, opened.playerNumber);
  // STEP 53: the avatar the server holds (null: the default) — both bars and the profile draw it.
  model.avatar = opened.avatar;
  window.topBar.sessionId = opened.sessionId;
} catch (error) {
  // THE ONLY HANDLER THIS PROMISE NEEDS, still. The game screen awaits the same
  // promise, so on a hard refresh onto a game URL a session failure is reported
  // twice — once here, and once as the game screen's loud on-screen failure —
  // which is correct: they are two different things that could not happen.
  log.error('[main] could not open a session:', error);
}

// ─────────────────────────────────────────────────────────────────────────────
// STEP 25's TWO SMALL TYPES AND ITS ONE FUNCTION, kept at the bottom so the
// page's wiring above reads top to bottom.
// ─────────────────────────────────────────────────────────────────────────────

type Transport = 'socket' | 'http';

/** §8.7's one-shot forced offsets — on both implementations, on neither interface. */
interface DebugForce {
  debugForceOffsets(offsets: readonly number[] | null): void;
}

/**
 * STEP 68 — THE OPENING COVER's LOAD, then the BACKGROUND's (L4).
 *
 * The lobby's pictures are READ OFF THE LOBBY AS BUILT: every file an element of
 * the page names (`paintUrlsIn`: the top bar and the lobby; never a popup, which
 * loads its own when it opens). What is built at once — the top bar, the lobby's
 * background — starts downloading at once; the featured game's key art is known
 * only when the catalog arrives, so the cover's bar follows the WHOLE list from
 * then. When it is decoded and the cover has been up 0.8 s (L2), the cover lifts
 * in one frame.
 *
 * THEN, IN THE BACKGROUND, nothing waiting on it: the platform's popups (every
 * `profile.`, `ui.` and `modal.` id: the profile, settings, level-up, the
 * paytable's frame, every kit sheet, the burst) and every listed game's splash
 * (`game.splash`, from each game's own manifest, if it has one). A popup opened
 * before its files are in asks for them first (`ui/cover.ts`).
 */
async function openTheLobby(cover: LoadingCover, stage: HTMLElement, leave: () => void = () => {}): Promise<void> {
  // STEP 72: the order is `core/coverSequence.ts`'s, shared by the page's opening
  // and every return from a game, and tested there.
  lobbyCoverRunning = true;
  try {
    await runLobbyCover({
      // At page open the cover went up before the page was built; shown again it
      // would restart L2's clock, so it is shown only if it is not up.
      show: () => {
        if (!cover.read().shown) cover.show();
      },
      leave,
      settled: async () => {
        void preloader.load(paintUrlsIn(stage)).done.catch(() => {});
        const lobby = router.screen();
        return lobby instanceof LobbyScreen ? lobby.settled() : [];
      },
      load: () => cover.until((onProgress) => preloader.load([...COVER_ART, ...paintUrlsIn(stage)], { onProgress }), { hold: false }),
      hold: () => cover.hold(),
      reveal: () => {
        cover.reveal();
        if (import.meta.env.DEV) log.scene(() => `[loading] the lobby is shown · the visit holds ${String(preloader.stats().files)} pictures`);
      },
      background: (games) => {
        const report = (what: string) => (error: unknown) => {
          log.error(`[loading] the background loading of ${what} did not finish; each popup asks again when it opens.`, error);
        };
        void preloader.load(listFor(assets, idsWithPrefix(assets, ['profile.', 'ui.', 'modal.']))).done.catch(report("the platform's popups"));
        for (const game of games) {
          void loadGameArt(game.id).then(
            (art) => {
              if (art.hasFrame('game.splash')) void preloader.load(listFor(art, ['game.splash'])).done.catch(report(`${game.id}'s splash`));
            },
            report(`${game.id}'s manifest`),
          );
        }
      },
    });
  } finally {
    lobbyCoverRunning = false;
  }
}

/**
 * STEP 72 — BACK TO THE LOBBY, BEHIND THE LOBBY'S COVER (the owner's ruling,
 * 2026-12-11): the cover up, then `leave` (HOME's navigation: the game torn down
 * and the lobby built beneath it, steps 70/71's path unchanged), then the lobby's
 * data and pictures, the 0.8 s, the reveal. A second return while one is running
 * just leaves (the cover is already up). The lobby's pictures are the visit's
 * (L8), so the bar fills at once; what the cover waits for is the lobby's DATA —
 * the catalog and the featured game's manifest, fetched again on every return
 * (step 04; the owner kept both, 2026-12-11).
 */
function returnToLobby(leave: () => void): void {
  if (lobbyCoverRunning) {
    leave();
    return;
  }
  void openTheLobby(lobbyCover, stageRoot, leave);
}

/** `?transport=` → which transport this page mounts. Hoisted: called above, declared here. */
function chooseTransport(raw: string | null): Transport {
  if (raw === null || raw === 'socket') return 'socket';
  if (raw === 'http') return 'http';
  log.error(`[main] ?transport=${raw} is not a transport. Use ?transport=socket (the default) or ?transport=http. Mounting the socket.`);
  return 'socket';
}
