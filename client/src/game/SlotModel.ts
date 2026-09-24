// client/src/game/SlotModel.ts — WHERE THE CLIENT PARKS THE MACHINE. Step 12.
//
// §6.6: "the slot service sends the whole machine config in one response …
// The client parks it in a `SlotModel`, uses it while playing, and destroys it
// on exit."
//
// Today: it holds one `SlotConfig` and hands it back, and it keeps the
// accounting that makes "nothing survives" a MEASUREMENT rather than a claim.
// Later: step 13 reads `grid` and `reelset.base` to draw the static grid, step
// 15's `SpinSource` reads `betLevels[defaultLevel]`, step 19 reads `paylines`
// to place an overlay, and step 22 reads the bet ladder. Every one of those is
// a READ of a field that already exists; none of them is a new method here.
//
// ---------------------------------------------------------------------------
// WHY THERE IS A CLASS AT ALL, AND NOT JUST THE PAYLOAD IN A VARIABLE.
// ---------------------------------------------------------------------------
//
// Two things, and neither is "so it has methods":
//
//   1. **THERE IS SOMETHING TO DESTROY.** §6.6's sentence has three verbs and
//      the third is the one with teeth. A payload in a field is released when
//      the screen is, which is true and unobservable; a model with a `destroy`
//      is a place where "the maths is gone" becomes a line of code that either
//      ran or did not.
//   2. **A DESTROYED MODEL ANSWERS LOUDLY.** After `destroy()` the config is
//      null and every reader throws by name. The alternative — a stale model
//      that keeps answering — is the exact failure this step is graded on, and
//      it would be invisible: the reels would draw from the previous entry's
//      maths and look perfectly fine.
//
// IT IS UNDER `game/` and it is STATICALLY IMPORTED by `GameScreen`, so it is
// in the LOBBY'S BUNDLE. That is deliberate and it is a cost worth naming.
// `GameScreen` is statically imported by `main.ts`, so anything it names at the
// top of the file ships with the lobby — which is why `GameScene` is behind a
// dynamic import and `TopBarPixiView` is named two files further in. This file
// is different in the one way that matters: IT CONTAINS NO PIXI. It imports a
// TYPE from `@rfs/contracts` and nothing else, so the edge it adds to the
// lobby's bundle is this file's own bytes and no library at all. §6.1's promise
// is about the ENGINE ("a visitor who never opens a game downloads no game
// engine"), and it is untouched — measured in step 12's doc, where `/` still
// fetches no renderer chunk.
//
// The alternative was to put it behind the dynamic import too. It was rejected
// because it would defeat the thing the step is actually about: the config
// fetch must START WITH the chunk and the pack, not after one of them, and a
// model that can only be reached once a chunk has landed makes its own fetch
// wait for that chunk.
//
// NO MATHS IS DONE HERE, EVER (§12.3). This file holds a paytable and never
// reads one. The client does not evaluate; step 19's acceptance test is that
// deleting every paytable import from the presentation folder breaks nothing,
// and the way that stays true is that the only thing this class does with the
// numbers is hand them to whoever asks.
//
// ---------------------------------------------------------------------------
// STEP 13 GAVE IT ONE METHOD, `gridAt`, AND THAT IS WHERE §12.3's LINE FALLS.
// ---------------------------------------------------------------------------
//
// §12.3 is absolute: *"The presentation layer never opens the paytable, the
// strips or the payline table. It renders the payload."* But a GRID is in no
// payload — §12.2 sends `reelStops`, five integers — so something on the client
// has to turn five numbers plus a reelset into fifteen symbol ids, and the only
// question is which side of the line it sits on.
//
// **THE MODEL COMPUTES THE GRID. THE PRESENTATION RENDERS IDS IT IS HANDED.**
// This class already holds the reelset (step 12 put it here), so the strips
// never have to travel any further in. `ReelView` receives a rectangle of
// STRINGS and draws them; it never sees a strip, a paytable or a payline, and
// deleting every maths import from `client/src/game/ReelView.ts` would break
// nothing — which is step 19's acceptance test arriving six steps early and
// passing.
//
// The alternative — handing the view the reelset and letting it index — would
// have put `strip[(offset + row) % n]` inside the presentation folder, which is
// §8.2 (maths) living where §12.3 says maths may not live. It would also have
// made step 19's test unpassable by construction.
//
// EVALUATING IS STILL NOT DONE ANYWHERE ON THE CLIENT. `window()` says what is
// VISIBLE; `evaluateSpin()` says what it is WORTH, and only the second one is
// money. The first is the geometry of a reel and the client cannot draw without
// it. The bundle is grepped for the second in step 13's doc.
import type { SlotConfig } from '@rfs/contracts';
// §8.2's window, from the package that owns it. NOT reimplemented here — see
// `gridAt` below, and the dependency's note in `client/package.json`.
import { window as windowOf } from '@rfs/math-engine';

// ---------------------------------------------------------------------------
// THE ACCOUNTING — the operational definition of "nothing survives".
// ---------------------------------------------------------------------------
//
// §13 row 12's done-when is "enter and leave ten times; nothing survives,
// nothing leaks", and this project has already caught FOUR checks that could
// not fail: the `getbbox()` identity test, the cleared-framebuffer hash, the
// audit comparing art to itself, and a listener counter a no-op could drive
// negative. So the definition is written down first, with what each half can
// and cannot prove:
//
//   CREATED / DESTROYED / LIVE.  `live = created − destroyed`, and it must read
//     0 on the lobby and 1 inside a game. IT CAN FAIL: deleting the `destroy()`
//     call in `GameScreen#teardown` drives it to 10 over ten laps, which is
//     measured in the step doc BEFORE the passing run, because a counter whose
//     sensitivity is untested is the fifth entry on that list.
//     WHAT IT PROVES: nothing deliberately holds a model after leaving.
//     WHAT IT DOES NOT PROVE: that the object was reclaimed. It is bookkeeping
//     this file does about itself, and a leak through a reference this file
//     never hears about (a closure, a listener, a debug handle someone kept)
//     would not move it.
//
//   COLLECTED.  A `FinalizationRegistry` counts models the garbage collector
//     has actually reclaimed. IT IS ASYMMETRIC AND THE ASYMMETRY IS THE POINT:
//     a rising count is TRUSTWORTHY — the engine only calls back for an object
//     it really did collect — while a zero is worth NOTHING, because the spec
//     never promises a callback at all, GC timing is the engine's business, and
//     "not collected" and "not collected YET" are indistinguishable from here.
//     So it is reported as evidence when it moves and never as a failure when
//     it does not, and the step doc says which of the two happened.
//
//   THE CONFIG IS DROPPED, NOT MERELY UNREFERENCED.  `destroy()` nulls the
//     payload, so a stale handle answers "destroyed" instead of handing back a
//     paytable. IT CAN FAIL: leaving the field set makes the old model keep
//     serving the old maths, which is measured in the step doc too.
//
//   THE FETCH IS PER ENTRY.  `slotConfigFetchCount` (in `slotConfig.ts`) rises
//     by exactly one per entry. A module-level cache would pass every counter
//     above and fail this one — which is why the step's own §4 check restarts
//     the slot service with a changed paytable and re-enters WITHOUT reloading
//     the page.

let created = 0;
let destroyedCount = 0;
let collected = 0;

/**
 * One line per model, kept after the model itself is gone.
 *
 * PLAIN DATA ONLY — numbers, strings and booleans. It must not hold a
 * `SlotModel`, because a log that keeps what it logs is the leak it was built
 * to detect. That is not a style preference: this array is exactly the shape of
 * mistake that would make every counter above read correctly while nothing was
 * ever freed.
 *
 * Bounded at twenty so ten laps fit twice over and an overnight browser tab
 * does not grow a list.
 */
const LOG: SlotModelRecord[] = [];
const LOG_LIMIT = 20;

/** What the debug handle reports about one model, alive or dead. */
export interface SlotModelRecord {
  /** 1, 2, 3 … in creation order. The nth model this page load ever made. */
  readonly serial: number;
  readonly gameId: string;
  /** Where the config came from, for the debug handle. A URL, not a decision. */
  readonly source: string;
  /** `performance.now()` at construction, rounded to a millisecond. */
  readonly createdAt: number;
  /** `performance.now()` at `destroy()`, or null while alive. */
  readonly destroyedAt: number | null;
  /** The balance the config arrived with. §7.5's second overwriting message. */
  readonly balance: number;
  /**
   * A FINGERPRINT OF THE MATHS, NOT THE MATHS. Enough to see that a re-fetch
   * picked up an edit — the §4 check changes `PIC1`'s five-of-a-kind and reads
   * it here — and not so much that a debug handle becomes a way to print the
   * paytable into a console log.
   */
  readonly fingerprint: string;
}

/**
 * The garbage collector's own answer, when it feels like giving one.
 *
 * `FinalizationRegistry` is guarded rather than assumed: it is in every browser
 * this project targets, but a missing one must degrade to "no evidence" rather
 * than to a crash, and writing that explicitly is cheaper than discovering it
 * in a browser nobody tested.
 */
const FINALIZED: FinalizationRegistry<number> | null =
  typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry<number>(() => {
        collected += 1;
      })
    : null;

/** What the debug handle reads. See the accounting block above for the limits. */
export interface SlotModelStats {
  readonly created: number;
  readonly destroyed: number;
  /** created − destroyed. 0 on the lobby, 1 inside a game. */
  readonly live: number;
  /** Trustworthy when it rises; meaningless when it does not. */
  readonly collected: number;
  /** Every model this page load has made, oldest first, capped at twenty. */
  readonly log: readonly SlotModelRecord[];
}

export function slotModelStats(): SlotModelStats {
  return {
    created,
    destroyed: destroyedCount,
    live: created - destroyedCount,
    collected,
    log: [...LOG],
  };
}

/**
 * The machine, for as long as the player is in it.
 *
 * Constructed by `GameScreen#boot` when the config lands, destroyed by
 * `GameScreen#teardown`. NOTHING ELSE MAY CONSTRUCT ONE — not because a rule
 * says so, but because whoever constructs one must destroy it, and the screen
 * is the only thing in the client with a lifetime that matches.
 */
export class SlotModel {
  readonly #serial: number;
  readonly #source: string;
  readonly #createdAt: number;
  readonly #fingerprint: string;
  readonly #gameId: string;
  /** Kept as its own field so a record can be built after `#config` is null. */
  readonly #balance: number;

  /**
   * The payload, or null once destroyed.
   *
   * NULLED RATHER THAN LEFT IN PLACE, which is what makes a stale reference
   * fail loudly instead of quietly answering with the previous entry's maths.
   */
  #config: SlotConfig | null;

  /**
   * The one reelset's five strips, resolved once. See `#reelsetStrips`.
   *
   * `null` means "not resolved yet", and after `destroy` it means "and never
   * will be" — `#reelsetStrips` goes on to read `this.config`, which throws by
   * name for a destroyed model. So clearing this is not merely tidying: it is
   * what stops a destroyed model from still answering `symbolAt` out of a cache.
   */
  #strips: readonly (readonly string[])[] | null = null;

  #destroyedAt: number | null = null;

  constructor(config: SlotConfig, source: string) {
    created += 1;
    this.#serial = created;
    this.#source = source;
    this.#config = config;
    this.#gameId = config.gameId;
    this.#balance = config.balance;
    this.#createdAt = Math.round(performance.now());
    this.#fingerprint = fingerprintOf(config);

    LOG.push(this.#record());
    if (LOG.length > LOG_LIMIT) LOG.shift();

    // Registered with the SERIAL, never with the model — a registry holding a
    // strong reference to what it watches is a registry that guarantees the
    // thing is never collected.
    FINALIZED?.register(this, this.#serial);
  }

  /** True once `destroy()` has run. Safe to read forever. */
  get destroyed(): boolean {
    return this.#config === null;
  }

  /**
   * The whole §12.1 payload.
   *
   * THROWS AFTER `destroy()`, by name and with the serial. A getter returning
   * null would push the failure to the caller's next property access, three
   * frames away from the mistake, and step 13 is about to add several callers.
   */
  get config(): SlotConfig {
    if (this.#config === null) {
      throw new Error(
        `SlotModel #${String(this.#serial)} ('${this.#gameId}') was destroyed and is being ` +
          'read anyway. A screen kept a reference past its own teardown — the config it ' +
          'held belongs to a game the player has left (§6.6).',
      );
    }
    return this.#config;
  }

  /**
   * Readable whether alive or destroyed — which is the point of it.
   *
   * `config` throws after teardown because a READER must not get stale maths;
   * this is the debug handle's view and must keep working precisely so the
   * owner can ask "when did it go?" after it has gone.
   */
  record(): SlotModelRecord {
    return this.#record();
  }

  /**
   * Let the maths go.
   *
   * IDEMPOTENT. A double teardown is reachable — the router can tear down a
   * screen whose `#boot` continuation is also unwinding — and the discipline is
   * the same one `TopBarViewHost.detach` follows and the same one §10.2 sets
   * for an illegal event: ignored, not thrown. Counting it twice would corrupt
   * the one number the step is graded on.
   */
  destroy(): void {
    if (this.#config === null) return;
    this.#config = null;
    this.#strips = null; // see the field — a cache that outlived the config
                         // would let a destroyed model keep answering.
    this.#destroyedAt = Math.round(performance.now());
    destroyedCount += 1;

    // The log entry for THIS model, replaced in place so `destroyedAt` is
    // filled in. Found by index rather than by mutating the pushed object,
    // because every record is frozen-by-convention plain data.
    const at = LOG.findIndex((r) => r.serial === this.#serial);
    if (at !== -1) LOG[at] = this.#record();
  }

  /**
   * ONE symbol, at one row of one reel's strip. Step 16.
   *
   * WHY THIS EXISTS WHEN `gridAt` ALREADY DOES, and why it is the smaller
   * question rather than a second answer to the same one.
   *
   * `gridAt` answers "what does this SPIN RESULT show?" — five stops in, a
   * rectangle out, allocated fresh, called once a spin. A spinning reel asks a
   * different question sixty times a second: "what is at row 47 of reel 3?",
   * where 47 is not a stop, is not part of any result, and may be negative
   * because the reel has wound backwards past the start of the strip. Answering
   * that with `gridAt` would mean allocating a 5 × 7 rectangle per frame and
   * throwing 34/35 of it away, in the one code path §11.4 says must allocate
   * nothing.
   *
   * **THE `% n` IS HERE AND NOWHERE ELSE.** §8.2's rule is that an offset is
   * only meaningful next to its own reel, so the wrap is per strip and never a
   * shared constant. Keeping it in this file is what lets `ReelSpin` count rows
   * as plain integers, going up and down without bound, and never learn how
   * long a strip is. It is also why `ReelSpin` can hold no strip: it holds a
   * FUNCTION that answers about one, which is §12.3's line drawn exactly where
   * step 13 drew it.
   *
   * IT DOES NOT CALL `@rfs/math-engine`'s `window()` — that function returns a
   * run of symbols and allocates one; this wants one symbol and allocates
   * nothing. `gridAt` above still calls it and still must, because a rectangle
   * built by hand here would be the reimplementation of §8.2 the client
   * dependency exists to prevent. One symbol is not §8.2; it is an array index.
   *
   * @param row any integer, positive or negative. Wraps.
   */
  symbolAt(reel: number, row: number): string {
    const strips = this.#reelsetStrips();
    const strip = strips[reel];
    if (strip === undefined) {
      throw new Error(
        `SlotModel.symbolAt: asked for reel ${String(reel)}, but this machine's reelset has ` +
          `${String(strips.length)} strips (reels 0..${String(strips.length - 1)}).`,
      );
    }
    const n = strip.length;
    // `((row % n) + n) % n` and not `row % n`: JavaScript's remainder keeps the
    // sign of the left operand, so `-1 % 30` is -1 and would index off the end
    // of the strip as `undefined`. A reel winds BACKWARDS through its strip as
    // it spins (the symbols travel down the screen, so the row index falls), so
    // negative rows are the normal case here and not an edge one.
    return strip[((row % n) + n) % n];
  }

  /**
   * Five reel stops → the symbols they put on screen. §8.2.
   *
   * RETURNS `[reel][row]`, which is `@rfs/math-engine`'s own `Grid` convention
   * and step 10's, and step 11's test D read it off the wire in that shape. One
   * orientation everywhere means nothing in this project ever transposes, and a
   * transposition is the kind of bug that looks like a rendering problem.
   *
   * `pad` EXTENDS THE WINDOW ABOVE AND BELOW, and it exists for §11.4: the reel
   * view holds a pool of SEVEN sprites per reel — three visible, two buffered
   * above, two below — so that the mask never reveals an empty cell once step 16
   * makes them move. Those four extra sprites need real symbols, and a symbol
   * can only come from a strip, so it comes from here. `pad = 0` is the visible
   * grid and is what §12.2 means by a spin's result; `pad = 2` is what the view
   * asks for.
   *
   * Row `pad` of the returned array is the TOP VISIBLE row. Rows before it hang
   * above the mask, rows after the visible three hang below.
   *
   * IT CALLS `@rfs/math-engine`'s `window()` AND DOES NOT REIMPLEMENT §8.2.
   * That function is tested with two strips of different lengths in one call
   * precisely to prove it uses `% n` per reel rather than a shared constant, and
   * it refuses an offset that is not a position on the strip it was handed. A
   * second copy here would be a second thing that can drift — and this project
   * has argued that at every previous fork.
   */
  gridAt(offsets: readonly number[], pad = 0): readonly (readonly string[])[] {
    const config = this.config; // throws by name if this model was destroyed
    const { reels, rows } = config.grid;

    if (offsets.length !== reels) {
      throw new Error(
        `SlotModel.gridAt: this machine has ${String(reels)} reels and was given ` +
          `${String(offsets.length)} offsets. §8.2: "reelStops: five offsets, one per reel — ` +
          'this array is the entire spin."',
      );
    }
    if (!Number.isInteger(pad) || pad < 0) {
      throw new Error(`SlotModel.gridAt: pad must be a whole number of rows, got ${String(pad)}.`);
    }

    const strips = this.#reelsetStrips();
    if (strips.length !== reels) {
      throw new Error(
        `SlotModel.gridAt: the reelset has ${String(strips.length)} strips but the grid ` +
          `declares ${String(reels)} reels. config.json and reelStrips.json disagree, and the ` +
          "slot service served both — this is not something the client can paper over.",
      );
    }

    return strips.map((strip, reel) => {
      const n = strip.length;
      const offset = offsets[reel];
      if (!Number.isInteger(offset) || offset < 0 || offset >= n) {
        // Checked HERE as well as inside `window()`, because the engine's
        // message cannot name the reel — it is handed one strip and one number
        // and has no idea it is the fourth of five. A debug handle the owner
        // types five numbers into deserves to be told WHICH one was wrong.
        throw new Error(
          `SlotModel.gridAt: reel ${String(reel + 1)} was given stop ${String(offset)}, but ` +
            `its strip holds ${String(n)} symbols, so its stops are 0..${String(n - 1)}. ` +
            '§8.2: an offset is only meaningful next to its own reel.',
        );
      }
      // START `pad` ROWS EARLIER, WRAPPING. `((x % n) + n) % n` rather than
      // `x % n`, because JavaScript's `%` keeps the sign of the dividend and
      // `(0 - 2) % 30` is -2, which `window()` would rightly refuse. The wrap is
      // the strip's own, so it is computed against this strip's `n`.
      const from = ((offset - pad) % n + n) % n;
      return windowOf(strip, from, rows + 2 * pad);
    });
  }

  /**
   * The strips this machine spins on.
   *
   * IT NAMES NO REELSET, and refusing to is the decision. §8.1 keys
   * `reelStrips.json` by set name so that a free-spins reelset later is a new
   * key rather than a new file, and §12.2's `SpinResult` carries `reelStops`
   * and NO set name — so today the machine has exactly one set and there is
   * nothing to choose between. Writing `reelset.base` here would put one
   * reelset's name in the client and quietly pick the first of two the day a
   * second arrives, which is the silent-wrong-answer shape this project keeps
   * designing against.
   *
   * So it takes the only one, and THROWS the moment there are two — with a
   * message saying what the payload would have to gain. The ambiguity becomes
   * real exactly when a second set exists, and that is when a person should be
   * looking at it.
   */
  #reelsetStrips(): readonly (readonly string[])[] {
    // MEMOISED AT STEP 16, AND THE REASON IS A MEASUREMENT AND NOT A HABIT.
    // `Object.keys` allocates an array every call. Until step 16 this was
    // called once per `gridAt`, which is once per spin — a rounding error.
    // Motion asks `symbolAt` thirty-five times a frame, sixty times a second,
    // which is 2,100 discarded arrays a second in the one code path §11.4 says
    // must allocate nothing while spinning. The cache is cleared by `destroy`
    // below, so a destroyed model still refuses to answer.
    if (this.#strips !== null) return this.#strips;

    const names = Object.keys(this.config.reelset);
    if (names.length === 0) {
      throw new Error(
        `SlotModel: '${this.#gameId}' arrived with no reelset at all. §8.1: a reelset is the ` +
          'five strips for one game mode, and a machine with none cannot show anything.',
      );
    }
    if (names.length > 1) {
      throw new Error(
        `SlotModel: '${this.#gameId}' has ${String(names.length)} reelsets (${names.join(', ')}) ` +
          'and nothing says which one a spin used. §12.2\u2019s SpinResult carries `reelStops` and ' +
          'no set name, so the payload must name the set before a second one can be drawn. ' +
          'This is deliberately a refusal rather than a guess: picking the first would render ' +
          'the wrong machine and look perfectly fine.',
      );
    }
    this.#strips = this.config.reelset[names[0]];
    return this.#strips;
  }

  #record(): SlotModelRecord {
    return {
      serial: this.#serial,
      gameId: this.#gameId,
      source: this.#source,
      createdAt: this.#createdAt,
      destroyedAt: this.#destroyedAt,
      balance: this.#balance,
      fingerprint: this.#fingerprint,
    };
  }
}

/**
 * A short, human-comparable summary of the maths this config carries.
 *
 * NOT A HASH OF THE WHOLE PAYLOAD, deliberately. The re-fetch check in step
 * 12's §4 needs to see that ONE edited number arrived, and a hex digest would
 * say "different" without saying which number is now what — the difference
 * between a test that passes and a test the owner can read. It is also small
 * enough to print, which a full config is not.
 *
 * IT NAMES NO SYMBOL AND NO GAME. The first draft quoted `paytable['PIC1']`,
 * which put one game's symbol id into the generic game screen — and the grep of
 * the built bundle found it, which is what the grep is for. `client/src/game/`
 * serves every game, so it may name a FIELD of §12.1 and never a VALUE inside
 * one; the same rule the kernel follows, one folder out. Everything below is
 * either a count or a key read out of the payload at runtime.
 *
 * It reports shapes plus the FIRST paytable row, whatever that turns out to be.
 * Which row is first is the server's business — step 11 recorded that V8 orders
 * integer-like keys ahead of the rest, so for Dragon Run it is `"9"` and not
 * `PIC1` — and this file neither knows nor cares.
 */
function fingerprintOf(config: SlotConfig): string {
  const sets = Object.keys(config.reelset).join('+');
  const firstSet = Object.keys(config.reelset)[0];
  const firstSymbol = config.reelset[firstSet]?.[0]?.[0] ?? '?';
  const firstRow = Object.keys(config.paytable)[0] ?? '?';
  const row = config.paytable[firstRow];
  const fiveOfAKind = row === undefined ? '?' : String(row[String(config.grid.reels)]);
  return (
    `${String(config.grid.reels)}x${String(config.grid.rows)} · ${sets} · ` +
    `${String(config.paylines.length)} lines · ${String(config.symbols.length)} symbols · ` +
    `${firstSet}[0][0]=${firstSymbol} · paytable.${firstRow}x${String(config.grid.reels)}=${fiveOfAKind}`
  );
}
