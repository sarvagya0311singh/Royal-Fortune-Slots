"""tools/assetgen/standins.py — VIKING RAID'S STAND-IN ART. Step 95 (GDD §8.0; the
owner, 2026-12-22; ticket VR-ART).

Today: writes games/viking-raid/assets/ from Synth Run's finished pack: the same
picture FILES, byte for byte, under Viking Raid's own ids, plus the one symbol
Synth Run lacks, the scatter, drawn here as a plain placeholder (a red shield, two
crossed horns, no word). Later: the owner's own art replaces every picture through
the usual route (replace/ -> pack.py) and THIS FILE IS DELETED with its output.

EVERY PICTURE IT WRITES IS MARKED `"standIn": true` in the manifest, with Synth
Run's licence and source kept. NONE OF THEM MAY SHIP IN VIKING RAID (VR-ART blocks
its release).

WHY A FILE OF ITS OWN and not pack.py: pack.py makes Synth Run's and the shell's
art from sources, and its output is checked pixel by pixel; this only relabels a
finished pack and is thrown away with it.

Run (no Python on the machine needed), from the repository root, PowerShell:
  docker run --rm -v "${PWD}:/repo" -w /repo python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 && python tools/assetgen/standins.py"
"""
import json, os, shutil
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
import webp   # step 101: the scatter is written as pack.py writes everything

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(REPO, 'games', 'synth-run', 'assets')
OUT = os.path.join(REPO, 'games', 'viking-raid', 'assets')

# Which Synth Run picture stands in for which Viking Raid symbol: tier for tier (GDD D5).
STANDS_IN = {'helmet': 'pic1', 'axe': 'pic2', 'longship': 'pic3', 'raven': 'pic4', 'wild': 'wild',
             'a': 'a', 'k': 'k', 'q': 'q', '10': '10', '9': '9'}
BIG = ['game.bg', 'game.splash', 'game.frame']


def scatter(size=360):
    """The placeholder scatter at @2x: a round red shield under two crossed horns (D40, Q8 b)."""
    s = 4  # drawn large, then reduced: smooth edges
    n = size * s
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = n // 2
    def disc(r, fill):
        d.ellipse((c - r, c - r, c + r, c + r), fill=fill)
    disc(int(n * .44), (60, 66, 78, 255)); disc(int(n * .41), (150, 160, 175, 255)); disc(int(n * .37), (150, 24, 28, 255))
    d.pieslice((c - int(n * .37), c - int(n * .37), c + int(n * .37), c + int(n * .37)), 0, 90, fill=(190, 40, 40, 255))
    d.pieslice((c - int(n * .37), c - int(n * .37), c + int(n * .37), c + int(n * .37)), 180, 270, fill=(190, 40, 40, 255))
    horn = Image.new('RGBA', (n, n), (0, 0, 0, 0)); h = ImageDraw.Draw(horn)
    for i in range(140):  # one horn: discs along an arc, thin mouthpiece to wide bell
        t = i / 139; a = np.pi * (1.02 - .62 * t); r = n * .50
        x = c + r * np.cos(a) * .80; y = c + n * .30 - r * np.sin(a) * .62; w = n * (.012 + .052 * t)
        band = t > .93 or .46 < t < .52
        h.ellipse((x - w, y - w, x + w, y + w), fill=(205, 160, 70, 255) if band else (236, 222, 190, 255))
    edge = horn.getchannel('A').filter(ImageFilter.MaxFilter(9))
    for one, e in ((horn, edge), (horn.transpose(Image.FLIP_LEFT_RIGHT), edge.transpose(Image.FLIP_LEFT_RIGHT))):
        im.paste((40, 28, 20, 255), (0, 0), e); im.alpha_composite(one)
    disc(int(n * .07), (205, 160, 70, 255))
    return im.resize((size, size), Image.LANCZOS)


def blur(im, n=18):
    """The same vertical motion blur pack.py gives every symbol."""
    a = np.zeros((*im.size[::-1], 4), np.float32)
    for i in range(n):
        a += np.array(ImageChops.offset(im, 0, int((i - n / 2) * im.size[1] * .030)), np.float32)
    return Image.fromarray((a / n).astype('uint8'), 'RGBA')


src = json.load(open(os.path.join(SRC, 'manifest.json'), encoding='utf-8'))
by_id = {a['id']: a for a in src['assets']}
shutil.rmtree(OUT, ignore_errors=True)
v1 = os.path.join(OUT, 'v1'); os.makedirs(v1)
copied = set()

def copy(name):
    base, ext = os.path.splitext(name)
    for f in (name, f'{base}@2x{ext}'):
        if f not in copied:
            shutil.copyfile(os.path.join(SRC, 'v1', f), os.path.join(v1, f)); copied.add(f)

def stand_in(new_id, old_id):
    a = dict(by_id[old_id]); a['id'] = new_id; a['standIn'] = True
    a['note'] = f"STAND-IN: Synth Run's {old_id}. Must not ship in Viking Raid (VR-ART)."
    if 'path' in a: copy(a['path'])
    return a

assets = [stand_in(f'symbol.{kind}{v}', f'symbol.{kind}{s}') for kind in ('', 'blur.', 'thumb.') for v, s in STANDS_IN.items()]
assets += [stand_in(i, i) for i in BIG]
for atlas in src['atlases']:
    copy(f'{atlas}.json'); copy(f'{atlas}.webp')

sharp = scatter()
for new_id, base, im, anchor in (('symbol.scatter', 'scatter', sharp, [.5, .5]), ('symbol.blur.scatter', 'scatter-blur', blur(sharp), [.5, .5]),
                                 ('symbol.thumb.scatter', 'scatter-thumb', sharp.resize((240, 240), Image.LANCZOS), [0, 0])):
    webp.save(im, os.path.join(v1, f'{base}@2x.webp'))
    webp.save(im.resize((im.width // 2, im.height // 2), Image.LANCZOS), os.path.join(v1, f'{base}.webp'))
    assets.append(dict(id=new_id, w=im.width // 2, h=im.height // 2, anchor=anchor, frames=1, licence='placeholder-generated',
                       source='generated by tools/assetgen/standins.py (step 95), a placeholder until the final art', path=f'{base}.webp',
                       standIn=True, note='STAND-IN placeholder scatter. Must not ship in Viking Raid (VR-ART).'))

json.dump(dict(manifestVersion=1, scope='viking-raid',
               standIns="EVERY picture in this pack is a stand-in (GDD §8.0; the owner, 2026-12-22): Synth Run's art under Viking Raid's ids, and a "
                        "generated scatter. NONE MAY SHIP: Viking Raid does not go live before ticket VR-ART delivers its own art. Written by tools/assetgen/standins.py.",
               basePath='assets/v1/', atlases=src['atlases'], assets=assets),
          open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
print(len(assets), 'ids,', len(os.listdir(v1)), 'files,', sum(os.path.getsize(os.path.join(v1, f)) for f in os.listdir(v1)), 'bytes')
