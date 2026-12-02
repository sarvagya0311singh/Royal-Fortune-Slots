"""Fonts for Royal Fortune Slots.

Two formats from one typeface, because the game needs both:

  .woff2   the DOM half — the lobby and the top bar's DOM view. HTML cannot
           read a bitmap font.
  .fnt     the Pixi half — the game screen, the Pixi top bar, and every
           counter. Pixi's normal Text regenerates a texture on every string
           change, which is wasteful when a balance rolls up sixty times a
           second. A bitmap font makes that free.

Both are Poppins, so live text matches the text baked into the placeholder art.
Poppins is SIL Open Font License 1.1 — a real licence line, not a blank field.

DIGITS ARE TABULAR. Every digit 0-9 is given the same advance width and its
glyph centred inside it, so a counter cannot jitter as the numbers change.
ARCHITECTURE.md §9.5 requires that; here is where it actually happens.

Run from the repo root:  python3 tools/assetgen/fonts.py
"""
import sys, os, subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFont
from kit import SHELL_DIR, FONT_UI, FONT_UIM, FONT_DISPLAY, f as load_face

# The same two vendored faces kit.py draws with — imported rather than named
# again, so the woff2/.fnt outputs and the atlas art can never be generated
# from two different cuts of Poppins. See tools/assetgen/fonts-src/README.md.
SRC = {
    'bold':   FONT_UI,
    'medium': FONT_UIM,
}
OUT   = SHELL_DIR / 'fonts'
SIZE  = 64          # authored size; scaled down for every use in the game
PAD   = 2           # transparent margin per glyph, stops atlas bleeding

# printable ASCII, plus the two symbols a slot actually needs beyond it
CHARS = [chr(c) for c in range(32, 127)] + ['×', '₹']   # × ₹
DIGITS = set('0123456789')


def glyphs(ttf, size):
    # Through kit's guarded loader, so a missing face fails here with the
    # same explaining message the drawing scripts get, not a bare OSError.
    f = load_face(ttf, size)
    ascent, descent = f.getmetrics()
    out, missing = {}, []
    # tabular digits: one advance for all ten, glyphs centred inside it
    digit_adv = max(f.getlength(d) for d in DIGITS)
    for ch in CHARS:
        if not f.getmask(ch).getbbox() and ch != ' ':
            missing.append(ch); continue
        bbox = f.getbbox(ch)
        adv = f.getlength(ch)
        if ch in DIGITS:
            shift = (digit_adv - adv) / 2      # centre the digit in its box
            adv = digit_adv
        else:
            shift = 0
        w, h = max(1, bbox[2] - bbox[0]), max(1, bbox[3] - bbox[1])
        im = Image.new('RGBA', (w + PAD * 2, h + PAD * 2), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((PAD - bbox[0], PAD - bbox[1]), ch,
                                font=f, fill=(255, 255, 255, 255))
        out[ch] = dict(img=im, xoff=bbox[0] + shift, yoff=bbox[1],
                       adv=round(adv), w=w + PAD * 2, h=h + PAD * 2)
    return out, ascent, descent, missing


def pack(gs, maxw=1024):
    items = sorted(gs.items(), key=lambda kv: -kv[1]['h'])
    x = y = rowh = W = 0
    for ch, g in items:
        if x + g['w'] > maxw and x > 0:
            x = 0; y += rowh; rowh = 0
        g['x'], g['y'] = x, y
        x += g['w']; rowh = max(rowh, g['h']); W = max(W, x)
    H = y + rowh
    W = 1 << (W - 1).bit_length(); H = 1 << (H - 1).bit_length()
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # STEP 48 (debt 126): A PLAIN PASTE — NO MASK, the fix step 44 made to
    # pack.py's shelf_pack. Pasting the glyph with ITSELF as the mask blended it
    # onto the empty sheet: alpha came out a²/255 and white came out darker, so
    # every antialiased edge pixel was fainter and greyer than the glyph Pillow
    # drew (measured: 14,149 / 15,698 such pixels, off by up to 254). Glyph boxes
    # never overlap, so copying the pixels is the whole job; a glyph cut back out
    # of the sheet now equals its source in all four channels (measured: 0).
    for ch, g in gs.items():
        sheet.paste(g['img'], (g['x'], g['y']))
    return sheet


def write_fnt(name, gs, sheet, ascent, descent, png_name):
    L = [
        f'info face="Poppins" size={SIZE} bold={1 if name=="bold" else 0} italic=0 '
        f'charset="" unicode=1 stretchH=100 smooth=1 aa=1 '
        f'padding={PAD},{PAD},{PAD},{PAD} spacing=0,0',
        f'common lineHeight={ascent+descent} base={ascent} '
        f'scaleW={sheet.size[0]} scaleH={sheet.size[1]} pages=1 packed=0',
        f'page id=0 file="{png_name}"',
        f'chars count={len(gs)}',
    ]
    for ch in sorted(gs, key=ord):
        g = gs[ch]
        L.append(f'char id={ord(ch)} x={g["x"]} y={g["y"]} width={g["w"]} '
                 f'height={g["h"]} xoffset={round(g["xoff"])-PAD} '
                 f'yoffset={round(g["yoff"])-PAD} xadvance={g["adv"]} page=0 chnl=15')
    L.append('kernings count=0')     # see the note in the step doc
    return '\n'.join(L) + '\n'


def woff2(ttf, dest):
    """Subset to the characters we use, then compress. ~150KB → ~15KB."""
    unicodes = ','.join(f'U+{ord(c):04X}' for c in CHARS)
    subprocess.run([sys.executable, '-m', 'fontTools.subset', ttf,
                    f'--unicodes={unicodes}', '--flavor=woff2',
                    '--layout-features=*', f'--output-file={dest}'],
                   check=True, capture_output=True)


# STEP 48 — THE DISPLAY FACE. Orbitron Bold (OFL 1.1), subset to the same
# characters as Poppins, and RENAMED: the font declares Reserved Font Name
# "Orbitron", and OFL clause 3 forbids a Modified Version (a subset, a format
# change) from using it. The owner chose the name "RFS Display" (2026-12-02).
# Every name record that NAMES the face is rewritten; the copyright notice
# (name ID 0, which keeps the RFN statement) and the licence records stay, as
# the OFL requires. DOM only (titles and button labels): no bitmap sheet.
DISPLAY_FAMILY = 'RFS Display'

def display_woff2(ttf, dest):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    opts = subset.Options()
    opts.layout_features = ['*']
    opts.name_IDs = ['*']          # keep the copyright and the licence records
    opts.flavor = 'woff2'
    font = subset.load_font(str(ttf), opts)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=[ord(c) for c in CHARS])
    sub.subset(font)
    names = {1: DISPLAY_FAMILY, 2: 'Bold', 3: f'2.001;{DISPLAY_FAMILY.replace(" ", "")}-Bold',
             4: f'{DISPLAY_FAMILY} Bold', 6: f'{DISPLAY_FAMILY.replace(" ", "")}-Bold',
             16: DISPLAY_FAMILY, 17: 'Bold'}
    table = font['name']
    for rec in list(table.names):
        if rec.nameID in (1, 2, 3, 4, 6, 16, 17, 21, 22):
            table.removeNames(nameID=rec.nameID)
    for nid, value in names.items():
        table.setName(value, nid, 3, 1, 0x409)
    leftover = [str(r) for r in table.names if r.nameID != 0 and 'Orbitron' in str(r)]
    assert not leftover, f'a name record still says Orbitron: {leftover}'
    subset.save_font(font, str(dest), opts)
    return len(font.getGlyphOrder())


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    report = []
    for name, ttf in SRC.items():
        gs, asc, desc, missing = glyphs(ttf, SIZE)
        sheet = pack(gs)
        png = f'poppins-{name}-{SIZE}.png'
        sheet.save(OUT / png)
        (OUT / f'poppins-{name}-{SIZE}.fnt').write_text(
            write_fnt(name, gs, sheet, asc, desc, png))
        woff2(ttf, OUT / f'poppins-{name}.woff2')
        report.append((name, len(gs), sheet.size, missing,
                       (OUT / f'poppins-{name}.woff2').stat().st_size,
                       (OUT / png).stat().st_size))
    dn = display_woff2(FONT_DISPLAY, OUT / 'rfs-display-bold.woff2')
    print(f'display {dn:3d} glyphs · woff2 {(OUT / "rfs-display-bold.woff2").stat().st_size // 1024} KB · '
          f'"{DISPLAY_FAMILY}" (Orbitron Bold, subset and renamed)')
    for n, c, sz, miss, wsz, psz in report:
        print(f'{n:7s} {c:3d} glyphs · atlas {sz[0]}x{sz[1]} ({psz//1024} KB) · '
              f'woff2 {wsz//1024} KB' + (f' · MISSING {miss}' if miss else ''))
