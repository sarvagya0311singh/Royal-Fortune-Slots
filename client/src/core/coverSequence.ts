// client/src/core/coverSequence.ts — Tier 1, kernel. THE ORDER A LOBBY COVER
// FOLLOWS, and L2's arithmetic. Step 72.
//
// Today: two small functions with no DOM, so Node can test them.
//  - `runLobbyCover`: the lobby's cover — at page open (step 68) and, since step
//    72, on the way BACK from a game (the owner's ruling, 2026-12-11) — always in
//    this order: the cover up; the game torn down and the lobby built beneath it
//    (on a return; nothing at page open); the lobby's data in (its catalog, its
//    featured art); every picture it shows decoded; the cover held to
//    `timing.coverMinimumMs`; the lobby revealed; the background loading started.
//  - `holdCover`: L2 — wait until the cover has been on screen for the minimum,
//    counted from its first painted frame; never shorter, even when nothing had
//    to load. `ui/LoadingCover.ts` uses it for every cover.
//  - `slotEntryArrived` (step 90): what a SLOT's cover waits for before
//    anything of the game is built: the renderer chunk, the game's pack, its
//    config AND the player's state in it (`slot.state`, ARCHITECTURE §19.2,
//    §19.6). The state is a required part, so a caller cannot forget it.
// Later: unchanged; a new kind of lobby entry is a new caller, not a new order.
//
// WHY THE KERNEL, AND WHY A FILE OF ITS OWN: the order IS the rule the owner
// ruled ("nothing shows until its pictures are decoded", "at least 0.8 s"), and
// it was written inline in `main.ts` (step 68), where no test could reach it. As
// steps here it is tested without a browser (`client/test/coverSequence.test.ts`);
// the DOM half — the cover itself — stays in `ui/LoadingCover.ts`. It names no
// game and no screen.
import { timing } from './timing';

/** What a cover's hold needs from the world. Replaced by the tests. */
export interface Clock {
  now(): number;
  wait(ms: number): Promise<void>;
}

/**
 * L2: resolve once the cover has been on screen for `timing.coverMinimumMs`.
 * `painted` resolves at the cover's first painted frame and `shownAt` is read
 * after it (the moment L2 counts from).
 */
export async function holdCover(painted: Promise<void>, shownAt: () => number, clock: Clock): Promise<void> {
  await painted;
  const left = shownAt() + timing.coverMinimumMs - clock.now();
  if (left > 0) await clock.wait(left);
}

/** STEP 90: the four things a slot's entry needs, each still on its way. */
export interface SlotEntryParts<M, P, C, S> {
  /** The renderer chunk (`import('./GameScene')`). */
  readonly module: Promise<M>;
  /** The game's asset pack (its manifest). */
  readonly pack: Promise<P>;
  /** The slot config (§12.1), from `join`. */
  readonly config: Promise<C>;
  /** The player's state in this game and the next round's money facts (`slot.state`, §19.2). */
  readonly state: Promise<S>;
}

/**
 * STEP 90 (§19.6: "the slot cover waits for the art, the config and
 * `slot.state`"): resolves only when ALL FOUR have arrived, so nothing after it
 * (the pictures' load, the scene, the GPU, L2's hold, the reveal) can begin
 * before the state is known. Rejects on the first failure, as `Promise.all`
 * did. L1–L8 are unchanged: the four were already asked side by side, and the
 * state is simply the fourth (`GameScreen.#boot`).
 */
export async function slotEntryArrived<M, P, C, S>(parts: SlotEntryParts<M, P, C, S>): Promise<{ module: M; pack: P; config: C; state: S }> {
  const [module, pack, config, state] = await Promise.all([parts.module, parts.pack, parts.config, parts.state]);
  return { module, pack, config, state };
}

/** The steps of a lobby cover, in the words of the owner's ruling. */
export interface LobbyCoverSteps<T> {
  /** The cover up — BEFORE anything of the game is torn down or hidden. */
  show(): void;
  /** Tear the game down and build the lobby beneath the cover (a return); nothing at page open. */
  leave(): void;
  /** The lobby's data in and its tiles built; resolves with what the background needs. */
  settled(): Promise<T>;
  /** Every picture the lobby shows, decoded (the bar; L7's retries and tap). */
  load(): Promise<void>;
  /** L2 (`holdCover`). */
  hold(): Promise<void>;
  /** The lobby, in one frame. */
  reveal(): void;
  /** L4: the popups' and the games' pictures, after the reveal. */
  background(settled: T): void;
}

/** The lobby's cover, in the one order. Resolves when the lobby is shown. */
export async function runLobbyCover<T>(steps: LobbyCoverSteps<T>): Promise<void> {
  steps.show();
  steps.leave();
  const settled = await steps.settled();
  await steps.load();
  await steps.hold();
  steps.reveal();
  steps.background(settled);
}
