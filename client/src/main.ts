// client/src/main.ts — the browser entry point, and the only module index.html
// names. Everything the client does is reachable from here.
//
// Today: loads the asset manifest and the fonts, mounts the lobby (DOM), and
// mounts the DOM top bar over it. Later: the router's front door (step 05),
// reading the URL and mounting either the lobby or a game.
//
// It sits outside core/ because it is the app's wiring, not kernel. The kernel
// is the parts a screen uses; this is the file that decides which screen.
//
// WHAT THIS FILE MUST NOT IMPORT, and why it is worth knowing (§6.1): nothing
// reachable from here may import a renderer while the lobby is the only screen.
// `core/app.ts` still exists and still boots Pixi — step 06 is what calls it —
// but the import is gone, and with it every byte of pixi.js from the bundle.
// The import graph IS the bundle: adding one `import { Application }` anywhere
// in this file's reach puts 481 KB of renderer back on a page that does not
// render anything. Step 03's doc lists the before and after.
import { loadShellAssets } from './core/assets';
import { assertLayoutAnchors } from './core/layoutAudit';
import { installFonts } from './ui/domAssets';
import { LobbyDomView } from './lobby/LobbyDomView';
import { TopBarModel } from './ui/topbar/TopBarModel';
import { TopBarController } from './ui/topbar/TopBarController';
import { TopBarDomView } from './ui/topbar/TopBarDomView';

const mount = document.getElementById('stage-root');

// A missing mount point means index.html and this file disagree, which is a
// programmer error, not a runtime condition to recover from. Throwing gives a
// one-line stack trace pointing at the cause; the alternative is a silently
// blank page.
if (mount === null) {
  throw new Error('main.ts: no #stage-root element — index.html and main.ts disagree.');
}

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

// The page, then the bar over it. Order matters only for paint order — both
// are absolutely positioned children of #stage-root, and #top-bar's z-index in
// index.html is what actually keeps the bar on top.
const lobby = new LobbyDomView(mount, assets);

// DEV ONLY, and the `if` is load-bearing rather than defensive. Vite substitutes
// the literal `false` for `import.meta.env.DEV` in a production build, so Rollup
// drops this branch and the dynamic import inside it — which is the ONLY edge
// into ui/debugOutline.ts, so that module never enters the graph and never
// reaches the bundle. A plain top-level import could not be dropped this way.
// Turn the outlines on with /?debug=layout.
if (import.meta.env.DEV) {
  const { installLayoutOutlines } = await import('./ui/debugOutline');
  installLayoutOutlines(lobby.regions(), assets);
}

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
    lobby: LobbyDomView;
  }
}
window.topBar = { model, controller, assetScale: assets.scale };
// Exposed for the same reason and with the same lifetime: reading every held
// region's real box back out of the DOM is how step 03's "nothing moves" test
// is measured rather than eyeballed.
window.lobby = lobby;
