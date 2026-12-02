"""Drawing kit for Royal Fortune Slots placeholder assets.

Every path below is derived from this file's own location, so the generator
runs from anywhere: `python3 tools/assetgen/pack.py` from the repo root, or
`python3 pack.py` from inside tools/assetgen. Nothing is hardcoded to a
machine.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
from pathlib import Path
import math

HERE      = Path(__file__).resolve().parent          # <repo>/tools/assetgen
REPO      = HERE.parent.parent                       # <repo>
SHELL_DIR = REPO / 'client' / 'public' / 'assets' / 'v1'
GAME_DIR  = REPO / 'games' / 'synth-run' / 'assets' / 'v1'
MATH_DIR  = REPO / 'games' / 'synth-run' / 'math'
DOCS_REF  = REPO / 'docs' / 'reference'
PREVIEW   = HERE / 'preview'                         # scratch contact sheets, gitignored

# The three faces the whole pack is drawn with. VENDORED into the repo rather
# than resolved from a system font directory, and that is not a macOS
# concession — it is the difference between a reproducible generator and one
# that only looks reproducible.
#
# requirements.txt pins Pillow and NumPy to the byte so that regenerating
# produces identical output. Until now the actual PIXELS came from three files
# at /usr/share/fonts/truetype/, at whatever version the host distro's font
# packages happened to carry. Every pin green, different rasters, different
# atlas packing, a different .fnt — and nothing anywhere would have said so.
# A guarantee the generator could not honour is worse than an obvious failure.
#
# Their provenance and SHA-256 are in fonts-src/README.md and in the assetgen
# README. Those hashes are the pin; without them this is an unpinned vendored
# dependency instead of an unpinned system one.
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

FONTS_SRC  = HERE / 'fonts-src'
FONT_UI    = FONTS_SRC / 'Poppins-Bold.ttf'
FONT_UIM   = FONTS_SRC / 'Poppins-Medium.ttf'
FONT_SERIF = FONTS_SRC / 'DejaVuSerif-Bold.ttf'
# STEP 48: Orbitron Bold, the owner's display face for the platform's titles and
# button labels. NOT drawn into any art; fonts.py subsets it to a web font that
# ships RENAMED "RFS Display" (the font declares Reserved Font Name "Orbitron",
# so a Modified Version may not carry that name — fonts-src/README.md).
FONT_DISPLAY = FONTS_SRC / 'Orbitron-Bold.ttf' 

P = dict(
    ink=(10, 6, 22), deep=(18, 9, 38), purple_d=(38, 15, 74), purple=(72, 26, 132),
    purple_l=(126, 60, 200), magenta=(211, 23, 158), pink=(255, 84, 196),
    gold_d=(122, 74, 6), gold=(255, 197, 66), gold_l=(255, 240, 186),
    cyan=(51, 201, 255), green=(61, 220, 110), green_d=(20, 110, 55),
    red=(226, 58, 58), red_d=(120, 20, 24), amber=(255, 154, 30),
    white=(255, 255, 255),
)

def f(path, size):
    """Load a vendored face, or say exactly what is wrong.

    This used to be a bare ImageFont.truetype(), which on a missing file gives
    `OSError: cannot open resource` — no filename, no hint, and the same
    message whether the file is absent, unreadable or not a font. On a machine
    without the old /usr/share/fonts path that was the entire diagnosis.

    Same principle as the tier lint (ARCHITECTURE §4): the rule is enforced by
    the filesystem either way, and the message exists so the failure explains
    itself rather than needing to be investigated.
    """
    path = Path(path)
    if not path.is_file():
        raise SystemExit(
            f"assetgen: missing font face {path.name}\n"
            f"  expected at: {path}\n"
            f"  Every face the generator draws with is committed in "
            f"tools/assetgen/fonts-src/.\n"
            f"  If it is gone, restore it from git (git checkout -- "
            f"tools/assetgen/fonts-src/) —\n"
            f"  do NOT substitute a system font: the committed assets were "
            f"drawn with these exact\n"
            f"  files, and a different cut of the same family regenerates "
            f"different pixels.\n"
            f"  Provenance and SHA-256: tools/assetgen/fonts-src/README.md"
        )
    return ImageFont.truetype(str(path), size)

def lin(size, stops, horizontal=False):
    """stops = [(pos0..1, (r,g,b,a)), ...]"""
    w, h = size
    n = w if horizontal else h
    strip = Image.new("RGBA", (n, 1))
    px = strip.load()
    stops = sorted(stops)
    for i in range(n):
        t = i / max(1, n - 1)
        for k in range(len(stops) - 1):
            a, ca = stops[k]; b, cb = stops[k + 1]
            if a <= t <= b:
                u = (t - a) / max(1e-6, b - a)
                px[i, 0] = tuple(int(ca[j] + (cb[j] - ca[j]) * u) for j in range(4))
                break
        else:
            px[i, 0] = stops[-1][1] if t > stops[-1][0] else stops[0][1]
    return strip.resize((w, h) if horizontal else (w, h)) if horizontal else \
           strip.rotate(90, expand=True).resize((w, h))

def hgrad(size, stops):
    w, h = size
    strip = Image.new("RGBA", (w, 1)); px = strip.load()
    stops = sorted(stops)
    for i in range(w):
        t = i / max(1, w - 1)
        c = stops[-1][1]
        for k in range(len(stops) - 1):
            a, ca = stops[k]; b, cb = stops[k + 1]
            if a <= t <= b:
                u = (t - a) / max(1e-6, b - a)
                c = tuple(int(ca[j] + (cb[j] - ca[j]) * u) for j in range(4)); break
        px[i, 0] = c
    return strip.resize((w, h))

def rr_mask(size, r, inset=0):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([inset, inset, size[0]-1-inset, size[1]-1-inset], r, fill=255)
    return m

def ell_mask(size, inset=0):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).ellipse([inset, inset, size[0]-1-inset, size[1]-1-inset], fill=255)
    return m

def shadow(mask, blur=8, offset=(0, 5), color=(0, 0, 0, 150), pad=0):
    w, h = mask.size
    lay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sh = Image.new("RGBA", (w, h), color)
    m = mask.filter(ImageFilter.GaussianBlur(blur))
    m = ImageChops.offset(m, offset[0], offset[1])
    lay.paste(sh, (0, 0), m)
    return lay

def gloss_overlay(size, mask, top=0.46, strength=88):
    w, h = size
    g = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gh = max(2, int(h * top))
    band = lin((w, gh), [(0.0, (255, 255, 255, strength)), (1.0, (255, 255, 255, 0))])
    g.paste(band, (0, 0), band)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(g, (0, 0), mask)
    return out

def inner_shade(size, mask, strength=90, frac=0.42):
    w, h = size
    g = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gh = max(2, int(h * frac))
    band = lin((w, gh), [(0.0, (0, 0, 0, 0)), (1.0, (0, 0, 0, strength))])
    g.paste(band, (0, h - gh), band)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(g, (0, 0), mask)
    return out

def stroke_ring(size, r, width, colors, inset=0, ellipse=False):
    """gold-ish gradient ring drawn as difference of two masks"""
    outer = ell_mask(size, inset) if ellipse else rr_mask(size, r, inset)
    inner = ell_mask(size, inset + width) if ellipse else rr_mask(size, max(1, r - width), inset + width)
    ring = ImageChops.subtract(outer, inner)
    grad = lin(size, colors)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(grad, (0, 0), ring)
    return out

def glow(size, mask, color, blur=14, alpha=170, grow=3):
    m = mask.filter(ImageFilter.MaxFilter(2 * grow + 1)) if grow else mask
    m = m.filter(ImageFilter.GaussianBlur(blur))
    lay = Image.new("RGBA", size, color + (alpha,))
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(lay, (0, 0), m)
    return out

def over(base, layer, xy=(0, 0)):
    base.alpha_composite(layer, xy); return base

def text_c(img, xy, s, font, fill, stroke=0, stroke_fill=(0, 0, 0, 200), anchor="mm"):
    d = ImageDraw.Draw(img)
    d.text(xy, s, font=font, fill=fill, anchor=anchor,
           stroke_width=stroke, stroke_fill=stroke_fill)

def grad_text(size, xy, s, font, stops, stroke=0, stroke_fill=(0,0,0,220), anchor="mm"):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).text(xy, s, font=font, fill=255, anchor=anchor,
                           stroke_width=stroke, stroke_fill=255)
    core = Image.new("L", size, 0)
    ImageDraw.Draw(core).text(xy, s, font=font, fill=255, anchor=anchor)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    if stroke:
        sk = Image.new("RGBA", size, stroke_fill)
        out.paste(sk, (0, 0), m)
    g = lin(size, stops)
    out.paste(g, (0, 0), core)
    return out

def plate(size, r, top, bot, border=None, bw=3, gloss=0.46, gstr=88, shade=True, ellipse=False):
    """The house glossy plate. Returns RGBA."""
    w, h = size
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    m = ell_mask(size) if ellipse else rr_mask(size, r)
    body = lin(size, [(0.0, top + (255,)), (1.0, bot + (255,))])
    img.paste(body, (0, 0), m)
    if shade: over(img, inner_shade(size, m))
    over(img, gloss_overlay(size, m, gloss, gstr))
    if border:
        over(img, stroke_ring(size, r, bw,
             [(0.0, border[0] + (255,)), (0.5, border[1] + (255,)), (1.0, border[0] + (255,))],
             ellipse=ellipse))
    return img

def compose(size, layers):
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    for l in layers:
        if isinstance(l, tuple): over(img, l[0], l[1])
        else: over(img, l)
    return img

def radial(size, center, rx, ry, stops):
    """radial gradient; stops [(0..1, rgba)] from centre outward"""
    import numpy as np
    w, h = size
    n = 256
    lut = np.array(hgrad((n, 1), stops), dtype=np.uint8)[0]     # n x 4
    ys = (np.arange(h, dtype=np.float32) - center[1]) / max(1e-6, ry)
    xs = (np.arange(w, dtype=np.float32) - center[0]) / max(1e-6, rx)
    t = np.sqrt(xs[None, :]**2 + ys[:, None]**2)
    idx = np.clip((t * (n - 1)).astype(np.int32), 0, n - 1)
    return Image.fromarray(lut[idx], "RGBA")

def bevel_ring(size, mask, width, light=(255,248,224), dark=(168,112,20), mid=(255,201,74)):
    """metallic ring: mask edge band shaded by a diagonal light direction"""
    k = 2*(width//2)+1
    inner = mask.filter(ImageFilter.MinFilter(k))
    ring = ImageChops.subtract(mask, inner)
    import numpy as np
    w, h = size
    xs = np.arange(w, dtype=np.float32) / w
    ys = np.arange(h, dtype=np.float32) / h
    t = 1.0 - (xs[None, :] * 0.5 + ys[:, None] * 0.5)
    hi = t > 0.55
    u = np.where(hi, (t - 0.55) / 0.45, t / 0.55)[..., None]
    a = np.array(mid, np.float32); b = np.array(light, np.float32)
    c = np.array(dark, np.float32); dmid = np.array(mid, np.float32)
    rgb = np.where(hi[..., None], a + (b - a) * u, c + (dmid - c) * u)
    arr = np.concatenate([rgb, np.full((h, w, 1), 255.0)], axis=2).astype(np.uint8)
    shade = Image.fromarray(arr, "RGBA")
    out = Image.new("RGBA", size, (0,0,0,0))
    out.paste(shade, (0,0), ring)
    return out

def specular(size, mask, cx, cy, rx, ry, alpha=125, blur=10):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).ellipse([cx-rx, cy-ry, cx+rx, cy+ry], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(blur))
    m = ImageChops.multiply(m, mask)
    g = radial(size, (cx, cy-ry*0.25), rx, ry,
               [(0.0, (255,255,255,alpha)), (0.55, (255,255,255,int(alpha*0.42))), (1.0, (255,255,255,0))])
    out = Image.new("RGBA", size, (0,0,0,0))
    out.paste(g, (0,0), m)
    return out

def depth(size, mask, cx, cy, rx, ry, edge=140):
    g = radial(size, (cx, cy), rx, ry,
               [(0.0, (0,0,0,0)), (0.55, (0,0,0,int(edge*0.18))), (1.0, (0,0,0,edge))])
    out = Image.new("RGBA", size, (0,0,0,0))
    out.paste(g, (0,0), mask)
    return out

def sparkle(img, pts, col=(255,255,255,235)):
    d = ImageDraw.Draw(img)
    for (x, y, s) in pts:
        d.polygon([(x, y-s), (x+s*0.22, y-s*0.22), (x+s, y), (x+s*0.22, y+s*0.22),
                   (x, y+s), (x-s*0.22, y+s*0.22), (x-s, y), (x-s*0.22, y-s*0.22)], fill=col)
    return img


def clip_out(layer, inner_mask):
    """erase `layer` wherever inner_mask is opaque (keeps rings hollow)"""
    a = layer.split()[3]
    a = ImageChops.multiply(a, ImageChops.invert(inner_mask))
    out = layer.copy(); out.putalpha(a); return out
