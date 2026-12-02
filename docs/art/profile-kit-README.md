# Royal Fortune Slots: Profile & Popup UI Kit (@2x)

All files are @2x, PNG RGBA (sRGB), with a transparent background and no text. The game makes the @1x versions by halving them.

## Files

| File | @2x size | States |
|---|---|---|
| profile.header.png | 1600 × 144 | — |
| profile.card.left.png | 800 × 808 | — |
| profile.card.right.png | 608 × 808 | — |
| profile.avatar.ring.png | 336 × 336 | — (hole fully transparent, 272 px across) |
| profile.avatar.default.png | 272 × 272 | — (transparent outside the circle) |
| ui.field.png | 720 × 112 | .focus, .error |
| ui.button.close.png | 96 × 96 | .hover, .pressed, .disabled |
| ui.button.wide.danger.png | 640 × 128 | .hover, .pressed, .disabled |
| ui.button.wide.primary.png | 640 × 128 | .hover, .pressed, .disabled |
| ui.button.small.danger.png | 400 × 128 | .hover, .pressed, .disabled |
| ui.button.small.secondary.png | 400 × 128 | .hover, .pressed, .disabled |
| ui.button.small.primary.png | 400 × 128 | .hover, .pressed, .disabled |
| ui.icon.trash.png | 56 × 56 | — |
| modal.plate.png | 1120 × 800 | — (title-band divider at y 144) |
| ui.icon.warning.png | 192 × 176 | — |
| ui.icon.success.png | 192 × 176 | — |

36 PNGs in total: 16 normal-state files and 20 state files.

## Checks passed (automated)
- Every file is the exact size in the table and is RGBA.
- Canvas edges are fully transparent: the glow fades out before the edge, so nothing is cut off. The one exception is profile.avatar.default.png, whose circle fills its canvas by design.
- The solid shape sits about 20 px from every edge. The trash icon uses about 6 px so the glyph stays readable; the default avatar uses none.
- The button and field states overlay perfectly: the solid outline (alpha ≥ 200) is pixel-identical across every state of each piece (0 differing pixels). Only colour, brightness and glow change.
- No text in any file. The only glyphs are the X, the trash can, the warning sign and the check mark.

## How the states were made (from the normal image, never regenerated)
- hover: shape about 14% brighter and 10% more saturated; glow about 45% stronger.
- pressed: shape about 12–20% darker, with a slight shade at the top ("pushed in"); glow tightened.
- disabled: saturation reduced to 15%, brightness to about 42%; glow almost gone.
- field.focus: cyan edge brighter and its glow stronger.
- field.error: cyan edge and glow colour-shifted to red-magenta (#FF2E6A).

## Source and licence
- Art: ChatGPT image generation (OpenAI), in one chat with the two approved mocks as style references, transparent background requested. Record the model as shown in ChatGPT on the date of generation. Under OpenAI's Terms of Use, OpenAI assigns its rights in the output to the user. Output may not be unique, and AI-generated images may have limited copyright protection in some countries.
- Processing: custom Python (Pillow, NumPy, SciPy). It crops, scales evenly in both directions (to the shape's height, or to its width for the cards and the modal), lengthens or shortens the straight middle section of bars and buttons, and leaves the rounded ends and corners unchanged. It also generates the states, colour-matches the wide buttons to the small ones, and clears the edges and the ring's hole. It adds no third-party content.

## Fonts
- Headings: Orbitron, SIL Open Font License 1.1 (© 2018 The Orbitron Project Authors; Reserved Font Name "Orbitron"). Free for commercial use and embedding. Files: Orbitron-Bold.ttf and Orbitron-Black.ttf (Latin subset), plus OFL.txt.
- Labels and values: Poppins (already used by the platform, also under OFL 1.1).
- The full official TTFs (all scripts and weights) are on Google Fonts and at github.com/theleagueof/orbitron.

## Colours
- Neon magenta #FF2EC4
- Cyan #00E5FF
- Danger red-magenta #FF2E6A
- Label text cyan #00E5FF; value and title text white #FFFFFF
- Title glow: magenta (danger popups use the red-magenta glow)
