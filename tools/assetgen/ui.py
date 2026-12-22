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

    # STEP 54: NO LABEL. SPIN / STOP / AUTO are live text on the button since kit 3
    # (the final art draws no word), so the placeholders draw none either.
    A['bar.spin.idle'] = btn(180,56,28, P['green'], P['green_d'])
    A['bar.spin.stop'] = btn(180,56,28, P['red'],   P['red_d'])
    A['bar.spin.auto'] = btn(180,56,28, P['amber'], (168,84,4))
    hf = (M(180), M(56)); hm = rr_mask(hf, M(28))
    h = Image.new("RGBA", hf, (0,0,0,0))
    h.paste(Image.new("RGBA", hf, (255,255,255,132)), (0,0), hm)
    A['bar.spin.holdFill'] = h

    # STEP 54: no label here either — PLAY and MOST POPULAR are live text (kit 3).
    A['lobby.playButton']  = btn(140,48,24, P['green'], P['green_d'])
    A['lobby.badge.popular'] = btn(176,36,18, P['pink'], P['magenta'])

    wf = (M(178), M(180)); wm = rr_mask(wf, M(14))
    w = Image.new("RGBA", wf, (0,0,0,0))
    ringm = ImageChops.subtract(wm, rr_mask(wf, M(10), M(6)))
    gl = glow(wf, ringm, P['gold'], blur=M(9), alpha=200, grow=2)
    over(w, clip_out(gl, rr_mask(wf, M(8), M(11))))
    w.paste(lin(wf, [(0.0, P['gold_l']+(255,)), (0.5, P['gold']+(255,)), (1.0, P['gold_l']+(255,))]),
            (0,0), ringm)
    A['overlay.winFrame'] = w

    # STEP 54 — the chrome buttons' STATES (kit 3), placeholders derived from the
    # normal frame so each state is the same size and told apart by brightness.
    for base, states in SHELL_STATES.items():
        for st in states:
            A[base + st] = shell_state(A[base], st)
    return A

# STEP 54 — KIT 3: the states the chrome buttons have, in the `shell` atlas beside
# their normal frame (manifest.py reads this table too). The id without a suffix
# is the normal state; every state shares its base's size.
SHELL_STATES = {
    'topbar.home':      ('.hover', '.pressed', '.disabled'),
    'topbar.menu':      ('.hover', '.pressed'),
    'topbar.store':     ('.hover', '.pressed'),
    'bar.info':         ('.hover', '.pressed', '.disabled'),
    'bar.betMinus':     ('.hover', '.pressed', '.disabled'),
    'bar.betPlus':      ('.hover', '.pressed', '.disabled'),
    'bar.spin.idle':    ('.hover', '.pressed', '.disabled'),
    'bar.turbo.off':    ('.hover',),
    'bar.turbo.on':     ('.hover',),
    'lobby.playButton': ('.hover', '.pressed'),
}

def shell_state(img, st):
    """A state placeholder: hover brighter, pressed darker, disabled grey. Alpha kept."""
    import numpy as np
    a = np.asarray(img).astype(np.float64)
    rgb = a[..., :3]
    if st == '.hover':     rgb = np.minimum(255, rgb * 1.25 + 12)
    elif st == '.pressed': rgb = rgb * 0.68
    else:                  rgb = rgb.mean(axis=2, keepdims=True).repeat(3, axis=2) * 0.75
    out = np.dstack([rgb, a[..., 3:]])
    return Image.fromarray(np.round(np.clip(out, 0, 255)).astype(np.uint8), 'RGBA')

# ---------------------------------------------------------------------------
# STEP 47 — THE PLATFORM'S POPUP AND BUTTON KIT (placeholders).
#
# The profile panel, its DELETE ACCOUNT popup, and every later popup (connection
# lost, out of coins, level up: debts 67, 84, 92) are drawn from these ids. They
# are SHELL art: the platform's, not a game's, so they live in the shell pack and
# name no game. The owner's final art replaces them through replace/ with no
# code change, so only three things here are load-bearing: the ids, the sizes
# (KIT_SIZES, which manifest.py also reads) and "each state looks different".
#
# The rules the final art follows (docs/ART-BRIEF.md): no text in the art (every
# label is live text), @2x only, every state of one button shares its geometry,
# no slot imagery. These placeholders follow them too: a state is told apart by
# colour and rim, never by a word drawn into it.
#
# ATLAS OR LOOSE. The four large plates are LOOSE files; everything else is a
# SECOND shell atlas, `kit`, beside `shell`. Why (docs/decisions.md, step 47):
# the plates would add about 1,600 px of rows to an atlas the lobby downloads at
# boot, and adding anything to `shell` repacks it, moving every existing frame.
# A separate `kit` sheet leaves `shell.png` byte-identical, and the browser
# fetches its image only when a kit element is first painted (the panel), not
# on the lobby's first load.
# ---------------------------------------------------------------------------

BUTTON_STATES = ('', '.hover', '.pressed', '.disabled')
FIELD_STATES  = ('', '.focus', '.error')
CHOICE_STATES = ('', '.hover', '.selected')   # step 51: the avatar chooser's ring
TAB_STATES    = ('', '.hover', '.selected')   # step 54: kit 3's paytable tab

# id -> (@1x w, @1x h, states, where)  where: 'kit' (the kit atlas) | 'file' (loose)
KIT_SIZES = {
    'profile.header':            (800,  72, ('',),          'file'),
    'profile.card.left':         (400, 404, ('',),          'file'),
    'profile.card.right':        (304, 404, ('',),          'file'),
    'profile.avatar.ring':       (168, 168, ('',),          'kit'),
    'profile.avatar.default':    (136, 136, ('',),          'kit'),
    'ui.field':                  (360,  56, FIELD_STATES,   'kit'),
    'ui.button.close':           ( 48,  48, BUTTON_STATES,  'kit'),
    'ui.button.wide.danger':     (320,  64, BUTTON_STATES,  'kit'),
    'ui.button.wide.primary':    (320,  64, BUTTON_STATES,  'kit'),
    'ui.button.small.danger':    (200,  64, BUTTON_STATES,  'kit'),
    'ui.button.small.secondary': (200,  64, BUTTON_STATES,  'kit'),
    'ui.button.small.primary':   (200,  64, BUTTON_STATES,  'kit'),
    'ui.icon.trash':             ( 28,  28, ('',),          'kit'),
    'modal.plate':               (560, 400, ('',),          'file'),
    'ui.icon.warning':           ( 96,  88, ('',),          'kit'),
    'ui.icon.success':           ( 96,  88, ('',),          'kit'),
    # STEP 51 — KIT 2: the platform's other popups, the credit glow and the
    # avatars. A THIRD shell atlas, `kit2`, so `kit` is not repacked (its frames
    # stay where step 48 put them); the burst is LOOSE (1760 x 1260 at @2x, seen
    # only behind the level-up popup). Why, in docs/decisions.md (step 51).
    'ui.icon.disconnected':      ( 96,  88, ('',),          'kit2'),
    'ui.icon.coins.empty':       ( 96,  88, ('',),          'kit2'),
    'ui.icon.levelup':           ( 96,  88, ('',),          'kit2'),
    'ui.levelup.burst':          (880, 630, ('',),          'file'),
    'topbar.balance.glow':       (290,  92, ('',),          'kit2'),
    'ui.avatar.choice':          ( 80,  80, CHOICE_STATES,  'kit2'),
    **{f'profile.avatar.0{n}':       (136, 136, ('',), 'kit2') for n in range(1, 9)},
    **{f'profile.avatar.0{n}.thumb': ( 64,  64, ('',), 'kit2') for n in range(1, 9)},
    **{f'topbar.avatar.0{n}':        ( 56,  56, ('',), 'kit2') for n in range(1, 9)},
    # STEP 54 — KIT 3's NEW pieces (the SETTINGS and PAYTABLE popups). A FOURTH
    # shell atlas, `kit3`, so `kit` and `kit2` are not repacked (the step 47/51
    # precedent); `ui.panel` is LOOSE like the other plates (10 px glow margin,
    # 72 px title band, like modal.plate).
    'ui.panel':                  (800, 600, ('',),          'file'),
    'ui.toggle.off':             ( 96,  44, ('',),          'kit3'),
    'ui.toggle.on':              ( 96,  44, ('',),          'kit3'),
    'ui.row':                    (480,  56, ('',),          'kit3'),
    'ui.panel.inset':            (720, 372, ('',),          'kit3'),
    'ui.tab':                    (160,  44, TAB_STATES,     'kit3'),
    'ui.button.arrow.left':      ( 48,  48, BUTTON_STATES,  'kit3'),
    'ui.button.arrow.right':     ( 48,  48, BUTTON_STATES,  'kit3'),
    # STEP 65 — the paytable's LINES diagram: one cell per reel and row, lit where
    # the line runs. Two ids, not a state (a line's cell is on or off, as the
    # toggle is): `.on` is not a state suffix, so kit_base leaves it alone.
    'ui.payline.cell':           ( 18,  12, ('',),          'kit3'),
    'ui.payline.cell.on':        ( 18,  12, ('',),          'kit3'),
    # STEP 67 — the covers' progress bar: its track and its fill, one size, so the
    # fill sits exactly in the track. Kit 3's atlas, as the owner ruled.
    'ui.loading.track':          (600,  16, ('',),          'kit3'),
    'ui.loading.fill':           (600,  16, ('',),          'kit3'),
}

def kit_base(id):
    """'ui.button.close.hover' -> 'ui.button.close': the id without its state suffix."""
    for st in BUTTON_STATES[1:] + FIELD_STATES[1:] + CHOICE_STATES[1:]:
        if id.endswith(st):
            return id[:-len(st)]
    return id

# The loose files' names in client/public/assets/v1/ (each also has an @2x twin).
KIT_FILES = {
    'profile.header':     'profile-header.webp',
    'profile.card.left':  'profile-card-left.webp',
    'profile.card.right': 'profile-card-right.webp',
    'modal.plate':        'modal-plate.webp',
    'ui.levelup.burst':   'levelup-burst.webp',   # step 51
    'ui.panel':           'ui-panel.webp',        # step 54
}

# Each family's two gradient stops. The state changes them (below).
_FAMILY = {
    'danger':    (P['red'],      P['red_d']),
    'primary':   (P['green'],    P['green_d']),
    'secondary': ((96, 84, 140), (44, 36, 78)),
    'close':     (P['purple'],   P['purple_d']),
}

def _tint(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)

def kit_button(w, h, family, state, glyph=None):
    """One button state. Same rounded rectangle for every state (shared geometry).
    normal  - the family's colours, gold rim
    hover   - brighter, a thick WHITE rim
    pressed - darker, a dark rim, the highlight gone (it looks pushed in)
    disabled- flat grey, a grey rim, no highlight"""
    size = (M(w), M(h)); r = M(min(16, h // 2))
    top, bot = _FAMILY[family]
    m = rr_mask(size, r)
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    if state == '.disabled':
        img.paste(lin(size, [(0.0, (120, 118, 128, 255)), (1.0, (78, 76, 86, 255))]), (0, 0), m)
        over(img, bevel_ring(size, m, M(2), light=(170, 168, 176), dark=(70, 68, 76), mid=(130, 128, 138)))
    elif state == '.pressed':
        img.paste(lin(size, [(0.0, _tint(bot, 0.80) + (255,)), (1.0, _tint(top, 0.62) + (255,))]), (0, 0), m)
        inner = m.filter(ImageFilter.MinFilter(2 * M(3) + 1))
        band = ImageChops.subtract(m, inner).filter(ImageFilter.GaussianBlur(M(2)))
        sh = Image.new("RGBA", size, (0, 0, 0, 0)); sh.paste(Image.new("RGBA", size, (0, 0, 0, 190)), (0, 0), band)
        over(img, sh)
        over(img, bevel_ring(size, m, M(2), light=(90, 60, 20), dark=(40, 24, 6), mid=(70, 44, 12)))
    else:
        k = 1.28 if state == '.hover' else 1.0
        img = glassy(size, r, _tint(top, k), _tint(bot, k))
        if state == '.hover':
            ringm = ImageChops.subtract(m, rr_mask(size, r, M(4)))
            wl = Image.new("RGBA", size, (0, 0, 0, 0)); wl.paste(Image.new("RGBA", size, (255, 255, 255, 255)), (0, 0), ringm)
            over(img, wl)
    if glyph == 'x':
        gm = Image.new("L", size, 0); d = ImageDraw.Draw(gm)
        cx, cy, s = size[0] / 2, size[1] / 2, size[0] * 0.20
        d.line([(cx - s, cy - s), (cx + s, cy + s)], fill=255, width=M(4))
        d.line([(cx - s, cy + s), (cx + s, cy - s)], fill=255, width=M(4))
        over(img, gold_fill(size, gm, state != '.disabled'))
    return img

def kit_field(state):
    """360 x 56. normal - violet rim; focus - a CYAN rim and glow; error - a RED rim and glow."""
    size = (M(360), M(56)); r = M(12)
    img = inset_box(size, r, deep=(14, 8, 30), lite=(36, 18, 70), ring_w=M(2))
    if state in ('.focus', '.error'):
        col = P['cyan'] if state == '.focus' else P['red']
        m = rr_mask(size, r)
        ringm = ImageChops.subtract(m, rr_mask(size, r, M(3)))
        over(img, clip_out(glow(size, ringm, col, blur=M(3), alpha=200, grow=1), rr_mask(size, r, M(3))))
        cl = Image.new("RGBA", size, (0, 0, 0, 0)); cl.paste(Image.new("RGBA", size, col + (255,)), (0, 0), ringm)
        over(img, cl)
    return img

def kit_panel(w, h, r, top, bot, band=None):
    """A plate: dark body, gold rim; `band` = the height of a lighter title band at the top."""
    size = (M(w), M(h)); m = rr_mask(size, M(r))
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    img.paste(lin(size, [(0.0, top + (255,)), (1.0, bot + (255,))]), (0, 0), m)
    if band:
        bm = Image.new("L", size, 0); ImageDraw.Draw(bm).rectangle([0, 0, size[0], M(band)], fill=255)
        bm = ImageChops.multiply(bm, m)
        img.paste(lin(size, [(0.0, P['purple_l'] + (255,)), (1.0, P['purple'] + (255,))]), (0, 0), bm)
        ImageDraw.Draw(img).rectangle([M(6), M(band) - M(2), size[0] - M(6), M(band)], fill=P['gold'] + (255,))
    over(img, bevel_ring(size, m, M(3)))
    return img

def build_kit():
    """-> (atlas items, loose files), both {id: @2x image}. Sizes come from KIT_SIZES."""
    atlases, loose = {'kit': {}, 'kit2': {}, 'kit3': {}}, {}   # step 51: `kit2`; step 54: `kit3`
    def put(id, img):
        w, h, _, where = KIT_SIZES[kit_base(id)]
        assert img.size == (M(w), M(h)), (id, img.size)
        (loose if where == 'file' else atlases[where])[id] = img

    # The header: a title band, rounded on top only (the panel body continues under it).
    hs = (M(800), M(72)); hm = rr_mask((hs[0], hs[1] + M(24)), M(20)).crop((0, 0, hs[0], hs[1]))
    header = Image.new("RGBA", hs, (0, 0, 0, 0))
    header.paste(lin(hs, [(0.0, P['purple_l'] + (255,)), (1.0, P['purple'] + (255,))]), (0, 0), hm)
    ImageDraw.Draw(header).rectangle([0, hs[1] - M(3), hs[0], hs[1]], fill=P['gold'] + (255,))
    put('profile.header', header)
    put('profile.card.left',  kit_panel(400, 404, 18, (34, 16, 66), (16, 8, 34)))
    put('profile.card.right', kit_panel(304, 404, 18, (28, 14, 56), (14, 7, 30)))
    put('modal.plate',        kit_panel(560, 400, 22, (40, 18, 78), (16, 8, 34), band=72))

    # The ring: a wide band with a TRANSPARENT centre (the avatar shows through).
    rs = (M(168), M(168)); rm = ell_mask(rs)
    band = ImageChops.subtract(rm, ell_mask(rs, M(14)))
    ring = Image.new("RGBA", rs, (0, 0, 0, 0))
    over(ring, clip_out(glow(rs, band, P['magenta'], blur=M(6), alpha=140), ell_mask(rs, M(16))))
    ring.paste(lin(rs, [(0.0, P['pink'] + (255,)), (0.35, P['magenta'] + (255,)),
                        (0.68, P['cyan'] + (255,)), (1.0, P['gold'] + (255,))]), (0, 0), band)
    put('profile.avatar.ring', ring)

    av = (M(136), M(136)); am = ell_mask(av)
    a = Image.new("RGBA", av, (0, 0, 0, 0))
    a.paste(lin(av, [(0.0, (74, 36, 124, 255)), (1.0, (28, 12, 58, 255))]), (0, 0), am)
    over(a, specular(av, am, av[0] / 2, av[1] * 0.26, av[0] * 0.34, av[1] * 0.16, alpha=90, blur=M(5)))
    over(a, gold_fill(av, glyph_mask(av, "person", av[0] / 2, av[1] * 0.46, min(av) * 0.30), True))
    put('profile.avatar.default', a)

    for st in FIELD_STATES:
        put('ui.field' + st, kit_field(st))
    for st in BUTTON_STATES:
        put('ui.button.close' + st, kit_button(48, 48, 'close', st, glyph='x'))
        for size, w in (('wide', 320), ('small', 200)):
            for fam in (('danger', 'primary') if size == 'wide' else ('danger', 'secondary', 'primary')):
                put(f'ui.button.{size}.{fam}{st}', kit_button(w, 64, fam, st))

    # The trash icon: a lid and a can, gold.
    ts = (M(28), M(28)); tm = Image.new("L", ts, 0); d = ImageDraw.Draw(tm)
    d.rounded_rectangle([M(5), M(9), M(23), M(26)], M(2), fill=255)
    d.rectangle([M(3), M(5), M(25), M(7)], fill=255)
    d.rectangle([M(11), M(2), M(17), M(5)], fill=255)
    for x in (10, 14, 18):
        d.rectangle([M(x) - 1, M(12), M(x) + 1, M(23)], fill=0)
    put('ui.icon.trash', gold_fill(ts, tm))

    # The warning icon: an amber triangle with an exclamation mark made of shapes.
    ws = (M(96), M(88)); wm = Image.new("L", ws, 0); d = ImageDraw.Draw(wm)
    d.polygon([(ws[0] / 2, M(4)), (ws[0] - M(4), ws[1] - M(4)), (M(4), ws[1] - M(4))], fill=255)
    warn = Image.new("RGBA", ws, (0, 0, 0, 0))
    warn.paste(lin(ws, [(0.0, (255, 214, 102, 255)), (1.0, P['amber'] + (255,))]), (0, 0), wm)
    d2 = ImageDraw.Draw(warn)
    d2.rounded_rectangle([ws[0] / 2 - M(5), M(28), ws[0] / 2 + M(5), M(60)], M(4), fill=(70, 30, 2, 255))
    d2.ellipse([ws[0] / 2 - M(6), M(66), ws[0] / 2 + M(6), M(78)], fill=(70, 30, 2, 255))
    put('ui.icon.warning', warn)

    # The success icon: a green disc with a check mark.
    ss = (M(96), M(88)); suc = Image.new("RGBA", ss, (0, 0, 0, 0))
    cm = Image.new("L", ss, 0); ImageDraw.Draw(cm).ellipse([M(4), 0, M(92), M(88)], fill=255)
    suc.paste(lin(ss, [(0.0, (120, 240, 160, 255)), (1.0, P['green_d'] + (255,))]), (0, 0), cm)
    ImageDraw.Draw(suc).line([(M(28), M(46)), (M(42), M(60)), (M(68), M(30))], fill=(255, 255, 255, 255), width=M(8), joint='curve')
    put('ui.icon.success', suc)

    build_kit2(put)
    build_kit3(put)

    expect = sum(len(v[2]) for v in KIT_SIZES.values())
    got = sum(len(d) for d in atlases.values()) + len(loose)
    assert got == expect, (got, expect)
    return atlases['kit'], atlases['kit2'], atlases['kit3'], loose

# STEP 51 — KIT 2's PLACEHOLDERS. What stands in when a replace/ file is missing:
# each the exact size, each piece told apart by colour or shape, no words.
AVATAR_HUES = [(51, 201, 255), (150, 90, 255), (255, 46, 196), (255, 154, 30),
               (60, 110, 255), (40, 200, 160), (255, 205, 60), (255, 70, 120)]

def kit2_avatar(px, hue):
    """A circle filling its canvas (transparent outside it), the person glyph on top."""
    size = (px, px); m = ell_mask(size)
    a = Image.new("RGBA", size, (0, 0, 0, 0))
    a.paste(lin(size, [(0.0, hue + (255,)), (1.0, tuple(c // 3 for c in hue) + (255,))]), (0, 0), m)
    over(a, gold_fill(size, glyph_mask(size, "person", px / 2, px * 0.46, px * 0.30), True))
    return a

def kit2_ring(state):
    """The chooser's ring: 160 x 160 at @2x, a band at radius 68-72 around a transparent 136 px hole."""
    size = (M(80), M(80)); c = size[0] / 2
    col = {'': P['purple_l'], '.hover': (190, 140, 255), '.selected': P['cyan']}[state]
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    band = Image.new("L", size, 0); d = ImageDraw.Draw(band)
    d.ellipse([c - 72, c - 72, c + 72, c + 72], fill=255); d.ellipse([c - 68, c - 68, c + 68, c + 68], fill=0)
    halo = band.filter(ImageFilter.GaussianBlur(4 if state != '.selected' else 6))
    hole = Image.new("L", size, 0); ImageDraw.Draw(hole).ellipse([c - 68, c - 68, c + 68, c + 68], fill=255)
    halo = ImageChops.subtract(halo, hole)
    img.paste(Image.new("RGBA", size, col + (200,)), (0, 0), halo)
    img.paste(Image.new("RGBA", size, col + (255,)), (0, 0), band)
    return img

def kit2_icon(kind):
    size = (M(96), M(88)); w, h = size
    img = Image.new("RGBA", size, (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    if kind == 'disconnected':      # two link halves, apart
        d.rounded_rectangle([40, 70, 88, 106], 18, outline=P['cyan'] + (255,), width=10)
        d.rounded_rectangle([104, 70, 152, 106], 18, outline=P['cyan'] + (255,), width=10)
    elif kind == 'coins.empty':     # an empty purse outline over a short stack
        d.ellipse([60, 40, 132, 112], outline=P['magenta'] + (255,), width=10)
        for i in range(3): d.ellipse([70, 112 + i * 10, 122, 132 + i * 10], outline=P['cyan'] + (255,), width=6)
    else:                           # 'levelup': a star badge with a double chevron
        pts = []
        for i in range(10):
            ang = -math.pi / 2 + i * math.pi / 5; r = 70 if i % 2 == 0 else 32
            pts.append((w / 2 + r * math.cos(ang), h / 2 + r * math.sin(ang)))
        d.polygon(pts, fill=P['magenta'] + (255,))
        for dy in (-12, 10): d.line([(w / 2 - 20, h / 2 + dy + 12), (w / 2, h / 2 + dy - 8), (w / 2 + 20, h / 2 + dy + 12)], fill=(255, 255, 255, 255), width=7)
    return img

def kit2_glow():
    """290 x 92: a soft capsule ring whose 250 x 52 centre (the balance pill) is transparent."""
    size = (M(290), M(92))
    ring = Image.new("L", size, 0); d = ImageDraw.Draw(ring)
    d.rounded_rectangle([28, 28, size[0] - 29, size[1] - 29], 64, fill=255)
    ring = ring.filter(ImageFilter.GaussianBlur(10))
    centre = Image.new("L", size, 0); ImageDraw.Draw(centre).rounded_rectangle([40, 40, size[0] - 41, size[1] - 41], 52, fill=255)
    ring = ImageChops.subtract(ring, centre)
    img = Image.new("RGBA", size, (0, 0, 0, 0)); img.paste(Image.new("RGBA", size, P['gold'] + (255,)), (0, 0), ring)
    return img

def kit2_burst():
    """880 x 630: rays from the centre, transparent at the edges and in the middle."""
    size = (M(880), M(630)); w, h = size
    m = Image.new("L", size, 0); d = ImageDraw.Draw(m)
    for i in range(24):
        a0 = i * 2 * math.pi / 24; a1 = a0 + math.pi / 48
        d.polygon([(w / 2, h / 2), (w / 2 + w * math.cos(a0), h / 2 + w * math.sin(a0)), (w / 2 + w * math.cos(a1), h / 2 + w * math.sin(a1))], fill=150)
    keep = Image.new("L", size, 0); ImageDraw.Draw(keep).rectangle([30, 30, w - 31, h - 31], fill=255)
    keep = keep.filter(ImageFilter.GaussianBlur(10))
    hole = Image.new("L", size, 0); ImageDraw.Draw(hole).ellipse([w / 2 - w / 4, h / 2 - h / 4, w / 2 + w / 4, h / 2 + h / 4], fill=255)
    m = ImageChops.subtract(ImageChops.multiply(m, keep), hole)
    img = Image.new("RGBA", size, (0, 0, 0, 0)); img.paste(Image.new("RGBA", size, P['pink'] + (255,)), (0, 0), m)
    return img

def build_kit2(put):
    for kind in ('disconnected', 'coins.empty', 'levelup'):
        put(f'ui.icon.{kind}', kit2_icon(kind))
    put('ui.levelup.burst', kit2_burst())
    put('topbar.balance.glow', kit2_glow())
    for st in CHOICE_STATES:
        put('ui.avatar.choice' + st, kit2_ring(st))
    for n, hue in enumerate(AVATAR_HUES, start=1):
        put(f'profile.avatar.0{n}', kit2_avatar(M(136), hue))
        put(f'profile.avatar.0{n}.thumb', kit2_avatar(M(64), hue))
        put(f'topbar.avatar.0{n}', kit2_avatar(M(56), hue))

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

# STEP 54 — KIT 3's PLACEHOLDERS: what stands in when a replace/ file is missing.
# Each the exact size, told apart by colour or shape, no words.
def build_kit3(put):
    put('ui.panel', kit_panel(800, 600, 24, (40, 18, 78), (16, 8, 34), band=72))
    for on in (False, True):
        t = inset_box((M(96), M(44)), M(22), ring_w=M(2))
        k = Image.new("L", t.size, 0)
        kx = t.size[0] - M(22) if on else M(22)
        ImageDraw.Draw(k).ellipse([kx - M(15), M(7), kx + M(15), M(37)], fill=255)
        knob = Image.new("RGBA", t.size, (0, 0, 0, 0))
        knob.paste(Image.new("RGBA", t.size, (P['cyan'] if on else (150, 146, 196)) + (255,)), (0, 0), k)
        over(t, knob)
        put('ui.toggle.' + ('on' if on else 'off'), t)
    put('ui.row', inset_box((M(480), M(56)), M(12), ring_w=M(1)))
    put('ui.panel.inset', inset_box((M(720), M(372)), M(14), ring_w=M(1)))
    for st in TAB_STATES:
        put('ui.tab' + st, kit_button(160, 44, 'primary' if st == '.selected' else 'secondary',
                                      '.hover' if st == '.hover' else ''))
    for side in ('left', 'right'):
        for st in BUTTON_STATES:
            img = kit_button(48, 48, 'close', st)
            m = Image.new("L", img.size, 0); c = img.size[0] / 2; s = M(9)
            pts = [(c + s, c - s), (c - s, c), (c + s, c + s)] if side == 'left' else [(c - s, c - s), (c + s, c), (c - s, c + s)]
            ImageDraw.Draw(m).polygon(pts, fill=255)
            over(img, gold_fill(img.size, m, st != '.disabled'))
            put(f'ui.button.arrow.{side}{st}', img)
    # STEP 65: the payline cells — an inset box, and the same box with a cyan fill.
    put('ui.payline.cell', inset_box((M(18), M(12)), M(3), ring_w=M(1)))
    lit = inset_box((M(18), M(12)), M(3), ring_w=M(1))
    over(lit, Image.composite(Image.new("RGBA", lit.size, P['cyan'] + (255,)),
                              Image.new("RGBA", lit.size, (0, 0, 0, 0)), rr_mask(lit.size, M(3))))
    put('ui.payline.cell.on', lit)
    # STEP 67: the loading bar — an inset pill, and the same pill filled cyan.
    put('ui.loading.track', inset_box((M(600), M(16)), M(8), ring_w=M(1)))
    fill = Image.new("RGBA", (M(600), M(16)), (0, 0, 0, 0))
    over(fill, Image.composite(Image.new("RGBA", fill.size, P['cyan'] + (255,)),
                               Image.new("RGBA", fill.size, (0, 0, 0, 0)), rr_mask(fill.size, M(8))))
    put('ui.loading.fill', fill)
