"""PIC1, PIC2 and WILD as three different dragons.

PIC1  one head in profile, chasing the flaming pearl, on a gold-rimmed disc.
PIC2  a whole serpentine dragon in jade, winding head-to-tail, no plate — so
      its silhouette alone separates it from PIC1 at reel speed.
WILD  twin dragons facing each other across the word, on the magenta octagon.

All three share head.head(), which is why they are recognisably the same
animal; they differ in composition, colour and silhouette, which is why they
are not the same symbol three times.
"""
import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from sym import (S, N, F, PAD, POPPINS, CJK, GOLD_HI, GOLD, GOLD_MID, GOLD_LO, INK,
                 blank, mask, band, vgrad, rgrad, bevel, specular, fit,
                 cast_text, flat_text, jewel)
from draw2 import path, bez, taper, spindle, stroke, blob
import head as H

C = N / 2
JADE = ((196, 252, 214), (26, 120, 80))


def P(fx, fy):
    return (N * fx, N * fy)


def outline(img, shape, w, colour=(14, 5, 24)):
    img.paste(Image.new("RGBA", (N, N), colour + (255,)), (0, 0), band(shape, -w, 0))
    return img


def place(dst, src, cx, cy, scale, flip=False):
    """Drop a rendered part onto the canvas at a given centre and scale.
    Cropping to the alpha bbox first means `scale` means what it says."""
    im = src.crop(src.getbbox())
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    w = int(im.width * scale)
    h = max(1, int(im.height * w / im.width))
    im = im.resize((w, h), Image.LANCZOS)
    dst.alpha_composite(im, (int(cx - w / 2), int(cy - h / 2)))
    return dst


def pearl(img, cx, cy, r, core=(214, 252, 255), edge=(40, 150, 206)):
    """A flaming pearl: a halo, a glass bead, a bright catchlight."""
    def ball(d, i):
        d.ellipse([cx - r + i, cy - r + i, cx + r - i, cy + r - i], fill=255)

    halo = mask(ball, -int(r * .55)).filter(ImageFilter.GaussianBlur(int(r * .45)))
    img.paste(Image.new("RGBA", (N, N), edge + (255,)), (0, 0),
              Image.fromarray((np.array(halo, "int16") * 165 // 255).astype("uint8"), "L"))
    img.paste(rgrad(core, edge, cy=0.30), (0, 0), mask(ball, 0))
    outline(img, ball, max(2, int(r * .10)))
    d = ImageDraw.Draw(img)
    blob(d, cx - r * .30, cy - r * .34, r * .26, r * .20, fill=(255, 255, 255, 225))
    return img


# ================================================================= PIC1
def pic1():
    img = blank()

    def disc(d, i):
        r = (N - 2 * PAD) / 2 - i
        d.ellipse([C - r, C - r, C + r, C + r], fill=255)

    dm = mask(disc, 0)
    img.paste(rgrad((96, 36, 122), (24, 8, 40), cy=0.30), (0, 0), dm)
    img.paste(vgrad(GOLD_HI, GOLD_LO), (0, 0), band(disc, 0, 12 * S))
    img.paste(Image.new("RGBA", (N, N), GOLD_HI + (190,)), (0, 0), band(disc, 12 * S, 16 * S))
    bevel(img, disc, 10 * S, 118)

    pearl(img, N * .188, N * .712, N * .070)
    place(img, H.head(), N * .545, N * .455, 0.74)

    # clip anything that ran past the rim
    img.putalpha(Image.fromarray(np.minimum(np.array(img.getchannel("A")),
                                            np.array(dm)), "L"))
    specular(img, dm)
    return img


# ================================================================= PIC2
BODY = bez(P(.330, .265), P(.940, .430), P(.070, .625), P(.730, .885))


def body_shape(d, i):
    stroke(d, BODY, taper(.140 * N, .030 * N, 48, 1.20), i, n=48)
    # tail fin
    stroke(d, bez(P(.730, .885), P(.825, .930), P(.862, .805)),
           spindle(.078 * N, 16, ends=(.028 * N, 0)), i, n=16)


def _on_body(t):
    """Point and outward normal at parameter t along the body."""
    p0, p1 = BODY(max(0, t - .01)), BODY(min(1, t + .01))
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    m = math.hypot(dx, dy) or 1
    return BODY(t), (-dy / m, dx / m)


def limbs(d, i):
    """Two short legs with three claws each — what makes it a dragon and not
    a snake. Anchored ON the body curve, so changing the curve cannot leave a
    leg hanging in space (which is exactly what hard-coded hips did)."""
    for t, side, length in ((.380, -1, .180), (.725, 1, .155)):
        (bx, by), (nx, ny) = _on_body(t)
        nx, ny = nx * side, ny * side
        hx, hy = bx + nx * .035 * N, by + ny * .035 * N
        kx, ky = bx + nx * .105 * N - ny * .055 * N, by + ny * .105 * N + nx * .055 * N
        fx_, fy = bx + nx * length * N, by + ny * length * N + .030 * N
        stroke(d, bez((hx, hy), (kx, ky), (fx_, fy)),
               taper(.060 * N, .032 * N, 18, 1.0), i, n=18)
        base = math.atan2(fy - ky, fx_ - kx)
        for a in (-0.75, -0.1, 0.6):
            ex, ey = fx_ + math.cos(base + a) * .070 * N, fy + math.sin(base + a) * .070 * N
            stroke(d, bez((fx_, fy), ((fx_ + ex) / 2, (fy + ey) / 2), (ex, ey)),
                   taper(.024 * N, .005 * N, 10, 1.1), i, n=10)


def pic2():
    img = blank()
    pearl(img, N * .108, N * .145, N * .070, (255, 246, 206), (206, 140, 26))

    # dorsal spines first, so they sit behind the body edge
    def spines(d, i):
        pts = path(BODY, 26)
        for k in range(3, 23):
            x, y = pts[k]
            nx, ny = pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]
            m = math.hypot(nx, ny) or 1
            px, py = -ny / m, nx / m
            w = (.030 - .0011 * k) * N
            d.polygon([(x + px * w * .9 - nx / m * w, y + py * w * .9 - ny / m * w),
                       (x + px * w * .9 + nx / m * w, y + py * w * .9 + ny / m * w),
                       (x + px * w * 2.6, y + py * w * 2.6)], fill=255)

    outline(img, spines, 5 * S)
    img.paste(vgrad((255, 234, 160), (190, 108, 20)), (0, 0), mask(spines, 0))

    outline(img, limbs, 6 * S)
    img.paste(vgrad(*JADE), (0, 0), mask(limbs, 0))
    bevel(img, limbs, 5 * S, 100)

    outline(img, body_shape, 7 * S)
    bm = mask(body_shape, 0)
    img.paste(vgrad(*JADE), (0, 0), bm)
    bevel(img, body_shape, 9 * S, 115)

    # belly segments along the inside of the coil
    seg = Image.new("L", (N, N), 0)
    sd = ImageDraw.Draw(seg)
    pts = path(BODY, 40)
    for k in range(4, 38):
        x, y = pts[k]
        r = (.034 - .0006 * k) * N
        sd.arc([x - r, y - r, x + r, y + r], start=0, end=360, fill=60, width=int(2.5 * S))
    img.paste(Image.new("RGBA", (N, N), (6, 52, 36, 255)), (0, 0),
              Image.fromarray((np.array(seg, "int16") * np.array(mask(body_shape, 7 * S), "int16")
                               // 255).astype("uint8"), "L"))

    place(img, H.head(gold_a=JADE[0], gold_b=JADE[1],
                      mane_a=(255, 226, 150), mane_b=(206, 112, 22)),
          N * .300, N * .250, 0.52)
    return img


# ================================================================= WILD
def wild():
    a, b = PAD, N - PAD
    cut = (b - a) * 0.29
    pts = [(a + cut, a), (b - cut, a), (b, a + cut), (b, b - cut),
           (b - cut, b), (a + cut, b), (a, b - cut), (a, a + cut)]

    def shape(d, i):
        from draw2 import ribbon  # noqa: F401  (kept local; polygon inset below)
        cx = sum(p[0] for p in pts) / 8
        cy = sum(p[1] for p in pts) / 8
        out = []
        for x, y in pts:
            dx, dy = cx - x, cy - y
            m = math.hypot(dx, dy) or 1
            k = min(i / m, .92)
            out.append((x + dx * k, y + dy * k))
        d.polygon(out, fill=255)

    img, m = jewel(shape, (190, 30, 126), (58, 8, 54), rim=14)

    ray = Image.new("L", (N, N), 0)
    rd = ImageDraw.Draw(ray)
    for k in range(16):
        t = k * (2 * math.pi / 16)
        rd.polygon([(C, C),
                    (C + math.cos(t - .05) * N, C + math.sin(t - .05) * N),
                    (C + math.cos(t + .05) * N, C + math.sin(t + .05) * N)], fill=34)
    img.paste(Image.new("RGBA", (N, N), (255, 190, 238, 255)), (0, 0),
              Image.fromarray((np.array(ray.filter(ImageFilter.GaussianBlur(4 * S)), "int16")
                               * np.array(mask(shape, 14 * S), "int16") // 255).astype("uint8"), "L"))

    # twin dragons, facing each other across the word
    hd = H.head()
    place(img, hd, N * .232, N * .322, 0.325, flip=True)
    place(img, hd, N * .768, N * .322, 0.325)
    pearl(img, C, N * .300, N * .076)

    # the word on a dark bar, so it stays readable over two dragons
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([N * .125, N * .645, N * .875, N * .822],
                        radius=int(24 * S), fill=(38, 6, 34, 225))
    cast_text(img, "WILD", fit("WILD", POPPINS, int(N * 0.555)), C, N * .740, outline=5)
    flat_text(img, "百搭", fit("百搭", CJK, int(N * 0.145)), C, N * .900, GOLD_HI + (240,))
    # clip LAST: the bar and the word are drawn after the dragons, so clipping
    # before them let the bar hang off the octagon's cut corners
    img.putalpha(Image.fromarray(np.minimum(np.array(img.getchannel("A")),
                                            np.array(m)), "L"))
    specular(img, m)
    return img


if __name__ == "__main__":
    import time
    t = time.time()
    out = {"symbol.pic1": pic1(), "symbol.pic2": pic2(), "symbol.wild": wild()}
    print(f"{time.time() - t:.1f}s")
    sheet = Image.new("RGBA", (3 * 384 + 16, 520), (28, 16, 48, 255))
    for i, (k, im) in enumerate(out.items()):
        s = im.resize((F, F), Image.LANCZOS)
        s.save(f"/tmp/claude-0/d_{k}.png")
        sheet.paste(s, (i * 384 + 16, 16), s)
        t2 = s.resize((96, 96), Image.LANCZOS)
        sheet.paste(t2, (i * 384 + 148, 400), t2)
    sheet.convert("RGB").save("/tmp/claude-0/d_three.png")
    print("ok")
