"""The ten Dragon Run symbols, drawn.

Output: 360x360 @2x PNGs named by MANIFEST ID, for tools/assetgen/replace/.
pack.py picks them up, derives the @1x and the motion-blur variants, and repacks
both atlases. No code changes, no hand-edited atlas JSON — which is exactly the
mechanism pack.py's header describes.

Register: cast gold, jewelled faces, Chinese characters. Ranks are tablets,
pictures are round or shaped, WILD is an octagon so it is never mistaken for a
rank at speed.
"""
import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from sym import (S, N, F, PAD, POPPINS, CJK, GOLD_HI, GOLD, GOLD_MID, GOLD_LO, INK,
                 blank, mask, band, vgrad, rgrad, bevel, specular, fit,
                 cast_text, flat_text, jewel)
# PIC1, PIC2 and WILD are dragons and live in their own module: they need the
# curve tooling in draw2.py and the shared head in head.py, and keeping them
# here would have made this file twice as long for no gain.
import dragons3 as D

C = N / 2
OUT = str(__import__("pathlib").Path(__file__).resolve().parent.parent / "replace")


def ins(pts, i):
    """Move polygon points toward the centroid by i. Close enough to an offset
    for these shapes, and exact is not worth a straight-skeleton."""
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    out = []
    for x, y in pts:
        dx, dy = cx - x, cy - y
        d = math.hypot(dx, dy) or 1
        k = min(i / d, 0.92)
        out.append((x + dx * k, y + dy * k))
    return out


def P(fx, fy):
    return (N * fx, N * fy)


# ============================================================ ranks
def tablet_shape(d, i):
    d.rounded_rectangle([PAD + i, PAD + 10 * S + i, N - PAD - i, N - PAD - 10 * S - i],
                        radius=max(2, 34 * S - i), fill=255)


def rank(letter, cjk, face_a, face_b):
    img, m = jewel(tablet_shape, face_a, face_b, rim=13)
    for sx in (PAD + 30 * S, N - PAD - 30 * S):
        for sy in (PAD + 40 * S, N - PAD - 40 * S):
            def stud(d, i, sx=sx, sy=sy):
                r = 9 * S - i
                d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=255)
            img.paste(vgrad(GOLD_HI, GOLD_MID), (0, 0), mask(stud, 0))
            bevel(img, stud, 3 * S, 110, 1)
    cast_text(img, letter, fit(letter, POPPINS, int(N * 0.44)), C, C - 14 * S)
    flat_text(img, cjk, fit(cjk, CJK, int(N * 0.145)), C, N * 0.805, GOLD_HI + (240,))
    return img


RANKS = {
    "symbol.9":  ("9",  "玖", (18, 118, 140), (4, 38, 58)),    # cyan
    "symbol.10": ("10", "拾", (34, 124, 64),  (8, 44, 26)),    # jade
    "symbol.q":  ("Q",  "后", (104, 42, 148), (36, 12, 62)),   # violet
    "symbol.k":  ("K",  "王", (148, 30, 52),  (58, 10, 24)),   # crimson
    "symbol.a":  ("A",  "尊", (38, 64, 158),  (12, 20, 66)),   # royal blue
}


# ============================================================ PIC1 — dragon
def coin():
    R = (N - 2 * PAD) / 2

    def disc(d, i):
        d.ellipse([C - R + i, C - R + i, C + R - i, C + R - i], fill=255)

    m = mask(disc, 0)
    img = blank()
    img.paste(rgrad((255, 230, 158), (146, 92, 18)), (0, 0), m)
    bevel(img, disc, 11 * S, 125)
    img.paste(Image.new("RGBA", (N, N), GOLD_HI + (210,)), (0, 0), band(disc, 20 * S, 27 * S))
    img.paste(Image.new("RGBA", (N, N), GOLD_LO + (150,)), (0, 0), band(disc, 27 * S, 31 * S))

    h = 42 * S

    def hole(d, i):
        d.rounded_rectangle([C - h + i, C - h + i, C + h - i, C + h - i],
                            radius=max(1, 7 * S - i), fill=255)

    img.paste(Image.new("RGBA", (N, N), GOLD_LO + (210,)), (0, 0), band(hole, -5 * S, 0))
    img.paste((0, 0, 0, 0), (0, 0), mask(hole, 0))

    # 招財進寶 read top, bottom, right, left — the order a real cash coin uses
    f = fit("財", CJK, int(N * 0.165))
    for ch, (dx, dy) in zip("招財進寶", [(0, -1), (0, 1), (1, 0), (-1, 0)]):
        flat_text(img, ch, f, C + dx * N * 0.245, C + dy * N * 0.245, (96, 58, 10, 255))
    specular(img, m)
    return img


# ============================================================ PIC4 — lantern
def lantern():
    def caps(d, i):
        d.rounded_rectangle([N * .295 + i, N * .120 + i, N * .705 - i, N * .215 - i],
                            radius=max(1, 10 * S - i), fill=255)
        d.rounded_rectangle([N * .295 + i, N * .735 + i, N * .705 - i, N * .830 - i],
                            radius=max(1, 10 * S - i), fill=255)

    def bodyshape(d, i):
        d.ellipse([N * .130 + i, N * .170 + i, N * .870 - i, N * .785 - i], fill=255)

    img = blank()

    # tassel first, so the bottom cap overlaps it
    td = ImageDraw.Draw(img)
    for dx in (-13 * S, 0, 13 * S):
        td.line([(C + dx * .35, N * .79), (C + dx, N * .950)], fill=GOLD + (255,), width=7 * S)
    img.paste(vgrad(GOLD_HI, GOLD_MID), (0, 0),
              mask(lambda d, i: d.ellipse([C - 15 * S, N * .955 - 10 * S,
                                           C + 15 * S, N * .955 + 10 * S], fill=255), 0))

    bm = mask(bodyshape, 0)
    img.paste(rgrad((214, 42, 54), (104, 10, 24), cy=0.32), (0, 0), bm)

    # ribs — narrow ellipses clipped to the body, so they curve with it
    rib = Image.new("L", (N, N), 0)
    rd = ImageDraw.Draw(rib)
    for k in (-1.8, -0.9, 0.9, 1.8):
        w = 3 * S
        rd.ellipse([C + k * N * .105 - w, N * .175, C + k * N * .105 + w, N * .780], fill=70)
    img.paste(Image.new("RGBA", (N, N), (46, 4, 12, 255)), (0, 0),
              Image.fromarray((np.array(rib, "int16") * np.array(bm, "int16") // 255).astype("uint8"), "L"))
    img.paste(Image.new("RGBA", (N, N), GOLD + (235,)), (0, 0), band(bodyshape, 0, 6 * S))
    bevel(img, bodyshape, 10 * S, 105)

    cm = mask(caps, 0)
    img.paste(vgrad(GOLD_HI, GOLD_LO), (0, 0), cm)
    bevel(img, caps, 6 * S, 120)

    cast_text(img, "福", fit("福", CJK, int(N * 0.33)), C, N * .475, outline=4)
    specular(img, bm)
    return img


# ============================================================ WILD
if __name__ == "__main__":
    import os, time
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(OUT + "/../preview", exist_ok=True)
    jobs = [(k, (lambda v=v: rank(*v))) for k, v in RANKS.items()]
    jobs += [("symbol.pic1", D.pic1), ("symbol.pic2", D.pic2),
             ("symbol.pic3", coin), ("symbol.pic4", lantern), ("symbol.wild", D.wild)]

    order = ["symbol.9", "symbol.10", "symbol.q", "symbol.k", "symbol.a",
             "symbol.pic1", "symbol.pic2", "symbol.pic3", "symbol.pic4", "symbol.wild"]
    made = {}
    t0 = time.time()
    for name, fn in jobs:
        im = fn().resize((F, F), Image.LANCZOS)
        im.save(f"{OUT}/{name}.png")
        made[name] = im
    print(f"{len(made)} symbols in {time.time() - t0:.1f}s")

    # contact sheet on the game's own ground, 5 across, at reel scale
    cell, pad = F + 24, 18
    sheet = Image.new("RGBA", (5 * cell + pad, 2 * cell + pad + 40), (28, 16, 48, 255))
    sd = ImageDraw.Draw(sheet)
    for i, k in enumerate(order):
        x, y = (i % 5) * cell + pad, (i // 5) * cell + pad
        sd.rounded_rectangle([x - 6, y - 6, x + F + 6, y + F + 6], radius=14,
                             fill=(44, 24, 72, 255))
        sheet.paste(made[k], (x, y), made[k])
    sheet.convert("RGB").save(f"{OUT}/../preview/symbols_sheet.png")

    # and at the size they are actually played, on one reel
    small = Image.new("RGBA", (10 * 100 + 10, 110), (28, 16, 48, 255))
    for i, k in enumerate(order):
        s = made[k].resize((90, 90), Image.LANCZOS)
        small.paste(s, (i * 100 + 10, 10), s)
    small.convert("RGB").save(f"{OUT}/../preview/symbols_small.png")
    print("sheets written")
