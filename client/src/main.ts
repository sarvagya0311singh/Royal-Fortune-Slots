// client/src/main.ts — the browser entry point, and the only module index.html
// names. Everything the client does is reachable from here.
//
// Today: loads the asset manifest and the fonts, boots the Pixi renderer with
// step 01's scaffold rectangle, and mounts the DOM top bar over it. Later: the
// router's front door (step 05), reading the URL and mounting either the lobby
// (DOM, no Pixi) or a game.
//
// It sits outside core/ because it is the app's wiring, not kernel. The kernel
// is the parts a screen uses; this is the file that decides which screen.
import { loadShellAssets } from './core/assets';
import { createApp } from './core/app';
import { installFonts } from './ui/domAssets';
import { TopBarModel } from './ui/topbar/TopBarModel';
import { TopBarController } from './ui/topbar/TopBarController';
import { TopBarDomView } from './ui/topbar/TopBarDomView';
import { addScaffoldRectangle } from './scaffold-rectangle';

const mount = document.getElementById('stage-root');

// A missing mount point means index.html and this file disagree, which is a
// programmer error, not a runtime condition to recover from. Throwing gives a
// one-line stack trace pointing at the cause; the alternative is a silently
// blank page.
if (mount === null) {
  throw new Error('main.ts: no #stage-root element — index.html and main.ts disagree.');
}

// Top-level await, not a floating promise. Pixi v8's Application initialises
// asynchronously (v7's constructor did not), and Vite targets browsers with
// native module-level await, so there is no reason to wrap this in an
// immediately-invoked async function. If any of these reject, the failure
// surfaces as an unhandled module error instead of being swallowed.
const assets = await loadShellAssets();

// Fonts before the first paint: the bar's numbers and labels are Poppins, and
// painting them in a fallback first would reflow the moment the real font
// lands. Awaiting here costs two small woff2 files.
await installFonts(assets);

// TEMPORARY — this page boots Pixi, which ARCHITECTURE §6.1 says the lobby must
// never do. There is no router until step 05, so there is only one page, and
// step 01's rectangle is standing in for the middle of the screen. Recorded as
// debt in docs/decisions.md; step 05 is where the two paths separate and the
// lobby stops importing any of this.
const app = await createApp(mount);
addScaffoldRectangle(app);

// The bar: one model, one controller, one view — and at step 08 a second view
// on the game screen, with neither the model nor the controller changing.
const model = new TopBarModel();
const controller = new TopBarController(
  model,
  (intents) => new TopBarDomView(mount, assets, intents),
);

// TEMPORARY DEBUG HANDLE. There is no router, no server and no spin yet, so the
// only way to change what the bar shows is to assign to the model by hand:
//
//   topBar.model.balance = 12_345_678
//   topBar.model.route = 'game'        // watch `home` light up
//   topBar.model.xp = 1900             // watch the fill and caption move
//
// Every one of those goes through the model's setters and out to the view, so
// this handle is not a back door around the split — it is the front door. It
// goes away with the debug overlay work (§10.6) once real inputs exist.
declare global {
  interface Window {
    topBar: { model: TopBarModel; controller: TopBarController; assetScale: number };
  }
}
window.topBar = { model, controller, assetScale: assets.scale };
