import sys, math
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from kit import *

S = 360           # @2x canvas
CX = CY = S / 2

ROYAL = {
    "9":  ((28, 96, 178),  (10, 42, 92)),
    "10": ((32, 150, 92),  (10, 62, 44)),
    "Q":  ((128, 62, 196), (52, 20, 96)),
    "K":  ((198, 44, 74),  (94, 12, 32)),
    "A":  ((232, 158, 34), (128, 70, 6)),
}
PIC = {
    "PIC1": ((255, 205, 90),  (150, 88, 8),  "crown"),
    "PIC2": ((238, 74, 92),   (120, 16, 34), "flame"),
    "PIC3": ((58, 200, 140),  (12, 86, 66),  "gem"),
    "PIC4": ((78, 156, 246),  (18, 54, 140), "star"),
}

def poly_mask(size, pts, soften=2.0):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    if soften:
        m = m.filter(ImageFilter.GaussianBlur(soften))
        m = m.point(lambda v: 255 if v > 128 else 0)
    return m

def shield_pts(cx, cy, w, h, notch=0.22):
    hw, hh = w / 2, h / 2
    n = hw * notch
    return [(cx - hw + n, cy - hh), (cx + hw - n, cy - hh), (cx + hw, cy - hh + n),
            (cx + hw, cy + hh - n * 1.6), (cx, cy + hh), (cx - hw, cy + hh - n * 1.6),
            (cx - hw, cy - hh + n)]

def diamond_pts(cx, cy, w, h):
    return [(cx, cy - h/2), (cx + w/2, cy), (cx, cy + h/2), (cx - w/2, cy)]

def icon_pts(kind, cx, cy, s):
    if kind == "crown":
        return [(cx-s*1.02, cy+s*0.62), (cx+s*1.02, cy+s*0.62), (cx+s*0.92, cy+s*0.22),
                (cx+s*1.10, cy-s*0.86), (cx+s*0.52, cy-s*0.20), (cx, cy-s*1.02),
                (cx-s*0.52, cy-s*0.20), (cx-s*1.10, cy-s*0.86), (cx-s*0.92, cy+s*0.22)]
    if kind == "flame":
        Cx, Cy, r = cx, cy + s*0.26, s*0.72
        p = []
        a0, a1 = 292, 608
        for i in range(49):
            a = math.radians(a0 + (a1-a0)*i/48)
            p.append((Cx + r*math.cos(a), Cy + r*math.sin(a)*1.06))
        p.append((cx - s*0.10, cy - s*1.16))
        p.append((cx + s*0.14, cy - s*1.10))
        return p
    if kind == "gem":
        return [(cx-s*0.52, cy-s*0.86), (cx+s*0.52, cy-s*0.86), (cx+s*0.95, cy-s*0.18),
                (cx, cy+s*1.02), (cx-s*0.95, cy-s*0.18)]
    if kind == "star":
        p = []
        for i in range(10):
            a = -math.pi/2 + i*math.pi/5
            r = s if i % 2 == 0 else s*0.44
            p.append((cx + r*math.cos(a), cy + r*math.sin(a)))
        return p
    return []

def base_layers(size, mask, top, bot, ring_w=9):
    W, H = size
    img = Image.new("RGBA", size, (0,0,0,0))
    over(img, shadow(mask, blur=12, offset=(0, 10), color=(0,0,0,180)))
    body = lin(size, [(0.0, tuple(min(255,int(c*1.30)) for c in top)+(255,)),
                      (0.38, top+(255,)), (1.0, bot+(255,))])
    img.paste(body, (0,0), mask)
    over(img, depth(size, mask, W*0.5, H*0.44, W*0.60, H*0.60, edge=165))
    over(img, specular(size, mask, W*0.5, H*0.235, W*0.30, H*0.135, alpha=135, blur=13))
    over(img, specular(size, mask, W*0.5, H*0.80, W*0.24, H*0.075, alpha=52, blur=16))
    over(img, bevel_ring(size, mask, ring_w))
    i3 = mask.filter(ImageFilter.MinFilter(2*(ring_w//2)+1+4))
    i4 = i3.filter(ImageFilter.MinFilter(5))
    hair = ImageChops.subtract(i3, i4)
    hl = Image.new("RGBA", size, (0,0,0,0))
    hl.paste(Image.new("RGBA", size, (255,255,255,90)), (0,0), hair)
    over(img, hl)
    return img

def label(img, name):
    fnt = f(FONT_UI, 30)
    lab = grad_text((S, S), (CX, S-30), name, fnt,
                    [(0.0, (255,255,255,235)), (1.0, (210,200,235,235))], stroke=5,
                    stroke_fill=(8,4,18,235))
    over(img, lab)

def royal(ch):
    top, bot = ROYAL[ch]
    size = (S, S)
    m = poly_mask(size, diamond_pts(CX, CY-8, 300, 320), soften=3)
    m = m.filter(ImageFilter.GaussianBlur(4)).point(lambda v: 255 if v > 120 else 0)
    img = base_layers(size, m, top, bot, ring_w=10)
    fs = 168 if len(ch) == 1 else 128
    t = grad_text(size, (CX, CY-16), ch, f(FONT_SERIF, fs),
                  [(0.28, P['gold_l']+(255,)), (0.5, P['gold']+(255,)),
                   (0.72, (196,138,20,255)), (1.0, P['gold_l']+(255,))],
                  stroke=7, stroke_fill=(24,10,6,255))
    over(img, t)
    sparkle(img, [(int(CX+96), int(CY-104), 13), (int(CX-104), int(CY+62), 9)])
    label(img, ch)
    return img

def pic(name):
    top, bot, ic = PIC[name]
    size = (S, S)
    m = poly_mask(size, shield_pts(CX, CY-6, 296, 310), soften=3)
    img = base_layers(size, m, top, bot, ring_w=11)
    # inner jewel disc
    dm = ell_mask(size, 70)
    disc = Image.new("RGBA", size, (0,0,0,0))
    dg = radial(size, (CX, CY-14), 148, 148,
                [(0.0, (0,0,0,60)), (0.6, (0,0,0,120)), (1.0, (0,0,0,190))])
    disc.paste(dg, (0,0), dm)
    over(img, disc)
    over(img, specular(size, dm, CX, CY-64, 86, 34, alpha=72, blur=13))
    over(img, bevel_ring(size, dm, 8))
    # icon
    im_ = poly_mask(size, icon_pts(ic, CX, CY-6, 72), soften=1.5)
    ig = lin(size, [(0.10, (255,252,232,255)), (0.34, P['gold_l']+(255,)),
                    (0.56, P['gold']+(255,)), (0.80, (168,108,10,255)), (1.0, P['gold']+(255,))])
    il = Image.new("RGBA", size, (0,0,0,0)); il.paste(ig, (0,0), im_)
    over(img, glow(size, im_, P['gold'], blur=20, alpha=120, grow=2))
    over(img, shadow(im_, blur=6, offset=(0,6), color=(0,0,0,165)))
    over(img, il)
    over(img, specular(size, im_, CX, CY-46, 52, 24, alpha=145, blur=8))
    sparkle(img, [(int(CX+96), int(CY-104), 12), (int(CX-98), int(CY+74), 8)])
    label(img, name)
    return img

def wild():
    size = (S, S)
    m = poly_mask(size, [(28, 96), (332, 96), (332, 250), (180, 306), (28, 250)], soften=3)
    img = base_layers(size, m, P['purple_l'], P['purple_d'], ring_w=11)
    band = poly_mask(size, [(46, 132), (314, 132), (314, 226), (180, 268), (46, 226)], soften=2)
    bl = Image.new("RGBA", size, (0,0,0,0))
    bl.paste(lin(size, [(0.0, P['gold_l']+(255,)), (0.42, P['gold']+(255,)),
                        (0.78, (168,106,10,255)), (1.0, P['gold']+(255,))]), (0,0), band)
    over(img, glow(size, band, P['gold'], blur=22, alpha=120, grow=3))
    over(img, bl)
    over(img, gloss_overlay(size, band, 0.40, 110))
    t = grad_text(size, (180, 182), "WILD", f(FONT_UI, 62),
                  [(0.0, (58,22,96,255)), (1.0, (28,10,54,255))], stroke=0)
    over(img, t)
    over(img, grad_text(size, (180, 336), "WILD", f(FONT_UI, 30),
                        [(0.0, (255,255,255,235)), (1.0, (214,200,240,235))],
                        stroke=5, stroke_fill=(8,4,18,235)))
    return img

def all_symbols():
    out = {}
    for k in ROYAL: out[k] = royal(k)
    for k in PIC:   out[k] = pic(k)
    out["WILD"] = wild()
    return out

if __name__ == "__main__":
    syms = all_symbols()
    order = ["PIC1","PIC2","PIC3","PIC4","WILD","A","K","Q","10","9"]
    sheet = Image.new("RGBA", (5*S, 2*S), (24,14,44,255))
    for i,k in enumerate(order):
        sheet.paste(syms[k], ((i%5)*S, (i//5)*S), syms[k])
    PREVIEW.mkdir(exist_ok=True)
    sheet.resize((5*180, 2*180), Image.LANCZOS).save(PREVIEW / 'symbols.png')
    print("ok")
