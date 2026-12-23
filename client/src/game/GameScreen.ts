// client/src/game/GameScreen.ts — the game screen's LIFECYCLE. Step 06.
//
// Today: implements `router/Screen.ts`, replacing the placeholder step 05 built
// to be deleted here. It puts a host element on the page synchronously, starts
// loading the THREE things a game needs — the renderer, that game's asset pack,
// and (step 12) that game's slot config — and fills itself in when they land.
// Later: unchanged in shape. Step 13 loads the symbol atlas, step 17 builds the
// state machine; every one of those is another thing started in `mount` and
// revoked in `teardown`, and the router never learns about any of them.
//
// STEP 22 ADDED THE BET LEVEL AND THE TWO BALANCE LINES §7.5 IS ABOUT. The
// level is an INDEX into the config's `betLevels`, one per entry, starting at
// `defaultLevel` — it does not persist (no profile until step 29), exactly as
// turbo does not. The press now PREDICTS the debit (`#onPredictedDebit`, the
// guess) before any server is heard from, and every server number still goes
// through `#onServerBalance` (the authority) and replaces it. A failed request
// ASKS the server for the balance (`#askBalance`) and never reverts.
//
// STEP 23 MADE A FAILED SPIN RECOVER. The press arms an 8 s WALL-CLOCK watchdog
// (`timing.spinTimeout`); a failure or a timeout sends `REQUEST_FAILED`, and the
// reels KEEP SPINNING (step 16's `abort()` is reversed). `ERROR` shows the
// message in the win box and sends `RECOVER`; `RECOVERING` asks §7.6's round
// question (`Recovery.ts`), retrying until it is answered, and sends
// `RESULT_FOUND` (the reels land on the round's real offsets) or `NO_ROUND`
// (they snap back and the untouched balance returns). `ERROR` is no longer
// terminal.
//
// STEP 27 CARRIED THAT RECOVERY ACROSS A DROPPED SOCKET. Recovery is handed the
// connection's gate and asks only while it is READY (debt 69). A screen still
// RECOVERING when a RECONNECT's session is bound is KEPT, not remounted
// (`holdsUnresolvedRound`), so its recovery asks once on the new connection and
// finds the round by its `clientRoundId` — in the session the drop released.
// Before the round plays, the player is told what it was (`ResumeNotice`), and
// it plays from its beginning: the reels land on its offsets, Stage A, Stage B.
// STEP 29 REMOVED STEP 27's SPECIAL CASE. A round found after a drop settled
// into the PLAYER's wallet — the same one the RECONNECT's session points at —
// so its two balances are this player's money and it plays like any round:
// the bar snaps to its `balanceAfterBet` and rolls to its `balance` (done-when 2).
//
// STEP 13 ADDED NO LOAD AND NO LIFETIME. The symbols atlas rides along inside
// the asset pack this screen already fetched (`core/assets.ts`'s `loadGamePack`
// now asks for one atlas instead of none), and the reels are owned by
// `GameScene`, which this screen already destroys. What it DID add is the wiring
// between the two halves of §12.3's line: this file holds the model AND the
// scene, so it is the one place that can turn five hand-typed offsets into a
// rectangle of symbol ids and hand them over.
//
// STEP 12 ADDED A THIRD PARALLEL LOAD AND A SECOND THING TO DESTROY. The header
// above used to predict "step 12 fetches the slot config alongside the pack",
// and that is what happened — `Promise.all` grew a third entry rather than a
// second `await`, because the boot already waits on two things and making the
// config wait for one of them would add its latency to a page that is already
// waiting. The screen now owns a `SlotModel` as well as a `GameScene`, and the
// rule step 06 established carries over unchanged: a continuation that CREATED
// something must destroy it, not merely return.
//
// IT IS A SEPARATE FILE FROM `GameScene.ts`, and the split is the same one the
// lobby has: `LobbyScreen` owns time and `LobbyDomView` owns drawing. Here it
// is load-bearing for a second reason as well — THIS FILE MUST NOT IMPORT THE
// RENDERER. main.ts's route table names this class statically, so anything this
// module imports at the top is in the lobby's bundle. The only edge to Pixi in
// the whole client is the dynamic `import('./GameScene')` below, and that is
// what gives the renderer its own chunk (§6.1).
//
// WHY IT IS IN `client/src/game/` AND NOT IN `router/`. Step 05 put
// `PlaceholderGameScreen` under `router/` and said so explicitly: it was the
// router's scaffolding, and a folder named after something that did not exist
// yet would have been inherited whether or not the name was right. The thing
// now exists, so the folder is named after it. ARCHITECTURE's repository tree
// gives the game screen no folder at all — raised for the owner in the step doc
// rather than decided by adding one and saying nothing.
//
// STEP 07 ADDED TWO THINGS AND NEITHER DRAWS ANYTHING. The reel-frame size
// guard runs the moment the game's pack lands (it is the first code that has
// ever held a manifest containing `game.frame`), and the dev-only layout
// outlines are installed over the host — the same dynamic-import shape
// `LobbyScreen` uses, for the same reason.
//
// STEP 08 ADDED ONE CONSTRUCTOR PARAMETER AND NOTHING ELSE. The game screen's
// top bar is a Pixi view, so it is BUILT INSIDE `GameScene` — this file must not
// name `TopBarPixiView`, because this file is statically imported by main.ts and
// anything it names at the top is in the lobby's bundle. What it does instead is
// carry the controller through, narrowed to `TopBarViewHost`: a Pixi-free type,
// two methods plus the four intents, no renderer anywhere near it. The screen
// never sees the view it caused to exist.
//
// EXPLICITLY NOT HERE, all of it somebody else's step: no buttons and no state
// machine (15, 17, 18), no money formatting (21), and NOTHING THAT MOVES — the
// offsets below are typed by a human and the grid changes only when they are
// (14 rolls them, 16 animates the change). Scale-to-fit and the
// letterbox ARE done as of step 07 and are NOT here either: they are one transform on `#stage-root`, installed once
// per page by main.ts, and this screen is simply inside it (§6.0).
import type { NextRound, PlayerProgress, SlotStateResponse, SpinResult } from '@rfs/contracts';
import { NEXT_ROUND_PAID } from '@rfs/contracts';
import { loadGamePack, gamePackUrl } from '../core/assets';
import { idsWithPrefix, listFor, preloader } from '../core/preload';
import { createLoadingCover } from '../ui/LoadingCover';
import type { LoadingCover } from '../ui/LoadingCover';
import type { Assets } from '../core/assets';
import { paytableContent, stage, topBar } from '../core/layout';
import { assertReelFrameSize } from '../core/layoutAudit';
import type { Screen } from '../router/Screen';
import type { TopBarViewHost } from '../ui/topbar/TopBarView';
import type { GameScene } from './GameScene';
import { gameRegions } from './gameRegions';
// STATIC, and it is the one import in this file that needed a decision. Both
// modules are Pixi-free — a type from `@rfs/contracts` and `core/http` between
// them — so they cost the lobby's bundle their own bytes and no library. Making
// them dynamic would have been worse in the way that matters: the config fetch
// has to START with the chunk and the pack, and a fetch you cannot reach until
// a chunk lands is a fetch that waits for that chunk. See `SlotModel.ts`.
import type { SpinSource } from '../core/SpinSource';
import { newClientRoundId } from '../core/SpinSource';
import type { ConnectionGate } from '../core/net/connection';
import type { ConnState } from '../core/net/connectionTransitions';
import type { ResumeFinding, ResumeNotice } from '../ui/ConnectionOverlay';
import type { OutOfCoinsPopup } from '../ui/OutOfCoinsPopup';
import type { PaytableContent } from '../ui/PaytablePopup';
import { spinSourceStats } from '../core/net/HttpSpinSource';
import { fitTextCalls, formatCoins, formatCoinsCalls } from '../core/money';
import { SlotModel, slotModelStats } from './SlotModel';
import type { SlotModelStats } from './SlotModel';
// TYPE ONLY — `REEL_PAD_ROWS` would be a value import and `ReelView.ts` names
// Pixi, so importing it for real here would put the renderer back in the lobby's
// bundle with every test still green. The pad is therefore stated below rather
// than imported, and `ReelView.setGrid` rejects a window of the wrong depth,
// which is what keeps the two in step.
import type { CellReading } from './ReelView';
// TYPE ONLY, for the same bundle reason as `CellReading` above — `ReelSpin.ts`
// names Pixi, and a value import here would put the renderer in the lobby's
// bundle with every test still green. The handle below is assigned from the
// scene, which lives on the other side of the dynamic import.
import type { ReelLanding, ReelSample } from './ReelSpin';
import { latestLandingAfterAnswer } from './ReelSpin';
import { explainLoadFailure } from './loadFailure';
// STATIC, AND PIXI-FREE. `core/fsm/` imports nothing at all — `SpinFsm` imports
// `transitions`, and `transitions` imports nothing — so naming them here costs
// the lobby's bundle about sixty lines and no library. The same reasoning as
// `core/SpinSource.ts` above, and test I measures which chunk they land in.
//
// It is NOT dynamic, and that is the point of the machine being kernel: the
// round's legal moves must be knowable without the renderer. `ui/FsmOverlay.ts`
// IS dynamic, because it is DEV-only and draws.
import { SpinFsm } from '../core/fsm/SpinFsm';
import type { SendResult, SpinListener, SpinTransition } from '../core/fsm/SpinFsm';
import { SPIN_EVENTS, SPIN_STATES, TRANSITION_COUNT, transitions } from '../core/fsm/transitions';
import type { SpinEvent, SpinState } from '../core/fsm/transitions';
import { timing } from '../core/timing';
import { slotEntryArrived } from '../core/coverSequence'; // step 90
import { entryStateAfter, notPlayedNotice } from '../core/slotState'; // step 90
import { createGameSeam, suppliedRules } from './GameSeam'; // steps 93, 97
import type { GameSeam } from './GameSeam';
import { loadGameClient } from './gameClients';
import type { Landing } from '../core/gameClient';
import { createGamePlate } from '../ui/GamePlate';
import type { GamePlate } from '../ui/GamePlate';
import { createGamePopup } from '../ui/GamePopup';
import type { GamePopupView } from '../ui/GamePopup';
// TYPE ONLY for `SpinFace` — `GameScene.ts` names Pixi. The two step-18 modules
// below are VALUE imports and Pixi-free by construction: `Autoplay.ts` imports
// only `SpinFsm`, and `SpinButtonIntents.ts` imports Pixi as TYPES only (a
// `Container` it is handed and never constructs), so neither drags the renderer
// into the lobby's bundle. Test J measures that rather than trusting it.
import type { SpinFace } from './GameScene';
import type { WinOverlay } from './WinOverlay';
import { createWinPresentation } from './WinPresentation';
import type { PresentationPhase, WinPresentation } from './WinPresentation';
import { createAutoplay } from './Autoplay';
import type { Autoplay } from './Autoplay';
import { attachSpinButton, intentFor, SPIN_BUTTON_INTENTS } from './SpinButtonIntents';
// Step 19. Pixi-free and imports only a contracts TYPE — §12.4's dispatch.
import { readWins } from './payloadEvents';
// Step 23. Pixi-free: a contracts TYPE and the kernel's timing, nothing else.
import { recoverRound } from './Recovery';
import type { Recovery, RecoveryAttempt, RecoveryPause } from './Recovery';
import type { WinReading } from './payloadEvents';
import type { Gesture, Intent, SpinButtonRecogniser } from './SpinButtonIntents';
// THE LOGGER (logging pass): `spin` (the round's life), `scene` (enter/leave),
// `input` (gestures). Every line is a thunk — see core/log.ts.
import { log, rid } from '../core/log';

declare global {
  interface Window {
    /** The mounted scene, or null when no game screen is up. See `#boot`. */
    game: GameScene | null;
    /**
     * TEMPORARY DEBUG HANDLE — the mounted slot model, or null.
     *
     * The same family as `window.game`, `window.topBar` and `window.stageFit`,
     * and assigned in the same place for the same reason: where the thing is
     * actually made, so a read after leaving is `null` rather than a stale
     * object answering questions about a screen that is gone. This step draws
     * nothing new, so this handle IS the thing the owner can break on purpose
     * (CLAUDE.md rule 5): `window.slot.config` is the machine, and
     * `window.slotStats()` is the create/destroy accounting that "nothing
     * survives" is measured with.
     */
    slot: SlotModel | null;
    /**
     * STEP 90 · DEBUG HANDLE — the player's state in the mounted game and the next
     * round's money facts, as the server last said (`slot.state` on entry, then
     * each spin result); null when no game screen is up. Synth Run's is always
     * `{ state: null, nextRound: { kind: 'paid' } }`. Read-only: nothing in the
     * kernel acts on it yet (the game's client code will, VR-3).
     */
    slotState: (() => SlotStateResponse | null) | null;
    /** STEP 93 · DEBUG HANDLE — the seam to this game's own client code (ARCHITECTURE §6.7), read only. */
    gameSeam: { read: () => { attached: boolean; held: boolean; nextRound: NextRound; plate: string | null; popup: ReturnType<GamePopupView['read']> | null } } | null;
    /**
     * TEMPORARY DEBUG HANDLE — the reels, or null when no game screen is up.
     *
     * `window.reels.setOffsets([5, 4, 7, 6, 2])` is step 13's whole user
     * interface, and it returns what actually landed on screen, READ BACK OFF
     * THE DISPLAY OBJECTS rather than recomputed — see `ReelView.readCells`.
     * Step 14 rolls the offsets on the server and step 15 gives them a button;
     * both delete this.
     */
    reels: {
      /** Type five stops. Returns the visible 3 × 5 grid, read off the screen. */
      setOffsets: (offsets: readonly number[]) => string[][];
      /** The five stops currently showing. */
      offsets: () => number[];
      /** All thirty-five pool sprites, with what each is really drawing. */
      cells: () => readonly CellReading[];
      /** The visible 3 × 5 grid as `[row][reel]`, for eyeballing. */
      grid: () => string[][];
      /** Turn the five masks off, and the pool's four buffer rows appear. */
      setMasked: (masked: boolean) => void;
    } | null;
    /**
     * The accounting behind "nothing survives". See `SlotModel.ts`.
     *
     * `fetches` is added HERE rather than inside `slotModelStats()` because it
     * is counted in `slotConfig.ts` and the model has no business knowing where
     * its config came from. The two numbers are reported together because the
     * GAP between them is the measurement: fetches minus models is how many
     * entries were abandoned mid-load.
     */
    slotStats: () => SlotModelStats & { readonly configs: number; readonly spins: number; readonly balanceAsks: number; readonly roundQueries: number; readonly formatCoinsCalls: number; readonly fitTextCalls: number };
    /**
     * TEMPORARY DEBUG HANDLE — the bet stepper, or null when no game is up.
     * Step 22.
     *
     * `step(±1)` goes through EXACTLY the function a tap on `−` / `+` goes
     * through, including `enablementFor`'s verdict, so the console cannot move
     * the level when the button could not — a debug affordance that could would
     * be measuring a different program (step 15's rule for `window.spin.press`).
     */
    bet: {
      /** The selected INDEX into the ladder. */
      level: () => number;
      /** The ladder, as the config delivered it. */
      ladder: () => readonly number[];
      /** What the selected level costs, read off the ladder. */
      coins: () => number;
      /** Tap `−` (-1) or `+` (+1). `true` if the level moved. */
      step: (delta: -1 | 1) => boolean;
      /** The bet taken at the last press: the index sent and the coins predicted. */
      pressed: () => { level: number; coins: number } | null;
      /** The last §7.5 ask: what came back, or why it did not. */
      lastAsk: () => { balance: number | null; error: string | null } | null;
      /** What the stepper shows, measured off its display objects. */
      view: () => ReturnType<GameScene['betStepper']>;
    } | null;
    /**
     * TEMPORARY DEBUG HANDLE — the last spin, or null.
     *
     * The button is the step's user interface and this is how its RESULT is
     * read: `window.spin.last()` prints the payload that produced what is on
     * screen, so "the grid matches the payload" can be checked by hand against
     * `window.reels.grid()`. It is also where the nine `lineWin` events for
     * `[25,23,26,19,18]` are read, because nothing draws them until step 19.
     *
     * Step 19 gives the win a rendering and step 17 gives the button a machine;
     * both shrink this.
     */
    spin: {
      /** The last `SpinResult` received, or null if none has been. */
      last: () => SpinResult | null;
      /** The last failure's message, or null. */
      error: () => string | null;
      /** Is a request in flight right now? The one boolean, readable. */
      busy: () => boolean;
      /** Press the button from the console, bypassing the sprite but not the table. */
      press: () => void;
      /**
       * Step 23: the round in flight — its id, the bet taken at the press, how
       * it failed and how recovery answered — or null once it has resolved.
       */
      round: () => RoundInFlight | null;
      /** Step 23: recovery's asks so far, and the timers it still holds. */
      recovery: () => { attempts: readonly RecoveryAttempt[]; pauses: readonly RecoveryPause[]; pendingTimers: number; finished: boolean } | null;
      /** Step 27: is a resume's notice up for this screen, waiting for the tap? */
      announcing: () => boolean;
      /** Step 23: is the 8 s watchdog armed right now? */
      watchdogArmed: () => boolean;
      /** Step 49: the landing safety net (debt 128). */
      landingNetArmed: () => boolean;
      landingNet: (on: boolean) => void;
    } | null;
    /**
     * TEMPORARY DEBUG HANDLE — §10's spin FSM, or null when no game is up.
     * Step 17.
     *
     * **IT IS THE INSTRUMENT THE STEP IS MEASURED WITH.** The headline test
     * walks all seven states against all eleven events — 77 attempts, of which
     * exactly `transitionCount` must be accepted — and it can only do that by
     * forcing the machine into each state and trying everything. `detached()`
     * is what makes that possible without firing a spin per attempt.
     *
     * It is also the ONLY way to reach `RECOVER` and `RECOVERING`'s two rows,
     * because step 17 deliberately fires neither — see `#onEnterState`'s
     * `ERROR` case.
     *
     * Goes away when there is something better; §10.6's overlay is the picture
     * half of it and ships behind `?debug=fsm`.
     */
    fsm: {
      /** Read-only. Assigning to it does nothing — that is the point. */
      readonly state: SpinState;
      /**
       * `'accepted'`, `'ignored'` or `'queued'` (see `SendResult`). Illegal
       * events are ignored. From the console it is never `'queued'`: nothing
       * typed there runs inside a notification.
       */
      send: (event: SpinEvent) => SendResult;
      /** The last ten TRANSITIONS, oldest first. Ignored events are not in it. */
      history: () => readonly SpinTransition[];
      ignoredSinceChange: () => number;
      ignoredTotal: () => number;
      /** How many `onChange` subscribers are attached. Counted, not asserted. */
      listeners: () => number;
      /**
       * TEMPORARY DEBUG, 2026-09-25: subscribe to the REAL machine. It exists
       * for one kind of test — one that must act from INSIDE a notification,
       * which is the only place run-to-completion's queue is ever non-empty
       * (leaving the game mid-notification is how `dispose` is measured).
       * Returns its remover; the caller removes it, and the ten-lap count
       * shows it if they do not.
       */
      subscribe: (listener: SpinListener) => () => void;
      /**
       * §10.3's expression ANDed with §10.1.1's `wantsStop`, for any state and
       * either flag, with no spin running. Two inputs as of step 18.
       */
      enablementFor: (state: SpinState, wantsStop: boolean, betLevel?: number, conn?: ConnState) => Enablement;
      states: readonly SpinState[];
      events: readonly SpinEvent[];
      transitionCount: number;
      table: typeof transitions;
      /** A fresh machine with no game wired to it. For driving by hand. */
      detached: () => SpinFsm;
    } | null;
    /**
     * TEMPORARY DEBUG HANDLE — §10.4's intents, §10.5's turbo flag and the
     * slam. Step 18, and null when no game screen is up.
     *
     * It is the instrument the gesture matrix, the slam arithmetic and the
     * enablement table are measured with: all three are questions about pure
     * functions that a pointer cannot ask cleanly. `gesture()` is the one that
     * is NOT pure — it drives the real tables and the real machine, so a
     * console gesture and a finger do the same thing.
     */
    /**
     * TEMPORARY DEBUG HANDLE — steps 19 and 20's win reading and presentation,
     * or null when no game is up.
     *
     * `present(result)` pushes a FABRICATED payload through exactly the code a
     * real one goes through when the machine enters `PRESENTING` — the strong
     * version of §12.3's test (step 19) and of ruling 1's "no arithmetic on
     * money" (step 20). `state()` reports the stage. Step 19's `frame(n)` is
     * GONE: Stage B now frames every line in turn, and a second writer of the
     * frames would be a debug handle fighting the thing it measures.
     */
    win: {
      /** What was read off the last result: the total and each line's summary. */
      reading: () => { totalWin: number; lines: { line: number; symbol: string; count: number; cells: readonly (readonly [number, number])[] }[] } | null;
      /**
       * Present a payload as the machine's `PRESENTING` entry would. The two
       * balances are optional so step 19's fabricated payload still runs as it
       * was written; without them the balance is left alone.
       */
      present: (
        result: Pick<SpinResult, 'totalWin' | 'events'> &
          Partial<Pick<SpinResult, 'balance' | 'balanceAfterBet'>>,
      ) => void;
      /** Which stage is on screen, the line Stage B is on, and how many frames are lit. */
      state: () => { phase: PresentationPhase; line: number | null; lit: number; inPhaseMs: number; lossIndex: number };
      /** The visible frames, measured off the sprites. */
      frames: () => ReturnType<WinOverlay['visibleFrames']>;
      /** The win box's text and its rendered width. */
      box: () => { text: string; width: number; boxWidth: number };
      /** The pool: sprites and distinct Textures. */
      counts: () => { sprites: number; textures: number };
    } | null;
    controls: {
      /** Drive a real gesture through §10.4's table and the machine. */
      gesture: (gesture: Gesture) => {
        intent: Intent;
        from: SpinState;
        to: SpinState;
        face: SpinFace;
      };
      /** §10.4's table, for any (gesture, state), without driving anything. */
      intentFor: (gesture: Gesture, state: SpinState) => Intent;
      table: typeof SPIN_BUTTON_INTENTS;
      /** §10.3 AND NOT wantsStop, for any (state, wantsStop), plus the ladder's two ends (step 22). */
      enablementFor: (state: SpinState, wantsStop: boolean, betLevel?: number, conn?: ConnState) => Enablement;
      /** Which baked label the pill would show in that state. */
      faceFor: (state: SpinState) => SpinFace;
      turbo: () => boolean;
      setTurbo: (on: boolean) => boolean;
      autoplay: () => boolean;
      wantsStop: () => boolean;
      /** `timing.holdToAutoplay`, so a test does not restate 600. */
      holdMs: number;
      pressing: () => boolean;
      pointerListeners: () => number;
      /**
       * Schedule a slam by the RULING'S LITERAL FORMULA and return the guard's
       * message. Proves the guard still bites. See `ReelSpin.debugSlamByRuling`.
       */
      slamByRuling: () => string | null;
    } | null;
    /**
     * TEMPORARY DEBUG HANDLE — the motion, or null when no game screen is up.
     * Step 16.
     *
     * **IT IS THE MEASURING APPARATUS, AND THAT IS WHY IT IS AS BIG AS IT IS.**
     * Everything step 16 claims is invisible in a screenshot: that the same
     * elapsed time chopped into sixty pieces and into six lands the reels in
     * the same place; that reel 3 lands 1,000 ms after reel 1; that the reel
     * crosses its stop and comes back; that the sprites are already holding the
     * landed symbols while it does. None of that can be checked by looking, and
     * a claim that cannot be checked is a claim this project does not make.
     *
     * `manual` and `step` are the load-bearing pair: they take the clock away
     * from the browser, which is the only way to ask what a given sequence of
     * deltas does. `timeScale` is turbo as a NUMBER — step 18 owns the button,
     * and this step deliberately has none.
     *
     * Goes away with the real debug overlay (§10.6, step 17).
     */
    motion: {
      /** Get, or set, the one multiplier. 1.0 normal, 0.71 turbo (§11.3). */
      timeScale: (next?: number) => number;
      /** The spin clock, the wall clock, and the scale between them. */
      clock: () => { t: number | null; wall: number; timeScale: number };
      /** Take the ticker off Pixi (`true`) or give it back (`false`). */
      manual: (on: boolean) => boolean;
      /** Advance exactly this many ms and render. `manual(true)` first. */
      step: (deltaMs: number) => void;
      /** Where all five reels are, right now. */
      sample: () => readonly ReelSample[];
      /** The last completed spin's five landings, scheduled and observed. */
      landings: () => readonly ReelLanding[];
      /** The profile's constants, including the three that are derived. */
      profile: () => Record<string, number>;
      /** Is a spin in motion? `#t !== null`, spelled out. */
      spinning: () => boolean;
      /** §10.1.1's STOP, straight at the motion. Step 18. */
      requestStop: () => boolean;
      wantsStop: () => boolean;
      /** Step 49, DEV only: make the next landOn throw (debt 128's proof). */
      throwOnNextLanding: (where: 'before' | 'after') => void;
    } | null;
  }
}

// Assigned at module scope, not in `mount`: the STATS outlive every screen (they
// are a page-load total), so a handle that only existed while a game was up
// could not answer the one question that matters — "is anything left after I
// leave?". `window.slot` itself is per-screen and nulled by `teardown`.
window.slotStats = () => ({
  ...slotModelStats(),
  ...spinSourceStats(),
  // Step 20: §9.5's "format on change" as a count. See `core/money.ts`.
  formatCoinsCalls: formatCoinsCalls(),
  // Step 21: how many times `fitText` actually MEASURED. See `core/money.ts`.
  fitTextCalls: fitTextCalls(),
});

// `null` FROM THE START, not `undefined`. The handle's whole job is to answer
// "is there a model right now?", and `undefined` would make "no game has ever
// been entered" and "the handle is spelled wrong" the same reading — which is
// the failure shape step 01 recorded for the SPA fallback and step 06 recorded
// for a missing asset pack. Found by the ten-lap harness, which read it before
// the first entry.
window.slot = null;
window.slotState = null;
window.gameSeam = null;
window.reels = null;
window.spin = null;
window.motion = null;
window.fsm = null;
window.controls = null;
window.win = null;
window.bet = null;
// `window.game` JOINED THEM AT STEP 15, and its absence was a real gap rather
// than a tidiness one. Step 12 recorded the rule when it fixed `slot` and
// `reels` — "`undefined` would make 'no game has ever been entered' and 'the
// handle is spelled wrong' the same reading" — and `game`, which step 06
// introduced and only ever assigned inside `#boot`, was missed. It read
// `undefined` on every page load until a game had been entered, so
// `window.game !== null` answered TRUE with no game on screen. Found by step
// 15's own failure-path test, which asked exactly that question while the
// platform was down and got a stale-looking answer from a handle that had
// simply never been initialised.
window.game = null;

/**
 * THE ROUND IN FLIGHT — from the press until it RESOLVES (`EVALUATING`, or
 * `NO_ROUND`). Step 23.
 *
 * It exists because recovery needs the SAME `clientRoundId` the failed spin
 * carried (§7.6: "every spin carries its own id"), and because the watchdog,
 * the request's continuation and recovery must all agree on WHICH round they
 * are talking about: a late reply to a round the watchdog has already failed
 * must not drive the machine, and it can only know that by identity.
 */
export interface RoundInFlight {
  readonly clientRoundId: string;
  readonly level: number;
  readonly coins: number;
  /** STEP 99: how the server had declared this round, paid or free, when it was pressed. */
  readonly declared: NextRound;
  /** `performance.now()` at the press — the watchdog's and the tests' zero. */
  readonly pressedAt: number;
  /** How it failed, if it did: the reason and the wall-clock ms after the press. */
  failure: { readonly reason: 'timeout' | 'request failed'; readonly afterMs: number } | null;
  /** How recovery answered, if it has. */
  recovered: {
    readonly state: 'SETTLED' | 'UNKNOWN';
    readonly balance: number;
    readonly afterMs: number;
  } | null;
  /**
   * STEP 27: the connection left READY while this round was unresolved. Over
   * the socket that means the session it was pressed in has been released
   * (step 26), so: its answer is announced before it plays, and teardown does
   * not hand out a balance from its payload.
   */
  dropped: boolean;
  /**
   * Aborts the spin's request when the watchdog gives up on it, so the browser
   * cannot re-send it later (owner's ruling, step 23; the platform's fence is
   * the other half).
   */
  readonly abandon: AbortController;
}

/**
 * THE FAILURE MESSAGES, in the win box. Step 23, ruling 4. STEP 99: the words for a
 * round never played are `notPlayedNotice`'s (`core/slotState.ts`): paid or free.
 *
 * §7.6 says `REQUEST_FAILED` "raises the overlay", and neither manifest has
 * overlay art (step 23's report), so the message goes in the fixed-size box
 * that already takes live text and already fits it. Full words, no
 * abbreviation, like every string in the game. Placeholders for copy.
 */
const NOTICE_CHECKING = 'CHECKING YOUR SPIN';

/**
 * STEP 62 (debt 122): the win box while the page reconnects by itself after a
 * redeploy (4003) or an abnormal close (1006). The brief's text is
 * "RECONNECTING…", but the win box is a Poppins BITMAP font whose sheets have no
 * "…" (U+2026; `poppins-bold-64.fnt`), so three full stops stand in. Adding the
 * glyph means a `fonts.py` run, which rebuilds every Poppins sheet.
 */
const RECONNECTING_NOTE = 'RECONNECTING...';

/** STEP 93 (§6.7): a game's running or combined figure in the win box: its label, then the coins in full. */
const totalText = (label: string, coins: number): string => `${label} ${formatCoins(coins)}`;

/**
 * What every control on the bar may do right now. §10.3's two columns, plus —
 * since step 22 — the bet column split into its two buttons at the ladder's two
 * ends. ONE shape, returned by ONE function (`enablementFor` in `#boot`).
 */
export interface Enablement {
  readonly spin: boolean;
  /** §10.3's `bet` column: `IDLE` or `PRESENTING`, and not `wantsStop`. */
  readonly bet: boolean;
  /** `bet`, and not already at level 0. */
  readonly betMinus: boolean;
  /** `bet`, and not already at the top of the ladder. */
  readonly betPlus: boolean;
}

/**
 * The five stops the screen opens on, until something rolls them.
 *
 * TYPED BY A HUMAN, AND THAT IS THE STEP. §13 row 13's done-when is "typing
 * `[5,4,7,6,2]` puts exactly the symbols you can trace by hand in the strips";
 * step 14 is the RNG and step 15 is the button that asks for one, and neither
 * exists. Until then the machine has to show SOMETHING, and a constant is the
 * honest way to do it — an offset picked at random here would be an RNG in the
 * client, which is the one place §8.6 says a number may never be rolled.
 *
 * THESE FIVE IN PARTICULAR because they are the project's canonical spin: §8.2
 * uses them, step 10 hand-traced them off Appendix B, step 11's test D replayed
 * them off real HTTP bytes, and `tools/assetgen/mock.py` composed
 * `docs/reference/mock-game.png` from them months earlier. So the screen this
 * step produces can be held up against the mockup and compared symbol for
 * symbol, which is a cheaper check than any of the ones in the step doc and the
 * first one worth doing.
 *
 * It is NOT in `core/layout.ts`: that file holds positions, and this is neither
 * a position nor a size. It is scaffolding with a deletion date.
 */
const INITIAL_OFFSETS: readonly number[] = [5, 4, 7, 6, 2];

// THE `REEL_PAD_ROWS` CONSTANT THAT SAT HERE IS GONE, AND ITS ABSENCE IS THE
// POINT. Step 13 had to restate §11.4's two buffer rows in this file, because
// this file built the seven-row rectangle and a value import of `ReelView.ts`
// would have pulled Pixi into the lobby's bundle. It came with a note that the
// duplication was "checked at runtime rather than trusted".
//
// Step 16 removed the need for it entirely: this file no longer builds a
// rectangle at all. It hands over `symbolAt`, and `ReelSpin` — which lives on
// the renderer's side of the dynamic import and may import `ReelView` for real
// — asks `ReelView` itself how deep the pool is. The number is now stated once,
// derived from `core/layout.ts`'s row count, and there is nothing left to check
// against it.

export class GameScreen implements Screen {
  readonly #gameId: string;
  readonly #shell: Assets;

  /**
   * The top bar's controller, narrowed to "somewhere to attach a view".
   *
   * HELD AND PASSED ON, NEVER USED HERE. It exists on this class only because
   * `GameScene` needs it and `GameScene` is behind a dynamic import — the same
   * reason `#shell` is held: the thing that needs it cannot be reached until the
   * chunk lands. It is `TopBarViewHost` and not `TopBarController` so that the
   * screen cannot reach the model, the DOM view, or `destroy`.
   */
  readonly #topBar: TopBarViewHost;

  /**
   * The element this screen owns, or null when not mounted.
   *
   * IT IS ALSO THE ASYNC GUARD, which is `LobbyScreen`'s `#view` doing the same
   * job — one field that answers both "am I mounted?" and "is this continuation
   * still allowed to write?". Two fields could disagree; one cannot.
   */
  #host: HTMLDivElement | null = null;

  /** The Pixi side, once it exists. Null while loading, and after a failure. */
  #scene: GameScene | null = null;

  /**
   * STEP 69 — THE SLOT'S COVER (the owner's L6), from `mount` until the game is
   * loaded, built, on the GPU and 0.8 s old; null when not mounted. The same
   * cover on every entry: a re-entry downloads and decodes nothing (L8) but
   * still shows it for 0.8 s (L2).
   */
  #cover: LoadingCover | null = null;

  /**
   * STEP 90 (§19.2, §19.6): the player's state in this game and the next round's
   * money facts, as the server last told them: from `slot.state` on entry, then
   * from each spin result. KEPT, NOT READ: the state is the game's own (A77-1),
   * for its client code later (VR-3, hook H1). Null when not mounted. Synth Run's
   * is always "no state, next round paid".
   */
  #entryState: SlotStateResponse | null = null;

  /**
   * STEP 93 (ARCHITECTURE §6.7): the seam to THIS GAME's own client code, if it has
   * any. With none (Synth Run) it does nothing and every branch that asks it reads
   * "not held, nothing to say". Null when no game is mounted.
   */
  #seam: GameSeam | null = null;
  /** The game's plate and popup: made the first time the game uses them. */
  #gamePlate: GamePlate | null = null;
  #gamePopup: GamePopupView | null = null;
  /** The game's answer for the round being shown; null = as any round. */
  #landing: Landing | null = null;
  /** A round was UNKNOWN: ask `slot.state` again before the game goes on (§19.5). */
  #askStateAgain = false;
  /** Re-apply what may be pressed, after the server's word on the next round changed at rest. */
  #redraw: (() => void) | null = null;

  /**
   * The machine's maths, once it lands. Null while loading, and after a failure.
   *
   * IT IS A FIELD AND NOT A LOCAL because `teardown` must be able to destroy it
   * from outside `#boot`. §6.6's three verbs are "parks it, uses it, destroys it
   * on exit", and only the third one needs the reference to outlive the
   * continuation that made it.
   */
  #slot: SlotModel | null = null;

  /**
   * THE SESSION FIELD WAS REMOVED AT STEP 15, and its absence is the seam
   * working rather than a deletion.
   *
   * Step 12 added it, as a promise, because the config request is per-player
   * and had to name a session — and because a hard refresh mounts this screen
   * before `POST /session/open` has answered. All of that is still true; it is
   * just no longer THIS file's problem. `SpinSource.join(gameId)` takes no
   * session id, because a session is a property of the CONNECTION rather than
   * of the call: `HttpSpinSource` holds the promise and awaits it per request,
   * and at step 25 the socket has already identified itself and there is no id
   * to pass anywhere.
   *
   * So moving one fetch behind the interface REMOVED A CONSTRUCTOR PARAMETER
   * from the screen. That is the seam paying for itself at the step that built
   * it, rather than at step 25 where it was promised.
   */

  /**
   * Where a server's balance goes. §7.5, and one line in `main.ts`.
   *
   * THE SCREEN DOES NOT REACH THE MODEL. It holds `TopBarViewHost` — two
   * methods and four intents, deliberately narrowed so it cannot touch
   * `TopBarModel` — so the balance is handed OUT through a callback instead.
   * That keeps the narrowing intact and keeps the assignment where every other
   * write of a server balance lives, in the file that owns the model.
   */
  readonly #onServerBalance: (coins: number) => void;

  /**
   * Where configs and spins come from — §7.1's seam.
   *
   * TYPED AS THE INTERFACE, never as `HttpSpinSource`. That is the whole test:
   * this file cannot name a URL, a method or a transport, so step 25 swapping
   * the implementation underneath it is invisible here. It is handed in by
   * `main.ts`, which is the one file that chooses which implementation the site
   * runs on — the same posture as the top bar's controller.
   */
  readonly #spins: SpinSource;

  /**
   * THE ROUND'S STATE. §10's spin FSM, one per entry to the game.
   *
   * **IT REPLACED `#spinInFlight`, WHICH IS DELETED AND NOT KEPT AS A SAFETY
   * NET.** Steps 15 and 16 both declared that boolean a stopgap for debt item
   * 12 — two concurrent spins with different `clientRoundId`s racing the wallet
   * — and both wrote that step 17 would subsume it. Keeping it alongside the
   * machine would mean two guards, of which only the first one reached ever
   * runs; the second would be untested from the day it was written, and the
   * one that actually held would be whichever came first in the file. A grep
   * for `spinInFlight` across the repository now finds only this paragraph and
   * steps 15 and 16's own record of having had one; step 17's test B is that
   * grep, and it is pasted in the step doc unedited rather than filtered until
   * it looks clean.
   *
   * **IT IS PER-SCREEN, AND THAT IS THE ESCAPE HATCH FROM `ERROR`.** A fresh
   * machine at `IDLE` is built on entry and dropped on teardown, so leaving the
   * game and coming back is a way out of a state this step deliberately cannot
   * leave on its own — see the `ERROR` case in `#onEnterState`.
   *
   * **WHAT IT STILL DOES NOT COVER, unchanged from step 15's wording.** It is
   * per-screen and per-client: two browser tabs on the same session, or a
   * `curl` beside the page, still race. The real fix is server-side
   * (per-session serialisation, or a check-and-debit in one repository call)
   * and it is still debt item 12. The machine closes the hole the button opens,
   * not the hole underneath it.
   */
  #fsm: SpinFsm | null = null;

  /** `onChange`'s remover, held so teardown can call it exactly once. */
  #unsubscribeFsm: (() => void) | null = null;

  /**
   * STEP 26 — "MAY A PLAYER ACT NOW?" The connection machine's gate (the HTTP
   * column's is always READY). Two uses, both §10's fourth machine reaching this
   * screen: §10.3's third enablement input, and every gesture's admission — a
   * tap, a hold or a bet press is sent to it as `INPUT` FIRST, and does nothing
   * if the machine ignores it (§7.6(a)). Accepted, it also resets the server's
   * idle timer — which is why autoplay's own `SPIN_PRESSED`, never passing
   * through here, cannot keep a session alive (ruling 4).
   */
  readonly #connection: ConnectionGate;

  /** The connection subscription's remover. Teardown removes it; test I counts the gate's subscribers. */
  #unsubscribeConnection: (() => void) | null = null;

  /** §10.6's overlay, or null when `?debug=fsm` is absent. DEV only. */
  #fsmOverlay: { destroy(): void } | null = null;

  /**
   * §10.4's gesture recogniser — four pointer listeners, one `contextmenu`
   * listener and a 600 ms timer. Step 18.
   *
   * Held so that teardown can remove all six. **The timer is the one that
   * matters**: a hold still armed after the screen is gone fires into a
   * destroyed scene, and the least bad thing it could do is quietly turn
   * autoplay on for a game the player has left.
   */
  #intents: SpinButtonRecogniser | null = null;

  /** §10.4's autoplay controller, or null. One `onChange` subscription. */
  #autoplay: Autoplay | null = null;

  /**
   * The last `SpinResult` this screen received, for the debug handle.
   *
   * NOT STATE THE SCREEN RENDERS FROM — the grid was set from it at the moment
   * it arrived and nothing re-reads it. It is held so that
   * `window.spin.last()` can print the payload that produced what is on
   * screen, which is how "the grid matches the payload" is checked by hand
   * (§13 row 15) and how this step's 940,000 is read without a win overlay.
   */
  #lastResult: SpinResult | null = null;

  /** The last spin failure's message, for the debug handle. See `#spin`'s catch. */
  #lastError: string | null = null;

  /**
   * The bet taken at the last press — the index sent and the coins predicted.
   * Step 22, for the debug handle; nothing renders from it. It is how test G
   * reads "the bet charged is the one at the press" from the client's side.
   */
  #pressedBet: { level: number; coins: number } | null = null;

  /** The last §7.5 ask and what it returned. Step 22, debug only. */
  #lastAsk: { balance: number | null; error: string | null } | null = null;

  /** The round in flight, or null when none is unresolved. Step 23. See `RoundInFlight`. */
  #round: RoundInFlight | null = null;

  /**
   * The spin's 8 s watchdog (`timing.spinTimeout`), armed at the press and
   * cleared by the answer, the failure, or teardown. Step 23. A WALL-CLOCK
   * `setTimeout` — see `timing.spinTimeout` for why not the spin clock.
   */
  #watchdog: ReturnType<typeof setTimeout> | null = null;

  /** STEP 49 (debt 128): the landing safety net's interval, armed at the answer. */
  #landingNet: ReturnType<typeof setInterval> | null = null;
  /** STEP 49, DEV only: `window.spin.landingNet(false)` turns the net off (the proof's "before"). */
  #landingNetOn = true;

  /** §7.6's recovery, while one is asking. Step 23. Cancelled by teardown. */
  #recovery: Recovery | null = null;

  /**
   * STEP 27: the overlay's notice, for a resumed round — see `ResumeNotice`.
   * The HTTP column's never waits. `#announcing` is true while one is up for
   * this screen, so teardown can withdraw it.
   */
  readonly #resumeNotice: ResumeNotice;
  #announcing = false;

  /**
   * STEP 29: the last balance the SERVER sent (`TopBarModel.balance` — never
   * the prediction), read by the out-of-coins check at the press. In `IDLE`
   * and `PRESENTING`, the only states a press can spin from, it is the last
   * round's final `balance`: `WinPresentation` commits it at Stage A's start.
   */
  readonly #serverBalance: () => number;
  /** STEP 29: the ROC pop-up (`ui/OutOfCoinsPopup.ts`), narrowed to the two things a screen may do with it. */
  readonly #outOfCoins: Pick<OutOfCoinsPopup, 'show' | 'hide'>;

  /**
   * STEP 30: where a result's `progress` goes — `TopBarModel.progress`, one line
   * in `main.ts`, beside `#onServerBalance` and for its reason: the screen
   * cannot reach the model, and §9.7's three numbers are the server's, like the
   * balance.
   */
  readonly #onServerProgress: (progress: PlayerProgress) => void;

  /**
   * STEP 30: the player's level as the server last said it (the model's), read
   * by the stepper to PREDICT the bet gate (ruling 4). The platform enforces the
   * gate whatever this says.
   */
  readonly #playerLevel: () => number;

  /**
   * STEP 31: whether a modal (the profile panel) may open over this screen now
   * — written into `TopBarModel.screenAllowsProfile` by `main.ts`, from the same
   * `applyEnablement` that lights every other control (§10.3's function).
   */
  readonly #onProfileAllowed: (allowed: boolean) => void;
  /**
   * STEP 52 (debt 92): where a round's `levelUp` goes — the platform's LEVEL UP
   * popup (`ui/LevelUpPopup.ts`, built by `main.ts`), which waits for a moment a
   * popup may open. Handed the level-up and the bets (coins) it opened, read off
   * the config's own gate; this screen still decides nothing about XP.
   */
  readonly #onLevelUp: (up: { from: number; to: number; unlockedBets: readonly number[] }) => void;
  /**
   * STEP 58: open the PAYTABLE (the page's popup). Called only while `i` is live.
   * STEP 66: handed what it shows — this entry's config, this game's pack (the
   * symbols' thumbs) and the bet on the stepper now, in coins off the server's ladder.
   */
  readonly #onInfo: (content: PaytableContent) => void;
  /** STEP 52: the ladder and its gate, from the config, for "which bets did that level open". */
  #gate: { readonly ladder: readonly number[]; readonly minPlayerLevels: readonly number[] } | null = null;

  /**
   * Where the press's PREDICTION goes. §7.5, step 22, and one line in `main.ts`
   * — `TopBarModel.predictDebit`. Handed in beside `#onServerBalance` rather
   * than merged with it, so the guess and the authority are two names: this one
   * is called once per press with a bet; that one with every server balance.
   */
  readonly #onPredictedDebit: (bet: number) => void;

  /**
   * What the last result's events said, read by `payloadEvents.readWins` when
   * the machine entered `EVALUATING`. Step 19. Read again on entering
   * `PRESENTING`; cleared on the next press.
   */
  #wins: WinReading | null = null;

  /**
   * §11.2's presentation — Stage A, Stage B, the autoplay variant and the loss
   * messages. Step 20. Per screen, like the machine; destroyed in `teardown`
   * BEFORE the machine, because it is the one thing that sends an event from
   * outside a notification (`PRESENTATION_DONE`, off the presentation clock).
   */
  #presentation: WinPresentation | null = null;

  constructor(
    gameId: string,
    shell: Assets,
    topBar: TopBarViewHost,
    onServerBalance: (coins: number) => void,
    spins: SpinSource,
    onPredictedDebit: (bet: number) => void,
    connection: ConnectionGate,
    resumeNotice: ResumeNotice,
    serverBalance: () => number,
    outOfCoins: Pick<OutOfCoinsPopup, 'show' | 'hide'>,
    onServerProgress: (progress: PlayerProgress) => void,
    playerLevel: () => number,
    onProfileAllowed: (allowed: boolean) => void,
    onLevelUp: (up: { from: number; to: number; unlockedBets: readonly number[] }) => void = () => {},
    onInfo: (content: PaytableContent) => void = () => {},
  ) {
    this.#gameId = gameId;
    this.#shell = shell;
    this.#topBar = topBar;
    this.#onServerBalance = onServerBalance;
    this.#spins = spins;
    this.#onPredictedDebit = onPredictedDebit;
    this.#connection = connection;
    this.#resumeNotice = resumeNotice;
    this.#serverBalance = serverBalance;
    this.#outOfCoins = outOfCoins;
    this.#onServerProgress = onServerProgress;
    this.#playerLevel = playerLevel;
    this.#onProfileAllowed = onProfileAllowed;
    this.#onLevelUp = onLevelUp;
    this.#onInfo = onInfo;
  }

  /**
   * STEP 27 — asked by `main.ts` when a RECONNECT's session has been bound:
   * keep this screen rather than remount it? Yes exactly when a round's result
   * never arrived (`ERROR`, `RECOVERING`) — its recovery is the resume, and a
   * remount would cancel it. Anything else (idle, a landing whose result is in
   * hand, a presentation) is remounted to §7.3's clean idle screen as at step 26.
   */
  holdsUnresolvedRound(): boolean {
    const state = this.#fsm?.state;
    return state === 'ERROR' || state === 'RECOVERING';
  }

  /**
   * SYNCHRONOUS, and returns nothing — `router/Screen.ts`'s contract, unchanged
   * by this step. That was worth checking rather than assuming, because this is
   * the screen the contract was written in anticipation of: the temptation is
   * to make `mount` (or `resolve`) async so the shell can `await` its chunk.
   * The contract holds, and holds for the reason it was written: the host is on
   * the page before anything is asked of the network, so a failed load costs
   * the picture and not the screen — which is exactly what makes the unknown-id
   * error below have somewhere to be drawn.
   */
  mount(container: HTMLElement): void {
    const host = document.createElement('div');
    host.id = 'game-root';
    host.style.position = 'absolute';
    host.style.left = '0';
    host.style.top = '0';
    // The same fixed logical stage the lobby uses (§6.0), from the one place a
    // size may come from. Always 1180 × 800 LOGICAL pixels, whatever the window
    // is; how many CSS pixels that is on screen is `core/stageFit.ts`'s single
    // number and is not this file's business.
    host.style.width = `${String(stage.width)}px`;
    host.style.height = `${String(stage.height)}px`;
    // NO LONGER CLIPS IN A NARROW WINDOW, as of step 07. The comment above used
    // to end "scale-to-fit and letterbox are step 07 and are not started here";
    // they are done, and this element needed no change to benefit — it is a
    // child of `#stage-root`, which carries the one transform (§6.0). That is
    // the whole argument for putting the scale on a shared parent rather than
    // on each screen: the screen that was written before the fit existed is
    // scaled correctly without knowing the fit exists.

    // Below #top-bar, which is z-index 1. Stated rather than relied on, the way
    // #lobby states its own 0.
    host.style.zIndex = '0';
    container.appendChild(host);
    this.#host = host;

    // STEP 69 (L6): the slot's cover, at once — over everything, dark until the
    // game's splash is decoded, the bar from the start. Its own pictures (the
    // bar) are the page's first load (`main.ts`), so it is complete when shown.
    this.#cover = createLoadingCover(container, this.#shell, { name: 'slot-cover' });
    this.#cover.show();

    void this.#boot(host);
  }

  /**
   * STEP 69 (L6) — THE WHOLE SLOT'S PICTURES, from the manifests: the splash
   * FIRST (the cover shows it as soon as it is decoded), then the game's own
   * (`game.bg`, `game.frame`, the symbols, the blurred symbols, the paytable's
   * thumbs: every `game.` and `symbol.` id) and the platform's on this screen —
   * the bottom bar, the Pixi top bar, the win frame (`bar.`, `topbar.`,
   * `overlay.`) and every popup sheet (`profile.`, `ui.`, `modal.`), so the
   * paytable and any popup open complete. Files already held are not fetched.
   */
  #slotList(pack: Assets): string[] {
    const splash = pack.hasFrame('game.splash') ? listFor(pack, ['game.splash']) : [];
    return [
      ...splash,
      ...listFor(pack, idsWithPrefix(pack, ['game.', 'symbol.'])),
      ...listFor(this.#shell, idsWithPrefix(this.#shell, ['bar.', 'topbar.', 'overlay.', 'profile.', 'ui.', 'modal.'])),
    ];
  }

  /**
   * Fetch the pack, fetch the renderer, build the scene. Cancellable at every
   * await, and the cancellation is the point of the step.
   *
   * THE SHAPE IS `LobbyScreen#loadCatalog`'s — capture the thing this run was
   * started for, re-check `this.#host !== host` after every `await` — because
   * inventing a second shape for the same problem is how two screens come to
   * disagree about what "still current" means. It differs in ONE way, and the
   * difference is forced rather than chosen: the lobby's continuation only ever
   * WRITES into a view that already exists, so returning early is enough. This
   * one CREATES something expensive — a WebGL context — and a bare `return`
   * after that point would leak one context per abandoned entry. So the last
   * check destroys what it just made instead of merely walking away.
   *
   * THE THREE LOADS RUN TOGETHER rather than one after another. They are
   * independent — the chunk does not depend on the manifest, the manifest does
   * not depend on the config — and serialising them would be inventing a
   * validation gate in front of the renderer, which is the thing step 05
   * declined to build in the router. The consequence, stated because it is a
   * real one: a URL naming a game that does not exist downloads the Pixi chunk
   * it will never use, AND asks the platform for a config it will not get.
   *
   * THE CONFIG'S BRANCH HAS ONE `await` IN FRONT OF IT AND IT IS NOT A
   * SERIALISATION. It waits for the session, not for one of the other two
   * loads: the request has to name a session and there is nothing to name until
   * `POST /session/open` answers. On a lobby → game navigation that promise is
   * already resolved and the wait is a microtask; on a hard refresh onto a game
   * URL it is a real wait, and it is the earliest the request could legally be
   * sent. Starting it inside `Promise.all` rather than after it is what keeps
   * the boot's total time the MAXIMUM of three waits instead of their sum.
   */
  async #boot(host: HTMLDivElement): Promise<void> {
    if (import.meta.env.DEV) log.scene(() => `entering ${this.#gameId}: asking for the asset pack, the slot config, the player's state (slot.state) and the renderer chunk`);
    const cover = this.#cover;
    try {
      // STEP 69: the pack's manifest first, so the pictures start downloading
      // (the splash first) while the config and the renderer chunk are still on
      // their way; the cover shows the splash the moment it is decoded.
      const packLoad = loadGamePack(this.#gameId);
      void packLoad.then(
        (pack) => {
          if (this.#host !== host || cover === null) return;
          if (pack.hasFrame('game.splash')) cover.setSplash(pack, 'game.splash');
          void preloader.load(this.#slotList(pack), { urgent: true }).done.catch(() => {});
        },
        () => {},
      );
      // STEP 90 (§19.2, §19.6): THE FOURTH THING THE COVER WAITS FOR, the player's
      // state in this game (`slot.state`), asked side by side with the other three
      // so it adds no wait of its own unless it is the slowest. Synth Run's answer
      // is always "no state, next round paid"; an older platform's 404 reads the
      // same (C77-21). Kept in `#entryState` for the game's own client code (VR-3).
      const { module: [module, gameClient], pack, config, state } = await slotEntryArrived({
        // THE CHUNK BOUNDARY, and the only edge from the client's static graph
        // to the renderer. A static import here would put 481 KB of Pixi back
        // into the lobby's bundle — step 03 measured exactly that, and the
        // import graph is the bundle.
        // STEP 93: with the game's own client code beside it, when the build found
        // any (§6.7). For a game with none this adds nothing: no request is made.
        module: Promise.all([import('./GameScene'), loadGameClient(this.#gameId)]),
        pack: packLoad,
        // §6.6's "one response": the reelset, the paytable, the paylines, the
        // bet ladder AND the balance, assembled by the platform (§5's B → P → S)
        // and fetched fresh on every entry. Nothing caches it — see
        // `slotConfig.ts`, and the re-fetch check in step 12's doc.
        // §7.1's `join`, which IS step 12's config fetch — moved behind the
        // seam rather than duplicated beside it. This line used to read
        // `this.#session.then((s) => fetchSlotConfig(this.#gameId, s.sessionId))`;
        // the session is now the SOURCE's business, because a session is a
        // property of the connection and at step 25 there is no id to pass.
        config: this.#spins.join(this.#gameId),
        state: this.#spins.state(this.#gameId),
      });
      if (this.#host !== host) return;
      this.#entryState = state;
      window.slotState = () => this.#entryState;
      // STEP 97 (Q60 a): the RULES section this game's own code supplies, worked out once
      // per entry from the config's `gameData`; null for a game with none.
      const supplied = suppliedRules(
        gameClient?.rulesSection ?? null,
        config.gameData,
        { hasPicture: (id) => pack.hasFrame(id), maxSentences: paytableContent.rules.supplied.sentences.length },
        (message, error) => {
          log.warn(message, error ?? '');
        },
      );

      // STEP 69 (L1, L6, L7): NOTHING OF THE GAME SCREEN IS BUILT UNTIL EVERY
      // PICTURE IT USES IS DOWNLOADED AND DECODED. The cover's bar follows the
      // slot's list; a failure after the loader's retries says COULD NOT LOAD ·
      // TAP TO RETRY and a tap asks for what failed. Its hold (L2) is AFTER the
      // GPU upload, at the end of this function.
      if (cover !== null) {
        await cover.until((onProgress) => preloader.load(this.#slotList(pack), { onProgress, urgent: true }), { hold: false });
        if (this.#host !== host) return;
      }

      // THE FIRST CODE IN THE CLIENT THAT HAS EVER HELD `game.frame`'s REAL
      // SIZE. `main.ts` calls `assertLayoutAnchors` with the SHELL pack, which
      // does not carry the frame, so that check skips it — see its comment on
      // "absent is not wrong". A game's pack does carry it, so the relation
      // "the grid area is the frame inset by 10" can finally be closed, and it
      // is closed here, before anything is drawn. It THROWS, which the `catch`
      // below turns into the same loud on-screen failure a missing pack gets:
      // a frame whose size disagrees with the fifteen declared cells is a
      // defect, and a game screen that renders it anyway is worse than one that
      // refuses and says why.
      assertReelFrameSize(pack);

      // AFTER THE FRAME GUARD, DELIBERATELY, AND THE ORDER WAS CHANGED ON
      // PURPOSE. The first draft built the model above `assertReelFrameSize`,
      // which worked — `teardown` destroys it either way — but it made the two
      // ways this screen can fail behave differently: a config that never
      // arrives leaves NO model, while a stale frame size left one alive on a
      // screen showing an error box. One rule is better than two, and the rule
      // is "a screen that refuses to render holds no machine". It also keeps
      // the ten-lap tables uniform, which is what makes an anomaly in them
      // legible.
      //
      // CREATED AND ASSIGNED IN ONE BREATH. There is no `await` between these
      // lines, so there is no window in which a model exists and `teardown`
      // cannot see it — the reasoning step 06 wrote for the WebGL context,
      // applied to the second thing this screen owns. From here on `teardown`
      // destroys it, including when it runs during the `createGameScene` await
      // further down.
      const slot = new SlotModel(config, `${this.#gameId} · GET /slot/${this.#gameId}/config`);
      this.#slot = slot;
      if (import.meta.env.DEV) log.scene(() => `${this.#gameId}: all four arrived · asset pack loaded · config held by SlotModel · state ${this.#entryState?.state === null ? 'none' : 'kept'}, next round ${this.#entryState?.nextRound.kind ?? '?'} · building the scene`);
      window.slot = slot;

      // §7.5, AND THE SECOND OVERWRITING MESSAGE IN THE PROJECT. The first was
      // `POST /session/open` at step 04. The number in the top bar before a
      // server message arrives is a PREDICTION; every server message overwrites
      // it wholesale, and this is one. It is also the reader
      // `SlotConfig.balance` would otherwise not have — a field nothing reads
      // is a field that has never done anything, which is an argument this
      // project keeps making and would have been breaking by carrying a balance
      // nothing showed.
      //
      // It is handed OUT rather than written here: this screen holds
      // `TopBarViewHost` and deliberately cannot reach `TopBarModel`.
      this.#onServerBalance(config.balance);

      // DEV ONLY, and the dynamic import is load-bearing exactly as it is in
      // LobbyScreen: Vite substitutes `false` in a production build, Rollup
      // drops the branch, and `ui/debugOutline.ts` never enters the graph.
      //
      // It is installed BEFORE the scene rather than after, so the outlines
      // exist even if the renderer fails to boot — the rectangles are the
      // layout's and do not depend on anything being drawn. It is also why they
      // are DOM: see debugOutline.ts's header.
      if (import.meta.env.DEV) {
        void import('../ui/debugOutline').then(({ installStageOutlines }) => {
          // The import resolves a microtask later, by which time the player may
          // already have left. The same guard every continuation in this file
          // checks, for the same reason.
          if (this.#host !== host) return;
          installStageOutlines(host, gameRegions(this.#shell), [this.#shell, pack]);
        });
      }

      // §12.3's LINE, CROSSED IN EXACTLY ONE PLACE, AND IT IS THIS ONE.
      //
      // The model turns five offsets into symbol IDS; the scene is handed the
      // ids. Seven rows deep rather than three, because §11.4's pool is seven
      // sprites — three visible and two buffered above and below — and a buffer
      // holding nothing is a buffer nobody has tested.
      //
      // `symbols` is §12.1's flat list of ids and is NOT maths: it is the field
      // that exists so a renderer knows which textures to prepare, which is
      // exactly what it is used for.
      // ─────────────────────────────────────────────────────────────────
      // THE MACHINE. §10, and one per entry to the game.
      //
      // Built BEFORE the scene because the scene's press callback closes over
      // it, and because a machine is cheap and cannot fail — the alternative,
      // wiring the press to something that might not exist yet, is the shape
      // of bug that only appears when the renderer is slow.
      // ─────────────────────────────────────────────────────────────────
      const fsm = new SpinFsm();
      this.#fsm = fsm;

      /**
       * §10.5's flag. Declared before the scene because the toggle's callback
       * closes over it; `let` because it is the one mutable thing on this
       * screen and a boolean is exactly what §10.5 says turbo is.
       */
      let turbo = false;

      /**
       * §10.4's controller. Declared here and assigned below, because
       * `faceFor` closes over it and is defined before the controller can be
       * built — the controller needs nothing from the scene, but the scene's
       * enablement needs to be able to ask whether autoplay is running.
       */
      let autoplay: Autoplay | null = null;

      /**
       * The recogniser, declared here for the same reason as `autoplay`:
       * `applyEnablement` below has to CANCEL its gesture when the button goes
       * dark (2026-09-25; see `SpinButtonIntents.ts`), and `applyEnablement`
       * runs once before the recogniser is attached.
       */
      let intents: SpinButtonRecogniser | null = null;

      // ─────────────────────────────────────────────────────────────────
      // THE BET LEVEL. Step 22.
      //
      // AN INDEX INTO `config.betLevels`, NEVER A COIN AMOUNT CARRIED AROUND.
      // The request sends the index (§9.4: the server decides what it costs);
      // the coins are read off the ladder only where something must SHOW them —
      // the stepper's value, and the press's prediction — and they are the
      // ladder the server itself delivered, not a price the client decided.
      //
      // STARTS AT `defaultLevel` (0 → 100,000 since step 82, the owner's
      // ladder of 2026-12-13; it was 2 → 20,000, what every test from step 14
      // to step 81 spent) ON EVERY ENTRY, AND DOES NOT PERSIST. There is no profile
      // until step 29, so remembering it is not this step's — turbo's ruling
      // at step 18, for turbo's reason. And it CANNOT be carried across entries
      // safely even in memory: the ladder is fetched fresh on every entry
      // (§6.6), so an index kept from the last visit could name a different
      // price on an edited ladder, or no price at all on a shorter one.
      //
      // `let` beside `turbo`, for the same reason: one mutable fact on this
      // screen, read at the moment it matters.
      // ─────────────────────────────────────────────────────────────────
      const ladder = config.betLevels;
      // STEP 30 — THE GATE, PREDICTED (ruling 4). `minPlayerLevels[i]` is the
      // player level rung `i` opens at (the ladder's own file, ruling 3). The
      // stepper will not step onto a locked rung; the PLATFORM refuses one
      // whatever this screen does (403). `open(i)` reads the player's level at
      // the moment of asking, so a level-up mid-visit opens the next rung on
      // the next enablement without anything being re-fetched.
      const gates = config.minPlayerLevels;
      this.#gate = { ladder, minPlayerLevels: gates }; // step 52: for the level-up popup's second line
      const open = (rung: number): boolean => (gates[rung] ?? Number.POSITIVE_INFINITY) <= this.#playerLevel();
      // THE TRAP (step 30): `defaultLevel` is 0 (2 until step 82), and a gate above level 1 on it
      // would open every new player's game on a bet they cannot place. The
      // validator's B6 refuses that ladder, so this clamp never moves the bet on
      // the shipped data; it is here so a ladder that slipped past the validator
      // opens on the highest OPEN rung at or below the default rather than a
      // locked one.
      /**
       * STEP 93 (§19.6): the bet the server LOCKED for the next round, when that round
       * is free. A money fact, true of any game: the stepper is locked, the box shows
       * it, nothing is predicted off the balance and the wallet is not asked.
       */
      const lockedBet = (): { readonly betLevel: number; readonly totalBet: number } | null =>
        this.#entryState?.nextRound.kind === 'free' ? this.#entryState.nextRound : null;
      let betLevel = config.defaultLevel;
      while (betLevel > 0 && !open(betLevel)) betLevel -= 1;
      // Declared here and assigned below, like `autoplay`: the scene's `−` / `+`
      // callback closes over it, and the scene is built before enablement is.
      let stepBet: ((delta: -1 | 1) => boolean) | null = null;

      const scene = await module.createGameScene(
        host,
        this.#shell,
        pack,
        this.#topBar,
        {
          symbols: config.symbols,
          stops: INITIAL_OFFSETS,
          // ONE SYMBOL AT A TIME, AND IT IS A FUNCTION BECAUSE THE REELS MOVE
          // NOW. Step 13 handed over a rectangle from `gridAt`; a spinning reel
          // needs a new rectangle every frame and §11.4 forbids allocating one,
          // so the scene is given the ability to ASK instead. The model still
          // does every piece of arithmetic — the `% n` that wraps a row onto a
          // strip is `SlotModel.symbolAt`'s and nothing above this line has one.
          //
          // Bound to `slot` rather than passed as a method reference so the
          // model's own `this` cannot be lost; and it closes over the model this
          // screen destroys at teardown, so a call after leaving throws by name
          // rather than reading a config that belongs to a game the player left.
          symbolAt: (reel: number, row: number) => slot.symbolAt(reel, row),
        },
        // ─────────────────────────────────────────────────────────────
        // THE TURBO TOGGLE. §10.5: TURBO IS NEVER A STATE.
        //
        // It is ONE BOOLEAN on this screen and the only thing it does is choose
        // between `timing.timeScale.normal` and `.turbo` and push that into the
        // motion. There is no `TurboController`, no event, and no row in
        // `transitions.ts` — §10.5 lists turbo under "never states — flags or
        // context" beside anticipation, sound and big-win banners.
        //
        // **IT LIVES ON THE SCREEN RATHER THAN INSIDE `ReelSpin` BECAUSE TWO
        // MORE STEPS READ THE SAME BOOLEAN.** §11.3: "Turbo must shorten
        // `PRESENTING` and the counters too, or fast spins still feel slow."
        // Step 20's presentation and step 21's rollups are neither of them the
        // reels' business, and a flag owned by the reels would have to be
        // asked for by both.
        //
        // **IT IS PER-SCREEN AND DOES NOT PERSIST ACROSS GAME ENTRIES.** Every
        // entry starts on normal. Remembering a player's preference is a
        // PROFILE concern — it belongs with the balance, the level and the
        // avatar, none of which survive a page load either (§9.4), and step 29
        // is where a profile arrives. Stated rather than implied, because
        // "turbo forgot itself" reads like a bug until you know it is a
        // decision.
        // ─────────────────────────────────────────────────────────────
        () => {
          turbo = !turbo;
          scene.setTurbo(turbo);
          scene.motion().timeScale(turbo ? timing.timeScale.turbo : timing.timeScale.normal);
        },
        // THE BET STEPPER's `−` / `+`. The scene reports which; `stepBet`
        // decides whether it may, through `enablementFor`, and moves the index.
        (delta) => {
          stepBet?.(delta);
        },
        // STEP 58: `i` → the PAYTABLE. The scene only reports; `i` is dead while
        // a round runs (`applyEnablement`), so this opens only between rounds.
        // STEP 66: with the config as the server sent it (R1), this game's pack and
        // the bet on the stepper at this moment (R2); the cover hides the stepper
        // until the popup closes, so the bet cannot change under it.
        () => {
          this.#onInfo({ source: config, art: pack, totalBet: ladder[betLevel], supplied });
        },
      );
      if (this.#host !== host) {
        // LEFT WHILE THE RENDERER WAS BOOTING. Not a return: a renderer exists
        // now, holding a WebGL context and a canvas, and nothing else has a
        // reference to it. Browsers cap live contexts at around 16, so ten
        // abandoned entries would exhaust them. This is the one line that makes
        // "navigate away mid-load" safe, and it is watched working in the step
        // doc under network throttling.
        scene.destroy();
        return;
      }
      this.#scene = scene;

      // ─────────────────────────────────────────────────────────────────
      // §10.3 — EVERY BUTTON'S ENABLED STATE DERIVES FROM THE MACHINE
      //
      //   fsm.onChange((to) => {
      //     ui.setEnabled({
      //       spin: to === 'IDLE' || to === 'SPINNING' || to === 'STOPPING'
      //                           || to === 'PRESENTING',
      //       bet:  to === 'IDLE' || to === 'PRESENTING',
      //     })
      //   })
      //
      // (`|| to === 'STOPPING'` was added to §10.3 by the 2026-09-25 amendment.
      // Before it, the expression read `IDLE || SPINNING || PRESENTING`.)
      //
      // Copied out because it is a specification, not a suggestion. It is a
      // PURE FUNCTION OF THE STATE — no boolean, no "is a promise pending", no
      // second source — and step 17's test D tabulates all seven states against
      // it with no spin running at all, which is the only way to tell a
      // derivation from a coincidence.
      //
      // **`spin` IS ENABLED FOR THE WHOLE OF THE REEL MOTION**, which after the
      // 2026-09-25 amendment means `SPINNING` AND `STOPPING` — about three and
      // a half seconds rather than about twenty milliseconds. A tap in either
      // is `STOP_PRESSED`, and the `!wantsStop` conjunction below darkens the
      // button the instant it is used, so §10.4's "tap again → ignored; the
      // button is already disabled" still holds in both states.
      //
      // Step 17 recorded this as debt item 22 ("enabled in `SPINNING` and does
      // nothing"); step 18 closed it by giving the tap a meaning; the amendment
      // closed debt item 27 by making that meaning reachable.
      //
      // **`bet` IS COMPUTED AND NOT APPLIED**, because there is no bet stepper
      // — that is step 22, and §12.1's ladder is already in the payload waiting
      // for it. It is computed anyway so that the expression in this file is
      // §10.3's expression rather than half of it, and so test D can tabulate
      // both columns. The debug handle exposes it; nothing else reads it.
      // ─────────────────────────────────────────────────────────────────
      // ─────────────────────────────────────────────────────────────────
      // STEP 18: ENABLEMENT HAS TWO INPUTS NOW, AND IT IS ONE FUNCTION.
      //
      // §10.3 gives the first: spin is enabled in `IDLE`, `SPINNING` and
      // `PRESENTING`. §10.1.1 gives the second, about `STOP_PRESSED`: it
      // "immediately puts the button into a disabled/pressed visual state" —
      // and it does that WHILE STILL IN `SPINNING`, because `STOP_PRESSED` is a
      // self-transition that changes no state. So:
      //
      //     enabled = §10.3's function of the state   AND NOT wantsStop
      //
      // **THE SECOND INPUT IS NOT APPLIED BY REACHING INTO THE VIEW FROM THE
      // PRESS HANDLER.** That would be the scattered guard clause step 17
      // deleted, in a new place: two writers of one property, of which the
      // intent layer's would be invisible from here. Instead the press sets
      // `wantsStop` on the motion and then calls this, so there is exactly one
      // expression that decides whether the button is live and both callers go
      // through it.
      //
      // §10.1.1's reasoning for disabling at the press rather than at the
      // landing is worth keeping visible: "The disabled button is the feedback
      // that says *your press registered, we are waiting on something*, which
      // beats a live-looking button that does nothing."
      //
      // **THIS CLOSES STEP 17's DEBT ITEM 22.** That item was "the spin button
      // is enabled in `SPINNING` and does nothing", recorded as expected until
      // step 18 because §10.3 requires it enabled and §10.4's intent had not
      // arrived. It has: a tap in `SPINNING` is now `STOP_PRESSED`, and the
      // button disables itself the moment it is used.
      // ─────────────────────────────────────────────────────────────────
      // ─────────────────────────────────────────────────────────────────
      // STEP 22: THE `bet` COLUMN IS APPLIED NOW, AND IT IS STILL THIS FUNCTION.
      //
      // The stepper exists, so §10.3's `bet` is no longer "computed and not
      // applied" (the note above is history). It is split into its two buttons
      // by the ladder's two ends — `−` dead at level 0, `+` dead at the top —
      // and the split lives HERE, in the one function every caller asks, so a
      // tap, the console and the table all get the same answer. There is no
      // second guard in the tap handler: `stepBet` asks this and does what it
      // says. `betLevel` defaults to the selected level so step 17's and 18's
      // two-argument tabulations still read the same `spin` and `bet` columns.
      // ─────────────────────────────────────────────────────────────────
      // ─────────────────────────────────────────────────────────────────
      // STEP 26: THE THIRD INPUT, AND DEBT 31 CLOSED.
      //
      // §10.3: "And in part 2, gated additionally on the connection machine
      // being `READY`." So both columns are AND-ed with `ready`. Defaulted to
      // the gate's live state so every two- and three-argument tabulation
      // since step 17 still reads what it read.
      //
      // **`spin` IS NO LONGER A HAND-WRITTEN LIST OF STATES (debt 31, three
      // steps old).** It used to name IDLE, SPINNING, STOPPING and PRESENTING —
      // a second copy of the question §10.4's tap row already answers ("in
      // which states does a tap mean something?"), and the STOP amendment of
      // 2026-09-25 is the record of what a second copy costs: the row, this
      // clause and the face each had to move, and the face did not. It now
      // ASKS THE TABLE: spin is live wherever a tap names an event. The values
      // are §10.3's exactly — tap is named in IDLE, PRESENTING, SPINNING and
      // STOPPING and in no other state, and test E tabulates all seven states
      // before and after to prove it. Debt 31's caution was that this "departs
      // from §10.3's letter"; it departs from the EXPRESSION and keeps every
      // VALUE, and a future row that teaches a state to take a tap now lights
      // the button without anybody remembering this line.
      //
      // `bet` stays §10.3's own list: no table answers "when may the bet
      // change?" — §10.3 is the only source, so there is no second copy to
      // remove.
      // ─────────────────────────────────────────────────────────────────
      const enablementFor = (
        state: SpinState,
        wantsStop: boolean,
        level: number = betLevel,
        conn: ConnState = this.#connection.state,
      ): Enablement => {
        const ready = conn === 'READY';
        // STEP 93: a game may hold the controls (§6.7), and a free next round locks the bet.
        const held = this.#seam?.held ?? false;
        const bet = (state === 'IDLE' || state === 'PRESENTING') && !wantsStop && ready && !held && lockedBet() === null;
        const tap = SPIN_BUTTON_INTENTS.tap[state];
        return {
          spin: tap !== null && !wantsStop && ready && (!held || tap === 'STOP_PRESSED'),
          // `bet` IS UNCHANGED. §10.3 enables it in `IDLE` and `PRESENTING` only,
          // and the amendment did not touch that half — a bet stepper live while
          // the reels are landing would be a bet changed after the money was
          // spent. Step 22 builds the stepper; this stays as §10.3 writes it.
          bet,
          betMinus: bet && level > 0,
          // STEP 30: `+` is dark when the next rung is LOCKED for this player,
          // as it is dark at the top of the ladder. Unaffordable rungs are NOT
          // darkened (debt 50, decided): affordability changes with every spin
          // and the owner's ROC pop-up answers the press (step 29); the gate is
          // a fixed fact of (ladder, level) that only a level-up changes.
          betPlus: bet && level < ladder.length - 1 && open(level + 1),
        };
      };

      /**
       * Which of §1.5 item 5's three baked labels the pill shows.
       *
       * A PURE FUNCTION OF THE STATE PLUS AUTOPLAY, computed wherever either
       * changes rather than pushed from the place that changed it — the same
       * discipline as the enablement above, and for the same reason.
       *
       * ---------------------------------------------------------------------
       * IT ASKS §10.4's TABLE. IT DOES NOT KEEP ITS OWN LIST OF STATES.
       * ---------------------------------------------------------------------
       *
       * The label answers exactly one question — *what does a tap mean right
       * now?* — and `intentFor` already answers it. So the face is READ OFF
       * the tap's intent:
       *
       *     the tap turns autoplay off     → 'auto'
       *     the tap is STOP_PRESSED        → 'stop'
       *     otherwise                      → 'idle'
       *
       * **FIXED 2026-09-25, AND THE DEFECT WAS A SECOND SOURCE OF TRUTH, NOT A
       * MISSING STATE.** Until then this read `if (state === 'SPINNING') return
       * 'stop'` — a third hand-written answer to the question `transitions.ts`'s
       * row and §10.4's table cell already answered. The STOP amendment moved
       * the row and the enablement clause together, and its note — "the row and
       * this clause move together or neither moves" — was TRUE AND INCOMPLETE:
       * there was a third copy and it did not move. So for the ~3.4 s of
       * `STOPPING` the pill said SPIN, in green, while a tap meant STOP; and the
       * tap then darkened it to `alpha 0.45` over that same green, which the
       * owner reported as "it just makes the spin button a different colour".
       *
       * Adding `|| state === 'STOPPING'` would have fixed the symptom and left
       * a list to forget the next time a state learns to take a STOP. Asking
       * the table means the label CANNOT disagree with what the button does,
       * because one table answers both.
       *
       * `AUTO` still outranks `STOP`, and the reason still holds: while
       * autoplay runs, the button's job is to say "this is autoplay". It now
       * falls out of the table too — during autoplay EVERY tap names
       * `autoplay: false`, whatever else it also names — so the precedence is
       * `intentFor`'s, stated once, and not restated here.
       *
       * `wantsStop` is deliberately NOT an input. After a STOP the button is
       * dark and keeps showing STOP until the reels are down — the pressed
       * state §10.1.1 asks for — and the dimming is the enablement's job.
       */
      const faceFor = (state: SpinState): SpinFace => {
        const tap = intentFor('tap', state, { autoplay: autoplay?.running() ?? false });
        if (tap.autoplay === false) return 'auto';
        if (tap.event === 'STOP_PRESSED') return 'stop';
        return 'idle';
      };

      let shownBet: number | null = null;
      const applyEnablement = (state: SpinState): void => {
        // STEP 93: a locked bet moves the stepper's rung with it, so the bet the free
        // rounds were played at is the one selected when they end; the box shows the
        // SERVER's locked figure. Written only when it changes: for a game that never
        // has a free round this is the value already there.
        const locked = lockedBet();
        if (locked !== null && locked.betLevel < ladder.length) betLevel = locked.betLevel;
        const betCoins = locked?.totalBet ?? ladder[betLevel];
        if (betCoins !== shownBet) {
          shownBet = betCoins;
          scene.setBetValue(betCoins);
        }
        const { spin, bet, betMinus, betPlus } = enablementFor(state, scene.motion().wantsStop());
        // Step 22: the stepper's two buttons, from the same verdict as the spin
        // button, on every accepted event — so `SPIN_PRESSED` darkens them in
        // the same synchronous block that starts the reels.
        scene.setBetEnabled(betMinus, betPlus);
        // A DARK BUTTON ENDS THE GESTURE ON IT (2026-09-25). Pixi delivers
        // neither `pointerup` nor `pointerupoutside` to a sprite whose
        // `eventMode` is `'none'`, so without this a press that is in flight
        // when the button goes dark is never released, and the recogniser
        // refuses every press after it. Here, beside the one expression that
        // decides enablement, rather than inside `setSpinEnabled`, because the
        // scene does not own the recogniser and should not learn about it.
        if (!spin) intents?.cancel();
        scene.setSpinEnabled(spin);
        scene.setSpinFace(faceFor(state));
        // STEP 31 — THE PROFILE RING, FROM THE SAME VERDICT. It may open the
        // panel when the bet may change (§10.3's `bet`: IDLE or PRESENTING, no
        // STOP pending) AND autoplay is not running. A modal over a round in
        // flight would hide the landing; over autoplay it would hide spins the
        // player can no longer stop, because the scrim covers the button that
        // stops it. The connection half is the model's (`connectionReady`).
        // STEP 93: a LOCKED BET alone does not close the profile (a game's state never
        // blocks an account action, §19.1); a game HOLDING the controls does (GDD D28).
        const held = this.#seam?.held ?? false;
        const profile = bet || (locked !== null && !held && (state === 'IDLE' || state === 'PRESENTING') && spin);
        this.#onProfileAllowed(profile && !(autoplay?.running() ?? false));
        // STEP 58 — `i` (the PAYTABLE) IS DEAD WHILE A ROUND IS RUNNING: live only
        // in IDLE or PRESENTING (a round's result is in and shown) and with
        // autoplay off, so the paytable never opens over a spin. Every other state
        // — SPINNING, STOPPING, and an unresolved round (ERROR, RECOVERING) — is a
        // round still running. The connection is NOT an input (the brief names
        // only the round).
        scene.setInfoEnabled((state === 'IDLE' || state === 'PRESENTING') && !(autoplay?.running() ?? false) && !held);
      };

      /**
       * DO WHAT AN INTENT NAMES. The only place a gesture becomes an action —
       * the finger and `window.controls.gesture` both come through here, so
       * the console cannot do something the button does not.
       *
       * Written once on 2026-09-25 because an intent can now name TWO things
       * (see `Intent`), and step 18 had the same three branches written out in
       * two places; teaching both copies the new case would have been a second
       * copy of the fix.
       *
       * AUTOPLAY FIRST, THEN THE EVENT. Turning autoplay off before the STOP
       * means that nothing the event sets off can find autoplay still armed.
       * No transition the STOP causes reaches `IDLE` synchronously today, so the
       * order is not load-bearing yet; it is the order that stays right if one
       * ever does.
       */
      /**
       * STEP 29 — THE OUT-OF-COINS CHECK, asked before every `SPIN_PRESSED`
       * (the player's tap here, and autoplay's own through `createAutoplay`).
       * Owner's ruling: when the bet the player is pressing on is more than
       * their balance, the spin does not happen and the ROC pop-up says so.
       *
       * Two SERVER numbers compared — the last balance the server sent and the
       * bet's price on the server's ladder. Nothing is computed and nothing is
       * kept; the server would refuse the spin with 402 anyway. This only spares
       * the player a press that could not succeed. No machine row: the event is
       * simply not sent, like a press the connection refused (§7.6(a)).
       */
      const mayPress = (): boolean => {
        // STEP 93 (§19.6): a round the server will not charge for is never refused for funds.
        if (lockedBet() !== null) return true;
        const balance = this.#serverBalance();
        const coins = ladder[betLevel];
        if (coins <= balance) return true;
        autoplay?.stop();
        if (import.meta.env.DEV) log.input(() => `SPIN refused at the press: bet ${coins.toLocaleString('en-US')} (level ${String(betLevel)}) is more than the balance ${balance.toLocaleString('en-US')} → OUT OF COINS`);
        this.#outOfCoins.show(balance, coins);
        return false;
      };

      const perform = (intent: Intent): void => {
        // STEP 93 (§6.7): while a game holds the controls, STOP is the only gesture that does anything.
        if ((this.#seam?.held ?? false) && intent.event !== 'STOP_PRESSED') return;
        if (intent.autoplay === true) autoplay?.start();
        if (intent.autoplay === false) autoplay?.stop();
        if (intent.event === 'STOP_PRESSED') {
          // §10.1.1's two halves, in the only order they can happen in: the
          // motion takes `wantsStop`, and THEN the event goes to the machine
          // as a self-transition so the overlay records that the player
          // pressed. The enablement below reads the flag the first line set,
          // which is what disables the button at the press rather than at
          // the landing.
          scene.motion().requestStop();
          fsm.send('STOP_PRESSED');
        } else if (intent.event === 'SPIN_PRESSED') {
          if (mayPress()) fsm.send('SPIN_PRESSED');
        } else if (intent.event !== null) {
          fsm.send(intent.event);
        }
        // The face changes even when the state does not — autoplay going off
        // is not a transition, and `STOP_PRESSED` is a self-transition.
        applyEnablement(fsm.state);
      };

      // THE STEPPER's ONE ACTION (step 22). Asks `enablementFor` — the same
      // verdict that lit or darkened the button — and moves the index by one if
      // it says yes. `false` means refused, and nothing changed. The value is
      // pushed to the scene and the enablement re-applied, because moving the
      // level can move the level onto an end of the ladder.
      stepBet = (delta) => {
        // STEP 26: a bet press is a gesture — admitted by the connection first.
        if (!this.#connection.input('bet')) {
          if (import.meta.env.DEV) log.input(() => `bet ${delta < 0 ? '−' : '+'} refused: connection ${this.#connection.state}`);
          return false;
        }
        const live = enablementFor(fsm.state, scene.motion().wantsStop());
        if (delta < 0 ? !live.betMinus : !live.betPlus) {
          if (import.meta.env.DEV) log.input(() => `bet ${delta < 0 ? '−' : '+'} refused in ${fsm.state} (level ${String(betLevel)})`);
          return false;
        }
        betLevel += delta;
        if (import.meta.env.DEV) log.input(() => `bet ${delta < 0 ? '−' : '+'} → level ${String(betLevel)} (${ladder[betLevel].toLocaleString('en-US')})`);
        scene.setBetValue(ladder[betLevel]);
        applyEnablement(fsm.state);
        return true;
      };
      scene.setBetValue(ladder[betLevel]);

      // Applied once for the state the machine is already in. `onChange` is
      // called `onChange` and does not fire on subscribe — see `SpinFsm` — so
      // the initial application is explicit, using the SAME function, which is
      // what stops "the state on entry" and "the state after a transition"
      // being two pieces of code that can disagree.
      applyEnablement(fsm.state);

      // ─────────────────────────────────────────────────────────────────
      // §10.4's AUTOPLAY CONTROLLER, AND THE INTENT LAYER THAT TURNS IT ON.
      //
      // Built in this order because each needs the one before it: autoplay
      // watches the machine, the recogniser reads autoplay's boolean, and the
      // enablement above reads both. All three are torn down in `teardown`.
      // ─────────────────────────────────────────────────────────────────
      autoplay = createAutoplay(fsm, mayPress);
      this.#autoplay = autoplay;

      // ─────────────────────────────────────────────────────────────────
      // §11.2's PRESENTATION (step 20), and the one place it touches the
      // machine: the autoplay variant's `PRESENTATION_DONE`.
      //
      // IT IS SENT FROM THE PRESENTATION'S CLOCK — a ticker callback, outside
      // any notification — which is the first time since run-to-completion that
      // the machine is driven from outside one. `send` therefore processes it
      // at once, its `IDLE` notification queues autoplay's `SPIN_PRESSED`, and
      // the drain enters `SPINNING` exactly once. The run-to-completion record
      // predicted this sender; step 20's test A re-measures the three counts
      // over a long autoplay run with wins in it.
      //
      // THE BALANCE, ruling 1: `commitBalance` is `#onServerBalance` — the same
      // one assignment into the model every server balance has used since step
      // 04 — and the presentation only ever hands it `result.balance`.
      // ─────────────────────────────────────────────────────────────────
      const presentation = createWinPresentation(scene.presentationSurface(), {
        // STEP 93: a game may ask for Stage A only (§6.7), which is what autoplay shows.
        autoplay: () => (autoplay?.running() ?? false) || (this.#landing?.stageAOnly ?? false),
        presentationDone: () => {
          fsm.send('PRESENTATION_DONE');
        },
        commitBalance: (coins) => {
          this.#onServerBalance(coins);
        },
      });
      this.#presentation = presentation;
      scene.setPresentationClock((ms) => {
        presentation.advance(ms);
      });

      const recogniser = attachSpinButton({
        ...scene.spinButtonHost(),
        onGesture: (gesture) => {
          // STEP 26: ADMITTED BY THE CONNECTION FIRST. `false` means the
          // connection machine ignored (and logged) the INPUT — §7.6(a): no
          // event, no request, no prediction. `true` also told the server a
          // person is here.
          if (!this.#connection.input(gesture)) {
            if (import.meta.env.DEV) log.input(() => `${gesture} on SPIN refused: connection ${this.#connection.state} (§7.6(a) — nothing sent, nothing predicted)`);
            return;
          }
          // §10.4's table, indexed by the machine's CURRENT state — read, never
          // assigned. See `SpinButtonIntents.ts`.
          const intent = intentFor(gesture, fsm.state, { autoplay: autoplay?.running() ?? false });
          if (import.meta.env.DEV) log.input(() => `${gesture} on SPIN in ${fsm.state} → event ${intent.event ?? 'none'}${intent.autoplay === undefined ? '' : ` · autoplay ${intent.autoplay ? 'ON' : 'OFF'}`}`);
          perform(intent);
        },
        onHoldProgress: (progress) => {
          scene.setHoldProgress(progress);
        },
      });
      intents = recogniser;
      this.#intents = recogniser;

      // STEP 26: THE CONNECTION'S TRANSITIONS REACH THIS SCREEN IN TWO WAYS.
      // The enablement is recomputed (§10.3's third input: the buttons go dark
      // the moment the connection leaves READY, and light again on its return),
      // and AUTOPLAY STOPS when it leaves READY — otherwise it would fire its
      // next `SPIN_PRESSED` into a dead connection, which is §10.4's own reason
      // for cancelling on `REQUEST_FAILED`, arriving one spin earlier.
      this.#unsubscribeConnection = this.#connection.onChange((to) => {
        if (to !== 'READY') autoplay?.stop();
        else this.#seam?.connectionReady(); // step 93: a round the game is waiting for
        // STEP 62 (debt 122): while the page reconnects by itself, the win box
        // says so (live text, no cover, no popup) and SPIN is dark (the
        // enablement below: not READY). Any other state takes the note down —
        // READY shows the round's text again; LOST has the overlay over it.
        scene.setConnectionNote(to === 'RECONNECTING' ? RECONNECTING_NOTE : null);
        // STEP 27: the round's session is gone (step 26 releases it on any close).
        if (to !== 'READY' && this.#round !== null && !this.#round.dropped) {
          this.#round.dropped = true;
          if (import.meta.env.DEV) log.spin(() => `[${rid(this.#round?.clientRoundId)}] the connection dropped with this round unresolved (${fsm.state}) — its session will be released`);
        }
        applyEnablement(fsm.state);
      });

      this.#unsubscribeFsm = fsm.onChange((to, from) => {
        // The face and the enablement are recomputed on EVERY accepted event,
        // self-transitions included — `STOP_PRESSED` changes no state and must
        // still disable the button.
        applyEnablement(to);

        // ─────────────────────────────────────────────────────────────────
        // A SELF-TRANSITION DOES NOT *ENTER* ANYTHING, AND THIS LINE IS A BUG
        // FIX THAT STEP 18's GESTURE MATRIX CAUGHT.
        //
        // §10.2 is "entering a state starts the work". §10.1's table has
        // exactly one self-transition — `SPINNING: { STOP_PRESSED: 'SPINNING' }`,
        // annotated in the architecture itself as "legal here, but changes no
        // state" — and until step 18 nothing could send it, so this subscriber
        // had never been called with `to === from`.
        //
        // **WITHOUT THIS RETURN, EVERY STOP PRESS STARTED A SECOND PAID
        // ROUND.** `#onEnterState('SPINNING')` calls `motion().start()` and
        // `requestSpin(...)`, so a tap in `SPINNING` debited the player again
        // and left an unresolved round on the server — and it did it silently,
        // because the reels were already turning and the second payload simply
        // overwrote the first. Measured: the matrix's "tap in SPINNING" row
        // read `requests: 1` where it had to read `requests: 0`.
        //
        // It is the mirror of step 17's nested-send fix: there, a listener was
        // told about a state the machine had already left; here, a listener was
        // told to enter a state it had never left.
        // ─────────────────────────────────────────────────────────────────
        if (to === from) return;

        // §10.2: entering a state STARTS the work; the work reports back with
        // an event. The machine never polls, and this is the only place any
        // work is started.
        // Step 22: the bet is handed over as a READER, not a number, so the
        // `SPINNING` entry reads the level at the moment of the press — and
        // only then. A level change after that cannot reach a round already
        // asked for (test G).
        void this.#onEnterState(to, host, scene, fsm, () => ({
          level: betLevel,
          coins: lockedBet()?.totalBet ?? ladder[betLevel],
          free: lockedBet() !== null,
        }));
      });

      // §10.6's overlay. DEV only, dynamic import, same posture as the layout
      // outlines above: Vite substitutes `false` in a production build, Rollup
      // drops the branch, and `ui/FsmOverlay.ts` never enters the graph.
      if (import.meta.env.DEV) {
        void import('../ui/FsmOverlay').then(({ installFsmOverlay }) => {
          // The import resolves a microtask later, by which time the player may
          // already have left. The same guard every continuation here checks —
          // and `this.#fsm !== fsm` catches a re-entry, which `#host` alone
          // would not.
          if (this.#host !== host || this.#fsm !== fsm) return;
          this.#fsmOverlay = installFsmOverlay(host, fsm);
        });
      }

      // TEMPORARY DEBUG HANDLE — and at this step it is the DELIVERABLE, because
      // §13 row 13's done-when is "typing [5,4,7,6,2] puts exactly the symbols
      // you can trace by hand in the strips" and this is what is typed into.
      //
      // IT LIVES HERE BECAUSE THIS IS THE ONLY OBJECT THAT HOLDS BOTH HALVES.
      // The model can turn offsets into ids and cannot draw; the scene can draw
      // ids and must never see a reelset. The conversion is one line and it
      // belongs to the wiring, the way `main.ts` owns the wiring for the page.
      //
      // `window.reels` joins `window.game`, `window.slot`, `window.topBar` and
      // `window.stageFit`, and like all of them it is nulled by `teardown`, so a
      // read after leaving is `null` rather than a handle onto a dead screen.
      // Step 14 replaces the typing with an RNG on the server, and step 15
      // replaces the handle with a real spin button; both delete this block.
      //
      // STEP 16 MOVED ITS `offsets` BOOKKEEPING INTO `ReelSpin`. There used to
      // be a local `offsets` here, updated beside every `setGrid`. There cannot
      // be two of those now: the motion decides where the reels come to rest,
      // so if this file also remembered it, a landing and a console poke would
      // be two writers of one fact and they would drift the first time a spin
      // failed. `window.reels.offsets()` now reads the one copy.
      window.reels = {
        setOffsets: (next: readonly number[]) => {
          // The motion validates the reel COUNT and the model validates each
          // stop against its OWN strip's length (§8.2) on the first symbol it
          // is asked for. A bad number throws by name and says which reel.
          scene.motion().placeAt(next);
          return this.#readGrid(scene.reels().readCells());
        },
        offsets: () => [...scene.motion().stops()],
        cells: () => scene.reels().readCells(),
        grid: () => this.#readGrid(scene.reels().readCells()),
        setMasked: (masked: boolean) => {
          scene.reels().setMasked(masked);
        },
      };
      // TEMPORARY DEBUG HANDLE — the spin's half of the pair above. `window
      // .reels` says what is on screen; this says what asked for it, and the
      // step's headline check is that the two agree.
      //
      // `press()` SENDS THE SAME EVENT THE SPRITE SENDS, so a console press is
      // subject to the same table as a real one. A debug affordance that could
      // do something the button cannot would be measuring a different program.
      window.spin = {
        last: () => this.#lastResult,
        error: () => this.#lastError,
        // DERIVED FROM THE MACHINE, not from a flag — the flag is gone. "Busy"
        // means a round is in flight: it has been asked for and has not
        // finished arriving on screen. `PRESENTING` is deliberately NOT busy —
        // the round is over and the player may spin again (`PRESENTING` has a
        // `SPIN_PRESSED` row) — and neither is `ERROR`, where the round has
        // ended badly and the machine is waiting for step 23.
        busy: () =>
          fsm.state === 'SPINNING' || fsm.state === 'STOPPING' || fsm.state === 'EVALUATING',
        press: () => {
          fsm.send('SPIN_PRESSED');
        },
        round: () => this.#round,
        recovery: () => {
          const r = this.#recovery;
          return r === null ? null : { attempts: r.attempts(), pauses: r.pauses(), pendingTimers: r.pendingTimers(), finished: r.finished() };
        },
        announcing: () => this.#announcing,
        watchdogArmed: () => this.#watchdog !== null,
        // STEP 49 (debt 128), DEV proof only: is the landing net armed, and turn it on/off.
        landingNetArmed: () => this.#landingNet !== null,
        landingNet: (on: boolean) => {
          this.#landingNetOn = on;
        },
      };
      // TEMPORARY DEBUG HANDLE — the machine. §10.6's overlay is the picture;
      // this is the instrument. It is how the 7 x 11 legality matrix is taken,
      // and it is the ONLY way to reach `RECOVER` and `RECOVERING`'s two rows
      // at this step, because nothing fires them (see `#onEnterState`).
      window.fsm = {
        // A GETTER, NOT A METHOD, so that `window.fsm.state` reads like the
        // machine's own property — and so that `window.fsm.state = 'IDLE'`
        // typed into the console does NOTHING, which is §10.2's first
        // discipline demonstrated rather than asserted. A getter with no setter
        // silently discards the write in the console's sloppy mode; the
        // machine's `#state` is a private field and was never reachable.
        get state(): SpinState {
          return fsm.state;
        },
        send: (event: SpinEvent) => fsm.send(event),
        history: () => fsm.history(),
        ignoredSinceChange: () => fsm.ignoredSinceChange(),
        ignoredTotal: () => fsm.ignoredTotal(),
        listeners: () => fsm.listenerCount(),
        subscribe: (listener: SpinListener) => fsm.onChange(listener),
        // §10.3's expression, exposed so it can be tabulated for all seven
        // states WITHOUT a spin running. A derivation that can only be observed
        // during a real spin is indistinguishable from a coincidence.
        enablementFor,
        // The table and its derived lists, so a test walks the real seven and
        // the real eleven rather than a list somebody typed twice.
        states: SPIN_STATES,
        events: SPIN_EVENTS,
        transitionCount: TRANSITION_COUNT,
        table: transitions,
        // A machine with no game attached, for driving the states by hand
        // without firing any of `#onEnterState`'s effects.
        detached: () => new SpinFsm(),
      };
      // TEMPORARY DEBUG HANDLE — step 18's three controls, so the gesture
      // matrix, the slam arithmetic and the turbo toggle can be measured
      // without a pointer. `gesture()` goes through `intentFor` and `send`, NOT
      // around them, so a console gesture is subject to exactly the tables a
      // real one is.
      window.controls = {
        gesture: (g: Gesture) => {
          const before = fsm.state;
          // Step 26: the console gesture is admitted exactly as a finger is.
          if (!this.#connection.input(g)) {
            return { intent: { event: null, autoplay: null }, from: before, to: fsm.state, face: faceFor(fsm.state) };
          }
          const intent = intentFor(g, fsm.state, { autoplay: autoplay?.running() ?? false });
          perform(intent);
          return { intent, from: before, to: fsm.state, face: faceFor(fsm.state) };
        },
        intentFor: (g: Gesture, state: SpinState) =>
          intentFor(g, state, { autoplay: autoplay?.running() ?? false }),
        table: SPIN_BUTTON_INTENTS,
        enablementFor,
        faceFor,
        turbo: () => turbo,
        setTurbo: (on: boolean) => {
          if (turbo !== on) {
            turbo = on;
            scene.setTurbo(turbo);
            scene.motion().timeScale(turbo ? timing.timeScale.turbo : timing.timeScale.normal);
          }
          return turbo;
        },
        autoplay: () => autoplay?.running() ?? false,
        wantsStop: () => scene.motion().wantsStop(),
        holdMs: timing.holdToAutoplay,
        pressing: () => recogniser.pressing(),
        pointerListeners: () => recogniser.listenerCount(),
        slamByRuling: () => scene.motion().debugSlamByRuling(),
      };
      // TEMPORARY DEBUG HANDLE — the win reading and the presentation.
      // `present` and the machine's `PRESENTING` entry are the same `#present`.
      window.win = {
        reading: () => {
          const w = this.#wins;
          if (w === null) return null;
          return {
            totalWin: w.totalWin,
            lines: w.lineWins.map((e) => ({ line: e.line, symbol: e.symbol, count: e.count, cells: e.cells })),
          };
        },
        present: (result) => {
          const balances =
            result.balance !== undefined && result.balanceAfterBet !== undefined
              ? { balanceAfterBet: result.balanceAfterBet, balance: result.balance }
              : null;
          this.#present(readWins(result), balances);
        },
        state: () => presentation.state(),
        frames: () => scene.winOverlay().visibleFrames(),
        box: () => scene.winBoxText(),
        counts: () => scene.winOverlay().counts(),
      };
      // TEMPORARY DEBUG HANDLE — the bet stepper (step 22). `step` IS `stepBet`,
      // the function the sprites call, so the console obeys the same verdict.
      window.bet = {
        level: () => betLevel,
        ladder: () => ladder,
        coins: () => ladder[betLevel],
        step: (delta: -1 | 1) => stepBet?.(delta) ?? false,
        pressed: () => this.#pressedBet,
        lastAsk: () => this.#lastAsk,
        view: () => scene.betStepper(),
      };
      // TEMPORARY DEBUG HANDLE — the motion. It forwards to `ReelSpin` and adds
      // nothing, so there is no second implementation of anything here: a
      // console measurement and the running game read the same object.
      window.motion = {
        timeScale: (next?: number) => scene.motion().timeScale(next),
        clock: () => scene.motion().clock(),
        manual: (on: boolean) => scene.motion().manual(on),
        // STEP 20: the SCENE's step, which advances the presentation's clock
        // by the same delta as the reels. Stepping only the reels would freeze
        // the stages under a manual clock, and test F could not be taken.
        step: (deltaMs: number) => {
          scene.step(deltaMs);
        },
        sample: () => scene.motion().sample(),
        landings: () => scene.motion().landings(),
        profile: () => scene.motion().profile(),
        spinning: () => scene.motion().spinning(),
        // Step 18. The motion's STOP, reachable without a gesture — because at
        // normal latency the gesture cannot reach it at all (see the step doc's
        // finding on `SPINNING`'s width). The arithmetic is measured here; the
        // end-to-end path is measured through the button against a slow server.
        requestStop: () => scene.motion().requestStop(),
        wantsStop: () => scene.motion().wantsStop(),
        // STEP 49 (debt 128), DEV only: plant a throw in the NEXT landOn.
        throwOnNextLanding: (where: 'before' | 'after') => {
          scene.motion().debugThrowOnNextLanding(where);
        },
      };

      // TEMPORARY DEBUG HANDLE, assigned where the scene is actually made — the
      // same placement and the same reasoning as `window.lobby` in main.ts. It
      // points at the CURRENT scene, and `teardown` nulls it, so a read after
      // leaving is `null` rather than a stale object that answers questions
      // about a screen that is gone.
      window.game = scene;

      // STEP 93 (ARCHITECTURE §6.7): THIS GAME'S OWN CLIENT CODE, attached beneath the
      // cover so that what it shows first (a line on the plate, held controls) is in
      // the game's first frame. With none, `enter` keeps the declaration and stops.
      const mount = host.parentElement ?? host;
      const popup = (): GamePopupView => (this.#gamePopup ??= createGamePopup(mount, this.#shell));
      const seam = createGameSeam(
        gameClient?.attach ?? null,
        {
          idle: () => this.#host === host && fsm.state === 'IDLE',
          ready: () => this.#connection.state === 'READY',
          startRound: () => {
            fsm.send('SPIN_PRESSED');
          },
          stopAutoplay: () => {
            autoplay?.stop();
          },
          controlsChanged: () => {
            applyEnablement(fsm.state);
          },
          setPlate: (text) => {
            if (text === null && this.#gamePlate === null) return;
            (this.#gamePlate ??= createGamePlate(host, pack)).write(text);
          },
          showPopup: (view, pressed) => {
            popup().show(view, pressed);
          },
          hidePopup: () => {
            this.#gamePopup?.hide();
          },
          showTotal: (label, coins) => {
            presentation.notice(totalText(label, coins));
          },
          after: (ms, then) => {
            const timer = setTimeout(then, ms);
            return () => {
              clearTimeout(timer);
            };
          },
          // Called as a plain function: handed over bare, a browser's `queueMicrotask` throws
          // "Illegal invocation" when called as a method of this object (Node's does not).
          soon: (then) => {
            queueMicrotask(then);
          },
          warn: (message, error) => {
            log.warn(message, error ?? '');
          },
        },
        timing.recoveryBackoff,
      );
      this.#seam = seam;
      this.#redraw = () => {
        applyEnablement(fsm.state);
      };
      window.gameSeam = {
        read: () => ({ attached: seam.attached, held: seam.held, nextRound: seam.nextRound(), plate: this.#gamePlate?.read() ?? null, popup: this.#gamePopup?.read() ?? null }),
      };
      seam.enter(state);

      // STEP 69 (L1, L2, L6): THE SCENE, BUILT BENEATH THE COVER, GOES ON THE GPU
      // (Pixi's prepare system), the cover holds until it has been up 0.8 s, and
      // the game is revealed in one frame.
      const gpu = await scene.uploadToGpu();
      if (this.#host !== host) return;
      if (import.meta.env.DEV) log.scene(() => `${this.#gameId}: ${String(gpu.sheets)} preloaded sheets on the GPU (${String(gpu.bytes)} bytes at 4 per pixel) · the visit holds ${String(preloader.stats().files)} pictures, ${String(preloader.stats().decodedBytes)} bytes decoded`);
      await cover?.hold();
      if (this.#host !== host) return;
      cover?.reveal();
      this.#seam?.revealed(); // step 93: a round the game asked for on entry may start now
    } catch (error) {
      if (this.#host !== host) return;
      // A screen that cannot start (an unknown game, a config that never came)
      // says so on screen: the cover lifts so the error box can be read.
      cover?.reveal();
      this.#fail(host, error);
    }
  }

  /**
   * §10.2's SECOND DISCIPLINE: ENTERING A STATE STARTS THE WORK; THE WORK
   * REPORTS BACK WITH AN EVENT. THE MACHINE NEVER POLLS.
   *
   * **THIS METHOD REPLACED `#spin`, WHICH IS DELETED.** Step 16's `#spin` was
   * one linear method — guard, flag, start, await, land, balance, finally — and
   * its own doc called the guard a stopgap. What that shape could not express
   * is that the same work has to be startable from more than one predecessor:
   * `STOPPING` is entered from `SPINNING` when the result arrives AND from
   * `RECOVERING` when a recovered round is found (§7.6, step 23), and a linear
   * method would need the second path bolted on beside the first. Here it is
   * one `case` that does not care how it was reached.
   *
   * **NOTHING IN HERE DECIDES WHAT IS LEGAL.** Every branch either does its
   * work and sends an event, or does nothing. The table decides; this reacts.
   * That is the split §10.2 is describing when it says double spins and
   * stop-during-evaluate "die here rather than in five scattered guard
   * clauses".
   *
   * THE TWO GUARDS EVERY CONTINUATION CHECKS, and why there are two. `#host
   * !== host` catches the player leaving. `#fsm !== fsm` catches them leaving
   * AND COMING BACK — a new screen with a new machine, where `#host` has been
   * reassigned to a live element and would let a dead round's continuation
   * drive the live one. Step 12 established the first; the second is new here
   * because this is the first step where a continuation outlives a whole round.
   */
  async #onEnterState(
    state: SpinState,
    host: HTMLDivElement,
    scene: GameScene,
    fsm: SpinFsm,
    bet: () => { readonly level: number; readonly coins: number; readonly free: boolean },
  ): Promise<void> {
    const mine = (): boolean => this.#host === host && this.#fsm === fsm;

    switch (state) {
      case 'SPINNING': {
        // ───────────────────────────────────────────────────────────────
        // THE REELS START HERE, BEFORE THE REQUEST. §10.1.1.
        //
        // "The reels start turning the instant the button is pressed and spin
        // indefinitely. The result does not start the spin — it only decides
        // where the reels stop." Unchanged from step 16, and it is why
        // `SPIN_REQUESTED` is not a state.
        // ───────────────────────────────────────────────────────────────
        // THE WIN GOES ON THE PRESS, NOT ON THE LANDING (step 19). §11.2:
        // `PRESENTING` lasts until the player spins again, and this is "again".
        // First, before the reels move, so the frames never sit over symbols
        // that are already scrolling away from under them. STEP 20: it is the
        // presentation's `end()` now — which also LANDS any money still rolling
        // on its target (§9.6 rule 2) before the next round begins.
        this.#presentation?.end();
        this.#wins = null;

        // ───────────────────────────────────────────────────────────────
        // THE BET, TAKEN AT THE PRESS — AND THE PREDICTION (step 22, §7.5).
        //
        // Read ONCE, here. The index goes to the server; the coins go to the
        // top bar as a GUESS: "the balance in the top bar drops by the bet
        // immediately, before any server has been heard from … a top bar that
        // waits for a round trip feels dead." The pill's 250 ms count-down and
        // its pop therefore fire NOW, on the press, where step 21 had them at
        // `EVALUATING` because there was no prediction yet.
        //
        // It is AFTER `presentation.end()` on purpose: ending the last win lands
        // any money still rolling on its target (§9.6 rule 2), so the guess is
        // taken from a settled server number, never from a number mid-rollup.
        // ───────────────────────────────────────────────────────────────
        const { level, coins, free } = bet();
        this.#pressedBet = { level, coins };
        // STEP 93 (§19.6): a FREE round takes no bet, so none is predicted off the balance.
        if (!free) this.#onPredictedDebit(coins); // ← THE PREDICTION. `EVALUATING` replaces it.
        this.#landing = null;
        this.#seam?.roundStarted();

        scene.motion().start();

        // MINTED HERE, ONE PER ENTRY TO `SPINNING`. `newClientRoundId` lives
        // beside the interface and is deliberately not called by the
        // implementation: the decision "this is a new round rather than a
        // retry" is the caller's, and §7.1 makes the id a PARAMETER of
        // `requestSpin` for exactly that reason. Step 23 re-sends the SAME id
        // after a failure, which is what makes a retry safe (step 14: one
        // debit, one roll, one record).
        const clientRoundId = newClientRoundId();

        // ───────────────────────────────────────────────────────────────
        // THE ROUND IN FLIGHT, AND ITS WATCHDOG (step 23).
        //
        // §7.6: "After 8 seconds with no answer the client fires
        // `REQUEST_FAILED`." Armed HERE, on the press, on the WALL clock — a
        // turbo spin gets the same 8,000 ms a normal one does (ruling 1; the
        // reason is written beside `timing.spinTimeout`). `#lastResult` is
        // cleared so that nothing below can land on the PREVIOUS round's stops.
        // ───────────────────────────────────────────────────────────────
        const round: RoundInFlight = {
          clientRoundId,
          level,
          coins,
          declared: this.#entryState?.nextRound ?? NEXT_ROUND_PAID,
          pressedAt: performance.now(),
          failure: null,
          recovered: null,
          dropped: false,
          abandon: new AbortController(),
        };
        this.#round = round;
        this.#lastResult = null;
        this.#armWatchdog(round, fsm);
        if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] press · level ${String(level)} · ${coins.toLocaleString('en-US')} predicted off the bar · reels started · request sent · watchdog ${String(timing.spinTimeout)} ms`);

        try {
          // `level` IS AN INDEX, read at the press above — the stepper's, since
          // step 22. What it costs is the server's answer (§9.4, §7.4).
          const result = await this.#spins.requestSpin(level, clientRoundId, round.abandon.signal);
          if (!mine()) {
            // LEFT MID-SPIN (step 22). The round's continuation still returns
            // without driving anything — but it hands the SERVER's final balance
            // out first. The press put a prediction in the page-level top bar,
            // and CLAUDE.md is exact: the number shown before a result arrives
            // "is a prediction that every server message overwrites". Dropping
            // this one would leave the guess on the lobby's bar with no server
            // message coming to replace it. `balance`, not `balanceAfterBet`:
            // there is no Stage A to roll the win, and the money is real.
            if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] reply arrived after the screen was left · balance ${result.balance.toLocaleString('en-US')} handed to the bar`);
            this.#onServerBalance(result.balance);
            return;
          }

          // A LATE REPLY (step 23). The watchdog already failed this round and
          // recovery owns it now; recovery will be told the same result by the
          // server, so this copy drives nothing. Without this check a reply at
          // 8.1 s would send `READY_TO_STOP` into `RECOVERING` (ignored by the
          // table — but it would also have overwritten `#lastResult` under
          // recovery's feet).
          if (this.#round !== round || round.failure !== null) {
            log.warn(`[game] a reply arrived for round ${clientRoundId} after it had failed; recovery owns it.`);
            return;
          }
          this.#clearWatchdog();
          // STEP 90: the server's word on the state after this round, kept (D64-2: absent = none, paid).
          this.#entryState = entryStateAfter(this.#gameId, result);

          // RECORDED BEFORE THE REELS LAND, deliberately: the headline test
          // logs `result.reelStops` here and reads the grid off the display
          // objects after the animation finishes, so the two sides of the
          // comparison are separated by three and a half seconds of motion.
          this.#lastResult = result;
          if (import.meta.env.DEV) log.spin(() => `[${rid(clientRoundId)}] result after ${String(Math.round(performance.now() - round.pressedAt))} ms · stops [${result.reelStops.join(',')}] · win ${result.totalWin.toLocaleString('en-US')} · ${String(result.events.length)} events → READY_TO_STOP`);

          // ─────────────────────────────────────────────────────────────
          // `READY_TO_STOP` — AND IT FIRES ON ARRIVAL, NOT ON BOTH CONDITIONS
          //
          // §10.1.1 says it "fires when two conditions are both true — the
          // minimum spin time has elapsed AND the result has arrived. Whichever
          // happens second fires it." **Both conditions are real; only one of
          // them is an event, and that is the owner's ruling.**
          //
          // The minimum spin time stays where the arithmetic that makes it true
          // already lives: `ReelSpin.landOn`'s
          // `max(timing.minSpin, answered + stopEase + POOL_FILL_MS)`.
          //
          // **THE REASON IT CANNOT MOVE INTO THE MACHINE.** `minSpin` is 1,400
          // ms and it is when reel 1 LANDS — the ease has to END there, not
          // begin there. A machine-side threshold would therefore have to fire
          // at 1,050 ms, which is `minSpin - stopEase`: a number §11.3 does not
          // contain, that appears in no document, and that nobody reading
          // `transitions.ts` in a year could explain. Worse, it would be a
          // SECOND place the network budget is expressed, and the two would
          // drift the first time `stopEase` changed.
          //
          // A reader of `transitions.ts` cannot see any of this, which is
          // exactly why it is an errata line as well as a comment — see
          // ERRATA-design-brief.md.
          // ─────────────────────────────────────────────────────────────
          fsm.send('READY_TO_STOP');
        } catch (error) {
          // ─────────────────────────────────────────────────────────────
          // THE REQUEST FAILED: ASK. NEVER REVERT. §7.5, and step 22's.
          //
          //   request failed → revert to the pre-spin balance    ← a guess,
          //                                     wrong exactly when the round
          //                                     DID happen and the reply was lost
          //   request failed → ask the server what the balance is ← never wrong
          //
          // Until step 22 a failed spin left the balance untouched, and that was
          // right, because nothing had changed it. The press's prediction broke
          // that — the bar now shows the balance minus the bet — so the step
          // that made the divergence closes it: ONE request, one authoritative
          // number, straight into the model. It is NOT §7.6's round query, NOT
          // `RECOVERING` and NOT a retry; all three are step 23's.
          //
          // BEFORE the `mine()` check, deliberately: the wallet is the page's,
          // not this screen's, and a player who left mid-spin still has a guess
          // on the lobby's bar that only a server number may replace.
          //
          // STEP 23: ONLY FOR A LEFT SCREEN NOW. On a live screen the failure
          // goes to `RECOVERING`, whose round query carries the balance in every
          // answer — so the recovery's own number replaces the prediction, and
          // a separate ask here would be a second request for the same fact
          // (debt 43's answer). A left screen has no recovery, so it still asks.
          if (!mine()) {
            void this.#askBalance();
            return;
          }
          // Already failed by the watchdog: recovery owns the round.
          if (this.#round !== round || round.failure !== null) return;
          log.error('[game] spin failed:', error);
          this.#lastError = error instanceof Error ? error.message : String(error);
          this.#failRound(round, 'request failed', fsm);
        }
        return;
      }

      case 'STOPPING': {
        const result = this.#lastResult;
        if (result === null) {
          // ONLY REACHABLE BY HAND. Since step 23 both real routes here carry a
          // result: `READY_TO_STOP` is sent after `#lastResult` is set, and
          // recovery's `RESULT_FOUND` is sent after it sets the recovered one.
          // `#lastResult` is cleared at every press, so a `RESULT_FOUND` typed
          // into the console lands here rather than on the PREVIOUS round's
          // stops. It is a refusal, not a fallback: landing the reels on stops
          // nobody fetched would be the client deciding an outcome.
          log.warn(
            '[fsm] STOPPING was entered with no result to land on — RESULT_FOUND was sent ' +
              'by hand, not by recovery. The reels are left turning.',
          );
          return;
        }
        // Unchanged from step 16, including the `Math.max` inside it — see
        // `READY_TO_STOP` above for why the budget lives there.
        const landing = this.#round;
        if (import.meta.env.DEV) log.spin(() => `[${rid(landing?.clientRoundId)}] landing on [${result.reelStops.join(',')}]${landing?.recovered ? ' — LATE, from recovery' : ''}`);
        // STEP 49 (debt 128): THE SAFETY NET, armed BEFORE the landing and
        // ABOVE it. `landOn` is not wrapped in a try: its guard is never caught,
        // softened or widened (step 18), so a throw still rejects this handler
        // and surfaces in the console as it always did. What changes is that the
        // round no longer waits for an event that cannot come — see `#armLandingNet`.
        this.#armLandingNet(landing, result.reelStops, fsm, scene);
        await scene.motion().landOn(result.reelStops);
        this.#clearLandingNet();
        if (!mine()) return;
        if (import.meta.env.DEV) log.spin(() => `[${rid(landing?.clientRoundId)}] reels down → REELS_LANDED`);
        fsm.send('REELS_LANDED');
        return;
      }

      case 'EVALUATING': {
        // The round RESOLVES here, whichever way it arrived — straight from
        // `SPINNING`, or late through `RECOVERING` (step 23).
        const resolving = this.#round;
        this.#round = null;
        const result = this.#lastResult;
        if (result === null) {
          log.warn('[fsm] EVALUATING was entered with no result. Sending NO_WINS.');
          fsm.send('NO_WINS');
          return;
        }

        // §7.5's OVERWRITING MESSAGE. **STEP 16 PUT THIS AFTER THE REELS LAND
        // AND THAT BEHAVIOUR IS KEPT BYTE FOR BYTE** — it is simply expressed
        // as "on entering EVALUATING" now instead of "after the await". The
        // reason is unchanged and still load-bearing: the top bar counting the
        // win up to three seconds before the reels showed it would tell the
        // player the outcome ahead of the animation whose whole job is to
        // reveal it.
        //
        // STEP 20 — RULING 1, AND `balanceAfterBet` HAS ITS FIRST READER.
        //
        // Until now this line wrote `result.balance`, and its comment said the
        // reader of `balanceAfterBet` would be step 21. §11.2 puts the rollup in
        // Stage A, which is this step, so: SNAP the model to the server's
        // `balanceAfterBet` here, and let Stage A roll the display to the
        // server's `balance` (see `WinPresentation.present`). Two authoritative
        // numbers in sequence and NO ARITHMETIC — never `current + totalWin`,
        // which gives the same answer on every honest payload and is therefore
        // a bug nobody could see. Test C proves the endpoint is the payload's.
        //
        // STEP 21 — THIS TRANSITION IS NOW VISIBLE, AS §9.6's DEBIT. There is no
        // optimistic debit yet, so the model going from the old balance to
        // `balanceAfterBet` HERE is the bet leaving, and the pill counts it down
        // in `rollup.debit` (250 ms) with the neutral pop. On a loss it plays in
        // full; on a win the credit below begins in the same tick and §9.6 rule
        // 2 lands the debit on its target and rolls up from there, so the bet
        // barely shows — "the bet leaving is not an event". §12.2 calls this
        // moment a SNAP, and that word describes the world AFTER step 22: once
        // the client has already predicted `balanceAfterBet` on the press, this
        // assignment carries the number the pill is already showing, and it
        // becomes the invisible reconciliation §12.2 means. Step 22 moves the
        // visible debit to the press.
        //
        // STEP 22 — AND NOW IT IS THAT RECONCILIATION. The press predicted
        // `balance − bet`; this line is the AUTHORITY that replaces the guess
        // wholesale (`TopBarModel`'s setter drops the prediction whatever it
        // was). In part 1 the two numbers agree — one session, one wallet — so
        // the shown number does not move and nothing animates. When they do NOT
        // agree (part 2; test C's fabricated payload), the pill goes to the
        // server's number, because this is the only one it keeps.
        //
        // STEP 29 — FOR EVERY ROUND, including one found after a drop. Step 27
        // withheld a found round's balances here (they were a closed wallet's,
        // `sameSession: false`) and wrote the server's current number instead.
        // The round settled into the PLAYER's wallet now, so its
        // `balanceAfterBet` is this player's money and goes in like any other.
        this.#onServerBalance(result.balanceAfterBet);

        // STEP 30 — §9.7's THREE NUMBERS, WRITTEN WHERE THE BALANCE IS. On the
        // landing, not the press: the same moment the round's money becomes
        // visible, so the bar never moves before the reels say why. A result
        // stored before step 30 (a recovery or a replay of a pre-30 round)
        // carries no `progress` — the field is required for every round since,
        // and this guard is the only concession to the rows that predate it.
        if ((result as Partial<SpinResult>).progress !== undefined) this.#onServerProgress(result.progress);

        // §12.4's DISPATCH, ONCE PER RESULT (step 19). Every event is read here,
        // on a loss as much as on a win, so an event type nothing handles is
        // refused on the spin that carried it — a throw in development, a log
        // in production — rather than only on spins that happened to win.
        const wins = readWins(result);
        this.#wins = wins;
        // STEP 30: the kernel's second event. Printed with the numbers it
        // arrived with; the banner, sound and badge animation hang here later.
        for (const up of wins.levelUps) {
          // STEP 52: the popup — with every rung this level-up opened, by the
          // config's gate: opens above the old level, at or below the new one.
          const gate = this.#gate;
          const unlockedBets = gate === null ? [] : gate.ladder.filter((_, i) => {
            const at = gate.minPlayerLevels[i] ?? Number.POSITIVE_INFINITY;
            return at > up.from && at <= up.to;
          });
          this.#onLevelUp({ from: up.from, to: up.to, unlockedBets });
          if (import.meta.env.DEV) log.level(() => `[${rid(resolving?.clientRoundId)}] LEVEL UP ${String(up.from)} → ${String(up.to)} (the event) · now level ${String(result.progress.level)}, xp ${result.progress.xp.toLocaleString('en-US')} / ${result.progress.xpToNext === null ? 'MAX' : result.progress.xpToNext.toLocaleString('en-US')} (the three numbers) · xpGained ${result.xpGained.toLocaleString('en-US')}`);
        }
        if (import.meta.env.DEV) log.spin(() => `[${rid(resolving?.clientRoundId)}] resolved · ${wins.lineWins.length === 0 ? 'a loss' : `win ${wins.totalWin.toLocaleString('en-US')} over ${String(wins.lineWins.length)} lines`} · balanceAfterBet ${result.balanceAfterBet.toLocaleString('en-US')} → balance ${result.balance.toLocaleString('en-US')}`);

        // THE ONE DECISION THIS STATE MAKES, AND IT IS READ OFF THE PAYLOAD.
        // §12.2: `events` is "an ordered list of things that happened", one
        // `lineWin` per winning line. No paytable, no payline table, no
        // threshold, no arithmetic on money — §12.3's line holds here as it
        // does everywhere else in the presentation.
        //
        // CHANGED AT STEP 19 FROM `result.events.length > 0` TO THE LINE WINS
        // THAT WERE READ. Identical today — every event is a `lineWin` — and
        // different the day one is not: in production an unrecognised event is
        // logged and skipped, and a result carrying only that must not enter
        // `PRESENTING` with nothing to frame.
        // STEP 93 (§6.7): the game's own client code sees the landed round first, and may
        // say how it is shown. Null for a game with none: shown as any round.
        this.#landing = this.#entryState === null ? null : (this.#seam?.landed(result, this.#entryState) ?? null);

        if (wins.lineWins.length === 0) {
          // A LOSS. There is no Stage A to roll anything, so the second server
          // number goes straight in — `balance`, never a computation (on an
          // honest loss it equals `balanceAfterBet`, which is why computing it
          // would be invisible). Then §11.2's rotating message, and `NO_WINS`
          // takes the machine `EVALUATING → IDLE`.
          this.#onServerBalance(result.balance);
          // STEP 93: a game's running figure stays up through a round that wins nothing.
          const running = this.#landing?.winBox ?? null;
          // STEP 98 (Q62): or the game's own words, where a loss message would read wrong.
          const words = this.#landing?.insteadOfLoss ?? null;
          if (running === null && words === null) this.#presentation?.loss();
          else if (running === null) this.#presentation?.notice(words ?? '');
          else this.#presentation?.notice(totalText(running.label, running.to));
          fsm.send('NO_WINS');
          return;
        }
        fsm.send('WINS_FOUND');
        return;
      }

      case 'ERROR': {
        // ─────────────────────────────────────────────────────────────────
        // THE REELS KEEP SPINNING. STEP 23 — A REVERSAL OF STEP 16.
        //
        // Step 16 called `motion().abort()` here and ran the reels down onto the
        // grid from before the press, because a failure had nowhere else to go
        // (debt 20). §7.6: "The reels are still spinning behind the overlay —
        // which is honest, because the round genuinely is unresolved." So
        // nothing touches the motion. The reels stop when recovery says WHERE:
        // on the round's real offsets if it settled (`RESULT_FOUND → STOPPING`),
        // or snapped back if the server never saw it (`NO_ROUND`).
        //
        // WHAT THIS STATE DOES, ON ENTRY (§10.2: entering starts the work):
        //   - AUTOPLAY IS ALREADY OFF. §10.4's controller cancels itself on
        //     `REQUEST_FAILED` (`Autoplay.ts`, step 18) — confirmed, not rebuilt.
        //   - THE SPIN BUTTON AND THE STEPPER ARE ALREADY DARK: §10.3 lists
        //     neither `ERROR` nor `RECOVERING`, and `applyEnablement` ran on the
        //     transition. No guard is added.
        //   - THE MESSAGE goes in the win box (ruling 4: there is no overlay art).
        //   - `RECOVER` IS SENT. From inside `REQUEST_FAILED`'s notification, so
        //     run-to-completion QUEUES it and the drain enters `RECOVERING` after
        //     every listener has heard about `ERROR` — the second sender from
        //     inside a notification since run-to-completion landed (the first is
        //     autoplay's `SPIN_PRESSED`). `assertIsRow` is watched for it.
        //
        // **`ERROR` IS NO LONGER TERMINAL. THAT CLOSES DEBT 23.** Step 17 left
        // `RECOVER` unfired on purpose, because the thing that would answer it
        // did not exist, and an event that asserts what nobody established is
        // a check that cannot fail. It exists now: `RECOVERING` asks.
        // ─────────────────────────────────────────────────────────────────
        this.#presentation?.notice(NOTICE_CHECKING);
        fsm.send('RECOVER');
        return;
      }

      case 'RECOVERING': {
        // ─────────────────────────────────────────────────────────────────
        // §7.6's QUESTION: "what is the state of round <clientRoundId>?"
        // Step 23, ruling 3.
        //
        //   SETTLED → "the spin did happen. Land the reels on those offsets,
        //              play the presentation, show that balance." → STOPPING
        //   UNKNOWN → "it never reached the server. Snap the reels back to the
        //              previous grid, show that balance." → IDLE
        //
        // `recoverRound` keeps asking, on `timing.recoveryBackoff`, while the
        // question cannot be answered — the query failed, timed out, or the
        // round was `OPEN` — and the machine STAYS HERE while it does. No new
        // row: §10.1 gives `RECOVERING` two exits, and retrying is not a third.
        // ─────────────────────────────────────────────────────────────────
        const round = this.#round;
        if (round === null) {
          // Only reachable by hand (`window.fsm.send` along a made-up path).
          // There is no round to ask about, and inventing an answer would be
          // the client deciding an outcome.
          log.warn('[fsm] RECOVERING was entered with no round in flight. Nothing to ask about.');
          return;
        }
        this.#startRecovery(round, fsm, scene, mine);
        return;
      }

      case 'PRESENTING': {
        // ───────────────────────────────────────────────────────────────
        // §11.2's TWO STAGES (step 20; step 19 was the static first draft).
        //
        // Stage A lights the union of every line's cells and rolls the box and
        // the balance on one 500 ms clock, then holds 400 ms. Then, in MANUAL
        // play, Stage B cycles the lines in §12.2's order forever — it is
        // ENTERED AND IT STAYS, §10.1.1: `PRESENTING` "no longer ends by itself
        // in manual play". In AUTOPLAY there is no Stage B: `autoPause`, then
        // `PRESENTATION_DONE`. **That closes debt item 26** — autoplay no longer
        // stalls on a win. See `WinPresentation.ts`.
        // ───────────────────────────────────────────────────────────────
        const wins = this.#wins;
        if (wins === null || wins.lineWins.length === 0) {
          // Only reachable by hand (`window.fsm.send` along a made-up path).
          // Refused rather than invented: there is nothing the server said to
          // show.
          log.warn('[fsm] PRESENTING was entered with no line wins read. Nothing to show.');
          return;
        }
        const result = this.#lastResult;
        // (Step 27 passed `null` here for a round from an ended session, so the
        // pill did not move; step 29 removed that case with its reason.)
        this.#present(
          wins,
          result === null ? null : { balanceAfterBet: result.balanceAfterBet, balance: result.balance },
          this.#landing?.winBox ?? null,
        );
        return;
      }

      case 'IDLE':
        // STEP 20: IDLE's first entry work. Leaving `PRESENTING` by ANY route —
        // the autoplay variant's `PRESENTATION_DONE`, or one typed into the
        // console — ends the win, so a Stage B cannot keep cycling over a
        // machine that has moved on. A loss message is not a win and stays.
        this.#presentation?.end();
        // STEP 93: a game's running figure outlives the round that moved it, until the next one starts.
        if (this.#landing?.winBox) this.#presentation?.notice(totalText(this.#landing.winBox.label, this.#landing.winBox.to));
        // STEP 98 (Q62): and so do a game's own words, on a round that won nothing; `end()` just cleared them.
        else if (this.#landing?.insteadOfLoss && this.#wins?.lineWins.length === 0) this.#presentation?.notice(this.#landing.insteadOfLoss);
        void this.#rest(fsm, mine);
        return;

      // EVERY STATE NOW HAS ENTRY WORK. `RECOVERING` was the last one without
      // (THREE until step 19, TWO until step 20, ONE until step 23). The switch
      // still has no `default:`, so adding a state to the table without
      // deciding what entering it does remains a compile error.
    }
  }

  /**
   * §7.6's QUESTION, ASKED — `RECOVERING`'s entry work (step 23), a method since
   * step 27 because a resume can need to start it AGAIN without re-entering the
   * state: a second drop while the answer waits for its notice (see
   * `#afterNotice`). No new row; the machine stays in `RECOVERING` throughout.
   *
   * STEP 27: handed the connection's gate, so it asks only while READY — debt
   * 69 — and asks once on a RECONNECT's new connection. And a round that
   * DROPPED (`round.dropped`) is not played the moment it is found: the player
   * is told what it was first, and it plays after they tap past that.
   */
  #startRecovery(round: RoundInFlight, fsm: SpinFsm, scene: GameScene, mine: () => boolean): void {
    this.#recovery?.cancel();
    if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] recovering — asking the platform what happened to this round (GET /round)${round.dropped ? ' · the connection dropped: the question waits for READY and goes down the new connection' : ''}`);
    this.#recovery = recoverRound((abandon) => this.#spins.roundState(round.clientRoundId, abandon), {
      settled: (answer) => {
        if (!mine()) return;
        round.recovered = { state: 'SETTLED', balance: answer.balance, afterMs: Math.round(performance.now() - round.pressedAt) };
        if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] recovery: SETTLED after ${String(round.recovered?.afterMs)} ms · the round happened · stops [${answer.result.reelStops.join(',')}] · win ${answer.result.totalWin.toLocaleString('en-US')} → RESULT_FOUND, landing late`);
        // THE STORED PAYLOAD, byte for byte what the lost reply carried
        // (step 14 records the answer, not the ingredients). `STOPPING`
        // lands on its `reelStops`; `EVALUATING` reconciles its
        // `balanceAfterBet` and plays its events. §10.1.1: "a recovered round
        // lands the reels on its real offsets rather than re-spinning,
        // because the spin already happened."
        const play = (): void => {
          this.#lastResult = answer.result;
          this.#entryState = entryStateAfter(this.#gameId, answer.result); // step 90
          fsm.send('RESULT_FOUND');
        };
        if (!round.dropped) {
          play();
          return;
        }
        // Every number here is the server's: the round's `totalWin` and the
        // PLAYER's current balance — which, since step 29, already holds that
        // win. Nothing is computed.
        const finding: ResumeFinding =
          answer.result.totalWin > 0
            ? { kind: 'won', win: answer.result.totalWin, balance: answer.balance }
            : { kind: 'noWin', balance: answer.balance };
        this.#afterNotice(round, fsm, scene, mine, finding, play);
      },
      unknown: (answer) => {
        if (!mine()) return;
        round.recovered = { state: 'UNKNOWN', balance: answer.balance, afterMs: Math.round(performance.now() - round.pressedAt) };
        if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] recovery: UNKNOWN after ${String(round.recovered?.afterMs)} ms · the platform never saw it · reels snap back · balance ${answer.balance.toLocaleString('en-US')} → NO_ROUND`);
        const settle = (): void => {
          // THE AUTHORITY: the server's untouched balance replaces the
          // press's prediction (debt 43's answer — the recovery's own
          // balance, not a separate ask).
          this.#onServerBalance(answer.balance);
          scene.motion().snapBack();
          this.#round = null;
          this.#askStateAgain = true; // step 93 (§19.5): never played, or refused as stale (409)
          fsm.send('NO_ROUND');
          // AFTER the send: `IDLE`'s entry work ends the presentation, which
          // clears any notice, and this one should outlive that.
          this.#presentation?.notice(notPlayedNotice(round.declared));
        };
        if (!round.dropped) {
          settle();
          return;
        }
        this.#afterNotice(round, fsm, scene, mine, { kind: 'notTaken', declared: round.declared, balance: answer.balance }, settle);
      },
    }, round.clientRoundId, this.#connection);
  }

  /**
   * STEP 27 — A FOUND ROUND THAT DROPPED WAITS FOR ITS NOTICE, THEN PLAYS.
   *
   * Ruling 2: a resumed round is played from its BEGINNING, in front of the
   * player — never behind the scrim, never picked up mid-Stage B. So the
   * answer is held, the overlay says what it was (`ResumeNotice.announce`),
   * and `then` — `RESULT_FOUND` or `NO_ROUND` — is sent only after the tap,
   * from a promise continuation: outside every machine's notification, so
   * run-to-completion has nothing to queue.
   *
   * If the connection drops before the tap, the notice no longer stands (the
   * balance it named belongs to a session now being released as well), the
   * answer is thrown away, and recovery starts again — gated, so it waits for
   * the next RECONNECT and asks once there. The round is found again; it is
   * still played once.
   */
  #afterNotice(
    round: RoundInFlight,
    fsm: SpinFsm,
    scene: GameScene,
    mine: () => boolean,
    finding: ResumeFinding,
    then: () => void,
  ): void {
    this.#announcing = true;
    if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] found after the drop · notice "${finding.kind}" up · the round plays when the player taps past it`);
    void this.#resumeNotice.announce(finding).then((tapped) => {
      if (!mine() || this.#round !== round || fsm.state !== 'RECOVERING') return;
      this.#announcing = false;
      if (!tapped) {
        if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] the connection dropped again before the tap · that answer is dropped · asking again on the next connection`);
        round.recovered = null;
        this.#startRecovery(round, fsm, scene, mine);
        return;
      }
      if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] tapped past the notice · playing the round from its beginning`);
      then();
    });
  }

  /**
   * Arm the spin's watchdog. Step 23. `timing.spinTimeout` of WALL-CLOCK time
   * after the press, and if the round is still waiting in `SPINNING` then, it
   * has failed. Identity-checked on firing, like every continuation here: the
   * same machine, the same round, still in `SPINNING`.
   */
  #armWatchdog(round: RoundInFlight, fsm: SpinFsm): void {
    this.#clearWatchdog();
    this.#watchdog = setTimeout(() => {
      this.#watchdog = null;
      if (this.#fsm !== fsm || this.#round !== round || fsm.state !== 'SPINNING') return;
      this.#lastError = `no answer in ${String(timing.spinTimeout)} ms (timing.spinTimeout, wall clock)`;
      this.#failRound(round, 'timeout', fsm);
      // ABANDON THE REQUEST (owner's ruling). After `#failRound`, so the
      // rejection it causes finds `round.failure` already set and is ignored.
      // Without this the fetch stays pending, and a connection reset later
      // makes the browser re-send it — to a round recovery may already have
      // declared UNKNOWN (test A2).
      round.abandon.abort();
    }, timing.spinTimeout);
  }

  #clearWatchdog(): void {
    if (this.#watchdog !== null) clearTimeout(this.#watchdog);
    this.#watchdog = null;
  }

  /**
   * STEP 49 (debt 128) — THE LANDING SAFETY NET.
   *
   * Step 45 found that ANY throw out of `ReelSpin.landOn` stranded the game in
   * `STOPPING`: the 8 s watchdog is disarmed at the answer, `REELS_LANDED` never
   * comes, and the button's STOP does nothing — a reload was the only way out.
   * The guard that throws must keep throwing (step 18), so the net sits ABOVE
   * it and catches nothing. Armed at the answer, it looks every 250 ms. It acts
   * only when this round is still in `STOPPING` AND either:
   *   - the reels have come to REST without the landing being reported (a throw
   *     after the schedule was written: the reels ran it out, nobody awaited), or
   *   - the REEL clock has run past the latest landing any schedule can make
   *     (`latestLandingAfterAnswer`) plus `timing.landingNetMargin`.
   * Measured on the reel clock, so a tab with stalled frames never trips it.
   * Then: the reels go straight onto the SERVER's stops (`snapTo`), `REELS_LANDED`
   * is sent, and the round presents as any other — the result and the balance
   * are the server's either way; only the display recovers. One loud error.
   */
  #armLandingNet(round: RoundInFlight | null, stops: readonly number[], fsm: SpinFsm, scene: GameScene): void {
    this.#clearLandingNet();
    if (import.meta.env.DEV && !this.#landingNetOn) return; // DEV only: the "before" of the proof
    const motion = scene.motion();
    const from = motion.clock().t ?? 0;
    const budget = latestLandingAfterAnswer(stops.length) + timing.landingNetMargin;
    this.#landingNet = setInterval(() => {
      if (this.#fsm !== fsm || this.#round !== round || fsm.state !== 'STOPPING') {
        this.#clearLandingNet();
        return;
      }
      const t = motion.clock().t;
      const atRest = t === null;
      if (!atRest && t - from < budget) return;
      this.#clearLandingNet();
      log.error(
        `[game] DEBT 128's SAFETY NET: the landing on [${stops.join(',')}] did not finish ` +
          (atRest ? '(the reels came to rest, but the landing was never reported)' : `(${String(Math.round(t - from))} ms of reel time after the answer; the latest a landing can take is ${String(Math.round(budget - timing.landingNetMargin))} ms)`) +
          ' — most likely a throw out of ReelSpin.landOn, printed above as an uncaught error. ' +
          "The reels are put on the server's stops and the round is presented; the money is the server's either way.",
      );
      motion.snapTo(stops);
      // `snapTo` settles a pending `landOn`, whose own continuation then sends
      // REELS_LANDED; only if that did not happen (the throw left nothing to
      // settle) is it sent here. The machine ignores an illegal second one anyway.
      queueMicrotask(() => {
        if (this.#fsm === fsm && fsm.state === 'STOPPING') fsm.send('REELS_LANDED');
      });
    }, 250);
  }

  #clearLandingNet(): void {
    if (this.#landingNet !== null) clearInterval(this.#landingNet);
    this.#landingNet = null;
  }

  /**
   * THE ROUND FAILED — by a failed request or by the watchdog, whichever came
   * first. Step 23. Records how, then `REQUEST_FAILED`. Called once per round:
   * both callers check `round.failure` first.
   */
  #failRound(round: RoundInFlight, reason: 'timeout' | 'request failed', fsm: SpinFsm): void {
    this.#clearWatchdog();
    round.failure = { reason, afterMs: Math.round(performance.now() - round.pressedAt) };
    this.#seam?.roundFailed(); // step 93: a request the game makes next waits out the backoff
    if (import.meta.env.DEV) log.spin(() => `[${rid(round.clientRoundId)}] FAILED: ${reason} after ${String(round.failure?.afterMs)} ms → REQUEST_FAILED (the reels keep turning)`);
    fsm.send('REQUEST_FAILED');
  }

  /**
   * §7.5's ASK. Step 22. One request, one authoritative number, into the model.
   *
   * Written for a spin that FAILED: the top bar shows the press's prediction,
   * and the client cannot tell "the request never arrived" (nothing happened;
   * the server will say the old balance) from "the reply was lost" (the round
   * settled; the server will say the new one). Asking answers both correctly,
   * which is the whole of §7.5's diagram.
   *
   * **NOT GUARDED BY `mine()`**, unlike every other continuation in this file,
   * and on purpose: it drives no screen. It writes the page-level top bar's
   * AUTHORITY, which outlives this screen — and the prediction it replaces
   * lives there too.
   *
   * **IF THE ASK ITSELF FAILS, THE PREDICTION STAYS, AND THAT IS A KNOWN GAP.**
   * Nothing is reverted, because reverting is the guess §7.5 forbids; nothing
   * is retried, because retries are step 23's. The bar keeps showing the
   * balance minus the bet until the next server number arrives (the next
   * entry's config, or the next spin). Debt, recorded in the step doc.
   */
  async #askBalance(): Promise<void> {
    try {
      const coins = await this.#spins.balance();
      this.#lastAsk = { balance: coins, error: null };
      this.#onServerBalance(coins); // ← THE AUTHORITY, replacing the prediction.
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.#lastAsk = { balance: null, error: message };
      log.error('[game] could not ask the server for the balance (§7.5):', error);
    }
  }

  /**
   * PUT A READING ON SCREEN — §11.2's two stages (step 20; the static total
   * and event 0's cells at step 19).
   *
   * ONE METHOD, TWO CALLERS: the machine entering `PRESENTING`, and
   * `window.win.present`'s fabricated payloads. That is what makes test A
   * worth running — a fabricated payload that went through a different path
   * would be testing the path, not the presentation.
   *
   * Stage B plays the lines in §12.2's order, starting at `lineWins[0]`:
   * picking by `win` would be comparing money. With no line wins at all (a
   * fabricated total-only payload), the box still counts the total and no frame
   * is shown — nothing is invented to fill the gap.
   */
  #present(
    wins: WinReading,
    balances: { readonly balanceAfterBet: number; readonly balance: number } | null,
    running: Landing['winBox'] = null, // step 93
  ): void {
    this.#wins = wins;
    this.#presentation?.present(wins, balances, running);
  }

  /**
   * STEP 93 (§6.7, §19.5) — THE ROUND IS OVER ON SCREEN; the game's own client code
   * may go on. After a round the server never played (UNKNOWN: lost, or refused
   * because another tab moved the state), the server is asked for the state first.
   * Asked only where it can matter: a game with client code, or a free round due.
   * If that question fails, the last word stands: the server re-checks every spin.
   */
  async #rest(fsm: SpinFsm, mine: () => boolean): Promise<void> {
    const seam = this.#seam;
    if (seam === null) return;
    if (this.#askStateAgain) {
      this.#askStateAgain = false;
      if (seam.attached || this.#entryState?.nextRound.kind === 'free') {
        try {
          const now = await this.#spins.state(this.#gameId);
          if (!mine()) return;
          this.#entryState = now;
          this.#redraw?.();
        } catch (error) {
          if (!mine()) return;
          log.warn('[game] slot.state could not be asked again after a round that was not played; the last word stands.', error);
        }
      }
    }
    if (this.#entryState !== null && fsm.state === 'IDLE') seam.rested(this.#entryState);
  }

  /**
   * FAIL LOUDLY AND VISIBLY. The owner's ruling, and the reason is that the
   * alternative is worse in a specific way.
   *
   * Step 05 deliberately did not validate a game id — there was nothing to
   * validate against, and a router that refused a URL because a catalog fetch
   * was slow would be worse than one that refused nothing. That reasoning is
   * intact; what changed is that there is now something that genuinely knows:
   * the pack either loads or it does not.
   *
   * IT IS NO LONGER ONLY THE UNKNOWN-ID PATH, AND STEP 12 IS THE SECOND TIME
   * THAT HAS HAPPENED. Step 07 added `assertReelFrameSize`, which throws when
   * the reel frame's art disagrees with §3's rectangle. Step 12 added the config
   * fetch, which throws when the platform is down, when the slot service is
   * down, when the session is unknown, and when the schema versions disagree —
   * four causes that have nothing to do with an asset pack. All of them are
   * deliberately inside the same `try`: a game whose maths did not arrive must
   * not render, because it would be a machine with no paytable, and the reels
   * step 13 is about to draw come out of exactly that payload.
   *
   * THE WORDING BELOW HAD TO CHANGE A SECOND TIME. See the comment on `detail`.
   *
   * NO REDIRECT TO THE LOBBY, because a URL that silently becomes a different
   * URL is unshareable and unreportable — the player cannot tell you what they
   * typed. NO RETRY, which is step 23 and would be unpicked by it. NO DESIGNED
   * ERROR PAGE, which is art nobody has asked for. A sentence naming the id and
   * the file that was looked for, plus the same thing in the console, so the
   * answer is in front of whoever is looking — on screen for the player, in the
   * console for whoever has devtools open.
   *
   * And it is DOM, not Pixi: the renderer may be exactly what failed, and an
   * error message that needs the broken thing to draw it is not an error
   * message. It also means the failed state tears down through the same one
   * line as the good one — `host.remove()` — which is why the ten-lap test can
   * be run against a bad id unchanged.
   */
  /**
   * The thirty-five pool sprites, reduced to the fifteen that are visible, as
   * `[row][reel]`.
   *
   * ROW-MAJOR, AND IT IS THE ONLY TRANSPOSITION IN THE PROJECT. Everything
   * else — `@rfs/math-engine`'s `Grid`, `SlotModel.gridAt`, `ReelView` — is
   * `[reel][row]`, because that is the order a reel spins in and the order the
   * pool is laid out in. This one function turns it round for a HUMAN, because
   * a grid is read across and step 10's hand-trace, §12.1's examples and
   * `mock-game.png` are all written as three rows of five. It is here, in the
   * debug handle, and not in either of the two files that would then have had
   * two conventions.
   */
  #readGrid(cells: readonly CellReading[]): string[][] {
    const visible = cells.filter((c) => c.row !== null);
    const rows = Math.max(...visible.map((c) => c.row ?? 0)) + 1;
    const reels = Math.max(...visible.map((c) => c.reel)) + 1;
    return Array.from({ length: rows }, (_, row) =>
      Array.from(
        { length: reels },
        (_, reel) => visible.find((c) => c.row === row && c.reel === reel)?.symbol ?? '?',
      ),
    );
  }

  #fail(host: HTMLDivElement, error: unknown): void {
    // THE CONSOLE LINE CARRIES THE ADDRESSES; the box on screen does not. Both
    // of them used to be in the box, which was right while an asset pack was
    // the only thing that could fail. Now three loads can, so naming one of
    // them on screen is naming a cause — and step 07 already found that an
    // error box naming the WRONG cause is worse than one naming none. The
    // console is where a person with devtools open looks, and it can afford to
    // list everything that was asked for without asserting which one failed.
    log.error(
      `[game] could not start '${this.#gameId}'. Three things were asked for:\n` +
        `  asset pack   ${gamePackUrl(this.#gameId)}\n` +
        `  slot config  GET /slot/${this.#gameId}/config (via the platform service)\n` +
        '  renderer     the GameScene chunk\n' +
        'The error below says which one did not arrive.',
      error,
    );

    const box = document.createElement('div');
    box.id = 'game-load-error';
    box.style.position = 'absolute';
    box.style.left = '0';
    box.style.right = '0';
    // Clear of the top bar, whose height is the one thing this needs to know.
    box.style.top = `${String(topBar.height + 120)}px`;
    box.style.padding = '0 64px';
    box.style.textAlign = 'center';
    box.style.fontFamily = 'Poppins, system-ui, -apple-system, sans-serif';
    box.style.color = '#ffffff';

    const heading = document.createElement('div');
    heading.style.fontSize = '30px';
    heading.style.fontWeight = '700';
    heading.style.marginBottom = '14px';
    // `textContent`, never `innerHTML` — step 05's rule, and it matters more
    // here than it did there, because this string is a game id straight out of
    // a URL somebody may have pasted.
    heading.textContent = `Could not load “${this.#gameId}”`;
    box.appendChild(heading);

    const detail = document.createElement('div');
    detail.style.fontSize = '15px';
    detail.style.lineHeight = '1.6';
    detail.style.opacity = '0.75';
    // WORDING CHANGED AT STEP 07 AND AGAIN AT STEP 12, and both times for the
    // same reason getting stronger. It read "No asset pack was found at <url>"
    // while a missing pack was the only way to reach here; step 07 added
    // `assertReelFrameSize` and the first run of that test printed a
    // stale-frame message underneath a sentence confidently blaming a missing
    // file, so it became "Its asset pack was looked for at <url>" plus the real
    // error. That was still an assertion about the pack — and step 12 added a
    // config fetch that can fail for four reasons, none of them the pack. A
    // game entered while the slot service is down would have read "Its asset
    // pack was looked for at /games/synth-run/assets/manifest.json" above a
    // sentence about the slot service, which is precisely the wrong-cause box
    // step 07 removed.
    //
    // SO THE BOX NOW ASSERTS NOTHING AND CARRIES ONLY THE ERROR'S OWN SENTENCE.
    // Every error that can reach here already names what it was doing —
    // `core/assets.ts` names the manifest URL, `core/http.ts` names the platform
    // URL and what to start, the proxy's messages name the game and the service.
    // The addresses that were TRIED, as opposed to the one that failed, are in
    // the console line above.
    // STEP 49 (debt 125): NOT the error's own sentence any more. That carried the
    // platform's raw text and JSON ("platform: WS slot.config #2 to ws://…
    // returned HTTP 502. {"error":…}") onto the player's screen. Step 42's rule:
    // the player sees what happened and what to do (`loadFailure.ts`); the
    // console line above keeps the error itself, addresses and all.
    const copy = explainLoadFailure(error);
    detail.textContent = copy.what;
    detail.dataset.what = 'true';
    box.appendChild(detail);
    const todo = document.createElement('div');
    todo.style.fontSize = '15px';
    todo.style.lineHeight = '1.6';
    todo.style.marginTop = '6px';
    todo.textContent = copy.todo;
    todo.dataset.todo = 'true';
    box.appendChild(todo);

    host.appendChild(box);
  }

  /**
   * Everything `mount` and `#boot` built, gone — including the things `#boot`
   * has not finished building yet.
   *
   * The order is deliberate. `#host = null` FIRST, because that is what revokes
   * an in-flight `#boot`: every continuation re-reads it, so from this line on
   * nothing can mount into a screen that has left, and the one continuation
   * that has already created a renderer destroys it itself. Then the scene, if
   * there is one. Then the host element, which takes the canvas, the error box
   * and anything else inside it with it.
   *
   * The requests are not aborted, for step 05's reason: a GET that lands in a
   * void costs nothing, and an AbortController would be machinery for a saving
   * that does not exist. That is true of the config fetch too, and it is why
   * `slotConfigFetchCount()` can exceed the number of models — the difference
   * is how many entries were abandoned mid-load, which is a measurement rather
   * than a leak. What must not be abandoned is the WEBGL CONTEXT and the MODEL,
   * and each is handled where it is created: the context inside `#boot`'s last
   * guard, the model by the line above.
   */
  teardown(): void {
    if (import.meta.env.DEV) log.scene(() => `leaving ${this.#gameId} in ${this.#fsm?.state ?? 'no machine'}${this.#round ? ` · round [${rid(this.#round.clientRoundId)}] still in flight, abandoned to the server` : ''}`);
    const host = this.#host;
    this.#host = null;
    // STEP 69: the slot's cover goes with the screen (a load still running finds
    // `#host` gone at its next await and stops).
    this.#cover?.root.remove();
    this.#cover = null;
    // STEP 29: the ROC pop-up is this screen's to raise; a screen that has left
    // takes it down (a remount after RECONNECT, or the top bar's home).
    this.#outOfCoins.hide();
    // STEP 31: a screen that has left no longer objects to a modal — the lobby
    // never does. Without this, leaving mid-spin would keep the ring dark.
    this.#onProfileAllowed(true);
    // §7.1's third verb, AND OVER HTTP IT DOES NOTHING. It is called anyway,
    // and this call site is the entire reason `leave` exists — see
    // `core/SpinSource.ts`. Part 2's `SocketSpinSource` needs somewhere to
    // close its subscription, and §7.1's claim is that the swap touches ONE
    // file; a `leave` introduced at step 25 would mean swapping the
    // implementation AND finding this function AND adding a line to it.
    //
    // FIRST, before the scene and the model go, and NOT awaited. Teardown is
    // synchronous (`router/Screen.ts`'s contract) and a screen that waited on
    // the network to disappear would be a screen the router cannot unmount.
    // The HTTP implementation resolves immediately; a socket one will fire and
    // forget, which is correct for a goodbye.
    void this.#spins.leave(this.#gameId);
    // The in-flight spin, if any, is ABANDONED rather than cancelled. Its
    // continuation checks `this.#host !== host` AND `this.#fsm !== fsm` and
    // returns, exactly as every other continuation in this file does — and the
    // round it started is already settled on the server whatever this client
    // does (§7.4), which is why abandoning it cannot cost anything. Step 23 is
    // what comes back and asks about it.
    //
    // STEP 22: IT STILL HANDS ITS BALANCE OUT ON THE WAY. The press predicted a
    // debit in the page-level top bar, and a continuation that dropped the
    // server's answer would leave that guess on the lobby's bar. So a left
    // screen's reply writes `balance`, and a left screen's failure asks — see
    // `SPINNING`'s two exits. Neither drives this screen, which is gone.
    //
    // ─────────────────────────────────────────────────────────────────────
    // THE MACHINE GOES FIRST, AND IN THIS ORDER, FOR A REASON.
    //
    // The overlay is destroyed before the subscription is removed and both
    // before `#fsm` is nulled, because the overlay's `destroy` is the thing
    // that unsubscribes IT — two subscribers, two removals, and the ten-lap
    // test counts them rather than trusting this comment. `#fsm = null` last,
    // so any continuation that wakes up between these lines still sees a
    // machine it can compare against and takes its early return.
    //
    // Nulling `#fsm` is also what makes leaving the game the escape hatch from
    // `ERROR`: re-entering builds a new machine at `IDLE`.
    //
    // DISPOSED BEFORE ANY OF IT (2026-09-25). Under run-to-completion a
    // teardown that happens INSIDE a notification — the router tears down
    // synchronously, so any listener that navigates does this — has events
    // queued behind it. `dispose` drops them and stops the current loop, so
    // none of them runs entry work against the scene being destroyed below.
    // First, so nothing can drain while the rest of this block runs.
    // ─────────────────────────────────────────────────────────────────────
    // THE PRESENTATION BEFORE THE MACHINE (step 20). It is the one thing that
    // sends an event from outside a notification — `PRESENTATION_DONE`, off its
    // clock — so it goes first, and the scene's clock is detached with it.
    // STEP 93: the game's own client code first: its timers and its popup go, and
    // nothing it still holds can reach a screen that is being taken down.
    this.#seam?.destroy();
    this.#seam = null;
    this.#gamePopup?.destroy();
    this.#gamePopup = null;
    this.#gamePlate?.destroy();
    this.#gamePlate = null;
    this.#landing = null;
    this.#askStateAgain = false;
    this.#redraw = null;
    window.gameSeam = null;
    this.#presentation?.destroy();
    this.#presentation = null;
    this.#scene?.setPresentationClock(null);
    this.#fsm?.dispose();
    this.#fsmOverlay?.destroy();
    this.#fsmOverlay = null;
    // STEP 18's TWO, AND THE ORDER IS THE SAME ARGUMENT AS THE OVERLAY'S: the
    // recogniser first, because it is the thing that can still FIRE — its
    // 600 ms timer outlives the sprite it was attached to, and an autoplay
    // controller that was destroyed first would be a `null` for it to call
    // into. `destroy` clears the timer before it removes the listeners.
    this.#intents?.destroy();
    this.#intents = null;
    this.#autoplay?.destroy();
    this.#autoplay = null;
    // STEP 23's TWO TIMERS, beside step 18's: the watchdog and recovery's retry
    // (and its ask's deadline). Both are identity-guarded, but a guard is not a
    // reason to leave a timer armed — the ten-lap test counts them at zero.
    this.#clearWatchdog();
    this.#clearLandingNet(); // step 49
    this.#recovery?.cancel();
    this.#recovery = null;
    // STEP 27: a resume's notice still up for THIS screen goes with it — left
    // standing it would offer "TAP TO WATCH IT" over a screen that cannot.
    if (this.#announcing) {
      this.#announcing = false;
      this.#resumeNotice.withdraw();
    }
    // AN UNRESOLVED ROUND STILL HANDS A SERVER BALANCE OUT (step 22's rule,
    // extended to the states step 23 made reachable). The press put a
    // prediction in the page-level bar; if the round has not resolved, nothing
    // left on this screen will ever replace it. So: if the result is already
    // known (left in `STOPPING`), its `balance` is the server's number; if not
    // (left in `SPINNING` with a reply that may never come, or in `ERROR` /
    // `RECOVERING`, whose recovery was just cancelled), ask once. Neither
    // drives the screen, which is going.
    const unresolved = this.#round;
    this.#round = null;
    if (unresolved !== null) {
      const known = this.#lastResult;
      // `#lastResult` is cleared at the press, so a non-null one belongs to
      // THIS round — delivered directly, or recovered as `SETTLED`.
      //
      // STEP 27 — NOT A PAYLOAD's BALANCE FROM A SESSION THAT DROPPED. Measured
      // in report (d): a RECONNECT remounting a screen left in `STOPPING` wrote
      // the released session's `balance` (50,920,000, a 500 ms credit rollup)
      // over the new session's 50,000,000 that `main.ts` had just written, and
      // only the new screen's config put it right. That number is a closed
      // wallet's. The page has a newer server number, so nothing is written.
      if (known !== null && unresolved.dropped) {
        if (import.meta.env.DEV) log.spin(() => `[${rid(unresolved.clientRoundId)}] left after the connection dropped · its payload's balance ${known.balance.toLocaleString('en-US')} is a released session's · NOT handed to the bar`);
      } else if (known !== null) this.#onServerBalance(known.balance);
      else void this.#askBalance();
    }
    this.#unsubscribeFsm?.();
    this.#unsubscribeFsm = null;
    this.#unsubscribeConnection?.();
    this.#unsubscribeConnection = null;
    this.#fsm = null;

    this.#scene?.destroy();
    this.#scene = null;
    window.game = null;
    // §6.6's third verb. The maths is let go here and nowhere else: the model
    // nulls its payload, so a reference that outlives this line answers
    // "destroyed" rather than quietly handing back the previous game's
    // paytable. `destroy()` is idempotent, which matters because a double
    // teardown is reachable.
    this.#slot?.destroy();
    this.#slot = null;
    window.slot = null;
    window.slotState = null;
    this.#entryState = null;
    window.reels = null;
    window.spin = null;
    window.motion = null;
    window.fsm = null;
    window.controls = null;
    window.win = null;
    window.bet = null;
    this.#wins = null;
    // The element this screen made, held in a local before the guard was
    // cleared — never `getElementById`. A global lookup by id would find
    // whatever currently carries that id, which after a fast lobby → game →
    // game sequence need not be the node this instance created.
    host?.remove();
  }
}
