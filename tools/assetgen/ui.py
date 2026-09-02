import sys, math
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from kit import *

Z = 2  # author at @2x

def M(v): return int(round(v * Z))

def glyph_mask(size, kind, cx, cy, s):
    m = Image.new("L", size, 0); d = ImageDraw.Draw(m)
    if kind == "home":
        d.polygon([(cx, cy-s), (cx+s, cy-s*0.05), (cx+s*0.68, cy-s*0.05),
                   (cx+s*0.68, cy+s*0.86), (cx-s*0.68, cy+s*0.86),
                   (cx-s*0.68, cy-s*0.05), (cx-s, cy-s*0.05)], fill=255)
        d.rounded_rectangle([cx-s*0.24, cy+s*0.24, cx+s*0.24, cy+s*0.86], int(s*0.08), fill=0)
    elif kind == "person":
        d.ellipse([cx-s*0.42, cy-s*0.92, cx+s*0.42, cy-s*0.08], fill=255)
        d.pieslice([cx-s*0.86, cy+s*0.02, cx+s*0.86, cy+s*1.56], 180, 360, fill=255)
    elif kind == "bag":
        d.rounded_rectangle([cx-s*0.88, cy-s*0.26, cx+s*0.88, cy+s*0.92], int(s*0.18), fill=255)
        d.arc([cx-s*0.46, cy-s*1.02, cx+s*0.46, cy+s*0.10], 190, 350, fill=255, width=max(2,int(s*0.17)))
        d.rectangle([cx-s*0.62, cy-s*0.06, cx+s*0.62, cy+s*0.12], fill=0)
    elif kind == "menu":
        for k in (-1, 0, 1):
            d.rounded_rectangle([cx-s*0.82, cy+k*s*0.46-s*0.11, cx+s*0.82, cy+k*s*0.46+s*0.11],
                                int(s*0.11), fill=255)
    elif kind == "info":
        d.ellipse([cx-s*0.16, cy-s*0.86, cx+s*0.16, cy-s*0.54], fill=255)
        d.rounded_rectangle([cx-s*0.17, cy-s*0.34, cx+s*0.17, cy+s*0.86], int(s*0.14), fill=255)
    elif kind == "minus":
        d.rounded_rectangle([cx-s*0.80, cy-s*0.13, cx+s*0.80, cy+s*0.13], int(s*0.13), fill=255)
    elif kind == "plus":
        d.rounded_rectangle([cx-s*0.80, cy-s*0.13, cx+s*0.80, cy+s*0.13], int(s*0.13), fill=255)
        d.rounded_rectangle([cx-s*0.13, cy-s*0.80, cx+s*0.13, cy+s*0.80], int(s*0.13), fill=255)
    elif kind == "bolt":
        d.polygon([(cx+s*0.28, cy-s*1.0), (cx-s*0.62, cy+s*0.14), (cx-s*0.04, cy+s*0.14),
                   (cx-s*0.30, cy+s*1.0), (cx+s*0.62, cy-s*0.20), (cx+s*0.02, cy-s*0.20)], fill=255)
    elif kind == "dollar":
        f0 = f(FONT_UI, int(s*1.9))
        d.text((cx, cy), "$", font=f0, fill=255, anchor="mm")
    elif kind == "star":
        p = []
        for i in range(10):
            a = -math.pi/2 + i*math.pi/5
            r = s if i % 2 == 0 else s*0.44
            p.append((cx + r*math.cos(a), cy + r*math.sin(a)))
        d.polygon(p, fill=255)
    return m

def gold_fill(size, m, bright=False):
    stops = [(0.05, (255,252,236,255)), (0.30, P['gold_l']+(255,)), (0.55, P['gold']+(255,)),
             (0.82, (170,110,10,255)), (1.0, P['gold']+(255,))]
    if bright: stops = [(0.0, (255,255,255,255)), (1.0, (236,226,255,255))]
    g = lin(size, stops)
    out = Image.new("RGBA", size, (0,0,0,0)); out.paste(g, (0,0), m); return out

def glassy(size, r, top, bot, ring=True, ring_w=None, spec=True):
    W, H = size
    m = rr_mask(size, r)
    img = Image.new("RGBA", size, (0,0,0,0))
    over(img, shadow(m, blur=int(6*Z), offset=(0, int(3*Z)), color=(0,0,0,150)))
    img.paste(lin(size, [(0.0, tuple(min(255,int(c*1.28)) for c in top)+(255,)),
                         (0.42, top+(255,)), (1.0, bot+(255,))]), (0,0), m)
    over(img, depth(size, m, W*0.5, H*0.45, W*0.62, H*0.70, edge=120))
    if spec: over(img, specular(size, m, W*0.5, H*0.24, W*0.40, H*0.16, alpha=120, blur=int(4*Z)))
    if ring:  over(img, bevel_ring(size, m, ring_w or int(3*Z)))
    return img

def inset_box(size, r, deep=(16,8,34), lite=(44,20,84), ring_w=None):
    W, H = size
    m = rr_mask(size, r)
    img = Image.new("RGBA", size, (0,0,0,0))
    img.paste(lin(size, [(0.0, deep+(255,)), (1.0, lite+(255,))]), (0,0), m)
    inner = m.filter(ImageFilter.MinFilter(2*(int(2*Z))+1))
    topsh = ImageChops.subtract(m, inner).filter(ImageFilter.GaussianBlur(2*Z))
    sh = Image.new("RGBA", size, (0,0,0,0))
    sh.paste(Image.new("RGBA", size, (0,0,0,170)), (0,0), topsh)
    over(img, sh)
    over(img, bevel_ring(size, m, ring_w or int(2.5*Z)))
    return img

def btn(w, h, r, top, bot, glyph=None, gsize=0.34, label=None, lsize=20,
        lcol=(46,18,86,255), ring_w=None, glyph_bright=False):
    size = (M(w), M(h))
    img = glassy(size, M(r), top, bot, ring_w=ring_w)
    if glyph:
        gm = glyph_mask(size, glyph, size[0]/2, size[1]/2, min(size)*gsize)
        over(img, shadow(gm, blur=int(2*Z), offset=(0, int(1.5*Z)), color=(0,0,0,140)))
        over(img, gold_fill(size, gm, glyph_bright))
    if label:
        over(img, grad_text(size, (size[0]/2, size[1]/2 - M(1)), label, f(FONT_UI, M(lsize)),
                            [(0.0, lcol), (1.0, tuple(max(0,c-26) for c in lcol[:3])+(255,))],
                            stroke=0))
    return img

def build():
    A = {}
    G = (P['purple'], P['purple_d'])
    A['topbar.home']    = btn(44,44,12, *G, glyph="home",  gsize=0.30)
    A['topbar.menu']    = btn(44,44,12, *G, glyph="menu",  gsize=0.26)
    A['bar.info']       = btn(44,46,12, *G, glyph="info",  gsize=0.30)
    A['bar.betMinus']   = btn(44,46,12, *G, glyph="minus", gsize=0.26)
    A['bar.betPlus']    = btn(44,46,12, *G, glyph="plus",  gsize=0.26)

    # profile ring + avatar
    sz = (M(68), M(68)); rm = ell_mask(sz)
    ring = Image.new("RGBA", sz, (0,0,0,0))
    cols = [(0.0, P['pink']+(255,)), (0.35, P['magenta']+(255,)),
            (0.68, P['cyan']+(255,)), (1.0, P['gold']+(255,))]
    rband = ImageChops.subtract(rm, ell_mask(sz, M(5)))
    gl = glow(sz, rband, P['magenta'], blur=M(6), alpha=120)
    over(ring, clip_out(gl, ell_mask(sz, M(7))))
    ring.paste(lin(sz, cols), (0,0), rband)
    over(ring, specular(sz, rband, sz[0]*0.5, sz[1]*0.16, sz[0]*0.30, sz[1]*0.10, alpha=150, blur=M(2)))
    A['topbar.profile.ring'] = ring
    av = (M(56), M(56)); am = ell_mask(av)
    a = Image.new("RGBA", av, (0,0,0,0))
    a.paste(lin(av, [(0.0, (74,36,124,255)), (1.0, (28,12,58,255))]), (0,0), am)
    over(a, specular(av, am, av[0]/2, av[1]*0.26, av[0]*0.34, av[1]*0.16, alpha=90, blur=M(3)))
    pm = glyph_mask(av, "person", av[0]/2, av[1]*0.46, min(av)*0.30)
    over(a, gold_fill(av, pm, True))
    A['topbar.avatar.default'] = a

    # coin
    cs = (M(34), M(34)); cm = ell_mask(cs)
    c = Image.new("RGBA", cs, (0,0,0,0))
    over(c, shadow(cm, blur=M(3), offset=(0, M(2)), color=(0,0,0,150)))
    c.paste(lin(cs, [(0.0, (255,246,206,255)), (0.45, P['gold']+(255,)), (1.0, (162,100,8,255))]), (0,0), cm)
    over(c, bevel_ring(cs, cm, M(3)))
    over(c, specular(cs, cm, cs[0]*0.5, cs[1]*0.28, cs[0]*0.30, cs[1]*0.16, alpha=150, blur=M(2)))
    dm = glyph_mask(cs, "dollar", cs[0]/2, cs[1]/2 - M(1), min(cs)*0.30)
    dl = Image.new("RGBA", cs, (0,0,0,0)); dl.paste(Image.new("RGBA", cs, (128,74,4,255)), (0,0), dm)
    over(c, dl)
    A['topbar.coin'] = c

    A['topbar.balancePill'] = inset_box((M(250), M(52)), M(26))
    A['bar.betValue']       = inset_box((M(140), M(46)), M(12))
    A['bar.winBox']         = inset_box((M(320), M(50)), M(14))

    st = btn(200,52,26, P['gold'], (198,124,10), ring_w=M(3))
    sm = glyph_mask(st.size, "bag", M(34), st.size[1]/2, M(11))
    bl = Image.new("RGBA", st.size, (0,0,0,0))
    bl.paste(Image.new("RGBA", st.size, (78,40,2,255)), (0,0), sm)
    over(st, bl)
    A['topbar.store'] = st
    A['topbar.store.icon'] = (lambda: (lambda i: i)(gold_fill((M(24),M(24)),
        glyph_mask((M(24),M(24)), "bag", M(12), M(12), M(8)))))()

    lb = btn(44,44,22, P['cyan'], (14,86,148), ring_w=M(3))
    A['topbar.levelBadge'] = lb
    A['topbar.levelTrack'] = inset_box((M(200), M(14)), M(7), (12,6,26), (34,16,64), ring_w=M(2))
    lf = (M(200), M(14)); lm = rr_mask(lf, M(7))
    l = Image.new("RGBA", lf, (0,0,0,0))
    l.paste(hgrad(lf, [(0.0, P['green']+(255,)), (1.0, P['cyan']+(255,))]), (0,0), lm)
    over(l, specular(lf, lm, lf[0]*0.5, lf[1]*0.28, lf[0]*0.5, lf[1]*0.22, alpha=120, blur=M(2)))
    A['topbar.levelFill'] = l

    A['bar.turbo.off'] = btn(64,50,14, (58,26,104), (26,11,54), glyph="bolt", gsize=0.30)
    A['bar.turbo.on']  = btn(64,50,14, P['amber'], (176,86,4), glyph="bolt", gsize=0.30, glyph_bright=True)

    A['bar.spin.idle'] = btn(180,56,28, P['green'], P['green_d'], label="SPIN", lsize=24, lcol=(10,58,26,255))
    A['bar.spin.stop'] = btn(180,56,28, P['red'],   P['red_d'],   label="STOP", lsize=24, lcol=(64,8,10,255))
    A['bar.spin.auto'] = btn(180,56,28, P['amber'], (168,84,4),   label="AUTO", lsize=24, lcol=(74,34,2,255))
    hf = (M(180), M(56)); hm = rr_mask(hf, M(28))
    h = Image.new("RGBA", hf, (0,0,0,0))
    h.paste(Image.new("RGBA", hf, (255,255,255,132)), (0,0), hm)
    A['bar.spin.holdFill'] = h

    A['lobby.playButton']  = btn(140,48,24, P['green'], P['green_d'], label="PLAY", lsize=21, lcol=(10,58,26,255))
    A['lobby.badge.popular'] = btn(176,36,18, P['pink'], P['magenta'], label="MOST POPULAR", lsize=12,
                                   lcol=(255,255,255,255))

    wf = (M(178), M(180)); wm = rr_mask(wf, M(14))
    w = Image.new("RGBA", wf, (0,0,0,0))
    ringm = ImageChops.subtract(wm, rr_mask(wf, M(10), M(6)))
    gl = glow(wf, ringm, P['gold'], blur=M(9), alpha=200, grow=2)
    over(w, clip_out(gl, rr_mask(wf, M(8), M(11))))
    w.paste(lin(wf, [(0.0, P['gold_l']+(255,)), (0.5, P['gold']+(255,)), (1.0, P['gold_l']+(255,))]),
            (0,0), ringm)
    A['overlay.winFrame'] = w
    return A

if __name__ == "__main__":
    A = build()
    keys = sorted(A)
    cell = 260
    cols = 6; rows = (len(keys)+cols-1)//cols
    sheet = Image.new("RGBA", (cols*cell, rows*cell), (22,12,42,255))
    d = ImageDraw.Draw(sheet); fnt = f(FONT_UIM, 14)
    for i,k in enumerate(keys):
        im = A[k]; x = (i%cols)*cell; y = (i//cols)*cell
        sc = min(1.0, (cell-56)/max(im.size))
        t = im.resize((max(1,int(im.size[0]*sc)), max(1,int(im.size[1]*sc))), Image.LANCZOS)
        sheet.paste(t, (x+(cell-t.size[0])//2, y+(cell-40-t.size[1])//2+8), t)
        d.text((x+cell//2, y+cell-22), k, font=fnt, fill=(226,216,246), anchor="mm")
    PREVIEW.mkdir(exist_ok=True)
    sheet.save(PREVIEW / 'ui.png'); print("assets:", len(keys))
