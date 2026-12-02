// client/src/ui/cover.ts — THE SHARED DARK COVER: the one thing behind every
// popup. Step 50.
//
// Today: `COVER` is the cover's colour, defined ONCE (it was written twice, in
// `Panel.ts` and `Modal.ts`, as `rgba(8, 6, 20, 0.66)`), and `createCover` builds
// every overlay's root: a full-stage element in that colour that BLOCKS every
// press (and closes nothing), at a layer from `Panel.ts`'s `LAYER` table. Every
// overlay is made here — the profile panel, the DELETE ACCOUNT popup, the
// account-deleted notice, the out-of-coins popup and the connection overlay — so
// a popup over another overlay draws its OWN cover and the layer behind darkens
// again. Later: the level-up popup (step 52) and any popup after it.
//
// THE STANDING RULE (ARCHITECTURE §6, ART-BRIEF): every popup sits on the shared
// dark cover; art never bakes a background behind a popup. Enforced twice:
//   - `pnpm lint` runs `tools/overlay-cover` FIRST-ish (after chars): only this
//     file may give an element `data-overlay` — so an overlay built anywhere else
//     fails before anything is built or run;
//   - in DEV, `watchCovers` audits the stage: any element that covers the stage,
//     blocks presses and sits at a popup layer, but is not one of these covers,
//     is reported as an error the moment it appears.
//
// WHY ITS OWN FILE: the colour and the overlay root were half of `Panel.ts` and
// half of `Modal.ts`; one rule needs one place, and the lint tool needs one file
// it can name as the only one allowed.
import { log } from '../core/log';

/**
 * THE COVER. Near-black at 80 % (the owner's default, step 50; 0.70 and 0.88 were
 * shown to him side by side). Change it HERE and every overlay follows.
 */
export const COVER = 'rgba(0, 0, 0, 0.80)';

/** What the cover's root is marked with, so the audit can tell it from anything else. */
const MARK = 'shared';

/**
 * Build an overlay's root: hidden, full stage, the shared cover, blocking every
 * press underneath. The ONLY way an element gets `data-overlay` (the lint rule).
 * Pressing it does nothing: no listener here, and none is ever added to a root.
 */
export function createCover(mount: HTMLElement, name: string, zIndex: number): HTMLDivElement {
  const root = document.createElement('div');
  root.dataset.overlay = name;
  root.dataset.cover = MARK;
  Object.assign(root.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    background: COVER,
    zIndex: String(zIndex),
    display: 'none',
    // THE COVER BLOCKS: no press reaches anything underneath while it is up.
    pointerEvents: 'auto',
  } satisfies Partial<CSSStyleDeclaration>);
  mount.append(root);
  return root;
}

/** The layer from which an element counts as a popup (the lowest in `LAYER` is 997). */
const POPUP_LAYER = 100;

/**
 * What the audit found on the stage right now: every element that is SHOWN,
 * covers at least 90 % of the stage, takes presses and sits at a popup layer, yet
 * is not a shared cover (or is one whose colour was changed). Empty is a pass.
 */
export function auditCovers(mount: HTMLElement): string[] {
  const stage = mount.getBoundingClientRect();
  const found: string[] = [];
  for (const el of mount.querySelectorAll<HTMLElement>('*')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.pointerEvents === 'none') continue;
    const z = Number.parseInt(style.zIndex, 10);
    if (!Number.isFinite(z) || z < POPUP_LAYER) continue;
    const r = el.getBoundingClientRect();
    if (r.width * r.height < 0.9 * stage.width * stage.height) continue;
    const name = el.dataset.overlay ?? el.id ?? el.tagName;
    if (el.dataset.cover !== MARK) found.push(`'${name}' covers the stage at layer ${String(z)} WITHOUT the shared cover`);
    else if (el.style.background !== '' && !sameColour(el.style.background, COVER)) found.push(`'${name}' has the cover's mark but its colour was changed to ${el.style.background}`);
  }
  return found;
}

/** `rgba(0, 0, 0, 0.8)` and `rgba(0, 0, 0, 0.80)` are one colour; the browser re-spells it. */
function sameColour(a: string, b: string): boolean {
  const n = (s: string): string => s.replace(/\s+/g, '').replace(/(\.\d*?)0+\)/, '$1)').replace(/\.\)/, ')');
  return n(a) === n(b);
}

/**
 * DEV ONLY: audit the stage whenever anything in it changes, and report every
 * finding once, loudly. Returns the stopper. Called once by `main.ts`.
 */
export function watchCovers(mount: HTMLElement): () => void {
  const said = new Set<string>();
  let queued = false;
  const run = (): void => {
    queued = false;
    for (const finding of auditCovers(mount)) {
      if (said.has(finding)) continue;
      said.add(finding);
      log.error(`[cover] STANDING RULE BROKEN — ${finding}. Every popup sits on the shared dark cover (ui/cover.ts, ARCHITECTURE §6).`);
    }
  };
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(run);
  });
  observer.observe(mount, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });
  return () => {
    observer.disconnect();
  };
}
