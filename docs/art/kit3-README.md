# Kit 3 — the platform chrome ("Dark glass")

Drawn in code by `chrome.py` (Pillow 12.2.0, NumPy 2.4.4), no image model, no third-party art.
Every file is **@2x** and named by its manifest id, ready for `tools/assetgen/replace/`.
Running it twice gives byte-identical files.

Licence: original work of this project. Source: drawn procedurally by `chrome.py`.
Exception: `topbar.avatar.default` is kit 1's `profile.avatar.default` downscaled (kit 1's licence).

## Existing ids — new art, same size (@1x sizes; files are twice that)

| id | @1x | states |
|---|---|---|
| topbar.bg | 1180 × 66 | — |
| topbar.home | 44 × 44 | '' .hover .pressed .disabled |
| topbar.menu (now SETTINGS) | 44 × 44 | '' .hover .pressed |
| topbar.profile.ring | 68 × 68 | — (centre transparent) |
| topbar.avatar.default | 56 × 56 | — |
| topbar.coin | 34 × 34 | — |
| topbar.balancePill | 250 × 52 | — |
| topbar.store | 200 × 52 | '' .hover .pressed |
| topbar.store.icon | 24 × 24 | — |
| topbar.levelBadge | 44 × 44 | — |
| topbar.levelTrack / levelFill | 200 × 14 | — |
| bar.bg | 1180 × 78 | — |
| bar.info | 44 × 46 | '' .hover .pressed .disabled |
| bar.betMinus / bar.betPlus | 44 × 46 | '' .hover .pressed .disabled |
| bar.betValue | 140 × 46 | — |
| bar.winBox | 320 × 50 | — |
| bar.turbo.off / bar.turbo.on | 64 × 50 | '' .hover |
| bar.spin.idle | 180 × 56 | '' .hover .pressed .disabled |
| bar.spin.stop / bar.spin.auto / bar.spin.holdFill | 180 × 56 | — |
| overlay.winFrame | 178 × 180 | — (centre transparent) |
| lobby.bg (.jpg) | 1180 × 800 | — |
| lobby.playButton | 140 × 48 | '' .hover .pressed |
| lobby.badge.popular | 176 × 36 | — |
| lobby.tile.placeholder | 348 × 270 | — |

**No text is drawn into any file.** SPIN / STOP / AUTO, PLAY, STORE, MOST POPULAR, the level number,
every value: live text, as the house rule says. (The old spin placeholders baked their labels.)

## New ids

| id | @1x | states | used by |
|---|---|---|---|
| ui.toggle.off / ui.toggle.on | 96 × 44 | — | settings: SOUND |
| ui.row | 480 × 56 | — | settings: one row's plate |
| ui.panel | 800 × 600 | — | paytable plate; 10 px glow margin, 72 px title band (like modal.plate) |
| ui.panel.inset | 720 × 372 | — | paytable: the game's content area |
| ui.tab | 160 × 44 | '' .hover .selected | paytable: PAYS · LINES · RULES |
| ui.button.arrow.left / .right | 48 × 48 | '' .hover .pressed .disabled | paytable pager |
| ui.payline.cell | 18 × 12 | — | paytable LINES: one cell of a line's 5 × 3 diagram, where the line does not run (dark glass, faint neutral rim) — **added by step 65** |
| ui.payline.cell.on | 18 × 12 | — | the same cell where the line runs (the accent gradient, a slight glow faded out before the edge) — **added by step 65** |
| ui.loading.track | 600 × 16 | — | the covers' progress bar: the recessed well (the level track's recipe at this size) — **added by step 67** |
| ui.loading.fill | 600 × 16 | — | the bar, full: the accent gradient across all 600 px with a light along its top; the code clips it from the left, never stretches it (the level fill's recipe) — **added by step 67** |

**Step 65 (2026-12-04)** added the two payline cells to `chrome.py` (`payline_cells()`, called after
every other piece), in this kit's style and from its STYLE block. They were not in the kit supplied on
2026-12-03, so their manifest source says so; the licence is the kit's. Re-running `chrome.py` after
the addition reproduced the other 68 files pixel for pixel (worst delta 0); only the 2 new files were
copied into `replace/`.

**Step 67 (2026-12-10)** added the loading bar's two pieces (`loading_bar()`, called after
`payline_cells()`), the same way: kit 3's style, the level track's and fill's own recipe at 600 × 16.
The other 70 files re-ran pixel for pixel (worst delta 0); only the 2 new files were copied into
`replace/`. In the `kit3` sheet the two payline cells moved (the packer sorts by height and the bar is
taller); the sheet's size did not change and the client reads every position from the sheet's JSON.

## Optional

`optional/modal.plate.png` (560 × 400): kit 1's popup plate redrawn in dark glass, so the small
popups (settings, delete account, level up …) match the new chrome. Used ONLY if the owner says so;
compare `mock-4-settings.png` (new plate) with `mock-4b-settings-old-plate.png` (kit 1's).

## Files

- `out/` the kit · `mocks/` the screens on the real layout · `sheet.png` every piece and state
- `chrome.py` draws the kit · `mock.py` composes the mocks · `sheet.py` the contact sheet
