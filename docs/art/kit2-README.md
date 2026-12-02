> **Kept by step 51 as kit 2's source record** (not in `replace/`, which the packer reads).
> **One file here is NOT what the game uses: the burst.** Kit 2's own `ui.levelup.burst.png` is
> 1120 × 800 (@2x) — the same size as `modal.plate`, so the plate hid almost all of it (this
> README's "Burst size" says so, and its preview shows a larger one). The owner supplied a
> replacement, `burst update 1760x1260/ui.levelup.burst.png`: **1760 × 1260 @2x (880 × 630 @1x)**,
> drawn procedurally by the art chat's own Python (Pillow, NumPy), no image model, no third-party
> content; licence "original work of this project". Measured at step 51: RGBA, alpha 0 within 20 px
> of every edge and inside the central ellipse (semi-axes a quarter of the width and height), and
> 192,945 visible pixels OUTSIDE the plate's area — its rays reach past the plate. That is the file
> in `tools/assetgen/replace/`, and the manifest's spec is 880 × 630.

# Royal Fortune Slots: UI Kit 2 (@2x)

This adds to kit 1 and uses the same style and rules: everything at @2x only, PNG RGBA (sRGB), transparent backgrounds, no text (icon glyphs only), and no slot imagery, real people or logos. The game makes @1x by halving. The popups reuse kit 1's `modal.plate.png` and `ui.button.*`.

## Files (32)

| File | @2x size | Notes |
|---|---|---|
| ui.icon.disconnected.png | 192 × 176 | broken cyan neon link |
| ui.icon.coins.empty.png | 192 × 176 | empty purse and coin stack, magenta and cyan, no symbols on the coins |
| ui.icon.levelup.png | 192 × 176 | double chevron in a star badge, magenta to cyan |
| ui.levelup.burst.png | 1120 × 800 | sits behind modal.plate; see "Burst size" below |
| topbar.balance.glow.png | 580 × 184 | pill-shaped ring; the 500 × 104 pill-shaped centre is fully transparent |
| ui.avatar.choice.png | 160 × 160 | normal state; hole fully transparent, 136 px across |
| ui.avatar.choice.hover.png | 160 × 160 | hover state |
| ui.avatar.choice.selected.png | 160 × 160 | selected state |
| profile.avatar.01–08.png | 272 × 272 each | masters: a circle filled edge to edge, transparent outside it |
| profile.avatar.01–08.thumb.png | 128 × 128 each | chooser pictures, made from the masters |
| topbar.avatar.01–08.png | 112 × 112 each | top-bar avatars, made from the masters |

Avatars: 01 robot (cyan), 02 astronaut (violet), 03 masked racer (magenta), 04 fox mask (amber), 05 geometric face (electric blue), 06 hooded figure (teal-green), 07 visor (gold), 08 spirit (red-pink).

## Automated checks (all passed)
- Every file is the exact size in the table and is RGBA. All 32 files are present, with exactly the names listed.
- Canvas edges are fully transparent (maximum alpha 0) on every non-avatar asset.
- Avatars, thumbnails and top-bar avatars are fully transparent outside the circle (maximum alpha 0).
- ui.avatar.choice (all 3 states): the hole is fully transparent for 136 px across (maximum alpha 0).
- topbar.balance.glow: the 500 × 104 pill-shaped centre is fully transparent (maximum alpha 0).
- The avatar choice states are identical in solid geometry: 0 differing solid pixels (alpha ≥ 200) in the normal vs hover and normal vs selected comparisons.
- No text in any file (visual review).

## How the pieces were processed
- Icons: cropped and scaled evenly in both directions into a 152 × 136 area (a 20 px margin), centred.
- Burst: the whole image scaled evenly from 1484 × 1060, already the exact 1.4 : 1 shape, to 1120 × 800, with its edges faded to transparent.
- Avatars: the circle found from its own pixels, cropped square, and scaled to 272. Pixels outside the circle are cleared with a smooth edge. The 128 and 112 versions are shrunk from the 272 masters, lightly sharpened, and their circles re-masked.
- Balance glow: scaled so the ring's inner edge is exactly the 104 px pill height. The straight middle of the capsule was shortened so the inner opening is exactly 500 px; the rounded ends are untouched. The pill-shaped centre was then cleared.
- Avatar choice ring: resampled around its centre into a perfect circle. The source was 1.3% oval. The ring's solid band is at radius 68–72 px and its glow at 72–79 px. The 20 px margin could not apply here, because the 136 px hole must fit inside a 160 px canvas.

## States (made from the normal image, not regenerated)
- hover: ring about 15% brighter, glow about 45% stronger.
- selected: the same solid ring recoloured bright cyan (#00E5FF) with a white-hot core, plus a wider cyan halo outside the ring. It reads as "thicker" while its solid outline stays identical. The halo is glow only, never inside the hole.

## Burst size
At 1120 × 800 the burst is the same size as modal.plate, so the plate covers almost all of it; see mock.levelup.over-game.png. `preview.levelup.larger-burst.png` shows how it would look at about 1760 × 1260 (a preview only; it is not a deliverable and was enlarged). To use a larger burst, change the spec size and generate the burst again at that size or larger.

## Source and licence
- Art: ChatGPT image generation (OpenAI), model shown in ChatGPT: "6 luna medium", generated 2 December 2026, in one chat with the kit 1 pieces as style references and a transparent background requested. Under OpenAI's Terms of Use, OpenAI assigns its rights in the output to the user. Output may not be unique, and AI-generated images may have limited copyright protection in some countries.
- Processing: custom Python (Pillow, NumPy, SciPy): cropping, even scaling, adjusting straight middle sections, circle and hole masks, states, checks. It adds no third-party content.
- Mock text: Orbitron and Poppins, both under the SIL Open Font License 1.1, as in kit 1.

## Mocks (in `mocks/`, not game assets)
- mock.levelup.over-game.png: the level-up popup with its burst over the dimmed game.
- mock.profile.avatar-chooser.over-game.png and mock.profile.avatar-chooser@2x.png: the eight choices in the profile's right card, with 03 selected and 05 hovered, and the chosen avatar in the profile ring.
- mock.topbar.balance-glow.png: the balance glow around a sample pill.
- preview.levelup.larger-burst.png: a preview of a larger burst only.
