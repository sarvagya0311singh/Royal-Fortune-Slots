# Step 48 — The profile kit's final art

**§14 row 48** (added by this step, from the owner's brief): *"The owner's 36 kit PNGs (@2x, named
by step 47's ids) enter through `replace/` with no change to the atlas or manifest layout … Titles
and button labels in Orbitron Bold, shipped subset and RENAMED "RFS Display" … field labels and
values in Poppins, stacked as the mocks show; text colours and glows are CSS. `fonts.py`'s glyph
sheets lose their self-masked paste (debt 126)."*

**Branch:** `dev`, committed as "Step 48: the profile kit's final art", **not pushed**. Nothing
merged into `main`.
**Measured on:** Windows 11, Node 22.17.1, Docker Desktop; the generator in `python:3.11-slim`
with the pinned Pillow 12.2.0, NumPy 2.4.4, fontTools 4.64.0, brotli 1.2.0 (an image built for
this step and removed after it); the installed Chrome, headless, over the DevTools protocol at
device scale 2 (so the @2x art is on screen, the mocks' own 2360 × 1600). A slot service on :4852,
an in-memory platform on :4851, Vite on :5374. **The platform on :4000 and the Vite on :5173 were
not touched.**

**Three things were decided with the owner during the step** (rule 6): the font ships renamed,
the fields stack, and the Poppins sheets are rebuilt with debt 126 fixed. **During the step C:
filled up** (0 bytes free); my scratch files were deleted, and the owner freed space before the
Compose proof.

---

## 1 · WHAT THE OWNER SEES

- The profile panel and the DELETE ACCOUNT popup **in the owner's own art**, as in his mocks:
  neon glass cards, the glowing ring, cyan-edged fields, red and navy pill buttons.
- **PROFILE, DELETE ACCOUNT, NO, YES, START A NEW GAME** in Orbitron (shipped as "RFS Display").
  The titles glow magenta; the delete confirmation's glows red-magenta.
- **Each field is a small cyan label above a white value**, as in the mocks.
- The game's bitmap numbers (balance, bet, win box) are **very slightly fuller at the edges**:
  debt 126's faint-edge loss is gone.

## 2 · THE ART (§ the brief's 1–4)

**Re-verified before use** (not trusting the architect's list):

```
files 36 · expected 36 · missing [] · unexpected [] · size/mode mismatches: 0 (every one RGBA, exact @2x)
edge alpha 0 for 35 files; profile.avatar.default 126 (its circle fills the canvas, by design)
every state's outline (alpha >= 200) vs its normal: 0 differing pixels, all 20 state files
  the same normal image shifted 1 px: 110 (close) … 142 (field) … 174 … 190 (secondary) — so the check can fail
ring: alpha inside the 272 px hole max 0 · first opaque radius 136.0
avatar: alpha outside radius 136 max 0 · inside radius 130 min 252
```

**Control run first**, on a fresh LF clone of `2b9b4c5` inside the container, `replace/` as committed:

```
verify.py (against HEAD) → PASS — non-text assets pixel-identical
every JSON / .fnt / .txt byte-identical; the kit and the four plates byte-identical
git status (bytes): 6 background / jackpot PNGs rewritten with identical pixels (step 03's zlib finding)
```

**The real run** (the 36 files in `replace/`, `manifest.py`'s licence change):

```
pack.py: replaced with real art: … modal.plate, profile.* (5), ui.button.* (24), ui.field (3), ui.icon.* (3) … · "!!" warnings: 0
verify.py → exactly 11 files outside the envelope: manifest.json, kit.png, kit@2x.png, and the four plates at both scales
manifest.json: the only changed lines are the 36 licence + source fields · atlas JSON (kit, shell, games) byte-identical
```

Every other image stayed at its control value. The six byte-only rewrites were put back from git.

**Source and licence** (`manifest.py`, `KIT_SRC` / `KIT_LIC`), the brief's words. The kit's
README is kept at [`docs/art/profile-kit-README.md`](../art/profile-kit-README.md).

## 3 · THE FONT (§ 5) — Orbitron, shipped as "RFS Display"

- **Found:** the font's own copyright notice (name ID 0) says *"with Reserved Font Name:
  "Orbitron""*, and so does the kit's README; the kit's `OFL.txt` had dropped that clause. The
  supplied TTF is a 187-glyph Latin subset, version 2.001.
- **Why it matters:** `fonts.py` subsets it again and converts it to woff2, which makes a Modified
  Version, and OFL clause 3 forbids a Modified Version from carrying the RFN. **The owner ruled:
  rename it.**
- **Built:**
  - `fonts.py`'s `display_woff2` subsets the face to the same characters as Poppins and rewrites
    every name record that names it to "RFS Display". It asserts that none still says "Orbitron",
    except the copyright notice, which must stay.
  - The result is `fonts/rfs-display-bold.woff2` (97 glyphs, 4 KB).
  - `fonts-src/OFL-Orbitron.txt` is the font's own copyright line plus the kit's licence text,
    unchanged. `pack.py` ships it as `fonts/OFL-RFS-Display.txt`.
  - Manifest id `font.display`. `installFonts` loads it with Poppins, by id: Chrome reported
    `Poppins 700, Poppins 500, "RFS Display" 700` loaded.

```
shipped woff2 names: 0 Copyright … with Reserved Font Name: "Orbitron" · 1 RFS Display · 2 Bold · 3 2.001;RFSDisplay-Bold
                     4 RFS Display Bold · 5 Version 2.001 · 6 RFSDisplay-Bold · 14 http://scripts.sil.org/OFL · 16 RFS Display · 17 Bold
```

**Debt 126.** Adding a face means running `fonts.py`, and every run rebuilds both Poppins bitmap
sheets. The control showed **the committed sheets were not reproducible from the pinned toolchain**.
They were made elsewhere: 27 / 22 glyph boxes a pixel different, and 33 bold and 24 medium advances
±1 at 64 px (digits 43 → 44). The owner ruled: rebuild, and fix 126 first.

```
committed sheets vs this render   27 / 22 glyph boxes of a different size
control (fonts.py unchanged)      semi-transparent glyph pixels 14,149 / 15,698 · ALL of them wrong · worst 254
fixed (plain paste, no mask)      14,149 / 15,698 · 0 differ · worst 0
Poppins woff2: byte-identical control vs fixed · a second fonts.py run: every output byte-identical
the game's bitmap text, before vs after: top bar 558 of 19,800 px differ · bottom bar 1,054 of 56,160
```

## 4 · THE TEXT, THE LAYOUT AND ONE STEP 47 BUG (§ 6)

- **`Panel.ts`'s `TEXT` table** holds every style. Titles and button labels: RFS Display 700, white.
  A title glows magenta `#FF2EC4`, a danger popup's red-magenta `#FF2E6A`. Labels: Poppins 700,
  cyan `#00E5FF`. Values and messages: Poppins 500, white. All CSS; nothing is in the art.
  Measured in the page:

  ```
  title font "RFS Display", Poppins, … · label rgb(0, 229, 255) · value rgb(255, 255, 255)
  confirmation title glow rgb(255, 46, 106) … · deleted-screen title glow rgb(255, 46, 196) …
  ```

- **The fields stack** (the owner's ruling). The label sits at (22, 15) 316 × 10 in 9 px, the value
  at (22, 26) 316 × 18 in 15 px. Both are inside the art's visible box, which was measured at
  x 10–350, y 10–46.
- **The name's message line moved** under the left card, in the body at (40, 500) 400 × 20. The
  final card's border runs through step 47's band.
- **The popup's title** is centred in the visible part of the band, y 10–72.
- **A step 47 bug: an opaque grey box sat behind every kit button.** `Button.ts` never cleared the
  `<button>` element's default background, which showed through the art's transparent glow.
  Step 47 called those "light corner pixels … the placeholder style", **which was wrong**. Fixed
  with `backgroundColor: 'transparent'`.

## 5 · THE PROOFS (§ 7)

**Screenshots, sent to the owner** (in the session's scratch folder, not committed), each beside
its mock:
- the profile over the game, and over the lobby;
- the delete popup;
- the deleted screen (no mock exists for it; it is shown beside the confirmation's);
- every button state (close, DELETE ACCOUNT, NO, YES, START A NEW GAME): hover by a real mouse
  move, pressed held with a CDP `mousePressed`, and disabled;
- the field: normal, focus (a real click) and error ("Guest" + Enter);
- the game's bitmap text before and after the debt 126 fix.

```
?debug=layout: profile panel 19 regions, 5 RESERVED … all 19 agree with their art · popup 7 · lobby 7
pnpm -r build 0 · lint 0 · test 7/7, 8/8, 58/58, 3/3 · math:validate 0 · chars 252 files, none
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same · no w/mixed · no secret in the diff
Compose from a fresh clone of 2b9b4c5 with this step's 72 files, -p rfs48, client on :8748:
  kit.png, kit@2x.png, the four plates @2x, rfs-display-bold.woff2, OFL-RFS-Display.txt,
  poppins-bold-64.png, manifest.json — every one served byte-identical to the tree (md5) ·
  the manifest names "RFS Display" · down -v --rmi local: nothing of rfs48 left
```

## 6 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `tools/assetgen/replace/` (36 PNGs) | **The owner's final kit art**, @2x, named by id. Read by `pack.py`; never by the client. |
| `tools/assetgen/fonts-src/Orbitron-Bold.ttf` | **The display face's source**, vendored like Poppins (SHA-256 in `fonts-src/README.md`). |
| `tools/assetgen/fonts-src/OFL-Orbitron.txt` | **Its own licence**: the font's own copyright line (with the RFN) and the OFL text. |
| `client/public/assets/v1/fonts/rfs-display-bold.woff2` | **Generated**: Orbitron Bold, subset and renamed "RFS Display". |
| `client/public/assets/v1/fonts/OFL-RFS-Display.txt` | **Generated** (copied by `pack.py`): the licence travelling with the shipped face. |
| `docs/art/profile-kit-README.md` | **The art's source record**, the kit's README as supplied. |
| `docs/steps/48-profile-kit-final-art.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/public/assets/v1/kit*.png`, `profile-*.png`, `modal-plate*.png`, `manifest.json` | regenerated: the final art; the manifest's 36 licence / source fields | the placeholders would still show |
| `client/public/assets/v1/fonts/poppins-*-64.png/.fnt` | rebuilt by this toolchain, debt 126 fixed | faint glyph edges; sheets nobody could reproduce |
| `tools/assetgen/manifest.py` | `KIT_SRC` / `KIT_LIC`; the `font.display` entry | wrong licence; the face not in the manifest |
| `tools/assetgen/fonts.py` | the plain paste (126); `display_woff2` and the rename | debt 126; no web font, or one breaking clause 3 |
| `tools/assetgen/kit.py` · `pack.py` | `FONT_DISPLAY`; `OFL-RFS-Display.txt` copied beside the fonts | — / the licence would not travel with the face |
| `client/src/ui/Panel.ts` | `TEXT`, `TextStyle`, `textCss`; `fitLine` / `createLine` take a style; `Line.restyle` | one font and colour for everything |
| `client/src/ui/Button.ts` | the label in `TEXT.button`; **a transparent background** | the grey box behind every button |
| `client/src/ui/Modal.ts` · `DeleteAccountPopup.ts` | styled title and message; `danger` on the confirmation | no glow; no danger colour |
| `client/src/ui/ProfilePanel.ts` · `profileRegions.ts` | styles; the message under the card | text over the card's border |
| `client/src/core/layout.ts` | stacked `fieldLabel` / `fieldValue`; `message` in the body; `modal.title` y 10; type sizes | the layout the mocks do not show |
| `docs/ART-BRIEF.md` · `tools/assetgen/README.md` · `fonts-src/README.md` | the final-art and font notes; Orbitron's provenance and the RFN | — the record |
| `ARCHITECTURE.md` · `docs/decisions.md` | §14 row 48; step 48's lines | rule |

## 7 · THE DEBT LIST

**Closed:** **126** — `fonts.py`'s glyph sheets paste without a mask (0 pixels differ from their source).

**Added:**

| # | item | who owns it |
|---|---|---|
| **134** | The vendored `Orbitron-Bold.ttf` is the art chat's 187-glyph Latin subset (2.001), **not traced to an upstream commit or hash**. Replace it with the official file once a download is approved; `fonts.py` then rebuilds RFS Display. | the owner |

## WHAT WAS NOT DONE

- No EMAIL field (sign-in, later); LEVEL stays third. The mock's `RFS-48213907` style of user id is
  not adopted: USER ID shows the player number as plain digits (step 47's ruling).
- Nothing deployed: `main` untouched, so the live game still has step 46's panel.
- No Compose screenshot of the panel: the Compose client talks to :4000 (the owner's platform), so
  the proof checked the served bytes instead.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

As in step 47 (PowerShell, `pnpm -r build` first, nothing else on :4000, :4100, :5173):

```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| try this | what should happen |
|---|---|
| open `http://localhost:5173`, press the avatar ring | your art: glass cards, the ring, cyan-edged fields; PROFILE in the Orbitron look with a magenta glow; small cyan labels above white values |
| hover, then hold the mouse on DELETE ACCOUNT | it brightens, then darkens; **no grey box** around it |
| DELETE ACCOUNT | the popup, its title glowing red-magenta; NO / YES in your pills |
| open a game, compare the balance and the bet with your memory of them | very slightly fuller numbers (debt 126) |
| `http://localhost:5173/?debug=layout`, open the panel | the console: `all 19 regions agree with their art` |
| **break it:** in `client/src/ui/Button.ts` delete the line `backgroundColor: 'transparent',`, reload | a grey rectangle behind every kit button — the step 47 bug. Put it back |
| **break it:** in `client/src/ui/Panel.ts` change `DISPLAY_STACK`'s `'RFS Display'` to `'Orbitron'`, reload | titles and buttons fall back to Poppins: no font of that name is shipped, and none may be (the RFN). Put it back |
| **break it:** delete `tools\assetgen\replace\ui.button.wide.danger.hover.png` and run the generator (below) | the packer still runs; DELETE ACCOUNT's hover is the grey-blue placeholder again. `git checkout -- tools/assetgen/replace` and run it again |
| **break it:** save any 600 × 120 PNG as `tools\assetgen\replace\ui.button.wide.danger.png` and run the generator | the packer warns `!! ui.button.wide.danger: expected 640x128 (@2x), got 600x120 — resizing`. Undo with `git checkout --` |

The generator, in Docker:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 fonttools==4.64.0 brotli==1.2.0 zopfli==0.4.3 && python tools/assetgen/pack.py && python tools/assetgen/manifest.py"
```

Afterwards `git checkout --` the six background and jackpot PNGs and any JSON that `git status`
lists with the same content (step 03's zlib finding).
