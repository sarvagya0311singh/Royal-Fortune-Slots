"""
chrome.py — the platform chrome kit ("Dark glass"), drawn in code.

WHAT IT IS. One script that draws every piece of the platform's chrome — the
top bar, the game's bottom bar, the lobby, the win frame, and the settings and
paytable popups' new pieces — at its exact @2x size, from ONE set of style
numbers (the STYLE block below). No image model, no third-party art.

WHY CODE. Dark glass is geometry: rounded shapes, gradients, thin rims, soft
glows. Drawn from signed-distance functions, every state of a button shares its
geometry to the pixel, every edge is anti-aliased the same way, and a change of
look ("stronger glow") is one number and a re-run, not thirty new images.

DETERMINISTIC. The only randomness (the lobby's dust and dither) is seeded, so
the same Pillow / NumPy versions give byte-identical files (pinned in
tools/assetgen/requirements.txt: pillow 12.2.0, numpy 2.4.4).

OUTPUT. out/<manifest-id>.png (@2x), lobby.bg as .jpg. The one asset NOT drawn
here is topbar.avatar.default: it is kit 1's profile.avatar.default, downscaled,
so the top bar and the profile panel show the same default face.

Run:  python chrome.py <kit1-profile.avatar.default.png> <out-dir>
"""
import sys, math, os
import numpy as np
from PIL import Image

# ---------------------------------------------------------------------------
# STYLE — every look decision in one place. Colours are 0..255 RGB.
# ---------------------------------------------------------------------------
MAG    = (255, 46, 196)    # the kits' magenta  #FF2EC4 — accent only
CYAN   = (0, 229, 255)     # the kits' cyan     #00E5FF — accent only
VIOLET = (138, 92, 255)    # the bridge between them in a gradient
INK    = (236, 234, 255)   # icons
GLASS_TOP = (36, 30, 70)   # glass body, top
GLASS_BOT = (13, 11, 30)   # glass body, bottom
WELL_TOP  = (7, 6, 17)     # recessed displays (balance, bet, win), top
WELL_BOT  = (18, 15, 40)
NEUTRAL_RIM = (196, 192, 255)
GOLD_HI, GOLD, GOLD_LO = (255, 232, 140), (247, 182, 40), (168, 98, 10)

S = 2                      # everything below is authored in @1x px and scaled by S
RIM_W = 1.25 * S           # rim width
GLOW_R = 3.0 * S           # outer glow falloff
SHEEN_A = 0.10             # the glass's top highlight
HAIR_A = 0.30              # the 1px light catch along a top edge

# ---------------------------------------------------------------------------
# primitives: pixel grids, signed distances, compositing
# ---------------------------------------------------------------------------
def grid(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    return x + 0.5, y + 0.5

def sd_rrect(X, Y, cx, cy, hw, hh, r):
    qx = np.abs(X - cx) - (hw - r); qy = np.abs(Y - cy) - (hh - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

def sd_circle(X, Y, cx, cy, r):
    return np.hypot(X - cx, Y - cy) - r

def sd_segment(X, Y, ax, ay, bx, by, r):
    px, py, ex, ey = X - ax, Y - ay, bx - ax, by - ay
    t = np.clip((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1)
    return np.hypot(px - ex * t, py - ey * t) - r

def sd_polygon(X, Y, pts):
    pts = [tuple(p) for p in pts]
    d = np.full(X.shape, np.inf); s = np.ones(X.shape)
    n = len(pts)
    for i in range(n):
        (vix, viy), (vjx, vjy) = pts[i], pts[i - 1]
        ex, ey, wx, wy = vjx - vix, vjy - viy, X - vix, Y - viy
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        bx, by = wx - ex * t, wy - ey * t
        d = np.minimum(d, bx * bx + by * by)
        c1, c2, c3 = Y >= viy, Y < vjy, ex * wy > ey * wx
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -s, s)
    return s * np.sqrt(d)

def cov(d):                 # coverage of the inside (d < 0), anti-aliased over 1 px
    return np.clip(0.5 - d, 0, 1)

def band(d, w):             # coverage of a stroke of width w centred on d = 0
    return np.clip(w / 2 + 0.5 - np.abs(d), 0, 1)

def glow_out(d, r):         # soft light outside a shape, faded out before the canvas edge
    g = np.where(d > 0, np.exp(-np.maximum(d, 0) / r), 0.0)
    h, w = d.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float64) + 0.5
    edge = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y))
    return g * np.clip(edge / (2.0 * S), 0, 1) ** 2

def glow_in(d, r):          # soft light inside a shape, from its edge
    return np.where(d < 0, np.exp(np.minimum(d, 0) / r), 0.0)

class Canvas:
    """Straight-alpha float RGBA; `over` composites a colour field with an alpha field."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3)); self.a = np.zeros((h, w))
        self.X, self.Y = grid(w, h)
    def over(self, color, alpha):
        alpha = np.clip(alpha, 0, 1)
        col = np.broadcast_to(np.asarray(color, dtype=np.float64), (self.h, self.w, 3)) if np.ndim(color) == 1 else color
        a_out = alpha + self.a * (1 - alpha)
        num = col * alpha[..., None] + self.rgb * (self.a * (1 - alpha))[..., None]
        self.rgb = np.where(a_out[..., None] > 1e-9, num / np.maximum(a_out, 1e-9)[..., None], 0)
        self.a = a_out
    def image(self):
        rgba = np.dstack([np.clip(self.rgb, 0, 255), np.clip(self.a * 255, 0, 255)])
        return Image.fromarray(np.round(rgba).astype(np.uint8), 'RGBA')

def lerp(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return np.asarray(a, dtype=np.float64) * (1 - t) + np.asarray(b, dtype=np.float64) * t

def accent(t):
    """magenta -> violet -> cyan along t in 0..1 (an array)."""
    t = np.clip(t, 0, 1)
    return np.where((t < 0.5)[..., None], lerp(MAG, VIOLET, t * 2), lerp(VIOLET, CYAN, (t - 0.5) * 2))

def vgrad(c, top, bot, y0, y1):
    return lerp(top, bot, np.clip((c.Y - y0) / max(y1 - y0, 1), 0, 1))

# ---------------------------------------------------------------------------
# the glass recipe — every plate, pill and button is this with different knobs
# ---------------------------------------------------------------------------
STATE = {   #           body  rim   glow  icon  sheen
    '':          dict(k=1.00, rim=1.00, glow=1.00, icon=0.92, sheen=1.0, dy=0),
    '.hover':    dict(k=1.28, rim=1.35, glow=1.60, icon=1.00, sheen=1.4, dy=0),
    '.pressed':  dict(k=0.72, rim=0.85, glow=0.55, icon=0.85, sheen=0.0, dy=1),
    '.disabled': dict(k=0.80, rim=0.45, glow=0.00, icon=0.35, sheen=0.5, dy=0),
}

def glass(c, d, top, bot, y0, y1, rim='neutral', st='', body_a=0.92, glow=0.0,
          inner=0.0, rim_a=0.30, rim_w=RIM_W, tint=None, sheen=True, well=False):
    """Draw one glass shape whose signed distance is d.
    rim: 'neutral' | 'accent' | an RGB tuple. glow / inner: accent light strengths."""
    p = STATE[st]
    xs = (c.X - c.X.min()) / max(c.w, 1)
    rimcol = accent(xs) if rim == 'accent' else (np.asarray(rim, float) if isinstance(rim, tuple) else np.asarray(NEUTRAL_RIM, float))
    if glow:
        c.over(rimcol, glow * p['glow'] * 0.55 * glow_out(d, GLOW_R))
    body = vgrad(c, top, bot, y0, y1) * p['k']
    c.over(np.clip(body, 0, 255), body_a * cov(d))
    if well:   # recessed: a shadow falling in from the top edge
        c.over((0, 0, 0), 0.55 * glow_in(d, 5 * S) * np.clip((y0 + (y1 - y0) * 0.6 - c.Y) / ((y1 - y0) * 0.6), 0, 1))
    if tint is not None:
        c.over(tint[0], tint[1] * cov(d))
    if inner:
        c.over(rimcol, inner * max(p['glow'], 0.35) * 0.45 * glow_in(d, 7 * S))
    if sheen and p['sheen']:
        t = np.clip((c.Y - y0) / max((y1 - y0) * 0.55, 1), 0, 1)
        c.over((255, 255, 255), SHEEN_A * p['sheen'] * (1 - t) ** 1.6 * cov(d + 2 * S))
        top_w = np.clip((y0 + (y1 - y0) * 0.5 - c.Y) / ((y1 - y0) * 0.5), 0, 1)
        c.over((255, 255, 255), HAIR_A * p['sheen'] * top_w * band(d + 1.6 * S, 0.9 * S))
    c.over(rimcol, min(1, rim_a * p['rim']) * band(d + rim_w / 2, rim_w))

def icon(c, d, st='', color=INK, glow_col=None, glow_a=0.0):
    p = STATE[st]
    if glow_col is not None and glow_a:
        c.over(glow_col, glow_a * p['glow'] * glow_out(d, 2.5 * S))
    c.over(color, p['icon'] * cov(d))

def finish(c, st):
    im = c.image()
    if st == '.disabled':   # a disabled control reads grey, not just dim
        a = np.asarray(im).astype(np.float64)
        g = a[..., :3].mean(axis=2, keepdims=True)
        a[..., :3] = a[..., :3] * 0.35 + g * 0.65
        im = Image.fromarray(np.round(a).astype(np.uint8), 'RGBA')
    return im

# ---------------------------------------------------------------------------
# the pieces. Every size is the manifest's @1x size; the canvas is x S.
# ---------------------------------------------------------------------------
OUT = {}
def put(id, im): OUT[id] = im

def C(w, h): return Canvas(w * S, h * S)

def round_button(id, w, h, glyph, states=('', '.hover', '.pressed', '.disabled'), square=False):
    for st in states:
        c = C(w, h); m = 2 * S
        cx, cy = c.w / 2, c.h / 2
        if square: d = sd_rrect(c.X, c.Y, cx, cy, cx - m, cy - m, 12 * S)
        else:      d = sd_circle(c.X, c.Y, cx, cy, min(cx, cy) - m)
        glass(c, d, GLASS_TOP, GLASS_BOT, m, c.h - m, st=st, rim_a=0.34)
        gd = glyph(c, cx, cy + STATE[st]['dy'] * S)
        icon(c, gd, st, glow_col=VIOLET, glow_a=0.35)
        put(id + st, finish(c, st))

# glyphs: each returns a signed distance in the canvas, centred on (cx, cy)
def g_home(c, cx, cy):
    u = S
    roof = np.minimum(sd_segment(c.X, c.Y, cx - 10*u, cy - 1*u, cx, cy - 10*u, 1.6*u),
                      sd_segment(c.X, c.Y, cx, cy - 10*u, cx + 10*u, cy - 1*u, 1.6*u))
    body = sd_rrect(c.X, c.Y, cx, cy + 4.0*u, 6.5*u, 6.0*u, 1.5*u)
    walls = np.maximum(np.abs(body + 0.8*u) - 0.8*u, -(c.Y - (cy - 2.0*u)))   # outline, open under the roof
    door = sd_rrect(c.X, c.Y, cx, cy + 6.5*u, 2.0*u, 3.5*u, 1.0*u)
    return np.minimum(np.minimum(roof, walls), door)

def g_menu(c, cx, cy):
    u = S; d = np.full(c.X.shape, np.inf)
    for k in (-6, 0, 6):
        d = np.minimum(d, sd_segment(c.X, c.Y, cx - 9*u, cy + k*u, cx + 9*u, cy + k*u, 1.5*u))
    return d

def g_info(c, cx, cy):
    u = S
    return np.minimum(sd_circle(c.X, c.Y, cx, cy - 7.5*u, 2.0*u),
                      sd_segment(c.X, c.Y, cx, cy - 2*u, cx, cy + 8.5*u, 1.8*u))

def g_minus(c, cx, cy):
    return sd_segment(c.X, c.Y, cx - 8*S, cy, cx + 8*S, cy, 1.8*S)

def g_plus(c, cx, cy):
    return np.minimum(g_minus(c, cx, cy), sd_segment(c.X, c.Y, cx, cy - 8*S, cx, cy + 8*S, 1.8*S))

def g_chev(direction):
    def f(c, cx, cy):
        u = S * direction
        a = sd_segment(c.X, c.Y, cx + 3*u, cy - 8*S, cx - 4*u, cy, 1.8*S)
        b = sd_segment(c.X, c.Y, cx - 4*u, cy, cx + 3*u, cy + 8*S, 1.8*S)
        return np.minimum(a, b)
    return f

def bolt(c, cx, cy, sc):
    pts = [(1.5, -11), (-6.5, 1.5), (-0.5, 1.5), (-2.5, 11), (6.5, -2), (0.5, -2), (3.0, -11)]
    return sd_polygon(c.X, c.Y, [(cx + x * sc * S, cy + y * sc * S) for x, y in pts]) - 0.4 * S

def star(c, cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return sd_polygon(c.X, c.Y, pts[::-1])

def hexagon(c, cx, cy, r):
    return sd_polygon(c.X, c.Y, [(cx + r * math.cos(math.pi / 6 + i * math.pi / 3),
                                  cy + r * math.sin(math.pi / 6 + i * math.pi / 3)) for i in range(6)][::-1])

# ---- TOP BAR ---------------------------------------------------------------
def top_bar():
    c = C(1180, 66)
    c.over(vgrad(c, (22, 18, 46), (9, 8, 22), 0, c.h), np.full(c.X.shape, 0.94))
    c.over((255, 255, 255), 0.05 * np.clip(1 - c.Y / (c.h * 0.5), 0, 1))
    # the accent hairline along the bottom edge, fading out at both ends
    xs = c.X / c.w; fade = np.sin(np.clip(xs, 0, 1) * math.pi) ** 0.6
    line = band(c.Y - (c.h - 1.0 * S), 1.0 * S)
    c.over(accent(xs), 0.85 * fade * line)
    c.over(accent(xs), 0.22 * fade * np.exp(-np.abs(c.Y - (c.h - 1.0 * S)) / (3 * S)) * (c.Y < c.h - S))
    put('topbar.bg', c.image())

    round_button('topbar.home', 44, 44, g_home)
    round_button('topbar.menu', 44, 44, g_menu, states=('', '.hover', '.pressed'))

    # avatar ring: the accent ring around the 56 px avatar; centre transparent
    c = C(68, 68); cx = cy = c.w / 2
    d = sd_circle(c.X, c.Y, cx, cy, 30.5 * S)
    ang = (np.arctan2(c.Y - cy, c.X - cx) + math.pi) / (2 * math.pi)
    col = accent(np.abs(((ang + 0.125) % 1.0) * 2 - 1))
    c.over(col, 0.50 * glow_out(np.abs(d) - 1.6 * S, 1.6 * S))
    c.over(col, band(d, 3.2 * S))
    c.over((255, 255, 255), 0.35 * band(d + 0.0, 1.0 * S) * np.clip((cy - c.Y) / (cy * 0.9), 0, 1))
    put('topbar.profile.ring', c.image())

    # coin: gold, ridged rim, a star struck in the middle (no letter: no text in art)
    c = C(34, 34); cx = cy = c.w / 2; R = 15.5 * S
    d = sd_circle(c.X, c.Y, cx, cy, R)
    rr = np.hypot(c.X - cx, c.Y - cy) / R
    face = lerp(GOLD_HI, GOLD, np.clip((c.Y - (cy - R)) / (2 * R) * 1.2, 0, 1))
    c.over(face, cov(d))
    c.over(GOLD_LO, 0.9 * band(sd_circle(c.X, c.Y, cx, cy, R - 2.6 * S), 1.1 * S))
    ang = np.arctan2(c.Y - cy, c.X - cx)
    ridges = (0.5 + 0.5 * np.cos(ang * 36)) * band(d + 1.2 * S, 2.2 * S)
    c.over(GOLD_LO, 0.35 * ridges)
    sd_s = star(c, cx, cy + 0.3 * S, 7.2 * S, 3.1 * S)
    c.over(GOLD_LO, 0.75 * cov(sd_s - 0.8 * S))          # the struck edge
    c.over(lerp(GOLD_HI, GOLD, np.clip((c.Y - cy + 7 * S) / (14 * S), 0, 1)), cov(sd_s))
    c.over((255, 255, 255), 0.45 * np.clip(1 - rr, 0, 1) ** 0.5 * np.clip((cy - 2 * S - c.Y) / R, 0, 1) * cov(d + 1.5 * S))
    c.over((120, 64, 0), 0.9 * band(d + 0.5 * S, 1.0 * S))
    put('topbar.coin', c.image())

    # balance pill: a recessed display
    c = C(250, 52); m = 3 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    glass(c, d, WELL_TOP, WELL_BOT, m, c.h - m, rim='accent', rim_a=0.55, body_a=0.95, well=True, sheen=False, glow=0.35)
    c.over((255, 255, 255), 0.10 * band(d + 1.5 * S, 0.8 * S) * np.clip((c.Y - c.h * 0.55) / (c.h * 0.45), 0, 1))
    put('topbar.balancePill', c.image())

    # store: a glass pill with the accent rim (it sells; it may glow)
    for st in ('', '.hover', '.pressed'):
        c = C(200, 52); m = 3 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
        glass(c, d, GLASS_TOP, GLASS_BOT, m, c.h - m, rim='accent', rim_a=0.85, st=st, glow=0.6, inner=0.5)
        put('topbar.store' + st, finish(c, st))

    # store icon: a shopping bag, accent-filled
    c = C(24, 24); cx, cy = c.w / 2, c.h / 2
    bag = sd_rrect(c.X, c.Y, cx, cy + 2.5 * S, 8.0 * S, 7.0 * S, 2.0 * S)
    handle = np.maximum(np.abs(sd_circle(c.X, c.Y, cx, cy - 3.5 * S, 4.2 * S)) - 1.1 * S, c.Y - (cy - 3.5 * S))
    xs = (c.X - (cx - 8 * S)) / (16 * S)
    c.over(accent(xs), cov(bag))
    c.over((255, 255, 255), 0.28 * cov(bag) * np.clip((cy - c.Y + 2 * S) / (7 * S), 0, 1))
    c.over(INK, cov(handle))
    c.over((255, 255, 255), 0.95 * cov(sd_circle(c.X, c.Y, cx - 3.6 * S, cy - 0.5 * S, 1.0 * S)))
    c.over((255, 255, 255), 0.95 * cov(sd_circle(c.X, c.Y, cx + 3.6 * S, cy - 0.5 * S, 1.0 * S)))
    put('topbar.store.icon', c.image())

    # level badge: a glass hexagon; the number is live text
    c = C(44, 44); cx, cy = c.w / 2, c.h / 2
    d = hexagon(c, cx, cy, 19.5 * S) - 1.5 * S
    glass(c, d, (58, 40, 110), (20, 14, 46), 2 * S, c.h - 2 * S, rim='accent', rim_a=1.0, rim_w=1.8 * S, glow=0.7, inner=0.9)
    put('topbar.levelBadge', c.image())

    # level track + fill: same pill, so the fill sits exactly in the track
    c = C(200, 14); m = 1.0 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    glass(c, d, WELL_TOP, WELL_BOT, m, c.h - m, rim_a=0.30, body_a=0.95, well=True, sheen=False)
    put('topbar.levelTrack', c.image())
    c = C(200, 14); m = 2.5 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    c.over(accent(c.X / c.w), cov(d))
    c.over((255, 255, 255), 0.45 * cov(d) * np.clip((c.h / 2 - c.Y) / (c.h * 0.3), 0, 1))
    put('topbar.levelFill', c.image())

# ---- BOTTOM BAR ------------------------------------------------------------
def bottom_bar():
    c = C(1180, 78)
    c.over(vgrad(c, (12, 10, 26), (20, 16, 42), 0, c.h), np.full(c.X.shape, 0.94))
    xs = c.X / c.w; fade = np.sin(np.clip(xs, 0, 1) * math.pi) ** 0.6
    c.over(accent(xs), 0.85 * fade * band(c.Y - 1.0 * S, 1.0 * S))
    c.over(accent(xs), 0.22 * fade * np.exp(-np.abs(c.Y - 1.0 * S) / (3 * S)) * (c.Y > S))
    c.over((255, 255, 255), 0.04 * np.clip((c.Y - c.h * 0.2) / c.h, 0, 1))
    put('bar.bg', c.image())

    round_button('bar.info', 44, 46, g_info, square=True)
    round_button('bar.betMinus', 44, 46, g_minus, square=True)
    round_button('bar.betPlus', 44, 46, g_plus, square=True)

    for id, w, h, r in (('bar.betValue', 140, 46, 12), ('bar.winBox', 320, 50, 25)):
        c = C(w, h); m = 2 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, r * S - m)
        glass(c, d, WELL_TOP, WELL_BOT, m, c.h - m, rim='accent' if id == 'bar.winBox' else 'neutral',
              rim_a=0.45 if id == 'bar.winBox' else 0.30, body_a=0.95, well=True, sheen=False)
        c.over((255, 255, 255), 0.08 * band(d + 1.5 * S, 0.8 * S) * np.clip((c.Y - c.h * 0.55) / (c.h * 0.45), 0, 1))
        put(id, c.image())

    # turbo: off is quiet; on is cyan, lit
    for on in (False, True):
        for st in ('', '.hover'):
            c = C(64, 50); m = 2 * S
            d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 14 * S)
            if on:
                glass(c, d, (14, 52, 74), (6, 20, 34), m, c.h - m, rim=CYAN, rim_a=0.95, st=st, glow=0.9, inner=1.0)
                icon(c, bolt(c, c.w / 2, c.h / 2, 1.05), st, color=(225, 252, 255), glow_col=CYAN, glow_a=0.9)
            else:
                glass(c, d, GLASS_TOP, GLASS_BOT, m, c.h - m, rim_a=0.32, st=st)
                icon(c, bolt(c, c.w / 2, c.h / 2, 1.05), st, color=(150, 146, 196))
            put('bar.turbo.' + ('on' if on else 'off') + st, finish(c, st))

    spin_like('bar.spin.idle', 180, 56, 'accent', ('', '.hover', '.pressed', '.disabled'))
    spin_like('bar.spin.stop', 180, 56, MAG, ('',))
    spin_like('bar.spin.auto', 180, 56, CYAN, ('',))
    # the hold sweep: a white veil in the button's own shape (the code reveals it left to right)
    c = C(180, 56); m = 3 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    c.over((255, 255, 255), 0.30 * cov(d + RIM_W))
    put('bar.spin.holdFill', c.image())

def spin_like(id, w, h, rim, states):
    """The big call-to-action pill: SPIN, its STOP and AUTO plates, and the lobby's PLAY."""
    for st in states:
        c = C(w, h); m = 4 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
        if rim == 'accent': rimcol = accent((c.X - m) / (c.w - 2 * m))
        else:               rimcol = np.broadcast_to(np.asarray(rim, float), (c.h, c.w, 3))
        p = STATE[st]
        c.over(rimcol, 0.65 * p['glow'] * glow_out(d, 2.4 * S))
        c.over(np.clip(vgrad(c, (40, 30, 82), (14, 10, 34), m, c.h - m) * p['k'], 0, 255), 0.96 * cov(d))
        # a light rising from the bottom of the glass, in the rim's colours
        lift = np.clip((c.Y - c.h * 0.35) / (c.h * 0.65 - m), 0, 1) ** 1.5
        c.over(rimcol, 0.62 * max(p['glow'], 0.4) * lift * cov(d + 1.5 * S))
        c.over(rimcol, 0.70 * max(p['glow'], 0.4) * glow_in(d, 7 * S))
        if p['sheen']:
            t = np.clip((c.Y - m) / ((c.h - 2 * m) * 0.5), 0, 1)
            c.over((255, 255, 255), 0.16 * p['sheen'] * (1 - t) ** 1.5 * cov(d + 3 * S))
            c.over((255, 255, 255), 0.45 * p['sheen'] * np.clip((c.h * 0.5 - c.Y) / (c.h * 0.5), 0, 1) * band(d + 2.2 * S, 0.9 * S))
        c.over(rimcol, min(1, 1.0 * p['rim']) * band(d + 1.0 * S, 2.0 * S))
        put(id + st, finish(c, st))

# ---- WIN FRAME -------------------------------------------------------------
def win_frame():
    c = C(178, 180); m = 4 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 14 * S)
    t = ((c.X / c.w) + (c.Y / c.h)) / 2           # diagonal: magenta top-left, cyan bottom-right
    col = accent(t)
    c.over((0, 0, 0), 0.35 * glow_in(d + 3 * S, 5 * S))                # a dark lip makes the light read on busy art
    c.over(col, 1.0 * glow_out(d - 1.0 * S, 2.2 * S))
    c.over(col, 0.85 * glow_in(d + 3.5 * S, 9 * S))
    c.over(col, band(d + 2.2 * S, 5.0 * S))
    c.over((255, 255, 255), 0.95 * band(d + 2.2 * S, 1.6 * S))
    # corner brackets: brighter, thicker, where the eye looks
    L = 26 * S
    cx, cy, hw, hh = c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m
    near = (np.abs(c.X - cx) > hw - L) & (np.abs(c.Y - cy) > hh - L)
    c.over((255, 255, 255), 0.95 * band(d + 2.2 * S, 6.5 * S) * near)
    c.over(col, 0.6 * glow_in(d, 3 * S) * near)
    put('overlay.winFrame', c.image())

# ---- LOBBY -----------------------------------------------------------------
def lobby():
    c = C(1180, 800); rng = np.random.default_rng(20261203)
    c.over(vgrad(c, (12, 9, 30), (4, 3, 12), 0, c.h), np.ones(c.X.shape))
    def blob(col, x, y, rx, ry, a):
        c.over(col, a * np.exp(-(((c.X - x * c.w) / (rx * c.w)) ** 2 + ((c.Y - y * c.h) / (ry * c.h)) ** 2)))
    blob(MAG, 0.08, 0.10, 0.45, 0.55, 0.16)
    blob(VIOLET, 0.55, 0.05, 0.55, 0.40, 0.12)
    blob(CYAN, 0.98, 0.85, 0.45, 0.55, 0.13)
    blob(MAG, 0.70, 1.05, 0.35, 0.25, 0.07)
    # two long, soft light ribbons — movement without a city or a grid
    for k, (col, a) in enumerate(((MAG, 0.10), (CYAN, 0.08))):
        yc = c.h * (0.30 + 0.38 * k) + 120 * S * np.sin(c.X / c.w * math.pi * 1.3 + k * 1.7)
        c.over(col, a * np.exp(-((c.Y - yc) / (26 * S)) ** 2))
        c.over((255, 255, 255), a * 0.35 * np.exp(-((c.Y - yc) / (3 * S)) ** 2))
    # dust: a few hundred soft motes
    for _ in range(260):
        x, y = rng.uniform(0, c.w), rng.uniform(0, c.h)
        r = rng.uniform(0.6, 2.2) * S; a = rng.uniform(0.05, 0.28)
        col = (MAG, CYAN, INK)[rng.integers(0, 3)]
        x0, x1, y0, y1 = int(max(0, x - 12 * r)), int(min(c.w, x + 12 * r)), int(max(0, y - 12 * r)), int(min(c.h, y + 12 * r))
        sub_x, sub_y = c.X[y0:y1, x0:x1], c.Y[y0:y1, x0:x1]
        aa = np.zeros(c.X.shape)
        aa[y0:y1, x0:x1] = a * (cov(np.hypot(sub_x - x, sub_y - y) - r) + 0.35 * np.exp(-np.hypot(sub_x - x, sub_y - y) / (2.5 * r)))
        c.over(col, aa)
    # vignette
    v = np.hypot((c.X / c.w - 0.5) * 1.2, (c.Y / c.h - 0.45)) * 1.25
    c.over((0, 0, 0), np.clip(v - 0.35, 0, 1) * 0.75)
    rgb = c.rgb + rng.uniform(-1.0, 1.0, c.rgb.shape)             # dither: no banding in the jpg
    put('lobby.bg', Image.fromarray(np.round(np.clip(rgb, 0, 255)).astype(np.uint8), 'RGB'))

    spin_like('lobby.playButton', 140, 48, 'accent', ('', '.hover', '.pressed'))

    c = C(176, 36); m = 2 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    xs = (c.X - m) / (c.w - 2 * m)
    c.over(np.where((xs < 0.6)[..., None], lerp(MAG, VIOLET, np.clip(xs / 0.6, 0, 1)), lerp(VIOLET, (90, 70, 230), np.clip((xs - 0.6) / 0.4, 0, 1))), 0.92 * cov(d))
    c.over((0, 0, 0), 0.18 * cov(d) * np.clip((c.Y - c.h / 2) / (c.h / 2), 0, 1))
    c.over((255, 255, 255), 0.30 * cov(d + 1.5 * S) * np.clip((c.h * 0.5 - c.Y) / (c.h * 0.5), 0, 1) ** 1.5)
    c.over((255, 210, 245), 0.75 * band(d + 0.7 * S, 1.2 * S))
    put('lobby.badge.popular', c.image())

    # a game with no art yet: an empty glass card with a quiet four-point spark
    c = C(348, 270); m = 2 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 14 * S)
    glass(c, d, (26, 21, 54), (10, 8, 24), m, c.h - m, rim_a=0.28, body_a=0.88)
    cx, cy = c.w / 2, c.h / 2
    sp = star(c, cx, cy, 30 * S, 6 * S, n=4, rot=-math.pi / 2)
    c.over(accent((c.X - cx + 30 * S) / (60 * S)), 0.45 * glow_out(sp, 6 * S))
    c.over(accent((c.X - cx + 30 * S) / (60 * S)), 0.55 * cov(sp))
    put('lobby.tile.placeholder', c.image())

# ---- SETTINGS and PAYTABLE (new ids) --------------------------------------
def popups():
    # ui.toggle.off / .on — 96 x 44: a track and a knob
    for on in (False, True):
        c = C(96, 44); m = 3 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
        if on:
            xs = (c.X - m) / (c.w - 2 * m)
            c.over(lerp(VIOLET, CYAN, xs), 0.55 * glow_out(d, 2.4 * S))
            c.over(lerp((70, 40, 160), (0, 150, 190), xs), 0.95 * cov(d))
            c.over((255, 255, 255), 0.18 * cov(d + 2 * S) * np.clip((c.h * 0.5 - c.Y) / (c.h * 0.5), 0, 1))
            c.over(lerp(VIOLET, CYAN, xs), band(d + 0.8 * S, 1.6 * S))
            kx = c.w - c.h / 2
        else:
            glass(c, d, WELL_TOP, WELL_BOT, m, c.h - m, rim_a=0.32, body_a=0.95, well=True, sheen=False)
            kx = c.h / 2
        kd = sd_circle(c.X, c.Y, kx, c.h / 2, c.h / 2 - 7 * S)
        c.over((0, 0, 0), 0.45 * glow_out(kd - 0.5 * S, 2 * S) * (c.Y > c.h / 2 - 2 * S))
        knob = lerp((255, 255, 255), (214, 210, 240), np.clip((c.Y - 8 * S) / (c.h - 16 * S), 0, 1)) if on else \
               lerp((170, 166, 205), (110, 106, 150), np.clip((c.Y - 8 * S) / (c.h - 16 * S), 0, 1))
        c.over(knob, cov(kd))
        if on: c.over(CYAN, 0.5 * glow_out(kd, 2.5 * S))
        put('ui.toggle.' + ('on' if on else 'off'), c.image())

    # ui.row — 480 x 56: one settings row's plate (the label and control are separate)
    c = C(480, 56); m = 1 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 12 * S)
    glass(c, d, (40, 34, 80), (22, 18, 48), m, c.h - m, rim_a=0.16, body_a=0.45, sheen=False)
    put('ui.row', c.image())

    # ui.panel — 800 x 600: the big popup plate (paytable now; any large popup later).
    # 10 px glow margin and a 72 px title band, exactly like modal.plate.
    put('ui.panel', plate(800, 600))
    # OPTIONAL: modal.plate (560 x 400) redrawn in the same glass, so the small popups
    # (settings, delete account, level up ...) match. Replaces kit 1's plate ONLY if the owner says so.
    put('optional/modal.plate', plate(560, 400))

    # ui.panel.inset — 720 x 372: the well the game's paytable content sits in
    c = C(720, 372); m = 1 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 14 * S)
    glass(c, d, (5, 4, 13), (12, 10, 28), m, c.h - m, rim_a=0.18, body_a=0.70, well=True, sheen=False)
    put('ui.panel.inset', c.image())

    # ui.tab — 160 x 44: normal / hover / selected; the label is live
    for st in ('', '.hover', '.selected'):
        c = C(160, 44); m = 2 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 12 * S)
        if st == '.selected':
            glass(c, d, (60, 46, 120), (28, 20, 62), m, c.h - m, rim='accent', rim_a=0.95, glow=0.5, inner=0.6)
            xs = (c.X - 20 * S) / (c.w - 40 * S)
            ul = sd_rrect(c.X, c.Y, c.w / 2, c.h - m - 4 * S, c.w / 2 - 22 * S, 1.2 * S, 1.2 * S)
            c.over(accent(xs), 0.6 * glow_out(ul, 2.5 * S)); c.over(accent(xs), cov(ul))
        else:
            glass(c, d, GLASS_TOP, GLASS_BOT, m, c.h - m, st=st, rim_a=0.26, body_a=0.70)
        put('ui.tab' + st, c.image())

    # ui.button.arrow.left / .right — 48 x 48, the paytable's pager
    round_button('ui.button.arrow.left', 48, 48, g_chev(1))
    round_button('ui.button.arrow.right', 48, 48, g_chev(-1))

def plate(w, h):
    c = C(w, h); m = 10 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 24 * S)
    glass(c, d, (30, 25, 62), (12, 10, 28), m, c.h - m, rim='accent', rim_a=0.95, rim_w=1.6 * S, body_a=0.97, glow=0.8, inner=0.35, sheen=False)
    c.over((255, 255, 255), 0.06 * (c.Y < 72 * S) * cov(d + 1.6 * S))
    c.over((255, 255, 255), 0.30 * band(d + 2.2 * S, 0.9 * S) * np.clip((c.h * 0.25 - c.Y) / (c.h * 0.25), 0, 1))
    xs = (c.X - m) / (c.w - 2 * m); fade = np.sin(np.clip(xs, 0, 1) * math.pi) ** 0.8
    c.over(accent(xs), 0.75 * fade * band(c.Y - 72 * S, 1.0 * S) * cov(d + 2 * S))
    return c.image()

# ---- PAYTABLE LINES: the payline diagram's two cells (STEP 65) ---------------
# The LINES page draws each of the 50 lines as a 5 x 3 grid of these, one cell per
# reel and row, lit where the line runs. 18 x 12 @1x. Both cells share ONE shape
# (1 px in from every edge), as every state of a button shares its geometry, so a
# lit cell sits exactly where an unlit one would. Added AFTER every existing piece
# and drawing nothing the others draw, so the kit's other files are unchanged.
def payline_cells():
    for on in (False, True):
        c = C(18, 12); m = 1 * S
        d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, 3 * S)
        if on:
            # the accent gradient across the cell; a slight glow, all of it inside
            # the canvas (glow_out fades to nothing before the edge)
            col = accent((c.X - m) / (c.w - 2 * m))
            c.over(col, 0.55 * glow_out(d, 1.2 * S))
            c.over(col, cov(d))
            c.over((255, 255, 255), 0.30 * cov(d + 1.0 * S) * np.clip((c.h * 0.5 - c.Y) / (c.h * 0.5), 0, 1))
            c.over((255, 255, 255), 0.35 * glow_in(d, 1.5 * S))
            put('ui.payline.cell.on', c.image())
        else:
            # dark glass, a faint neutral rim
            glass(c, d, GLASS_TOP, GLASS_BOT, m, c.h - m, rim_a=0.22, rim_w=1.0 * S, body_a=0.85, sheen=False)
            put('ui.payline.cell', c.image())

# ---- LOADING BAR: the covers' progress bar (STEP 67) -------------------------
# The opening cover and every slot's cover show how much has been downloaded with
# this bar at the bottom (the owner's L3). 600 x 16 @1x. The SAME recipe as the top
# bar's level track and fill, scaled to this size: the track is the recessed well,
# the fill the accent gradient (magenta -> violet -> cyan across the full 600) with
# a light along its top. The code CLIPS the fill from the left, as it clips
# topbar.levelFill, and never stretches it: at 40 % the player sees the first 240 px
# of the same gradient. Added AFTER every existing piece and drawing nothing the
# others draw, so the kit's other files are unchanged.
def loading_bar():
    c = C(600, 16); m = 1.0 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    glass(c, d, WELL_TOP, WELL_BOT, m, c.h - m, rim_a=0.30, body_a=0.95, well=True, sheen=False)
    put('ui.loading.track', c.image())
    c = C(600, 16); m = 2.5 * S
    d = sd_rrect(c.X, c.Y, c.w / 2, c.h / 2, c.w / 2 - m, c.h / 2 - m, c.h / 2 - m)
    c.over(accent(c.X / c.w), cov(d))
    c.over((255, 255, 255), 0.45 * cov(d) * np.clip((c.h / 2 - c.Y) / (c.h * 0.3), 0, 1))
    put('ui.loading.fill', c.image())

def avatar_default(src):
    im = Image.open(src).convert('RGBA')
    put('topbar.avatar.default', im.resize((56 * S, 56 * S), Image.LANCZOS))

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    top_bar(); bottom_bar(); win_frame(); lobby(); popups(); avatar_default(src)
    payline_cells()   # step 65: the paytable's LINES diagram
    loading_bar()     # step 67: the covers' progress bar
    os.makedirs(os.path.join(out, 'optional'), exist_ok=True)
    for id, im in sorted(OUT.items()):
        if id == 'lobby.bg': im.save(os.path.join(out, id + '.jpg'), quality=92, subsampling=0, optimize=True)
        else:                im.save(os.path.join(out, id + '.png'), optimize=True)
    print(len(OUT), 'files ->', out)
