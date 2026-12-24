"""Reproducibility check for the generated asset pack.

    .venv/bin/python tools/assetgen/verify.py
    .venv/bin/python tools/assetgen/verify.py --against <commit>

WHY THIS EXISTS RATHER THAN `git status`
----------------------------------------
The old check was "regenerate, then `git status` should be clean". Step 03
proved that wrong on a *correct* run: regenerating on macOS produced assets
with different bytes and identical pixels, because this machine's Pillow links
zlib-ng where the committed pack was built against ordinary zlib, and DEFLATE
has many valid encodings of the same data.

PNG byte-identity is a property of the encoder, not of the art. The
reproducibility primitive is PIXEL identity.

HOW PIXELS ARE COMPARED — READ THIS BEFORE CHANGING IT
------------------------------------------------------
`ImageChops.difference(a, b).getbbox() is None` is NOT a valid identity test for
RGBA images, and step 03 published four wrong conclusions before catching it.
`getbbox()` treats a pixel as empty when its ALPHA is zero — and the alpha
channel of a difference image is zero wherever the two inputs share an alpha
value, which for two renders of the same artwork is everywhere. The bbox comes
back None while the colour channels differ by up to 234/255.

`.convert('L')` is the second trap: it drops alpha entirely, and these images
differ in alpha too (up to 218/255 on the symbol atlases).

So the per-pixel delta here is the MAXIMUM ACROSS ALL FOUR CHANNELS, and
identity means every channel's extrema are zero.

WHAT IT ENFORCES
----------------
Two tiers, because the measurement says two tiers is what is true. Comparing
the Linux-built pack against a macOS regeneration, same pinned Pillow, same
vendored faces:

  * EVERY asset containing rendered text differed.
  * EVERY asset without text was pixel-identical.

So non-text assets get EXACT identity with no tolerance, and text-bearing
assets get a per-asset envelope.

WHY THE ENVELOPE IS PER-ASSET
-----------------------------
A single global threshold cannot work, because each asset holds a different
amount of text. The worst innocent cross-platform difference (hero.png, 0.3604%
strong pixels) is larger than a genuinely broken symbols@2x.png (0.3636%).
Comparing an asset only against ITSELF is what makes the check mean anything.

WHY TWO METRICS
---------------
Measured against a deliberate break — one symbol label's face swapped from
Poppins to DejaVu, nothing else touched:

  asset                  scenario      area%    strong%    mean    max
  symbols.png            cross-plat    1.212%   0.1568%    22.4    135
                         FACE SWAP     0.999%   0.4107%    72.7    255
  symbols@2x.png         cross-plat    0.271%   0.1380%    83.0    228
                         FACE SWAP     0.472%   0.3636%   149.6    233
  symbols-blur.png       cross-plat    4.841%   0.0000%     4.3     25
                         FACE SWAP     5.886%   0.0000%    11.2     61
  symbols-blur@2x.png    cross-plat    2.779%   0.0000%     6.8     54
                         FACE SWAP     4.492%   0.0000%    14.6     57

AREA does not discriminate — the face swap changes LESS of symbols.png (0.999%)
than the innocent run does (1.212%), because swapped glyphs overlap the
originals heavily. MAX does not either: 228 against 233 is nothing.

STRONG (pixels differing by more than 64/255) separates the sharp atlases by a
consistent 2.6x: antialiasing on a subpixel-shifted edge is faint, while a
changed glyph SHAPE moves ink.

The BLUR atlases are derived from the sharp ones by a motion blur, which smears
every difference below the strong threshold — 0.0000% in both scenarios, no
discrimination at all. There, MEAN delta does the work (2.6x and 2.1x).

So each asset is checked on both metrics, against its own measured baseline,
with a 2x margin. All four catch the face swap.

IT ALWAYS PRINTS THE MEASURED NUMBERS, pass or fail. A check that prints only
"OK" hides drift: a run creeping from 0.15% to 0.29% would pass silently, and
the day it crossed nobody would know how long it had been moving.
"""
import io
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
TREES = ['client/public/assets', 'games/synth-run/assets', 'games/viking-raid/assets', 'docs/reference']

STRONG_DELTA = 64   # "this pixel really changed", not "this edge moved a bit"
MARGIN = 2.0        # how far past the measured cross-platform value is allowed

# Measured baselines: the Linux-built pack vs a macOS regeneration, same pinned
# Pillow, same vendored faces. (strong_fraction, mean_delta). Re-derive any time
# with `--against <the Linux commit>`; the numbers print on every run.
#
# STEP 44 — RE-MEASURED, AND SIX LINES REMOVED. Until step 44 this table also held
#     'games/synth-run/assets/v1/symbols.png':         (0.001568, 22.4),
#     'games/synth-run/assets/v1/symbols@2x.png':      (0.001380, 83.0),
#     'games/synth-run/assets/v1/symbols-blur.png':    (0.000001, 4.3),
#     'games/synth-run/assets/v1/symbols-blur@2x.png': (0.000001, 6.8),
#     'games/synth-run/assets/v1/hero.png':            (0.003604, 27.0),
#     'games/synth-run/assets/v1/hero@2x.png':         (0.002770, 94.8),
# measured at step 03 on PLACEHOLDER art whose labels were rendered text. Since
# step 38 those images are the owner's art with no rendered text at all, and
# step 44 changed the atlases' pixels (the packer's alpha fix, debt 116). Step 44
# regenerated the fixed pack on two CPU architectures (x86_64 and aarch64, both
# python:3.11-slim, Pillow 12.2.0, NumPy 2.4.4): every image pixel-identical,
# every JSON byte-identical. So these six are NON-TEXT assets now — exact
# identity, no tolerance — which is what removing them from this table means.
# A macOS regeneration was not available to re-measure; if one ever differs
# here, that is a finding about the platform, to be measured, not absorbed.
BASELINE = {
    'docs/reference/mock-game.png':                   (0.002194, 32.6),
    'docs/reference/mock-lobby.png':                  (0.003557, 61.4),
    # The shell atlases carry baked button labels and the tile's title, so they
    # are text-bearing — but they were repacked when the tile was resized, so
    # there is no clean cross-platform baseline for them yet. It gets measured
    # on the first regeneration that does not change a frame size.
    # STEP 44: that regeneration happened (no frame size changed) and measured
    # 0 — but only between two LINUX architectures, where Pillow renders the same
    # text. The baseline is about the platform whose text rendering differs
    # (macOS, step 03), which this machine cannot run; so still not enforced.
    'client/public/assets/v1/shell.webp':             None,
    'client/public/assets/v1/shell@2x.webp':          None,
}


def committed_copy(ref: str) -> Path:
    """Extract `ref`'s assets to a FRESH temporary directory and return it.

    A fresh mkdtemp every run, never a fixed path, and this is structural
    rather than tidiness. An earlier version extracted into a fixed
    `.verify-committed/`; when a run left files behind, the next extraction
    landed on top of them and silently compared a MIXTURE of two references.
    It reported a false 2.000% difference on hero.png that way.

    A fixed path makes correctness depend on remembering to clean up. A fresh
    directory makes stale state impossible. Same lesson as the getbbox() trap
    below: a tool that can lie about its own inputs is worse than no tool,
    because its output is the thing nobody re-derives.
    """
    dest = Path(tempfile.mkdtemp(prefix='rfs-verify-'))
    # STEP 104 (debt 117): THE BYTES GIT STORES. With `core.autocrlf` on, which is Git for
    # Windows' default, `git archive` rewrites every text file to CRLF on its way out, so on
    # Windows this compared a file with a copy nobody ever committed.
    archive = subprocess.run(
        ['git', '-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'archive', ref, *TREES],
        cwd=REPO, capture_output=True, check=True
    ).stdout
    # Unpacked by Python, not by `tar`: which `tar` a Windows PATH finds first (Windows' own
    # or Git's) decides whether it can read `C:\\...` at all.
    with tarfile.open(fileobj=io.BytesIO(archive)) as packed:
        packed.extractall(dest, filter='data')
    return dest


TEXT = {'.json', '.fnt', '.txt'}


def as_stored(path: Path) -> bytes:
    """The bytes of a working-tree file as Git would store them (debt 117, step 104).

    A Windows checkout writes text files with CRLF and Git takes it off again on commit. So a
    text file that is CRLF THROUGHOUT is read with LF. One that MIXES the two is left as it
    is and fails: no checkout makes one, a broken writer does. Never for a binary file."""
    data = path.read_bytes()
    if path.suffix in TEXT and data.count(b'\r\n') == data.count(b'\n'):
        return data.replace(b'\r\n', b'\n')
    return data


def delta_map(old: Path, new: Path):
    """Per-pixel delta as the max across R, G, B and A. See the header."""
    a = Image.open(old).convert('RGBA')
    b = Image.open(new).convert('RGBA')
    if a.size != b.size:
        return None
    d = ImageChops.difference(a, b)
    m = d.getchannel(0)
    for i in (1, 2, 3):
        m = ImageChops.lighter(m, d.getchannel(i))
    return m


def measure(old: Path, new: Path):
    m = delta_map(old, new)
    if m is None:
        return None
    data = list(m.get_flattened_data())
    nz = [p for p in data if p]
    if not nz:
        return dict(area=0.0, strong=0.0, mean=0.0, mx=0)
    return dict(
        area=len(nz) / len(data),
        strong=sum(1 for p in nz if p > STRONG_DELTA) / len(data),
        mean=sum(nz) / len(nz),
        mx=max(nz),
    )


def main() -> int:
    against = 'HEAD'
    if '--against' in sys.argv:
        against = sys.argv[sys.argv.index('--against') + 1]
    print(f'comparing the working tree against {against}\n')

    ref = committed_copy(against)

    failures, notes = [], []
    print(f"{'asset':44}  {'verdict':10}  measurements")
    print('-' * 108)

    for new in sorted(
        p
        for tree in TREES
        for p in (REPO / tree).rglob('*')
        if p.is_file() and p.suffix in {'.png', '.jpg', '.webp', '.json', '.fnt', '.woff2', '.txt'}
    ):
        rel = new.relative_to(REPO).as_posix()   # BASELINE's keys use `/`, on Windows too (debt 117)
        old = ref / rel
        if not old.exists():
            notes.append(f'{rel}: new file, not in {against}')
            continue

        if new.suffix not in {'.png', '.jpg', '.jpeg', '.webp'}:
            # Bytes ARE the content for JSON, .fnt metrics, .woff2 and the licence.
            if old.read_bytes() != as_stored(new):
                print(f'  {rel:44}  {"BYTES":10}  differs (not a raster)')
                failures.append(rel)
            continue

        m = measure(old, new)
        if m is None:
            print(f'  {rel:44}  {"SIZE":10}  dimensions changed')
            failures.append(rel)
            continue
        if m['area'] == 0.0:
            continue

        detail = (f"area {m['area']:.3%}  strong {m['strong']:.4%}  "
                  f"mean {m['mean']:.1f}  max {m['mx']}")

        if rel not in BASELINE:
            print(f'  {rel:44}  {"NON-TEXT":10}  {detail}')
            failures.append(rel)
            continue

        base = BASELINE[rel]
        if base is None:
            print(f'  {rel:44}  {"NO BASE":10}  {detail}')
            notes.append(f'{rel}: text-bearing, no baseline yet — not enforced')
            continue

        s_cap, m_cap = base[0] * MARGIN, base[1] * MARGIN
        ok = m['strong'] <= s_cap and m['mean'] <= m_cap
        print(f'  {rel:44}  {"text OK" if ok else "text OVER":10}  {detail}'
              f'  | caps strong {s_cap:.4%} mean {m_cap:.1f}')
        if not ok:
            failures.append(rel)

    print()
    print('envelope: non-text assets — exact pixel identity, no tolerance.')
    print(f'          text assets — strong (delta > {STRONG_DELTA}) and mean delta each within '
          f'{MARGIN:g}x their measured cross-platform baseline.')
    for n in notes:
        print(f'note: {n}')

    shutil.rmtree(ref, ignore_errors=True)

    if failures:
        print(f'\nFAIL — {len(failures)} asset(s) outside the envelope:')
        for f in failures:
            print(f'  {f}')
        return 1
    print('\nPASS — non-text assets pixel-identical; text assets within their envelopes.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
