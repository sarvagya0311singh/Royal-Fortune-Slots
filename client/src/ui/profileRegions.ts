// client/src/ui/profileRegions.ts — every rectangle the profile panel declares,
// for the audit and the debug outlines. Step 31; redrawn at step 47.
//
// Today: NINETEEN regions — the body, the header with its title and close
// button, the left card with the ring, the avatar, the three fields and the
// message line, the right card with step 31's FIVE reserved regions moved into
// it, and DELETE ACCOUNT with its trash icon — as `ReservedRegion`s, the shape
// `layoutAudit.auditReservedSizes` and `debugOutline` take for every screen.
// Each region with art names its id, so `?debug=layout` reports any art whose
// size differs from the rectangle `core/layout.ts` declares for it ("STALE
// ASSET"). And one check the layout file cannot make on its own: that every
// group still closes when each element is the size of its ART (it throws).
// Later: a feature that fills a reserved region gives it an `artId` here.
//
// WHY IT EXISTS: the owner asked for room to grow, and reserved regions are how
// this codebase gives it (step 03). A region nobody audits quietly stops being
// reserved — `game/gameRegions.ts` is the precedent, and this is its twin.
//
// THE COORDINATES. `core/layout.ts` writes the panel RELATIVE (to the body, a
// card, a field, a button). The outlines are drawn on the panel's full-stage
// root, so every region here is moved onto the STAGE with `within`.
import type { Assets } from '../core/assets';
import { profileGroups, profilePanel, rectsClose, RESERVED_TABS, within } from '../core/layout';
import type { Rect } from '../core/layout';
import type { ReservedRegion } from '../core/layoutAudit';

/** The art each named rectangle is drawn with (the popup's buttons are `Modal.ts`'s). */
const ART: Readonly<Record<string, string>> = {
  header: 'profile.header',
  close: 'ui.button.close',
  leftCard: 'profile.card.left',
  ring: 'profile.avatar.ring',
  avatar: 'profile.avatar.default',
  username: 'ui.field',
  userId: 'ui.field',
  level: 'ui.field',
  rightCard: 'profile.card.right',
  deleteButton: 'ui.button.wide.danger',
  deleteIcon: 'ui.icon.trash',
  icon: 'ui.icon.warning',
  left: 'ui.button.small.secondary',
  right: 'ui.button.small.danger',
  single: 'ui.button.wide.primary',
  // STEP 53: the chooser's eight rings and the thumbnail inside one.
  ...Object.fromEntries(profilePanel.tabs.avatar.choices.map((_, i) => [`choice ${String(i + 1)}`, 'ui.avatar.choice'])),
  choiceThumb: 'profile.avatar.01.thumb',
};

/** The twenty-eight regions (step 53: the tabs and the chooser), on the stage, in paint order. */
export function profileRegions(): ReservedRegion[] {
  const p = profilePanel;
  const body = p.body;
  const inBody = (r: Rect): Rect => within(body, r);
  const left = inBody(p.leftCard);
  const right = inBody(p.rightCard);
  const button = inBody(p.deleteButton);
  const header = inBody(p.header);
  const field = (r: Rect): Rect => within(left, r);
  const tab = within(right, p.tabArea); // step 53
  return [
    { label: 'profile body', rect: body, artId: null },
    { label: 'header', rect: header, artId: ART.header ?? null },
    { label: 'title PROFILE', rect: within(header, p.title), artId: null },
    { label: 'close', rect: inBody(p.close), artId: ART.close ?? null },
    { label: 'left card', rect: left, artId: ART.leftCard ?? null },
    { label: 'avatar', rect: within(left, p.avatar), artId: ART.avatar ?? null },
    { label: 'ring', rect: within(left, p.ring), artId: ART.ring ?? null },
    { label: 'USERNAME', rect: field(p.fields.username), artId: ART.username ?? null },
    { label: 'USER ID', rect: field(p.fields.userId), artId: ART.userId ?? null },
    { label: 'LEVEL', rect: field(p.fields.level), artId: ART.level ?? null },
    { label: 'message', rect: inBody(p.message), artId: null },
    { label: 'right card', rect: right, artId: ART.rightCard ?? null },
    // STEP 53: the tab area, the chooser tab's title and eight choices, and the
    // four RESERVED tabs (hidden; they share the area with the chooser).
    { label: 'tab area', rect: tab, artId: null },
    { label: 'CHOOSE AVATAR', rect: within(tab, p.tabs.avatar.title), artId: null },
    ...p.tabs.avatar.choices.map((r, i) => ({ label: `choice ${String(i + 1)}`, rect: within(tab, r), artId: 'ui.avatar.choice' })),
    ...RESERVED_TABS.map((t) => ({ label: `${t} — RESERVED TAB (hidden)`, rect: within(tab, p.tabs[t].content), artId: null })),
    { label: 'DELETE ACCOUNT', rect: button, artId: ART.deleteButton ?? null },
    { label: 'trash', rect: within(button, p.deleteIcon), artId: ART.deleteIcon ?? null },
  ];
}

/**
 * Every group of the panel and the popup still closes — inside its container,
 * no two overlapping — when each element is the size of its ART, which
 * `core/layout.ts` (which checks the declared sizes at load) cannot know.
 * Throws, like `assertReelFrameSize`.
 */
export function assertProfilePanelCloses(shell: Assets): void {
  for (const group of profileGroups()) {
    const sized = group.rects.map(([name, r]) => {
      const art = ART[name];
      if (art === undefined || !shell.hasFrame(art)) return [name, r] as const;
      const frame = shell.frameFor(art);
      return [name, { x: r.x, y: r.y, width: frame.width, height: frame.height }] as const;
    });
    rectsClose(group.box, sized);
  }
}
