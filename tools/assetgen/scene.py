import sys, math, random
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from kit import *
Z = 2
def M(v): return int(round(v*Z))

def rays(size, cx, cy, n=22, length=1.5, col=(255,197,66), alpha=26, spin=0.0):
    w, h = size
    lay = Image.new("RGBA", size, (0,0,0,0))
    d = ImageDraw.Draw(lay)
    R = max(w, h)*length
    for i in range(n):
        a0 = spin + i*(2*math.pi/n)
        a1 = a0 + (2*math.pi/n)*0.42
        d.polygon([(cx, cy),
                   (cx+R*math.cos(a0), cy+R*math.sin(a0)),
                   (cx+R*math.cos(a1), cy+R*math.sin(a1))], fill=col+(alpha,))
    return lay.filter(ImageFilter.GaussianBlur(M(3)))

def stars(size, n=90, seed=7):
    rnd = random.Random(seed)
    lay = Image.new("RGBA", size, (0,0,0,0)); d = ImageDraw.Draw(lay)
    for _ in range(n):
        x = rnd.uniform(0, size[0]); y = rnd.uniform(0, size[1]*0.8)
        r = rnd.uniform(M(0.6), M(2.2)); a = rnd.randint(30, 130)
        d.ellipse([x-r, y-r, x+r, y+r], fill=(255, 244, 214, a))
    return lay.filter(ImageFilter.GaussianBlur(M(0.6)))

def backdrop(w, h, focus, warm):
    size = (M(w), M(h))
    img = Image.new("RGBA", size, (0,0,0,255))
    img.paste(lin(size, [(0.0, (36, 14, 74, 255)), (0.45, (24, 10, 52, 255)),
                         (1.0, (10, 5, 26, 255))]), (0, 0))
    over(img, radial(size, (size[0]*focus[0], size[1]*focus[1]), size[0]*0.62, size[1]*0.70,
                     [(0.0, warm + (150,)), (0.42, warm + (54,)), (1.0, warm + (0,))]))
    over(img, rays(size, size[0]*focus[0], size[1]*focus[1], 24, 1.6, P['gold'], 20))
    over(img, stars(size))
    over(img, radial(size, (size[0]*0.5, size[1]*0.5), size[0]*0.60, size[1]*0.60,
                     [(0.0, (0,0,0,0)), (0.62, (0,0,0,40)), (1.0, (0,0,0,205))]))
    return img

def ornate_frame(w, h, r=20, band=10):
    size = (M(w), M(h))
    outer = rr_mask(size, M(r))
    inner = rr_mask(size, M(max(4, r-band)), M(band))
    ring  = ImageChops.subtract(outer, inner)
    img = Image.new("RGBA", size, (0,0,0,0))
    over(img, glow(size, ring, P['gold'], blur=M(14), alpha=95, grow=2))
    img.paste(lin(size, [(0.0, (255,246,214,255)), (0.16, P['gold_l']+(255,)),
                         (0.44, P['gold']+(255,)), (0.72, (150,92,8,255)),
                         (0.90, P['gold']+(255,)), (1.0, (110,64,4,255))]), (0,0), ring)
    over(img, bevel_ring(size, outer, M(5)))
    hair = ImageChops.subtract(rr_mask(size, M(max(4,r-band)), M(band)),
                               rr_mask(size, M(max(3,r-band-2)), M(band+3)))
    hl = Image.new("RGBA", size, (0,0,0,0))
    hl.paste(Image.new("RGBA", size, (60,32,4,220)), (0,0), hair)
    over(img, hl)
    # corner ornaments
    d_ = ImageDraw.Draw(img)
    for (ox, oy) in [(M(band+6), M(band+6)), (size[0]-M(band+6), M(band+6)),
                     (M(band+6), size[1]-M(band+6)), (size[0]-M(band+6), size[1]-M(band+6))]:
        s = M(9)
        dm = Image.new("L", size, 0)
        ImageDraw.Draw(dm).polygon([(ox, oy-s), (ox+s, oy), (ox, oy+s), (ox-s, oy)], fill=255)
        over(img, glow(size, dm, P['gold'], blur=M(7), alpha=120, grow=1))
        cl = Image.new("RGBA", size, (0,0,0,0))
        cl.paste(lin(size, [(0.0, (255,250,228,255)), (1.0, (170,108,10,255))]), (0,0), dm)
        over(img, cl)
    return img

def build():
    A = {}
    A['game.bg']  = backdrop(1180, 800, (0.5, 0.40), (120, 40, 190))
    A['lobby.bg'] = backdrop(1180, 800, (0.5, 0.10), (170, 32, 150))
    # 988 x 626 since step 38 (was 936 x 574): the real frame has a 36px border
    # and sits at (96, 96), with the 916 x 554 grid area unchanged inside it
    # (client/src/core/layout.ts). This placeholder is used only when
    # replace/game.frame.png is absent — but its SIZE is what pack.py checks a
    # replacement against, so it must equal the real art's @1x size.
    A['game.frame'] = ornate_frame(988, 626)

    for key, w, h, top, bot in [('topbar.bg', 1180, 66, (44,18,86), (18,8,40)),
                                ('bar.bg',    1180, 78, (40,16,80), (14,6,32))]:
        size = (M(w), M(h))
        im = Image.new("RGBA", size, (0,0,0,0))
        im.paste(lin(size, [(0.0, top+(255,)), (0.55, bot+(255,)), (1.0, (10,5,24,255))]), (0,0))
        over(im, specular(size, Image.new("L", size, 255), size[0]*0.5, M(2), size[0]*0.6, M(9),
                          alpha=48, blur=M(4)))
        ln = Image.new("RGBA", size, (0,0,0,0))
        y = size[1]-M(2) if key == 'topbar.bg' else 0
        ImageDraw.Draw(ln).rectangle([0, y, size[0], y+M(2)], fill=P['gold']+(170,))
        over(im, ln)
        over(im, glow(size, ln.split()[3], P['gold'], blur=M(5), alpha=90, grow=0))
        A[key] = im

    size = (M(936), M(44))
    js = Image.new("RGBA", size, (0,0,0,0))
    m = rr_mask(size, M(12))
    js.paste(lin(size, [(0.0, (14,7,30,255)), (1.0, (38,16,74,255))]), (0,0), m)
    over(js, bevel_ring(size, m, M(3)))
    d = ImageDraw.Draw(js)
    for i in range(1, 4):
        x = size[0]*i/4
        d.rectangle([x-M(1), M(6), x+M(1), size[1]-M(6)], fill=(255,197,66,90))
    A['jackpot.strip'] = js

    # lobby hero + tile placeholders
    def art_slot(w, h, title, sub):
        size = (M(w), M(h))
        m = rr_mask(size, M(22))
        img = Image.new("RGBA", size, (0,0,0,0))
        img.paste(lin(size, [(0.0, (86,30,150,255)), (0.55, (46,16,92,255)), (1.0, (18,8,40,255))]), (0,0), m)
        over(img, radial(size, (size[0]*0.5, size[1]*0.34), size[0]*0.7, size[1]*0.5,
                         [(0.0, (255,120,220,90)), (1.0, (255,120,220,0))]))
        over(img, rays(size, size[0]*0.5, size[1]*0.30, 18, 1.4, P['gold'], 22))
        # emblem
        em = Image.new("L", size, 0)
        cx, cy, s = size[0]*0.5, size[1]*0.36, min(size)*0.20
        pts = []
        for i in range(10):
            a = -math.pi/2 + i*math.pi/5
            r = s if i % 2 == 0 else s*0.46
            pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
        ImageDraw.Draw(em).polygon(pts, fill=255)
        over(img, glow(size, em, P['gold'], blur=M(12), alpha=120, grow=2))
        el = Image.new("RGBA", size, (0,0,0,0))
        el.paste(lin(size, [(0.2, P['gold_l']+(255,)), (0.6, P['gold']+(255,)), (1.0, (150,92,8,255))]), (0,0), em)
        over(img, el)
        # bottom scrim + text
        sc = Image.new("RGBA", size, (0,0,0,0))
        gh = int(size[1]*0.34)
        sc.paste(lin((size[0], gh), [(0.0, (10,5,24,0)), (1.0, (10,5,24,238))]), (0, size[1]-gh))
        over(img, Image.composite(sc, Image.new("RGBA", size, (0,0,0,0)), m))
        over(img, grad_text(size, (size[0]*0.5, size[1]-M(52)), title, f(FONT_UI, M(26)),
                            [(0.0, (255,255,255,255)), (1.0, (224,208,255,255))], stroke=M(3),
                            stroke_fill=(10,5,24,240)))
        over(img, grad_text(size, (size[0]*0.5, size[1]-M(26)), sub, f(FONT_UIM, M(13)),
                            [(0.0, P['gold']+(255,)), (1.0, (190,132,26,255))]))
        over(img, bevel_ring(size, m, M(4)))
        return img

    A['lobby.hero.synth-run'] = art_slot(380, 560, "SYNTH RUN", "PLACEHOLDER KEY ART")
    # 348 x 270 (@2x 696 x 540), not the original 290 x 195. Step 03 measured
    # the lobby band and found mock.py's numbers did not close: a 32px left
    # margin against 108 on the right, gaps of 28 / 20 / 25, and 145px of dead
    # height. At 348 x 270 with a single 20px gap the band closes exactly in
    # both axes — see the arithmetic in client/src/core/layout.ts. art_slot
    # takes LOGICAL pixels and M() doubles them, so this emits 696 x 540.
    A['lobby.tile.placeholder'] = art_slot(348, 270, "GAME TITLE", "PLACEHOLDER TILE")
    # STEP 69 (the owner's L5): a slot's full-screen SPLASH, shown behind the bar on
    # the slot's cover. The PLACEHOLDER, used only when replace/game.splash.jpg is
    # absent: a dark gradient, no text. Its SIZE (1180 x 800 @1x, 2360 x 1600 @2x)
    # is what pack.py checks the owner's file against. Made LAST, so nothing drawn
    # above it changes.
    size = (M(1180), M(800))
    A['game.splash'] = lin(size, [(0.0, (22,10,44,255)), (0.6, (10,5,24,255)), (1.0, (4,2,10,255))])
    return A

if __name__ == "__main__":
    A = build()
    for k, v in A.items(): print(k, v.size)
    sheet = Image.new("RGBA", (1180, 1360), (18,10,34,255))
    sheet.paste(A['game.bg'].resize((1180, 800), Image.LANCZOS), (0, 0))
    fr = A['game.frame'].resize((988, 626), Image.LANCZOS); sheet.paste(fr, (96, 96), fr)
    for i, k in enumerate(['topbar.bg', 'bar.bg']):
        im = A[k].resize((1180, A[k].size[1]//Z), Image.LANCZOS); sheet.paste(im, (0, 810 + i*90), im)
    js = A['jackpot.strip'].resize((936, 44), Image.LANCZOS); sheet.paste(js, (122, 990), js)
    h = A['lobby.hero.synth-run'].resize((380, 590), Image.LANCZOS); sheet.paste(h, (30, 1050), h)
    t = A['lobby.tile.placeholder'].resize((348, 270), Image.LANCZOS); sheet.paste(t, (440, 1050), t)
    # Narrowed from 450 and moved right: the tile grew to 348 and would overlap.
    lb = A['lobby.bg'].resize((372, 252), Image.LANCZOS); sheet.paste(lb, (808, 1050))
    PREVIEW.mkdir(exist_ok=True)
    sheet.save(PREVIEW / 'scene.png'); print('sheet ok')
