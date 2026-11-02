"""Curve tooling the symbol kit did not need until there were dragons in it.

A dragon is almost entirely TAPERED STROKES ALONG CURVES — horns, whiskers,
mane flames, a serpent body. None of that is expressible as ellipses and
rounded rectangles, which is all sym.py has. So: sample a parametric path,
offset it left and right by half the local width, and fill the result as one
polygon. Everything else here is built from that.

The inset convention from sym.py carries through: every shape is a function
shape(draw, inset), and a part made thinner by `inset` is the inset version of
itself. That keeps band()/bevel() working on dragons exactly as on tablets.
"""
import math
from sym import N


def path(f, n=56):
    """Sample a parametric curve f(t) -> (x, y) for t in [0, 1]."""
    return [f(i / (n - 1)) for i in range(n)]


def bez(p0, p1, p2, p3=None):
    """Quadratic or cubic Bezier as a t -> (x, y) function."""
    if p3 is None:
        def f(t):
            u = 1 - t
            return (u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
                    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1])
    else:
        def f(t):
            u = 1 - t
            return (u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                    u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1])
    return f


def taper(w0, w1, n, power=1.0):
    """Width profile from w0 to w1 across n samples."""
    return [w0 + (w1 - w0) * (i / (n - 1)) ** power for i in range(n)]


def spindle(w, n, ends=(0.0, 0.0), power=0.7):
    """Width profile that is fat in the middle and pointed at both ends —
    a flame tongue, a claw, a leaf."""
    out = []
    for i in range(n):
        t = i / (n - 1)
        s = (math.sin(math.pi * t)) ** power
        out.append(ends[0] + (w - ends[0]) * s if t < .5 else ends[1] + (w - ends[1]) * s)
    return out


def ribbon(pts, widths):
    """Offset a polyline by half its local width on each side; return one
    closed polygon. This is the whole trick."""
    n = len(pts)
    left, right = [], []
    for k, (x, y) in enumerate(pts):
        if k == 0:
            dx, dy = pts[1][0] - x, pts[1][1] - y
        elif k == n - 1:
            dx, dy = x - pts[-2][0], y - pts[-2][1]
        else:
            dx, dy = pts[k + 1][0] - pts[k - 1][0], pts[k + 1][1] - pts[k - 1][1]
        m = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / m, dx / m
        w = max(0.0, widths[k]) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return left + right[::-1]


def stroke(d, f, widths, inset=0.0, fill=255, n=None):
    """Draw a tapered stroke. `inset` thins it from both sides, which is what
    makes a dragon part behave like any other sym.py shape."""
    n = n or len(widths)
    pts = path(f, n)
    w = [max(0.0, x - 2 * inset) for x in widths]
    if max(w) <= 0:
        return
    d.polygon(ribbon(pts, w), fill=fill)
    # round the fat end so joins between parts do not show a flat cut
    for k in (0, n - 1):
        r = w[k] / 2
        if r > 1:
            x, y = pts[k]
            d.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def blob(d, cx, cy, rx, ry, inset=0.0, fill=255):
    rx, ry = rx - inset, ry - inset
    if rx > 0 and ry > 0:
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=fill)


def mirror(fn):
    """Run a part, then run it again mirrored about the vertical centre line.
    Front-facing dragons are symmetric; this halves the work and guarantees it."""
    def both(d, i, *a, **k):
        fn(d, i, 1, *a, **k)
        fn(d, i, -1, *a, **k)
    return both


def mx(x, s):
    """Mirror an x coordinate when s is -1."""
    return x if s > 0 else N - x
