"""A Chinese dragon head in profile, roaring, facing left.

Why profile and not front-facing: the first attempt was front-facing and read
as a frog. A face seen head-on is carried by modelling and shading, which is
what this toolkit is worst at. A profile is carried by SILHOUETTE — long snout,
swept horn, open jaw, trailing mane — which is exactly what tapered strokes do
well. The whole head is built so it can be rendered once and then scaled and
placed into any of the three dragon symbols.
"""
import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from sym import (S, N, F, GOLD_HI, GOLD, GOLD_MID, GOLD_LO, INK,
                 blank, mask, band, vgrad, rgrad, bevel, specular)
from draw2 import path, bez, taper, spindle, stroke, blob

C = N / 2


def P(fx, fy):
    return (N * fx, N * fy)


def outline(img, shape, w, colour=(14, 5, 24), alpha=255):
    img.paste(Image.new("RGBA", (N, N), colour + (alpha,)), (0, 0), band(shape, -w, 0))
    return img


# ----------------------------------------------------------------- the parts
MANE = [((.690, .370), (.860, .300), (.962, .168), .058),
        ((.706, .438), (.898, .410), (.996, .300), .054),
        ((.722, .508), (.930, .516), (.998, .432), .050),
        ((.712, .572), (.908, .620), (.972, .560), .046),
        ((.692, .628), (.852, .710), (.906, .668), .042),
        ((.648, .300), (.800, .182), (.900, .070), .050),
        ((.596, .300), (.700, .160), (.790, .062), .040),
        ((.668, .668), (.780, .782), (.722, .856), .036)]


def mane(d, i):
    for a, b, c, w in MANE:
        stroke(d, bez(P(*a), P(*b), P(*c)),
               spindle(w * N, 28, ends=(w * N * .60, 0)), i, n=28)


def jaw_lower(d, i):
    stroke(d, bez(P(.620, .600), P(.400, .700), P(.225, .758)),
           taper(.125 * N, .058 * N, 26, 1.0), i, n=26)
    blob(d, N * .232, N * .752, N * .040, N * .036, i)


def gold(d, i):
    """Skull, snout, horn, brow, whiskers, neck — one connected mass."""
    stroke(d, bez(P(.660, .545), P(.800, .720), P(.858, .960)),
           taper(.150 * N, .120 * N, 22, 1.0), i, n=22)
    blob(d, N * .640, N * .420, N * .178, N * .152, i)        # skull
    blob(d, N * .605, N * .525, N * .160, N * .108, i)        # cheek / hinge

    # upper jaw: long, slightly drooping, blunt at the nose
    stroke(d, bez(P(.625, .515), P(.390, .508), P(.170, .548)),
           taper(.190 * N, .082 * N, 30, 1.1), i, n=30)
    blob(d, N * .172, N * .548, N * .052, N * .046, i)        # nose
    blob(d, N * .152, N * .512, N * .034, N * .028, i)        # upturned tip

    # brow ridge, with a spike at the back
    stroke(d, bez(P(.452, .398), P(.560, .352), P(.660, .368)),
           taper(.058 * N, .026 * N, 18, 1.1), i, n=18)

    # horn, swept back and up, with a fork
    stroke(d, bez(P(.700, .330), P(.838, .252), P(.935, .112)),
           taper(.062 * N, .014 * N, 26, 1.2), i, n=26)
    stroke(d, bez(P(.792, .248), P(.868, .238), P(.942, .252)),
           taper(.030 * N, .008 * N, 14, 1.2), i, n=14)

    # two whiskers off the nose, curling forward
    stroke(d, bez(P(.228, .498), P(.100, .412), P(.038, .252), P(.168, .158)),
           taper(.028 * N, .006 * N, 40, 1.1), i, n=40)
    stroke(d, bez(P(.242, .576), P(.108, .636), P(.048, .780), P(.168, .862)),
           taper(.024 * N, .005 * N, 40, 1.1), i, n=40)

    # beard tuft under the jaw
    stroke(d, bez(P(.530, .748), P(.600, .830), P(.534, .892)),
           spindle(.036 * N, 20, ends=(.028 * N, 0)), i, n=20)

    # spine scales along the top of the skull
    for t, w in ((.560, .040), (.628, .044), (.700, .038)):
        d.polygon([(N * (t - w), N * .300), (N * (t + w), N * .300),
                   (N * t, N * (.300 - .072 + i / N))], fill=255)


def eye_mask(angle=-22):
    """An almond eye. PIL cannot rotate an ellipse, so draw it flat in its own
    layer and rotate the layer."""
    m = Image.new("L", (N, N), 0)
    ImageDraw.Draw(m).ellipse([N * .486, N * .398, N * .578, N * .452], fill=255)
    return m.rotate(angle, center=(N * .532, N * .425), resample=Image.BICUBIC)


def head(gold_a=(255, 250, 224), gold_b=(214, 150, 40),
         mane_a=(255, 198, 98), mane_b=(178, 26, 32)):
    img = blank()

    # mane behind everything
    outline(img, mane, 6 * S)
    img.paste(vgrad(mane_a, mane_b), (0, 0), mask(mane, 0))
    img.paste(Image.new("RGBA", (N, N), (255, 214, 140, 150)), (0, 0), band(mane, 0, 4 * S))
    bevel(img, mane, 6 * S, 95)

    # the dark of the open mouth, laid down first; the jaws then cover all but
    # the wedge between them
    d = ImageDraw.Draw(img)
    d.polygon([P(.645, .560), P(.165, .545), P(.205, .742), P(.640, .650)],
              fill=(58, 10, 26, 255))
    d.polygon([P(.600, .585), P(.230, .575), P(.258, .706), P(.596, .636)],
              fill=(146, 34, 50, 255))

    for shape, ga, gb in ((jaw_lower, gold_a, gold_b), (gold, gold_a, gold_b)):
        outline(img, shape, 6 * S)
        img.paste(vgrad(ga, gb), (0, 0), mask(shape, 0))
        bevel(img, shape, 8 * S, 120)

    # scales: short arcs clipped to the gold, so the cheek is not a flat field
    sc = Image.new("L", (N, N), 0)
    sd = ImageDraw.Draw(sc)
    for row, (y, step, r) in enumerate(((.470, .052, .030), (.540, .054, .032),
                                        (.612, .056, .034), (.684, .058, .036))):
        for k in range(7):
            x = .596 + (k - 3) * step + (row % 2) * step / 2
            sd.arc([N * (x - r), N * (y - r), N * (x + r), N * (y + r)],
                   start=200, end=340, fill=70, width=int(3 * S))
    sc = Image.fromarray((np.array(sc, "int16") * np.array(mask(gold, 10 * S), "int16")
                          // 255).astype("uint8"), "L")
    img.paste(Image.new("RGBA", (N, N), (120, 62, 8, 255)), (0, 0), sc)

    # fangs: down from the upper jaw, up from the lower
    d = ImageDraw.Draw(img)
    for x, w, y0, y1 in ((.250, .020, .588, .660), (.330, .024, .584, .668),
                         (.430, .022, .580, .648)):
        d.polygon([P(x - w, y0), P(x + w, y0), P(x, y1)], fill=(255, 250, 236, 255))
    for x, w, y0, y1 in ((.290, .019, .700, .636), (.390, .021, .686, .622)):
        d.polygon([P(x - w, y0), P(x + w, y0), P(x, y1)], fill=(255, 250, 236, 255))

    # nostril
    blob(d, N * .206, N * .512, N * .022, N * .015, fill=(48, 18, 10, 255))

    # eye: glow, amber iris, vertical slit, catchlight
    em = eye_mask()
    g = em.filter(ImageFilter.GaussianBlur(10 * S))
    img.paste(Image.new("RGBA", (N, N), (255, 196, 90, 255)), (0, 0),
              Image.fromarray((np.array(g, "int16") * 150 // 255).astype("uint8"), "L"))
    ring = Image.fromarray(np.clip(np.array(em.filter(ImageFilter.MaxFilter(9)), "int16")
                                   - np.array(em, "int16"), 0, 255).astype("uint8"), "L")
    img.paste(Image.new("RGBA", (N, N), (16, 5, 22, 255)), (0, 0), ring)
    img.paste(rgrad((255, 226, 128), (206, 92, 10), cy=0.38), (0, 0), em)
    d = ImageDraw.Draw(img)
    blob(d, N * .532, N * .425, N * .011, N * .024, fill=(20, 5, 12, 255))
    blob(d, N * .521, N * .412, N * .009, N * .008, fill=(255, 255, 248, 240))
    return img


if __name__ == "__main__":
    import time
    t = time.time()
    im = head()
    print(f"{time.time() - t:.1f}s")
    s = im.resize((F, F), Image.LANCZOS)
    sheet = Image.new("RGBA", (580, 400), (28, 16, 48, 255))
    sheet.paste(s, (10, 20), s)
    for i, px in enumerate((140, 100)):
        t2 = im.resize((px, px), Image.LANCZOS)
        sheet.paste(t2, (410, 60 + i * 170), t2)
    sheet.convert("RGB").save("/tmp/claude-0/d_check.png")
    print("ok")
