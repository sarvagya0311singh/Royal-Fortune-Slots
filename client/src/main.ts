// client/src/main.ts — the browser entry point, and the only module named by
// index.html. Everything the client does is reachable from here.
//
// Today: find the mount element, boot the renderer, add the temporary
// rectangle. Later this becomes the router's front door (step 05) — it reads
// the URL and mounts either the lobby (plain DOM, no Pixi) or a game. That is
// why the Pixi boot is behind an import of core/app.ts rather than written
// inline: from step 05 this file must be able to *not* load the renderer.
//
// It sits outside core/ because it is the app's wiring, not kernel. The kernel
// is the parts a screen uses; this is the file that decides which screen.
import { createApp } from './core/app';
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
// immediately-invoked async function. If init rejects, the failure surfaces as
// an unhandled module error instead of being swallowed.
const app = await createApp(mount);

addScaffoldRectangle(app);
