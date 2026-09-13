// client/src/game/GameScene.ts — the Pixi half of the game screen. Step 06.
//
// Today: boots one Application, draws four things — background, reel frame,
// bottom bar, win box — and the one line of text inside the box. Later: the
// same class grows the 3 × 5 grid (13), the payline overlay (19) and the win
// presentation (20), and every one of them is another display object added in
// `create` and destroyed in `destroy`.
//
// THIS MODULE IS THE ENTIRE REASON THE LOBBY DOWNLOADS NO RENDERER. It is
// reached by exactly one edge in the whole client — the dynamic
// `import('./GameScene')` in `GameScreen.ts` — so Rollup gives it and
// everything it imports their own chunk, and a visitor who never opens a game
// never fetches that chunk. Adding a static import of this file, anywhere,
// undoes that silently: `pnpm lint` and `pnpm -r build` both stay green while
// the bundle grows by 481 KB. Step 03 measured exactly that, twice, and
// concluded there is no lint rule that can catch it — the measurement is the
// guard, and it is in the step doc.
//
// NOTHING AN ARTIST WILL DRAW IS A `Graphics` CALL (CLAUDE.md), and this file
// contains no `Graphics` at all. The reel frame in particular is a SPRITE:
// `frame.png` exists, it is 936 × 574 with a transparent centre and a 10px gold
// band, and drawing a rectangle outline instead would have been faster to write
// and would have had to be deleted when the art arrived. "Reel frame outline"
// in the build order describes what is visible, not how it is made.
//
// NOTHING STRETCHES, AND THERE IS NO `scale` IN THIS FILE AT ALL. Every sprite
// is drawn at the size the manifest gives it, because the density is declared
// on the TEXTURE SOURCE instead of corrected on each sprite — see
// `frameTexture`, where `data: { resolution }` is the one line that makes
// everything downstream logical pixels. A @2x asset is 1872 source pixels wide
// and occupies 936 logical ones, exactly as `ui/domAssets.ts` paints a @2x
// sheet with a halved `backgroundSize`: two source pixels per logical pixel is
// what "sharp" means, and it is not a size change. Note what you will not find
// below: no `sprite.width = …`, and no scale factor to get an asset to fit.
import { Assets as PixiAssets, BitmapText, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { createApp } from '../core/app';
import type { BootedApp } from '../core/app';
import type { Assets, SpriteFrame } from '../core/assets';
import { game } from '../core/layout';

/**
 * The message the win box carries before anything has been spun.
 *
 * Design brief §1.7, first row of the table: on entry, never spun, state
 * `IDLE`. The other two states — the rotating loss messages and the `WIN` +
 * amount — are deliberately absent, because both are functions of a spin result
 * and there is no spin. §1.7's own last line says the box is a pure function of
 * `(state, totalWin)`; this step has one value of each.
 */
const IDLE_MESSAGE = 'PRESS SPIN TO PLAY';

/**
 * Type size for that message, in logical pixels.
 *
 * A LITERAL, and it is the one number in this file that is neither a manifest
 * size nor a layout coordinate. It is not in `core/layout.ts` because that file
 * holds positions, not type sizes, and it is not derived because there is
 * nothing yet to derive it from: step 21 brings `fitText(text, maxWidth)`,
 * which is where a size becomes a function of the box it has to fit in. Until
 * then this is a constant that has been measured to fit — 198 of the win box's
 * 320 logical pixels — rather than one that is guaranteed to.
 */
const IDLE_MESSAGE_SIZE = 20;

export interface GameScene {
  /**
   * Release everything this scene created, and NOTHING IT DID NOT.
   *
   * That second half is the whole subject of step 06 and it has a name: the
   * over-destroy failure. See `destroy`'s implementation.
   */
  destroy(): void;

  /**
   * TEMPORARY DEBUG HANDLE, in the shape `window.topBar` and `window.lobby`
   * already have. Reports where each of the four sprites actually landed and
   * how big it actually is, MEASURED off the display objects rather than read
   * back out of `core/layout.ts` — a check that compared the layout to itself
   * would pass no matter what was on screen. It is how test A's table is taken,
   * and how lap 10 is compared with lap 1.
   *
   * It goes away when there is a real debug overlay (§10.6, step 17).
   */
  measure(): { label: string; x: number; y: number; width: number; height: number }[];

  /**
   * The runtime counters step 06 is graded on, read off the LIVE renderer.
   *
   * These are the two things that cannot be seen from outside — Pixi keeps the
   * ticker's listener list and a texture's destroyed flag privately — and they
   * are the two the build order names by name ("removing ticker listeners,
   * destroying textures"). Everything else the ten-lap test counts is measured
   * from the BROWSER instead of from here, on purpose: live `<canvas>`
   * elements, `window` listeners, WebGL contexts and DOM nodes are questions
   * about the page, and a page that asks the app whether the app leaked is not
   * a test.
   *
   * `sharedSources` is expected to read `destroyed: false` for all four even
   * AFTER this scene is gone. A source that went to `true` on teardown would
   * mean the scene destroyed something it only borrowed — which is the failure
   * step 06 is looking for, not the success.
   */
  stats(): {
    tickerListeners: number;
    sharedSources: { url: string; destroyed: boolean; uid: number }[];
    rendererAlive: boolean;
  };
}

/**
 * Boot the renderer, draw the shell, hand back something that can be destroyed.
 *
 * A FACTORY FUNCTION AND NOT A CONSTRUCTOR, for the reason the top bar's view
 * factory exists: construction here is asynchronous (the renderer's `init`, the
 * textures, the bitmap font), and a constructor cannot await. The alternative —
 * `new GameScene()` then `await scene.init()` — has a window in which a
 * half-built object exists and can be called, and the caller has to remember
 * not to. There is no such object here: either `create` resolves and you have a
 * complete scene, or it throws and you have nothing to tidy up.
 *
 * @param shell the SHELL pack — the bottom bar and the win box are shell art,
 *   shared by every game. @param pack THIS GAME's pack — the background and the
 *   reel frame. Two packs and not one, because that split is what makes a game
 *   replaceable: `bar.bg` is the platform's furniture and `game.bg` is Dragon
 *   Run's.
 */
export async function createGameScene(
  host: HTMLElement,
  shell: Assets,
  pack: Assets,
): Promise<GameScene> {
  const booted: BootedApp = await createApp(host);
  const { app } = booted;

  // One container for everything this scene draws, so teardown has ONE root to
  // destroy rather than a list to keep in step with what was added. A list is
  // the thing that goes stale when step 13 adds the grid and forgets.
  const root = new Container();
  root.label = 'game-shell';
  app.stage.addChild(root);

  // Every sheet this scene draws from, recorded as it is borrowed. Used ONLY by
  // `stats()` below, to answer "are the things I did not own still alive?".
  // It is a list of URLs and not of textures on purpose: holding the textures
  // would give this closure a reason to keep them, which is the opposite of
  // what the list exists to check.
  const borrowed: string[] = [];
  const borrow = (assets: Assets, id: string): string => {
    const url = assets.frameFor(id).imageUrl;
    if (!borrowed.includes(url)) borrowed.push(url);
    return url;
  };
  borrow(pack, 'game.bg');
  borrow(pack, 'game.frame');
  borrow(shell, 'bar.bg');
  borrow(shell, 'bar.winBox');

  // The four sprites, in paint order: background, frame, bar, win box. Each one
  // is (manifest id, pack, position from core/layout.ts) and nothing else —
  // there is no size and no coordinate in any of these four lines.
  root.addChild(await sprite(pack, 'game.bg', game.background));
  root.addChild(await sprite(pack, 'game.frame', game.reelFrame));
  root.addChild(await sprite(shell, 'bar.bg', game.bottomBar));

  const winBox = await sprite(shell, 'bar.winBox', game.winBox);
  root.addChild(winBox);
  root.addChild(await idleMessage(shell, winBox));

  return {
    measure() {
      return root.children.map((child) => {
        const b = child.getBounds();
        return {
          label: child.label,
          x: Math.round(b.x),
          y: Math.round(b.y),
          width: Math.round(b.width),
          height: Math.round(b.height),
        };
      });
    },

    stats() {
      // Pixi's Ticker is a linked list of listeners with no public count, so it
      // is walked. `_head` is internal, which is exactly why this lives behind
      // a debug method rather than being asserted anywhere in real code.
      let tickerListeners = 0;
      for (
        let node = (app.ticker as unknown as { _head: { next: unknown } | null })._head ?? null;
        node !== null;
        node = node.next as { next: unknown } | null
      ) {
        tickerListeners += 1;
      }
      return {
        tickerListeners,
        // THE OVER-DESTROY CHECK, STATED POSITIVELY. Every source this scene
        // borrowed from the shared cache, and whether it is still usable. All
        // four must read `false` AFTER this scene is destroyed — that is what
        // "destroy display objects, not what the cache owns" means, and it is
        // the one property the ten-lap counters cannot see.
        sharedSources: borrowed.map((url) => {
          const source = PixiAssets.get<Texture>(url).source;
          // `uid` is Pixi's own per-object identity. It is reported because
          // "is it destroyed?" turned out not to be a sufficient question:
          // a source that was destroyed and then silently REPLACED by a fresh
          // one reads `destroyed: false` and looks perfectly healthy. The uid
          // is what tells those two apart — same uid across laps means the
          // cache genuinely handed back the same decoded image.
          return { url, destroyed: source.destroyed, uid: source.uid };
        }),
        rendererAlive: app.renderer !== null,
      };
    },

    destroy(): void {
      // ---------------------------------------------------------------
      // THE ONE LINE THE STEP IS ABOUT.
      //
      //   children:      true  — destroy the whole subtree I built
      //   texture:       true  — destroy the sub-Textures I created, which are
      //                          mine: `frameTexture` below makes a new Texture
      //                          per sprite, pointing at a shared source
      //   textureSource: FALSE — DO NOT TOUCH THE SHARED ASSET CACHE
      //
      // The third is the trap. A `TextureSource` is the decoded image itself,
      // and it is owned by Pixi's `Assets` cache, keyed by URL, shared by every
      // sprite that ever draws from that file — including the ones the NEXT
      // visit to this game will create. Destroying it here releases something
      // this scene borrowed, and the symptom is the cruellest kind: the first
      // entry looks perfect, every counter in the teardown test reads zero,
      // memory genuinely does not grow — and the second entry is blank, because
      // the cache still hands out a texture whose GPU resource is gone.
      //
      // That is why "nothing grows" is only half of step 06's test, and why the
      // other half is "lap 10 renders identically to lap 1". The failure is
      // watched happening on purpose in the step doc: flip this one word to
      // `true`, enter, leave, enter again, and the game screen is black.
      root.destroy({ children: true, texture: true, textureSource: false });

      // The renderer, its canvas and the window listener. See core/app.ts,
      // which omits its own second argument for the same reason this one passes
      // `textureSource: false`.
      booted.destroy();
    },
  };
}

/**
 * One manifest id → one positioned sprite, at its own size, on either pack.
 *
 * `PixiAssets.load(url)` is the shared cache and is the point: the same URL
 * loaded twice returns the same `TextureSource`, so the second visit to a game
 * decodes nothing and uploads nothing. The URL comes out of the manifest via
 * `frameFor`, so no filename is written here — the id in, style out rule that
 * `ui/domAssets.ts` follows on the DOM side, with the same kernel supplying
 * both.
 */
async function sprite(
  assets: Assets,
  id: string,
  at: { readonly x: number; readonly y: number },
): Promise<Sprite> {
  const frame = assets.frameFor(id);
  const s = new Sprite(await frameTexture(frame));
  s.label = id;

  // `anchor` from the MANIFEST, never assumed. All four of this step's assets
  // are anchored [0, 0] so their position is their top-left, but the shell pack
  // is full of [0.5, 0.5] art and the view is not allowed to know which is
  // which — that is the arrangement core/layout.ts's header describes.
  s.anchor.set(frame.anchor[0], frame.anchor[1]);
  s.position.set(at.x, at.y);

  // NO SCALE IS SET, AND THAT IS THE POINT. The texture's source carries the
  // density (see `frameTexture`), so the sprite is already its logical size:
  // 936 × 574 on both lanes, drawn from 1872 source pixels on the @2x one.
  // Note especially what is NOT written — `s.width = frame.width`. That would
  // make any asset fit any box, which is the rule CLAUDE.md forbids, and it
  // would HIDE a wrong-sized asset rather than showing it. Nothing stretches
  // because nothing here can stretch.
  return s;
}

/**
 * The sub-rectangle of a sheet, as a Texture, at logical size.
 *
 * TWO THINGS OWN DIFFERENT HALVES OF WHAT THIS RETURNS, and keeping them
 * straight is what `destroy` depends on:
 *
 *  - the `TextureSource` — the decoded image — belongs to `PixiAssets`. Shared,
 *    cached by URL, outlives this scene, MUST NOT BE DESTROYED HERE.
 *  - the `Texture` — a rectangle within that source — is made here, per sprite,
 *    and is this scene's to destroy.
 *
 * `data: { resolution }` IS LOAD-BEARING AND WAS FOUND THE HARD WAY. Pixi's
 * texture loader ends with
 *
 *     resolution: asset.data?.resolution || getResolutionOfUrl(url)
 *
 * — so without the override it GUESSES the density BY PARSING THE FILENAME, and
 * `frame@2x.png` and `shell@2x.png` both match. That guess is not wrong, but it
 * silently changes the units a `Texture.frame` is expressed in: a source at
 * resolution 2 reports its size in LOGICAL pixels, so a rectangle written in
 * sheet pixels is then twice too large and samples three quadrants of nothing.
 * The symptom on screen was a correct-looking frame in the top-left quarter of
 * a block of clamped edge colour — and, worse, `getBounds()` still reported
 * 936 × 574 because the bounds were right and only the sampling was wrong. A
 * measurement that passes while the picture is broken is the reason this
 * comment is long.
 *
 * The fix is not to work around the guess but to remove it. `core/assets.ts`
 * already CHOSE the lane, once, at boot, and reports it as `frame.scale`;
 * saying so here means the density is decided in one place instead of being
 * re-derived from a filename by a library. Everything downstream is then in
 * logical pixels — which is why there is no `1 / scale` anywhere in this file,
 * and why a sprite needs no scale at all.
 */
async function frameTexture(frame: SpriteFrame): Promise<Texture> {
  const source = (
    await PixiAssets.load<Texture>({
      src: frame.imageUrl,
      data: { resolution: frame.scale },
    })
  ).source;

  // Divided by `scale` because `core/assets.ts` reports a frame's ORIGIN in
  // sheet pixels (the two lanes are packed independently, so `bar.winBox` is at
  // a different place in each sheet) while its SIZE is already logical. One
  // division turns the origin into the same units as the size.
  return new Texture({
    source,
    frame: new Rectangle(
      frame.x / frame.scale,
      frame.y / frame.scale,
      frame.width,
      frame.height,
    ),
  });
}

/**
 * `PRESS SPIN TO PLAY`, centred in the win box.
 *
 * IT IS A `BitmapText` DRAWN FROM `bitmapfont.bold`, and that has a consequence
 * the step was told to report rather than resolve: `docs/decisions.md` parks the
 * tabular-digit `xadvance` question (43 on Linux, 44 on macOS) for "whichever
 * step first renders with these files — currently step 08", and this is that
 * step, seven steps early. The full measurement and what it does and does not
 * affect are in `docs/steps/06-game-shell.md`; the short version is that this
 * message contains NO DIGITS, so the disputed value is not exercised by it. The
 * ruling stays the owner's and `fonts.py` was not re-run.
 *
 * It is a bitmap font and not a canvas `Text` because the manifest says so —
 * `bitmapfont.bold`'s own `use` field reads "Pixi — numbers, labels, every
 * counter" — and because the alternative would have been choosing a different
 * type stack for the shell than the counters at step 21 will use, on a step
 * whose job is to find out what the shell costs.
 *
 * The font is loaded by URL FROM THE MANIFEST, by id, the same as every sprite.
 * It is cached by `PixiAssets` and is deliberately NOT unloaded on teardown,
 * for the identical reason the texture sources are not: it is shared, and the
 * next entry expects it.
 */
async function idleMessage(shell: Assets, box: Sprite): Promise<BitmapText> {
  const [font] = shell.fontsFor('bmfont').filter((f) => f.weight === 700);
  if (font === undefined) {
    throw new Error(
      "assets: no bold bmfont in the shell manifest. The win box's message is drawn " +
        "from 'bitmapfont.bold'; without it there is nothing to draw it with.",
    );
  }
  await PixiAssets.load(font.url);

  const text = new BitmapText({
    text: IDLE_MESSAGE,
    style: { fontFamily: font.family, fontSize: IDLE_MESSAGE_SIZE },
  });
  text.label = 'winBox.message';

  // CENTRED IN THE BOX, MEASURED off the box rather than written or assumed.
  // There is no coordinate here at all, which is the rule; and the centre comes
  // from `getBounds()` rather than from `box.x + box.width / 2`, which would
  // have been wrong the moment the box's anchor was not [0, 0]. It IS [0.5,
  // 0.5], so that arithmetic would have put the message a further half-box
  // down and right — the same class of mistake the win box's own position made
  // once already. Bounds are where the thing actually is, whatever its anchor.
  //
  // Step 21 replaces this with `fitText`, which is where "the box never grows,
  // the type shrinks" gets its one utility. Until then the message is a
  // constant and it fits: 198 of the box's 320 logical pixels, measured.
  const b = box.getBounds();
  text.anchor.set(0.5, 0.5);
  text.position.set(b.x + b.width / 2, b.y + b.height / 2);
  return text;
}
