// client/src/ui/profileRegions.ts — every rectangle the profile panel declares,
// for the audit and the debug outlines. Step 31.
//
// Today: ELEVEN regions — the body, the six live elements (avatar, name, level,
// message, close, and the avatar's chooser slot) and the four reserved rows —
// as `ReservedRegion`s, which is the shape `layoutAudit.auditReservedSizes` and
// `debugOutline` already take for the lobby and the game screen. And one check
// the layout file cannot make on its own: that the BOXES, whose size is the
// art's, also sit inside the body without colliding with anything (it throws,
// like `assertReelFrameSize`). Later: a feature that fills a reserved region
// changes its `artId` here (or none), and the audit starts checking it.
//
// WHY IT EXISTS: the owner asked for room to grow, and reserved regions are how
// this codebase gives it (step 03). A region nobody audits is a region that
// quietly stops being reserved — `game/gameRegions.ts` is the precedent, and
// this is its twin for the panel.
//
// ELEVEN, AND WHAT EACH IS FOR:
//   body           the panel itself — no art yet (debts 67, 84)
//   avatar         the picture — `topbar.avatar.default`, AUDITED against its art
//   avatarChoices  RESERVED: the slot a chooser's other pictures go in (debt 95)
//   name           the player's name, editable
//   level          the level line, from the same derivation as the bars
//   message        what happened to the last edit
//   close          the way out
//   stats          RESERVED: lifetime numbers
//   achievements   RESERVED: badges and milestones
//   settings       RESERVED: the player's own settings
//   history        RESERVED: recent rounds
import type { Assets } from '../core/assets';
import { profilePanel, rectsClose } from '../core/layout';
import type { Point, Rect } from '../core/layout';
import type { ReservedRegion } from '../core/layoutAudit';

/**
 * A box's rectangle, from its art: the position is the anchor point, the size
 * is the manifest's. The same six lines as `game/gameRegions.ts`'s private
 * helper, kept private here too — a shared one would be a utility module for
 * two callers in two screens, which CLAUDE.md's bar calls a guess.
 */
function rectFromArt(assets: Assets, artId: string, at: Point): Rect {
  const { width, height, anchor } = assets.frameFor(artId);
  return { x: at.x - anchor[0] * width, y: at.y - anchor[1] * height, width, height };
}

/** The eleven regions, in paint order. */
export function profileRegions(shell: Assets): ReservedRegion[] {
  const box = (at: Point): Rect => rectFromArt(shell, 'bar.winBox', at);
  const r = profilePanel.reserved;
  return [
    { label: 'profile body — no panel art yet', rect: profilePanel.body, artId: null },
    // The one region with art of its own, AUDITED: the slot's declared 56 × 56
    // against the picture's. A bigger picture is reported, never squeezed in.
    { label: 'avatar', rect: profilePanel.avatarSlot, artId: 'topbar.avatar.default' },
    { label: 'avatarChoices — RESERVED: a chooser', rect: r.avatarChoices, artId: null },
    { label: 'name', rect: box(profilePanel.name), artId: null },
    { label: 'level', rect: box(profilePanel.level), artId: null },
    { label: 'message', rect: box(profilePanel.message), artId: null },
    { label: 'close', rect: box(profilePanel.close), artId: null },
    { label: 'stats — RESERVED', rect: r.stats, artId: null },
    { label: 'achievements — RESERVED', rect: r.achievements, artId: null },
    { label: 'settings — RESERVED', rect: r.settings, artId: null },
    { label: 'history — RESERVED', rect: r.history, artId: null },
  ];
}

/**
 * Every region but the body sits inside the body and overlaps no other —
 * checked with the ART's sizes, which `core/layout.ts` cannot know. Throws.
 */
export function assertProfilePanelCloses(shell: Assets): void {
  const [body, ...rest] = profileRegions(shell);
  rectsClose(body.rect, rest.map((region) => [region.label, region.rect] as const));
}
