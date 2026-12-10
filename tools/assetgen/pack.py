import sys, os, json, math, shutil
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from PIL import Image, ImageChops
# ---------------------------------------------------------------------------
# WARNING — COMPARING TWO RGBA IMAGES. READ THIS BEFORE WRITING ANY DIFF CODE.
#
#   Image.getbbox() ON AN RGBA IMAGE IS COMPUTED FROM THE ALPHA CHANNEL ALONE.
#
# Two images with matching alpha and wildly different RGB read as IDENTICAL.
# `ImageChops.difference(a, b).getbbox() is None` is therefore NOT an identity
# test: the difference image's alpha is zero wherever the inputs share an alpha
# value, which for two renders of the same artwork is everywhere, so the bbox
# comes back None while the colours differ by up to 234/255.
#
# `.convert('L')` has the SAME failure mode from the other direction: it
# discards alpha before comparing, and these assets differ in alpha too — up to
# 218/255 on the symbol atlases.
#
# COMPARE CHANNELS EXPLICITLY. Identity means every channel's extrema are zero;
# a per-pixel delta is the maximum across R, G, B and A. See
# tools/assetgen/verify.py, which does it correctly.
#
# This cost step 03 four wrong published conclusions before it was caught. It is
# written here, not only in the decisions log, because the next person to add a
# comparison will be reading this file and not that one.
# ---------------------------------------------------------------------------

from kit import *
import symbols as SY, ui as UI, scene as SC

SHELL, GAME = str(SHELL_DIR), str(GAME_DIR)
for p in (SHELL, GAME): os.makedirs(p, exist_ok=True)

# ---------------------------------------------------------------- overrides
# Drop real art into tools/assetgen/replace/<manifest-id>.png (or .jpg) and it
# is used instead of the generated placeholder. That is the whole "swap art,
# no code change" mechanism: the id is the contract, the drawing code is just
# what fills it until an artist does.
REPLACE = HERE / 'replace'

SYMBOL_ID = {'symbol.pic1': 'PIC1', 'symbol.pic2': 'PIC2', 'symbol.pic3': 'PIC3',
             'symbol.pic4': 'PIC4', 'symbol.wild': 'WILD', 'symbol.a': 'A',
             'symbol.k': 'K', 'symbol.q': 'Q', 'symbol.10': '10', 'symbol.9': '9'}

def apply_overrides(syms, uiA, scA, *more):
    # STEP 47: `*more` — the shell's popup and button kit (its `kit` atlas and its
    # four loose plates) goes through THIS function too, so a replace/ file for
    # `modal.plate` or `ui.button.wide.danger.hover` lands exactly as a symbol does.
    if not REPLACE.is_dir():
        return []
    used = []
    for f in sorted(REPLACE.iterdir()):
        if f.name.startswith('.') or f.suffix.lower() not in ('.png', '.jpg', '.jpeg'):
            continue
        ident = f.stem
        if ident in SYMBOL_ID:      target, key = syms, SYMBOL_ID[ident]
        elif ident in uiA:          target, key = uiA, ident
        elif ident in scA:          target, key = scA, ident
        elif any(ident in d for d in more):
            target = next(d for d in more if ident in d); key = ident
        else:
            print(f'  !! replace/{f.name}: unknown asset id "{ident}" — ignored. '
                  f'Ids are the ones in the manifests.')
            continue
        want = target[key].size
        im = Image.open(f).convert('RGBA')
        if im.size != want:
            print(f'  !! {ident}: expected {want[0]}x{want[1]} (@2x), got '
                  f'{im.size[0]}x{im.size[1]} — resizing. See docs/ART-BRIEF.md.')
            im = im.resize(want, Image.LANCZOS)
        target[key] = im
        used.append(ident)
    return used

def motion_blur(im, amount=18):
    """vertical motion blur, as pre-rendered spinning symbols"""
    w, h = im.size
    acc = Image.new("RGBA", (w, h), (0,0,0,0))
    import numpy as np
    a = np.zeros((h, w, 4), np.float32)
    n = amount
    for i in range(n):
        off = int((i - n/2) * (h*0.030))
        a += np.array(ImageChops.offset(im, 0, off), np.float32)
    a /= n
    return Image.fromarray(a.astype("uint8"), "RGBA")

def shelf_pack(items, pad=4, maxw=2048):
    """items: [(name, image)] -> (atlas image, frames dict)"""
    its = sorted(items, key=lambda kv: -kv[1].size[1])
    x = y = rowh = 0; W = 0; frames = {}
    place = []
    for name, im in its:
        w, h = im.size
        if x + w + pad > maxw and x > 0:
            x = 0; y += rowh + pad; rowh = 0
        place.append((name, im, x, y))
        frames[name] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False, trimmed=False,
                            spriteSourceSize=dict(x=0, y=0, w=w, h=h),
                            sourceSize=dict(w=w, h=h), pivot=dict(x=0.5, y=0.5))
        x += w + pad; rowh = max(rowh, h); W = max(W, x)
    H = y + rowh
    W = 1 << (W-1).bit_length(); H = 1 << (H-1).bit_length()
    atlas = Image.new("RGBA", (W, H), (0,0,0,0))
    # STEP 44 (debt 116): A PLAIN PASTE — NO MASK. This line was
    #     atlas.paste(im, (px, py), im)
    # and using the image as its own mask BLENDS it onto the transparent sheet:
    # each pixel becomes im × a/255 + sheet × (1 − a/255), so alpha came out as
    # a²/255 and colour darkened by a/255 — every semi-transparent pixel (a
    # symbol's soft edge, the whole blur strip) fainter and darker than the art.
    # Frames never overlap (`pad`) and the sheet is empty, so there is nothing
    # to blend with: copying the pixels is the whole job, and a frame cut back
    # out of the atlas now equals its source in all four channels (measured).
    for name, im, px, py in place: atlas.paste(im, (px, py))
    return atlas, frames

def write_atlas(name, items2x, outdir):
    """items2x authored at @2x -> writes name.png (@1x) and name@2x.png"""
    out = {}
    for scale, suffix in ((1, ''), (2, '@2x')):
        sc = {k: (v if scale == 2 else v.resize((max(1, v.size[0]//2), max(1, v.size[1]//2)), Image.LANCZOS))
              for k, v in items2x.items()}
        atlas, frames = shelf_pack(list(sc.items()))
        png = f'{name}{suffix}.png'
        atlas.save(os.path.join(outdir, png))
        meta = dict(app="royal-fortune-slots/placeholder-gen", version="1.0",
                    image=png, format="RGBA8888",
                    size=dict(w=atlas.size[0], h=atlas.size[1]), scale=str(scale))
        json.dump(dict(frames=frames, meta=meta),
                  open(os.path.join(outdir, f'{name}{suffix}.json'), 'w'), indent=1)
        out[suffix or '@1x'] = (png, atlas.size, len(frames))
    return out

def save_pair(img2x, outdir, base, jpg=False):
    one = img2x.resize((img2x.size[0]//2, img2x.size[1]//2), Image.LANCZOS)
    if jpg:
        one.convert("RGB").save(os.path.join(outdir, f'{base}.jpg'), quality=88, optimize=True)
        img2x.convert("RGB").save(os.path.join(outdir, f'{base}@2x.jpg'), quality=88, optimize=True)
        return f'{base}.jpg', one.size
    one.save(os.path.join(outdir, f'{base}.png'))
    img2x.save(os.path.join(outdir, f'{base}@2x.png'))
    return f'{base}.png', one.size

# ---------------------------------------------------------------- build
syms  = SY.all_symbols()
uiA   = UI.build()
scA   = SC.build()
kitA, kit2A, kit3A, kitL = UI.build_kit()   # step 47: the kit; step 51: kit 2's atlas; step 54: kit 3's

overridden = apply_overrides(syms, uiA, scA, kitA, kit2A, kit3A, kitL)
if overridden:
    print('replaced with real art:', ', '.join(overridden))
else:
    print('no overrides in tools/assetgen/replace/ — all placeholders')

# blur variants are derived AFTER overrides, so replacing a symbol replaces its
# spinning version too. Never hand-author the blur frames.
blur  = {k: motion_blur(v) for k, v in syms.items()}

# STEP 65: THE PAYTABLE's PICTURE OF EACH SYMBOL, derived here exactly as the blur
# is: from the symbol AFTER the overrides, so replacing a symbol replaces its thumb
# too. Never authored by hand. 120 x 120 @1x: the @2x art (360) scaled to 240, and
# write_atlas halves that to 120 as it does every sheet. All ten, the wild included
# (the RULES page shows it). Their OWN atlas, so `symbols` and `symbols-blur` are
# not repacked: the reels' sheets stay byte-identical.
THUMB = 120
thumb = {k: v.resize((THUMB * 2, THUMB * 2), Image.LANCZOS) for k, v in syms.items()}

sym_at  = write_atlas('symbols',      syms,  GAME)
blur_at = write_atlas('symbols-blur', blur,  GAME)
thumb_at = write_atlas('symbols-thumb', thumb, GAME)   # step 65

# STEP 54: `lobby.playButton` by PREFIX now, so its kit-3 states (.hover .pressed)
# are packed too. By exact name they were accepted from replace/ and then left out
# of the sheet while the manifest declared them (found by the frame check).
shell_items = {k: v for k, v in uiA.items()
               if k.startswith(('topbar.', 'bar.', 'overlay.', 'lobby.playButton')) or k in
               ('lobby.badge.popular',)}
shell_items['lobby.tile.placeholder'] = scA['lobby.tile.placeholder']
shell_at = write_atlas('shell', shell_items, SHELL)
# STEP 47: a SECOND shell atlas, so `shell` is not repacked (ui.py says why).
kit_at = write_atlas('kit', kitA, SHELL)
# STEP 51: kit 2's frames in a THIRD atlas, so `kit` keeps every frame where it was.
kit2_at = write_atlas('kit2', kit2A, SHELL)
# STEP 54: kit 3's new pieces in a FOURTH atlas, so `kit` and `kit2` are not repacked.
kit3_at = write_atlas('kit3', kit3A, SHELL)

files = {}
files['lobby.bg']    = save_pair(scA['lobby.bg'],   SHELL, 'lobby-bg', jpg=True)
files['topbar.bg']   = save_pair(scA['topbar.bg'],  SHELL, 'topbar-bg')
files['bar.bg']      = save_pair(scA['bar.bg'],     SHELL, 'bottombar-bg')
files['game.bg']     = save_pair(scA['game.bg'],    GAME,  'game-bg', jpg=True)
files['game.frame']  = save_pair(scA['game.frame'], GAME,  'frame')
# STEP 69 (L5): the slot's full-screen splash, a JPG like game.bg (opaque, photographic).
files['game.splash'] = save_pair(scA['game.splash'], GAME, 'splash', jpg=True)
files['jackpot.strip'] = save_pair(scA['jackpot.strip'], GAME, 'jackpot-strip')
files['lobby.hero.synth-run'] = save_pair(scA['lobby.hero.synth-run'], GAME, 'hero')
# STEP 47: the kit's four large plates, loose (ui.py says why).
for id, name in UI.KIT_FILES.items():
    files[id] = save_pair(kitL[id], SHELL, name[:-len('.png')])

# ---------------------------------------------------------------- licences
# The OFL has to travel WITH the fonts, and client/public/assets/v1/fonts/ is
# where redistribution to a browser actually happens — the .woff2 files are
# subsets of Poppins and the .fnt + PNG pairs are rasterisations of it, which
# the licence's own definition of a "Modified Version" covers ("by changing
# formats"). Clause 2 asks each copy to carry the copyright notice AND the
# licence; the manifest's `licence: "SIL Open Font License 1.1"` string names
# it but is not it.
#
# Copied by pack.py rather than by fonts.py, which is the script that actually
# writes that directory, for one practical reason: fonts.py needs fontTools and
# is run only when the character set changes, while pack.py runs on every
# regeneration. The licence must not depend on remembering to run the rarer
# script. Recorded in README.md so nobody deletes the file as stray.
font_out = SHELL_DIR / 'fonts'
font_out.mkdir(parents=True, exist_ok=True)
shutil.copyfile(FONTS_SRC / 'OFL.txt', font_out / 'OFL.txt')
print('licence      ', str((font_out / 'OFL.txt').relative_to(REPO)))
# STEP 48: RFS Display (Orbitron, subset and renamed) ships beside Poppins, so
# ITS licence — with Orbitron's own copyright line and Reserved Font Name —
# travels with it too, for clause 2's reason above.
shutil.copyfile(FONTS_SRC / 'OFL-Orbitron.txt', font_out / 'OFL-RFS-Display.txt')
print('licence      ', str((font_out / 'OFL-RFS-Display.txt').relative_to(REPO)))

print('symbols atlas', sym_at)
print('blur atlas   ', blur_at)
print('thumb atlas  ', thumb_at)
print('  new ids:', ', '.join(i.replace('symbol.', 'symbol.thumb.') + f' ({SYMBOL_ID[i]})' for i in SYMBOL_ID))
print('shell atlas  ', shell_at)
print('kit atlas    ', kit_at)
print('kit2 atlas   ', kit2_at)
print('kit3 atlas   ', kit3_at)
for k, v in files.items(): print(' ', k, v)

PREVIEW.mkdir(exist_ok=True)
if overridden:
    print('\n>> Update licence + source in the manifest for:', ', '.join(overridden))
    print('   An asset with an empty licence field is a launch blocker.')

json.dump({'symbols': sorted(syms), 'shellItems': sorted(shell_items),
           'files': {k: v[0] for k, v in files.items()},
           'sizes': {k: list(v[1]) for k, v in files.items()}},
          open(PREVIEW / 'packinfo.json', 'w'), indent=1)
