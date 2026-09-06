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
from kit import SHELL_DIR, FONT_UI, FONT_UIM, f as load_face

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
    for ch, g in gs.items():
        sheet.paste(g['img'], (g['x'], g['y']), g['img'])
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
    for n, c, sz, miss, wsz, psz in report:
        print(f'{n:7s} {c:3d} glyphs · atlas {sz[0]}x{sz[1]} ({psz//1024} KB) · '
              f'woff2 {wsz//1024} KB' + (f' · MISSING {miss}' if miss else ''))
