"""Dragon Run symbol renderer — jewel plates, carved bevels, gold rims.

Draws at 3x and downsamples, which is what makes the curves and bevels clean.
Every symbol is 360x360 at @2x with a transparent surround (ART-BRIEF rules 3 and 4).

Shapes are PARAMETRISED BY INSET rather than eroded with a filter: a 73px
MinFilter on a 1080px canvas is minutes of work, and drawing the smaller shape
is exact and instant.
"""
import math
import pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np

S = 3
F = 360
N = F * S
PAD = 14 * S

# Fonts are resolved, not hard-coded: the repo's own fonts-src first, then this
# folder, then a system path. The CJK file is a SUBSET of Noto Serif CJK TC
# containing only the fourteen characters this file draws — 9 KB instead of
# 27 MB, and traditional forms, which is what a Chinese-themed slot wants.
_HERE = pathlib.Path(__file__).resolve().parent
_FONTS = (_HERE.parent / "fonts-src", _HERE)


def _font(name, *fallbacks):
    for d in _FONTS:
        p = d / name
        if p.is_file():
            return str(p)
    for f in fallbacks:
        if pathlib.Path(f).is_file():
            return f
    raise FileNotFoundError(f"{name}: not in {[str(d) for d in _FONTS]} or {fallbacks}")


POPPINS = _font("Poppins-Bold.ttf",
                "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf")
CJK = _font("NotoSerifTC-DragonRun-Bold.ttf",
            "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc")

GOLD_HI = (255, 238, 176)
GOLD = (226, 176, 60)
GOLD_MID = (198, 142, 36)
GOLD_LO = (112, 72, 14)
INK = (24, 14, 38)

_HALF = {}


def blank():
    return Image.new("RGBA", (N, N), (0, 0, 0, 0))


def mask(shape, inset=0):
    """Rasterise shape(draw, inset) into an L mask."""
    m = Image.new("L", (N, N), 0)
    shape(ImageDraw.Draw(m), inset)
    return m


def band(shape, a, b):
    """The ring between two insets — rims, keylines, bevel bands."""
    return Image.fromarray(
        (np.array(mask(shape, a), dtype="int16") - np.array(mask(shape, b), dtype="int16"))
        .clip(0, 255).astype("uint8"), "L")


def vgrad(top, bottom):
    t = np.linspace(0, 1, N)[:, None]
    arr = np.zeros((N, 1, 4), dtype="uint8")
    for i in range(3):
        arr[..., i] = (top[i] + (bottom[i] - top[i]) * t).astype("uint8")
    arr[..., 3] = 255
    return Image.fromarray(arr, "RGBA").resize((N, N), Image.BILINEAR)


def rgrad(inner, outer, cx=0.5, cy=0.36, power=0.85):
    mx, my = cx * N, cy * N
    R = math.hypot(max(mx, N - mx), max(my, N - my))
    yy, xx = np.mgrid[0:N, 0:N]
    t = np.clip(np.hypot(xx - mx, yy - my) / R, 0, 1) ** power
    arr = np.zeros((N, N, 4), dtype="uint8")
    for i in range(3):
        arr[..., i] = (inner[i] + (outer[i] - inner[i]) * t).astype("uint8")
    arr[..., 3] = 255
    return Image.fromarray(arr, "RGBA")


def _half(up):
    """Diagonal falloff — light from the top-left, shadow to the bottom-right."""
    if up in _HALF:
        return _HALF[up]
    yy, xx = np.mgrid[0:N, 0:N]
    t = (xx / N + yy / N) / 2
    v = (1 - t) if up else t
    _HALF[up] = Image.fromarray((np.clip((v - 0.34) / 0.40, 0, 1) * 255).astype("uint8"), "L")
    return _HALF[up]


def bevel(img, shape, width, strength=120, blur=3):
    """Carve an edge: lit along the top-left, shadowed along the bottom-right."""
    b = band(shape, 0, width).filter(ImageFilter.GaussianBlur(blur * S))
    for up, col in ((True, (255, 255, 255)), (False, (0, 0, 0))):
        side = Image.fromarray(
            (np.array(b, dtype="int16") * np.array(_half(up), dtype="int16") // 255)
            .clip(0, 255).astype("uint8"), "L")
        img.paste(Image.new("RGBA", (N, N), col + (strength,)), (0, 0), side)
    return img


def specular(img, m):
    """A soft sheen across the top — ART-BRIEF: 'nothing is flat'."""
    sh = Image.new("L", (N, N), 0)
    ImageDraw.Draw(sh).ellipse([N * .08, -N * .36, N * .92, N * .44], fill=62)
    sh = sh.filter(ImageFilter.GaussianBlur(12 * S))
    img.paste(Image.new("RGBA", (N, N), (255, 255, 255, 255)), (0, 0),
              Image.fromarray((np.array(sh, dtype="int16") * np.array(m, dtype="int16") // 255)
                              .astype("uint8"), "L"))
    return img


def fit(txt, path, target, index=0):
    size = target
    while size > 10:
        f = ImageFont.truetype(path, size, index=index)
        x0, y0, x1, y1 = f.getbbox(txt)
        if (x1 - x0) <= target and (y1 - y0) <= target:
            return f
        size -= 4
    return ImageFont.truetype(path, 14, index=index)


def cast_text(img, txt, font, cx, cy, outline=6):
    """Text as cast metal: dark outline, gold gradient, a highlight on the top face.

    The outline uses draw.text's own stroke_width, and the top lip is the text
    minus the text shifted down.  Both of those are free; MaxFilter/MinFilter at
    this kernel size are not.
    """
    o = outline * S
    tm = Image.new("L", (N, N), 0)
    ImageDraw.Draw(tm).text((cx, cy), txt, font=font, fill=255, anchor="mm")
    if o:
        om = Image.new("L", (N, N), 0)
        ImageDraw.Draw(om).text((cx, cy), txt, font=font, fill=255, anchor="mm",
                                stroke_width=o, stroke_fill=255)
        img.paste(Image.new("RGBA", (N, N), INK + (255,)), (0, 0), om)
    img.paste(vgrad(GOLD_HI, GOLD_MID), (0, 0), tm)
    down = tm.transform((N, N), Image.AFFINE, (1, 0, 0, 0, 1, -3 * S),
                        resample=Image.NEAREST)
    lip = np.clip(np.array(tm, "int16") - np.array(down, "int16"), 0, 255).astype("uint8")
    img.paste(Image.new("RGBA", (N, N), (255, 250, 224, 175)), (0, 0),
              Image.fromarray(lip, "L"))
    return img


def flat_text(img, txt, font, cx, cy, colour):
    tm = Image.new("L", (N, N), 0)
    ImageDraw.Draw(tm).text((cx, cy), txt, font=font, fill=255, anchor="mm")
    img.paste(Image.new("RGBA", (N, N), colour), (0, 0), tm)
    return img


def jewel(shape, face_a, face_b, rim=13):
    """Gold body, inset coloured face, both carved, with a bright keyline between."""
    m = mask(shape, 0)
    img = blank()
    img.paste(vgrad(GOLD_HI, GOLD_LO), (0, 0), m)
    img.paste(rgrad(face_a, face_b), (0, 0), mask(shape, rim * S))
    bevel(img, shape, 9 * S, 118)
    img.paste(Image.new("RGBA", (N, N), GOLD_HI + (200,)), (0, 0),
              band(shape, (rim - 3) * S, rim * S))
    bevel(img, lambda d, i: shape(d, i + rim * S), 7 * S, 90)
    specular(img, m)
    return img, m
