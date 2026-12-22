// client/src/core/gameClient.ts — Tier 1, kernel. STEP 93 (ARCHITECTURE §6.7):
// THE TYPES of the one seam between the kernel and a game's own client code.
//
// Today: what the kernel offers (`GameKernel`), what a game answers with
// (`GameClient`), and nothing else. Types only: it emits no code. Later: Viking
// Raid's client code (VR-3) is its first user; when a SECOND game has a real
// feature the two are compared and this file is rewritten from both.
//
// WHY A FILE OF ITS OWN, IN `core/`: `games/<id>/client/` may import exactly this
// file and `core/money.ts` (dependencies point inward, §4), so what a game can
// reach is what is written here. It is not in @rfs/contracts because nothing in
// it crosses the wire.
//
// NOTHING HERE NAMES A GAME OR A FEATURE. "Free" is `nextRound.kind`, the money
// fact the server declares (§19.2). Each member's reason, by GDD line, is §6.7.
import type { NextRound, SlotStateResponse, SpinResult } from '@rfs/contracts';

// Re-exported so a game's client code needs no dependency of its own.
export type { NextRound, SlotStateResponse, SpinResult };

/** A popup with one button: it stays until the button is pressed. */
export interface GamePopupWithButton {
  readonly title: string;
  /** At most two lines; each shrinks to fit. Format coins with `core/money.ts`. */
  readonly lines: readonly string[];
  readonly button: string;
  /** After the press; the popup is already closed. */
  readonly closed: () => void;
}

/** A popup with no button: it closes by itself. */
export interface GamePopupTimed {
  readonly title: string;
  readonly lines: readonly string[];
  readonly closeAfterMs: number;
  readonly closed: () => void;
}

export type GamePopup = GamePopupWithButton | GamePopupTimed;

/** What the kernel offers a game's client code. Six calls; none can move money or the spin machine. */
export interface GameKernel {
  /** The one reserved region above the reels (`game.plate`, core/layout.ts); null clears it. */
  setPlate(text: string | null): void;
  /** While held: the bet stepper, `i`, the profile, settings and SPIN do nothing. STOP, turbo and home stay live. */
  holdControls(held: boolean): void;
  /** One popup at a time, on the shared dark cover. A second replaces the first (whose `closed` never runs). */
  popup(view: GamePopup): void;
  /** Ask for the next round. Started when it may be, and only while the server says the next round is free. */
  requestFreeRound(): void;
  stopAutoplay(): void;
  /** A figure THE SERVER SENT, in the win box, until the next round starts. */
  showTotal(label: string, coins: number): void;
}

/** How a landed round is shown. Every figure is the server's; the kernel only rolls from one to the other. */
export interface Landing {
  /** All winning symbols together, then on: no line by line. */
  readonly stageAOnly: boolean;
  /** The win box: a label and a running figure before and after this round; null = this round's own win, as always. */
  readonly winBox: { readonly label: string; readonly from: number; readonly to: number } | null;
  /**
   * STEP 98 (the owner's Q62): what the win box says IN PLACE OF A LOSS MESSAGE, when the
   * round won nothing and `winBox` is null; until the next round. null = a loss message, as
   * always. Never shown on a round that won.
   */
  readonly insteadOfLoss: string | null;
}

/** What a game's client code answers with: the four moments of a round on screen. */
export interface GameClient {
  /**
   * TAKE THE SERVER'S WORD AFRESH: once per entry, as the game is shown, and again
   * after a round that was NEVER PLAYED (lost, or refused because another tab moved
   * the state on). So it must set everything both ways: with nothing due, let go of
   * the controls and clear the plate.
   */
  entered(entry: SlotStateResponse): void;
  /** A round's reels have started. */
  roundStarted(): void;
  /** The reels are down and nothing is shown yet. null = show it as any round. */
  landed(result: SpinResult): Landing | null;
  /** A round that `landed` is over on screen. `entry` is the state after it. */
  rested(entry: SlotStateResponse): void;
}

/** `games/<id>/client/index.ts` exports this, named `attach`. Called once per entry. */
export type AttachGameClient = (kernel: GameKernel) => GameClient;

/** STEP 97 (the owner's Q60 a): one section on the paytable's RULES page, after the wild's. */
export interface RulesSection {
  /** A manifest id in the game's OWN pack, 120 × 120 like a symbol's thumb. */
  readonly picture: string;
  readonly title: string;
  /** One to three; each on its own line, shrunk to fit. Made from the game's data, never typed in. */
  readonly sentences: readonly string[];
}

/**
 * `games/<id>/client/index.ts` exports this too, named `rulesSection`. Handed
 * `SlotDefinition.gameData` as the server sent it (§19.4), once per entry; null = no section.
 * NOT a member of `GameClient`: it is about the game, not about a round, so it needs
 * no kernel and still answers after the game's round code has been dropped for a throw.
 */
export type SupplyRulesSection = (gameData: unknown) => RulesSection | null;

/** The whole of what a game's client module exports. */
export interface GameClientModule {
  readonly attach: AttachGameClient;
  readonly rulesSection: SupplyRulesSection;
}
