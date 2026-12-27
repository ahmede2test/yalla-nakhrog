#!/usr/bin/env python3
"""Render the Yalla Nakhrog white splash (approved design #2) at any size.

Usage:
  python3 gen-splash.py OUT.png W H   # single size (used by the iOS store job)
  python3 gen-splash.py --all         # repo assets: splash-2732.jpg + public/pwa/splash/*.png

Design (image-292): pure white background, icon #2 centred at 35% of screen
width (clamped 96-160dp), soft wine shadow + warm glow, then burgundy
Alexandria text: يلا نخرج / YALLA NAKHROG / gold divider /
خروجات حلوة، قريبة منك, and شبين الكوم near the bottom.

Arabic is shaped with HarfBuzz (uharfbuzz) from the standard codepoints —
Alexandria ships proper GSUB forms but lacks several presentation-form
codepoints, so the legacy reshaper path leaves tofu boxes. The shaped glyph
IDs are remapped to PUA codepoints in a temp font so Pillow/FreeType can
rasterise them at the exact HarfBuzz advances/offsets.
"""
import io
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_brand_assets import icon_tile  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
WHITE = (255, 255, 255)
BURGUNDY = (125, 45, 50)        # #7D2D32
BURGUNDY_SOFT = (147, 64, 74)   # tagline
GOLD = (201, 162, 75)           # #C9A24B

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
    _r = arabic_reshaper.ArabicReshaper(configuration={'delete_harakat': False})
    def ar(s): return get_display(_r.reshape(s))
except Exception:
    def ar(s): return s


def _font_file(weight):
    """Alexandria static weights committed in play-store/fonts (instanced from
    the official variable font). Env overrides win; DejaVu is the last resort."""
    env = os.environ.get('YN_FONT_' + {'bold': 'BOLD', 'semi': 'SEMI', 'med': 'MED'}[weight])
    if env and Path(env).exists():
        return env
    names = {'bold': 'Alexandria-Bold.ttf', 'semi': 'Alexandria-SemiBold.ttf',
             'med': 'Alexandria-Medium.ttf'}
    p = ROOT / 'play-store/fonts' / names[weight]
    if p.exists():
        return str(p)
    bases = [Path('/usr/share/fonts/truetype/dejavu')]
    try:
        import matplotlib
        bases.append(Path(matplotlib.get_data_path()) / 'fonts' / 'ttf')
    except Exception:
        pass
    for b in bases:
        for n in (['DejaVuSans-Bold.ttf', 'DejaVuSans.ttf'] if weight == 'bold'
                  else ['DejaVuSans.ttf', 'DejaVuSans-Bold.ttf']):
            if (b / n).exists():
                return str(b / n)
    return None


def font(weight, size):
    from PIL import ImageFont
    p = _font_file(weight)
    if p:
        return ImageFont.truetype(p, max(8, int(size)))
    try:
        return ImageFont.load_default(size=max(8, int(size)))
    except TypeError:
        return ImageFont.load_default()


def fit(draw, text, weight, size, max_w):
    """Shrink `size` until `text` fits `max_w` (fallback path measure)."""
    while size > 10:
        f = font(weight, size)
        bb = draw.textbbox((0, 0), text, font=f)
        if bb[2] - bb[0] <= max_w:
            return f, bb
        size -= 2
    f = font(weight, size)
    return f, draw.textbbox((0, 0), text, font=f)


# ---------------------------------------------------------------- shaping ---
_HB_CACHE = {}


def _shaped(font_path, text, direction, script, lang):
    key = (font_path, text, direction, script, lang)
    if key in _HB_CACHE:
        return _HB_CACHE[key]
    import uharfbuzz as hb
    from fontTools.ttLib import TTFont
    face = hb.Face(hb.Blob.from_file_path(font_path))
    hbfont = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.direction = direction
    buf.script = script
    buf.language = lang
    hb.shape(hbfont, buf)
    gids = [i.codepoint for i in buf.glyph_infos]
    poss = [(p.x_advance, p.x_offset, p.y_offset) for p in buf.glyph_positions]
    tt = TTFont(font_path)
    order = tt.getGlyphOrder()
    newmap = {0xE000 + i: order[g] for i, g in enumerate(gids)}
    for t in tt['cmap'].tables:
        if t.isUnicode():
            t.cmap = dict(newmap)
    bio = io.BytesIO()
    tt.save(bio)
    result = (bio.getvalue(), poss, hbfont.scale[0])
    _HB_CACHE[key] = result
    return result


def _hb_available():
    try:
        import uharfbuzz  # noqa: F401
        import fontTools  # noqa: F401
        return True
    except Exception:
        return False


def shaped_width(font_path, text, size, direction, script, lang, tracking=0):
    _, poss, upem = _shaped(font_path, text, direction, script, lang)
    return sum(p[0] for p in poss) * size / upem + tracking * max(0, len(poss) - 1)


def draw_shaped(draw, cx, baseline, font_path, text, size, fill,
                direction='rtl', script='Arab', lang='ar', tracking=0):
    from PIL import ImageFont
    data, poss, upem = _shaped(font_path, text, direction, script, lang)
    f = ImageFont.truetype(io.BytesIO(data), int(size))
    scale = size / upem
    advs = [p[0] * scale for p in poss]
    # HarfBuzz returns glyphs in visual order with positive advances for both
    # directions, so placement is always left-to-right in infos order.
    total = sum(advs) + tracking * max(0, len(advs) - 1)
    x = cx - total / 2
    for i, (adv, xo, yo) in enumerate(poss):
        draw.text((x + xo * scale, baseline - yo * scale), chr(0xE000 + i),
                  font=f, fill=fill, anchor='ls')
        x += advs[i] + tracking
    return total


def draw_centered(draw, cx, baseline, weight, text, size, fill,
                  direction='rtl', script='Arab', lang='ar', tracking=0, max_w=None):
    """Draw centred text on `baseline`; HarfBuzz when available, else reshaper."""
    path = _font_file(weight)
    if path and _hb_available():
        try:
            size = int(size)
            if max_w:
                while size > 10 and shaped_width(path, text, size, direction, script, lang, tracking) > max_w:
                    size -= 3
            return draw_shaped(draw, cx, baseline, path, text, size, fill,
                               direction, script, lang, tracking)
        except Exception as e:  # never fail a store build over shaping
            print('harfbuzz shaping failed, reshaper fallback:', e, file=sys.stderr)
    f, bb = fit(draw, ar(text) if direction == 'rtl' else text, weight, size, max_w or 10 ** 9)
    draw.text((cx, baseline), ar(text) if direction == 'rtl' else text,
              font=f, fill=fill, anchor='ms')
    return bb[2] - bb[0]


# ------------------------------------------------------------------ render ---
def render(w, h):
    u = min(w, h)
    cx = w / 2
    portrait = h >= w
    wide = (w / h) >= 0.8  # square/landscape launch canvases: centre-band layout
    base = Image.new('RGBA', (w, h), WHITE + (255,))

    # icon width: 35% of screen width, clamped to 96-160dp (411dp reference)
    density = u / 411.0
    icon_w = max(96 * density, min(0.35 * w, 160 * density))
    icon_w = min(icon_w, 0.9 * u)
    if wide:  # square/landscape: size by height so the text block fits the canvas
        icon_w = min(icon_w, 0.30 * u)
    icon_cy = h * (0.40 if wide else (0.30 if portrait else 0.34))
    icon_top = icon_cy - icon_w / 2
    icon_bottom = icon_cy + icon_w / 2

    # warm glow behind the icon (light through the open door)
    gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.sqrt((gx - cx) ** 2 + (gy - icon_cy) ** 2) / (icon_w * 1.05)
    ga = (np.clip(1 - dist, 0, 1) ** 2 * 30)
    glow = np.zeros((h, w, 4), np.float32)
    glow[..., 0], glow[..., 1], glow[..., 2] = 255, 196, 128
    glow[..., 3] = ga
    base.alpha_composite(Image.fromarray(glow.astype(np.uint8)))

    # soft wine shadow under the icon
    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sw, sh_h = icon_w * 0.72, icon_w * 0.11
    sy = icon_bottom + icon_w * 0.015
    sd.ellipse([cx - sw / 2, sy - sh_h / 2, cx + sw / 2, sy + sh_h / 2], fill=BURGUNDY + (52,))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(max(3, icon_w * 0.045))))

    # the approved icon tile
    tile = icon_tile(max(2, int(round(icon_w))))
    base.alpha_composite(tile, (int(cx - icon_w / 2), int(round(icon_top))))

    d = ImageDraw.Draw(base)
    title_size = icon_w * 0.37
    title_base = icon_bottom + icon_w * 0.20 + title_size * 0.80
    draw_centered(d, cx, title_base, 'bold', 'يلا نخرج', title_size,
                  BURGUNDY + (255,), max_w=int(w * (0.58 if wide else 0.88)))

    latin_size = title_size * 0.27
    latin_base = title_base + title_size * 0.42 + latin_size * 0.80
    tracking = max(2, int(latin_size * 0.42))
    draw_centered(d, cx, latin_base, 'med', 'YALLA NAKHROG', latin_size,
                  BURGUNDY + (255,), direction='ltr', script='Latn', lang='en',
                  tracking=tracking, max_w=int(w * (0.60 if wide else 0.9)))

    # gold divider: hairline, centre diamond, hairline
    div_y = latin_base + latin_size * 1.25
    half = icon_w * 0.30
    dr_ = max(3.0, u * 0.0075)
    lw = max(2, int(u * 0.0018))
    d.line([(cx - half, div_y), (cx - dr_ * 1.9, div_y)], fill=GOLD + (255,), width=lw)
    d.line([(cx + dr_ * 1.9, div_y), (cx + half, div_y)], fill=GOLD + (255,), width=lw)
    d.polygon([(cx, div_y - dr_), (cx + dr_, div_y), (cx, div_y + dr_), (cx - dr_, div_y)],
              fill=GOLD + (255,))

    tag_size = title_size * 0.315
    tag_base = div_y + tag_size * 1.7
    draw_centered(d, cx, tag_base, 'med', 'خروجات حلوة، قريبة منك', tag_size,
                  BURGUNDY_SOFT + (255,), max_w=int(w * (0.60 if wide else 0.9)))

    city_size = title_size * 0.28
    city_base = min(h * 0.97, max(h * (0.88 if wide else 0.94), tag_base + city_size * 1.6))
    draw_centered(d, cx, city_base, 'semi', 'شبين الكوم', city_size,
                  BURGUNDY + (255,), max_w=int(w * (0.55 if wide else 0.8)))
    return base.convert('RGB')


def _save(img, path):
    path = path.resolve() if path.is_absolute() else (ROOT / path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix.lower() in ('.jpg', '.jpeg'):
        img.save(path, quality=90)
    else:
        img.save(path)
    try:
        shown = path.relative_to(ROOT)
    except ValueError:
        shown = path
    print('splash', shown, img.size, path.stat().st_size)


PWA_SIZES = [(1290, 2796), (1179, 2556), (1170, 2532), (1125, 2436), (1242, 2208), (750, 1334)]


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == '--all':
        _save(render(1242, 2732), ROOT / 'play-store/splash-2732.jpg')
        for w, h in PWA_SIZES:
            _save(render(w, h), ROOT / f'public/pwa/splash/splash-{w}x{h}.png')
        return
    if len(sys.argv) != 4:
        print(__doc__)
        raise SystemExit(2)
    out, w, h = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
    _save(render(w, h), out)


if __name__ == '__main__':
    main()
