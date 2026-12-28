"""tools/assetgen/reel_cover.py: THE COVER BEHIND A GAME'S REELS, `game.reelCover`. Step 107.

Today: one flat colour, partly transparent, the size of the reel grid. The owner asked for it on
2026-12-28 (Q79): the background "is seen but not completely", behind "a black cover with 50%
opacity"; and, once he had seen it, "70% make it" (Q85, step 108). `pack.py` packs what `picture()` returns, `manifest.py` describes it. Later: another
opacity is one number in COVERS; and a drawn cover needs no code at all, only a file at
replace/<game>/game.reelCover.png, which is packed instead of this one.

WHY ITS OWN FILE: pack.py, manifest.py and art_check.py all need it, and pack.py runs when it is
imported. WHY A PICTURE, when it is one colour: what an artist may replace is never drawn by the
client's code (CLAUDE.md), and the owner chose "a picture of its own" (Q81 b).
"""
import re
from PIL import Image
from kit import REPO

ID, FILE = 'game.reelCover', 'reel-cover'
COVERS = {'viking-raid': (0, 0, 0, 179)}   # game -> red, green, blue, alpha. 179 of 255 is 70 % (step 108; 128, 50 %, before). No line here, no cover
LICENCE = "original work of this project"
SOURCE = "generated procedurally by tools/assetgen/reel_cover.py, to the owner's spec (Q79 and Q85, 2026-12-28)"

def grid_area():
    """The reel grid's size @1x, READ from the client's core/layout.ts, which owns it: the frame less its border."""
    text = (REPO / 'client/src/core/layout.ts').read_text(encoding='utf-8')
    frame = re.search(r'^const REEL_FRAME = \{ x: \d+, y: \d+, width: (\d+), height: (\d+) \} as const;', text, re.M)
    border = re.search(r'^const FRAME_PADDING = (\d+);', text, re.M)
    if not (frame and border):
        raise SystemExit('!! reel_cover.py: REEL_FRAME or FRAME_PADDING is not written as expected in client/src/core/layout.ts')
    return tuple(int(n) - 2 * int(border[1]) for n in frame.groups())

def size2x():
    return tuple(2 * n for n in grid_area())

def picture(game):
    """The generated cover @2x, or None for a game that has none."""
    return Image.new('RGBA', size2x(), COVERS[game]) if game in COVERS else None
