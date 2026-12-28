"""tools/assetgen/webp.py — THE ONE WRITER OF THE PACK's PICTURES. Step 101.

Today: every sheet and every loose picture is saved here as WebP, by its KIND, then read
back and compared with the pixels it was made from; a file outside its kind's bounds
stops the run. Later: a new kind of picture is one line in `KIND`.

WHY ITS OWN FILE: the platform and every game must be encoded the same way, and "how lossy
may this be" is one decision, made in one place, not a number beside each `save`.
(standins.py used it too, until step 105 deleted it.)

THE FIVE KINDS
  sharp  NEAR-LOSSLESS: symbols, thumbs, the UI sheets and plates, the reel frame. Thin
         neon edges on transparency. Lossy WebP stores colour at HALF resolution (4:2:0),
         which moves exactly those edges: at quality 95, 14 % of symbols@2x's pixels moved
         by more than 16 of 255. Near-lossless is libwebp's own pre-pass (`near`, below):
         busy pixels move by a few levels, smooth ones not at all, and the result is stored
         losslessly. Whichever is smaller of that and plain lossless is written: a flat
         plate is smaller untouched.
  exact  LOSSLESS, not one level away (step 107): a flat, partly transparent cover, whose opacity
         is the whole picture.
  blur   LOSSY 95, alpha exact: the spinning symbols. No edge to lose, only seen moving.
  soft   LOSSY 95, alpha exact: the level-up burst, the lobby's key art. Pictures, not UI.
  photo  LOSSY 90, no alpha: the full-screen backgrounds and splashes, encoded from the
         ORIGINAL art, not from the JPG they used to be.

DETERMINISTIC for this toolchain: libwebp ships inside the pinned Pillow wheel (12.2.0:
libwebp 1.6.0), one thread, no metadata. The same input gives the same bytes.
"""
import io
import numpy as np
from PIL import Image

NEAR_BITS = 3

KIND = {
    # name of the file without its lane or extension -> kind; anything not named is 'sharp'
    'symbols-blur': 'blur', 'levelup-burst': 'soft', 'hero': 'soft',
    'reel-cover': 'exact',
    'lobby-bg': 'photo', 'game-bg': 'photo', 'splash': 'photo',
}
SOFT_QUALITY = 95
PHOTO_QUALITY = 90

# What a finished file may differ by, measured as a player sees it (over black and over
# white). sharp: NO channel of NO pixel by more than 8 of 255. The lossy kinds: the brightness
# signal-to-noise ratio in dB (higher is closer), the measure a lower quality moves first. A
# blur is so smooth that even quality 40 passes 38 dB, so it has a bound of its own.
MAX_SHARP_ERROR = 8
MIN_LUMA_DB = {'blur': 46.0, 'soft': 38.0, 'photo': 38.0}


def near(im, bits=NEAR_BITS):
    """libwebp's near-lossless pre-pass (src/enc/near_lossless_enc.c), which Pillow does not
    expose. Each pass moves every channel of a pixel to the nearest multiple of 2^b, unless
    its four neighbours are all within 2^b of it: a smooth gradient is left alone, so it
    cannot band."""
    a = np.asarray(im, np.int16).copy()
    for b in range(bits, 0, -1):
        lim = 1 << b
        c = a[1:-1, 1:-1]
        smooth = np.ones(c.shape[:2], bool)
        for n in (a[1:-1, :-2], a[1:-1, 2:], a[:-2, 1:-1], a[2:, 1:-1]):
            smooth &= (np.abs(c - n) < lim).all(-1)
        busy = np.zeros(a.shape[:2], bool)
        busy[1:-1, 1:-1] = ~smooth
        a[busy] = np.minimum(((a[busy] + (lim >> 1)) >> b) << b, 255)
    a[a[..., 3] == 0] = 0   # a fully transparent pixel has no colour anyone can see
    return Image.fromarray(a.astype('uint8'), 'RGBA')


def encode(im, kind):
    if kind == 'photo':
        return _bytes(im.convert('RGB'), quality=PHOTO_QUALITY, method=6)
    im = im.convert('RGBA')
    if kind in ('blur', 'soft'):
        return _bytes(im, quality=SOFT_QUALITY, alpha_quality=100, method=6)
    options = dict(lossless=True, quality=75, method=4)
    if kind == 'exact':
        return _bytes(im, exact=True, **options)
    return min(_bytes(im, **options), _bytes(near(im), **options), key=len)


def _bytes(im, **options):
    out = io.BytesIO()
    im.save(out, 'WEBP', **options)
    return out.getvalue()


def difference(a, b):
    """(largest channel error, brightness dB, alpha identical), over black and over white, on
    the pixels anyone can see. Never `getbbox()` or `convert('L')` on RGBA: pack.py's warning."""
    x, y = (np.asarray(i.convert('RGBA'), np.float32) for i in (a, b))
    seen = (x[..., 3] > 0) | (y[..., 3] > 0)
    worst, db = 0.0, 99.0
    for ground in (0, 255):
        p, q = (i[..., :3] * i[..., 3:] / 255 + ground * (1 - i[..., 3:] / 255) for i in (x, y))
        d = (p - q)[seen]
        worst = max(worst, float(np.abs(d).max()))
        mse = float(((d @ np.array([.299, .587, .114], np.float32)) ** 2).mean())
        db = min(db, 99.0 if mse == 0 else 10 * float(np.log10(255 ** 2 / mse)))
    return worst, db, bool((x[..., 3] == y[..., 3]).all())


def verdict(im, data, kind, say=None):
    """None when the file is close enough to its source, or what is wrong with it. `say` is
    told the measured numbers, pass or fail: a check that prints only "OK" hides drift."""
    back = Image.open(io.BytesIO(data))
    if back.size != im.size:
        return f'size {back.size}, not {im.size}'
    worst, db, alpha = difference(im, back)
    if say:
        say(f'largest channel error {worst:3.0f} · brightness {db:.1f} dB · {len(data):,} bytes')
    if kind == 'exact':
        same = np.array_equal(np.asarray(im.convert('RGBA')), np.asarray(back.convert('RGBA')))
        return None if same else 'it is not the same, pixel for pixel'
    if kind == 'sharp':
        return None if worst <= MAX_SHARP_ERROR else f'a channel is {worst:.0f} of 255 away (at most {MAX_SHARP_ERROR})'
    if not alpha:
        return 'its transparency changed'
    return None if db >= MIN_LUMA_DB[kind] else f'brightness {db:.1f} dB (at least {MIN_LUMA_DB[kind]})'


def save(im, path):
    """Write `im` at `path` (name.webp or name@2x.webp) and prove it, or stop."""
    base = str(path).replace('\\', '/').split('/')[-1].removesuffix('.webp').removesuffix('@2x')
    kind = KIND.get(base, 'sharp')
    data = encode(im, kind)
    wrong = verdict(im, data, kind, lambda m: print(f'webp {kind:5} {str(path).split("/")[-1]:26} {m}'))
    if wrong:
        raise SystemExit(f'!! {path}: not close enough to its source: {wrong}. See tools/assetgen/webp.py.')
    with open(path, 'wb') as f:
        f.write(data)
