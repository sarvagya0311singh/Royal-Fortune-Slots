// client/src/ui/avatarArt.ts — WHICH PICTURE an avatar number is drawn with.
// Step 53 (debt 95).
//
// Today: the server stores a NUMBER (1..8, or null for "never chosen"); the
// shell ships each avatar at three sizes. These three functions turn the number
// into the manifest id for each place it is drawn — the top bar's ring (56),
// the profile's ring (136) and the chooser's thumbnail (64) — and null into the
// default picture. Later: more avatars need nothing here; `AVATAR_COUNT` grows.
//
// WHY ITS OWN FILE: three views draw the same number (the DOM bar, the Pixi bar,
// the profile panel). Written once, the id can never be spelled two ways, and
// no view decides on its own what "no avatar" looks like. Ids only — no
// coordinates (`core/layout.ts`), no loading (`core/assets.ts`).

const two = (n: number): string => String(n).padStart(2, '0');

/** The top bar's 56 × 56 picture: `topbar.avatar.0N`, or `topbar.avatar.default`. */
export function topBarAvatarId(avatar: number | null): string {
  return avatar === null ? 'topbar.avatar.default' : `topbar.avatar.${two(avatar)}`;
}

/** The profile ring's 136 × 136 picture: `profile.avatar.0N`, or `profile.avatar.default`. */
export function profileAvatarId(avatar: number | null): string {
  return avatar === null ? 'profile.avatar.default' : `profile.avatar.${two(avatar)}`;
}

/** The chooser's 64 × 64 thumbnail of avatar N: `profile.avatar.0N.thumb`. */
export function avatarThumbId(avatar: number): string {
  return `profile.avatar.${two(avatar)}.thumb`;
}
