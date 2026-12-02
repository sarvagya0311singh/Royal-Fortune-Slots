# `fonts-src/` — the three faces the whole asset pack is drawn with

These files are **committed on purpose**, not installed. They are inputs to the generator in
exactly the same way `requirements.txt` is, and they are pinned the same way.

## Why they are vendored

`requirements.txt` pins Pillow and NumPy to exact versions, and says why: *"a different Pillow
encodes JPEG and resamples LANCZOS differently, so a floor would make regeneration produce
different bytes."*

Until step 03 that guarantee was hollow. The generator resolved its faces from
`/usr/share/fonts/truetype/google-fonts/` and `/usr/share/fonts/truetype/dejavu/` — absolute
Linux paths, at whatever version the host distribution's font packages happened to carry. Every
pin could be green and the output still differ: different glyph rasters, different atlas packing,
a different `.fnt` with different metrics. **Nothing anywhere would have reported it.** A
reproducibility guarantee that fails silently is worse than an obvious failure, and this was one.

The pixels come from these three files, so these three files are part of the toolchain.

## Provenance — this is the pin

Without the hashes below, an unpinned system dependency has merely been replaced by an unpinned
vendored one.

| File | Source | Version | SHA-256 |
|---|---|---|---|
| `Poppins-Bold.ttf` | [google/fonts](https://github.com/google/fonts), `ofl/poppins/Poppins-Bold.ttf` at commit [`8b0a1d0`](https://github.com/google/fonts/commit/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5) (2026-03-12) | name-table version **4.004** | `983676516167748b74de6f4771fb384c664fd913acb8b471122ecacf5da5ea6c` |
| `Poppins-Medium.ttf` | same commit, `ofl/poppins/Poppins-Medium.ttf` | name-table version **4.004** | `90373e7d838d32468438fc3e152dca0bdb12edcab99ea639f158790b1ba1fd05` |
| `DejaVuSerif-Bold.ttf` | [dejavu-fonts/dejavu-fonts](https://github.com/dejavu-fonts/dejavu-fonts), release [`version_2_37`](https://github.com/dejavu-fonts/dejavu-fonts/releases/tag/version_2_37), from `dejavu-fonts-ttf-2.37.zip` → `ttf/DejaVuSerif-Bold.ttf` | **2.37** | `c47b5527bcdc8dcf9ea8c77054454c5a884beaca2f44851a2a823ee639cbf07f` |

The DejaVu archive it came out of: `dejavu-fonts-ttf-2.37.zip`, 5,522,795 bytes, SHA-256
`7576310b219e04159d35ff61dd4a4ec4cdba4f35c00e002a136f00e96a908b0a`.

Verify at any time:

```bash
shasum -a 256 tools/assetgen/fonts-src/*.ttf
```

## Licences

`OFL.txt` covers the two Poppins faces; `DejaVu-LICENSE.txt` covers DejaVu Serif. They are
committed **beside** the faces because the OFL requires the licence to travel with the font, and
this repository was already redistributing Poppins before these files existed — the shipped
`.woff2` files are subsets of it and the `.fnt` + PNG pair is a rasterisation of it. Committing
the licence discharges an obligation the repo already had rather than creating a new one.

### Two things read out of the OFL, rather than assumed

**1. Poppins declares NO Reserved Font Name — and this matters here.**

The OFL defines a Reserved Font Name as *"any names specified as such after the copyright
statement(s)"*, and clause 3 forbids a Modified Version from using one as its primary font name.
Poppins' copyright statement is bare:

```
Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins)
```

No "with Reserved Font Name" clause follows it, and the phrase appears nowhere else in the file
except in the definitions. **So there is no RFN, and clause 3 has nothing to bite on.**

That is worth stating explicitly because this project would otherwise be exposed to it. The OFL's
"Modified Version" covers derivatives made *"by changing formats"* — which is precisely what the
`.woff2` subsets and the 64px `.fnt` bitmap atlas are. The manifest declares them as
`family: "Poppins"`, and the DOM CSS asks for `font-family: Poppins`. Had an RFN been declared,
shipping a subset under the primary name would have needed renaming. It was not, so it does not.
**If these faces are ever re-vendored from a different upstream, re-check this** — an RFN is
declared per-release by the copyright holder, not by the licence.

**2. DejaVu's naming restriction is real but does not reach us.** The Bitstream Vera terms it
derives from require modified fonts to be *renamed to names not containing "Bitstream" or
"Vera"*, and DejaVu adds the equivalent for its own names. `DejaVuSerif-Bold.ttf` is used only by
`symbols.py`, to rasterise card-rank glyphs into a sprite atlas. No font file is derived from it
and nothing is redistributed under its name, so the clause is not engaged. It is also never
subsetted or re-emitted as a font, unlike Poppins.

### Known gap, not fixed here

The licence now travels with the **source** faces. It does **not** yet travel with the
**shipped** outputs in `client/public/assets/v1/fonts/`, which is where the actual redistribution
to a browser happens. The manifest carries a `licence: "SIL Open Font License 1.1"` string, but
OFL clause 2 asks for the copyright notice *and the licence*, not a reference to it. Closing that
means the generator writing `OFL.txt` alongside the fonts it emits. It was deliberately **not**
done in this pass, because it would have added an unexplained new file to the byte-for-byte
regeneration diff that the same session was using as reproducibility evidence. Recorded as debt.

## Step 48 — the display face: `Orbitron-Bold.ttf`, shipped RENAMED as "RFS Display"

| File | Source | Version | SHA-256 |
|---|---|---|---|
| `Orbitron-Bold.ttf` | supplied by the owner, 2026-12-01, in the profile kit (`fonts/`), made by his art chat; described there as a "Latin subset" of the official Orbitron (Google Fonts / github.com/theleagueof/orbitron). **Not traced to an upstream commit or hash** (debt 134). | name-table version **2.001**, 187 glyphs, weight 700 | `f9815bbf76394afe8a5c53154a35eb4adeaf992d1886c434307dc62ddbf756bb` |

`OFL-Orbitron.txt` is ITS licence. **It is not the kit's `OFL.txt` byte for byte:** that file's
first line was the bare copyright, but the font's own copyright notice (name ID 0) — and the kit's
README — declare a **Reserved Font Name**:

```
Copyright 2018 The Orbitron Project Authors (https://github.com/theleagueof/orbitron), with Reserved Font Name: "Orbitron".
```

So `OFL-Orbitron.txt` is that line followed by the kit's licence text, unchanged.

**The RFN bites here, unlike Poppins.** `fonts.py` subsets the face to the game's characters and
converts it to woff2 — a Modified Version — and OFL clause 3 forbids a Modified Version from using
"Orbitron" as its name. **The owner's ruling (2026-12-02): rename it.** The shipped file is
`client/public/assets/v1/fonts/rfs-display-bold.woff2`, family **"RFS Display"** in every name
record that names the face; the copyright notice (with the RFN statement) and the licence URL
stay, and `OFL-RFS-Display.txt` (a copy of `OFL-Orbitron.txt`) travels beside it. The CSS asks for
`'RFS Display'`, never `Orbitron`. It is DOM only: no bitmap sheet is made from it.

## If a face goes missing

`kit.py`'s loader fails with a message naming the file and pointing here, rather than Pillow's
bare `OSError: cannot open resource`. **Restore it from git — never substitute a system font.**
The committed assets were drawn with these exact files, and a different cut of the same family
regenerates different pixels while every other pin stays green, which is the failure this
directory exists to prevent.
