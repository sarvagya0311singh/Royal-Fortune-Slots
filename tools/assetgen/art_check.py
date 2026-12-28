"""tools/assetgen/art_check.py: IS A GAME'S FINISHED PACK SOUND, AND ITS OWN? Step 105.

  python tools/assetgen/art_check.py viking-raid

Today: for a game packed from replace/<game>/ it measures the SOURCES (margins, transparency,
the frame's four dividers against the symbols), compares every FINISHED picture with what it was
made from, and compares every finished picture with every other game's, as pixels. It prints the
numbers, pass or fail, and exits 1 on a problem. Later: the same for the next game.

WHY ITS OWN FILE: verify.py asks "did the pack change since that commit?"; this asks "is it right
at all?". `pnpm release:check` (no Python) compares files byte for byte; a picture that was saved
again has other bytes, and only the comparison here, on decoded pixels, finds it.
"""
import json, sys
import numpy as np
from PIL import Image
from kit import REPO, HERE
import reel_cover, webp

CELL, GAP, BORDER, SYMBOL = 356, 12, 72, 360   # @2x: core/layout.ts's 178, 6, 36 and the 180 square
MARGIN = 12
# The generated cover's one pixel, by game, as the owner specified it (Q79; 70 % since Q85). Written here AGAIN, not
# read from reel_cover.py: a slip there must fail here. Another opacity is changed in both.
COVER = {'viking-raid': (0, 0, 0, 179)}
game = sys.argv[1]
SRC, GAMES = HERE / 'replace' / game, REPO / 'games'
bad = []

def check(ok, what):
    print(('ok    ' if ok else 'WRONG ') + what)
    if not ok: bad.append(what)

def rgba(path): return Image.open(path).convert('RGBA')
def alpha(im): return np.asarray(im)[..., 3]
def corners(a): return max(int(a[y, x]) for y in (0, -1) for x in (0, -1))

art = {f.stem: rgba(f) for f in sorted(SRC.iterdir())}
symbols = {k: v for k, v in art.items() if k.startswith('symbol.')}

supplied = reel_cover.ID in art
if not supplied and reel_cover.picture(game): art[reel_cover.ID] = reel_cover.picture(game)   # generated, not a file (step 107)

print(f'--- the sources, replace/{game}/')
for id, im in symbols.items():
    a = alpha(im); ys, xs = np.where(a > 0)
    m = (int(xs.min()), int(ys.min()), int(SYMBOL - 1 - xs.max()), int(SYMBOL - 1 - ys.max()))
    check(min(m) >= MARGIN and corners(a) == 0, f'{id:16} margin left {m[0]:3} top {m[1]:3} right {m[2]:3} bottom {m[3]:3} (at least {MARGIN}) · corners clear')
for id in ('game.bg', 'game.splash'):
    check(int(alpha(art[id]).min()) == 255, f'{id:16} opaque everywhere')
if 'game.plate' in art: check(corners(alpha(art['game.plate'])) == 0, 'game.plate       corners clear')

print('--- the frame (@2x, from its own left edge)')
a = alpha(art['game.frame']); inside = a[BORDER:-BORDER, BORDER:-BORDER]
touched = np.where((inside > 0).any(0))[0] + BORDER
runs = np.split(touched, np.where(np.diff(touched) > 1)[0] + 1) if len(touched) else []
check(len(runs) == 4, f'{len(runs)} dividers inside the border, and nothing else')
column = np.zeros(SYMBOL, bool)
for im in symbols.values(): column |= (alpha(im) > 0).any(0)
taken = np.zeros(a.shape[1], bool)   # every pixel column where ANY symbol can show in ANY of the five reels
for reel in range(5):
    left = BORDER + reel * (CELL + GAP) + (CELL - SYMBOL) // 2
    taken[left:left + SYMBOL] |= column
for i, run in enumerate(runs):
    gap = BORDER + (i + 1) * (CELL + GAP) - GAP / 2
    before = int(run[0]) - int(np.where(taken[:run[0]])[0].max()) - 1 if not taken[run].any() else 0
    after = int(np.where(taken[run[-1]:])[0].min()) - 1 if not taken[run].any() else 0
    centre = (int(run[0]) + int(run[-1]) + 1) / 2
    check(not taken[run].any(), f'divider {i + 1}: {run[0]}..{run[-1]}, {len(run)} wide, centre {centre:g} (the gap\'s centre {gap:g}); free pixels to a symbol: {before} before, {after} after')

print('--- the finished pictures against the sources')
def halves(im): return im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
def pictures(name):
    """{(sheet or file, id): decoded picture} of a game's whole pack, both lanes."""
    pack = GAMES / name / 'assets'; m = json.load(open(pack / 'manifest.json', encoding='utf-8')); v1 = pack / 'v1'; out = {}
    for lane in ('', '@2x'):
        sheets = {}
        for one in m['assets']:
            if 'path' in one:
                file = one['path'].replace('.webp', f'{lane}.webp'); out[file, one['id']] = rgba(v1 / file); continue
            if one['atlas'] not in sheets:
                j = json.load(open(v1 / f"{one['atlas']}{lane}.json")); sheets[one['atlas']] = (j['meta']['image'], j['frames'], rgba(v1 / j['meta']['image']))
            file, frames, sheet = sheets[one['atlas']]; r = frames[one['frame']]['frame']
            out[file, one['id']] = sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
    return m, v1, out

manifest, v1, mine = pictures(game)
# STEP 107: THE COVER BEHIND THE REELS, measured on the FINISHED files: exactly the grid, and, unless
# an artist supplied one, every pixel the owner's.
grid = reel_cover.grid_area()
for (file, id), im in mine.items():
    if id != reel_cover.ID: continue
    want = tuple(n * (2 if '@2x' in file else 1) for n in grid)
    check(im.size == want, f'{file:24} {im.size}, the reel grid is {want}')
    if not supplied:
        wrong = int((np.asarray(im) != np.array(COVER.get(game, (-1,) * 4))).any(-1).sum())
        check(wrong == 0, f'{file:24} every pixel is {COVER.get(game)}: {wrong} are not')
check((reel_cover.ID in {i for _, i in mine}) == (supplied or game in COVER), f'a cover behind the reels, if and only if {game} is meant to have one')
worst = {}
for (file, id), im in mine.items():
    if '.blur.' in id: continue   # derived by a formula of pack.py's, which proves it when it writes it
    source = art[id.replace('.thumb.', '.')]
    if '.thumb.' in id: source = source.resize((240, 240), Image.LANCZOS)
    if '@2x' not in file: source = halves(source)
    if source.size != im.size: check(False, f'{file} {id}: {im.size}, not {source.size}'); continue
    kind = webp.KIND.get(file.removesuffix('.webp').removesuffix('@2x'), 'sharp')
    err, db, _ = webp.difference(source, im); w = worst.setdefault((file, kind), [0, 99.0]); w[0] = max(w[0], err); w[1] = min(w[1], db)
for (file, kind), (err, db) in worst.items():
    check(err == 0 if kind == 'exact' else err <= webp.MAX_SHARP_ERROR if kind == 'sharp' else db >= webp.MIN_LUMA_DB[kind], f'{file:24} {kind:5} largest channel difference {err:3.0f} of 255 · brightness {db:.1f} dB')
listed = {f for f, _ in mine} | {j for s in manifest['atlases'].values() for j in s.values()}
extra = sorted(f.name for f in v1.iterdir() if f.name not in listed)
check(not extra, f'every file of the pack is used by the manifest {extra or ""}')
check({i.replace(".thumb.", ".").replace(".blur.", ".") for _, i in mine} == set(art), 'the manifest lists exactly the sources, their blurs and their thumbs')

print('--- against every other game, as pixels')
def key(im): b = np.asarray(im).copy(); b[b[..., 3] == 0] = 0; return im.size, b.tobytes()
def close(p, q):
    """The mean difference of two equal-sized pictures, every channel, small and fast: a picture saved again stays under 2."""
    p, q = (np.asarray(i.resize((32, 32), Image.BOX), np.int16) for i in (p, q)); return float(np.abs(p - q).mean())
for other in sorted(d.name for d in GAMES.iterdir() if (d / 'assets' / 'manifest.json').exists() and d.name != game):
    _, _, theirs = pictures(other); same = {key(im): k for k, im in theirs.items()}; nearest = (999.0, '')
    for k, im in mine.items():
        if key(im) in same: check(False, f'{k[0]} {k[1]} is, pixel for pixel, {other}\'s {same[key(im)][1]}')
        for k2, im2 in theirs.items():
            if im2.size == im.size: nearest = min(nearest, (close(im, im2), f'{k[0]} {k[1]} and {k2[0]} {k2[1]}'))
    check(nearest[0] >= 2, f'{len(mine)} pictures against {other}\'s {len(theirs)}: no two alike; the closest pair differs by {nearest[0]:.1f} on average ({nearest[1]})')

print(f'\n{"FAIL: " + str(len(bad)) + " wrong" if bad else "PASS"} · {game}')
sys.exit(1 if bad else 0)
