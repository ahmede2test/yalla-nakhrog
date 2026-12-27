#!/usr/bin/env python3
"""Render the branded Yalla Nakhrog splash at any size (PR #73).

Usage:
  python3 gen-splash.py OUT.png W H   # single size (used by the iOS store job)
  python3 gen-splash.py --all         # repo assets: splash-2732.jpg + public/pwa/splash/*.png

Composition scales by u=min(w,h) with fit-to-width text, so portrait
phones never clip the wordmark (the PR #71 center-crop clipped it).
"""
import os, sys, random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
    _r = arabic_reshaper.ArabicReshaper(configuration={'delete_harakat': False})
    def ar(s): return get_display(_r.reshape(s))
except Exception:
    def ar(s): return s

ROOT = Path(__file__).resolve().parent.parent
CREAM = (253, 246, 236)

def _font_file(bold):
    names = ['DejaVuSans-Bold.ttf', 'DejaVuSans.ttf'] if bold else ['DejaVuSans.ttf', 'DejaVuSans-Bold.ttf']
    env = os.environ.get('YN_FONT_BOLD' if bold else 'YN_FONT_REG')
    if env and Path(env).exists():
        return env
    bases = [Path('/usr/share/fonts/truetype/dejavu')]
    try:
        import matplotlib
        bases.append(Path(matplotlib.get_data_path()) / 'fonts' / 'ttf')
    except Exception:
        pass
    for b in bases:
        for n in names:
            p = b / n
            if p.exists():
                return str(p)
    return None

def font(bold, size):
    p = _font_file(bold)
    if p:
        return ImageFont.truetype(p, max(8, int(size)))
    try:
        return ImageFont.load_default(size=max(8, int(size)))
    except TypeError:
        return ImageFont.load_default()

def fit(draw, text, bold, size, max_w):
    while size > 10:
        f = font(bold, size)
        bb = draw.textbbox((0, 0), text, font=f)
        if bb[2] - bb[0] <= max_w:
            return f, bb
        size -= 2
    f = font(bold, size)
    return f, draw.textbbox((0, 0), text, font=f)

def render(w, h):
    u = min(w, h); k = u / 2732.0
    a = w / h
    t = min(1.0, max(0.0, (a - 0.46) / 0.54))  # 0=portrait phone, 1=square/landscape

    # background: diagonal wine gradient + radial glow
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    tt = ((xx / w) + (yy / h)) / 2.0
    c1 = np.array([158, 54, 52], np.float32); c2 = np.array([112, 33, 37], np.float32); c3 = np.array([54, 18, 22], np.float32)
    arr = np.zeros((h, w, 3), np.float32)
    m1 = tt < 0.5
    arr[m1] = c1 + (c2 - c1) * (tt[m1] / 0.5)[..., None]
    arr[~m1] = c2 + (c3 - c2) * ((tt[~m1] - 0.5) / 0.5)[..., None]
    d = np.sqrt((xx - 0.5 * w) ** 2 + (yy - 0.34 * h) ** 2) / (0.62 * max(w, h))
    glowv = np.clip(1 - d, 0, 1) ** 2 * 30
    arr += glowv[..., None] * np.array([1.0, 0.88, 0.66], np.float32)
    base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')

    # bokeh + corner rings
    ov = Image.new('RGBA', (w, h), (0, 0, 0, 0)); dr = ImageDraw.Draw(ov)
    random.seed(71)
    for _ in range(52):
        r = random.randint(18, 175) * k + 4
        x = random.random() * w; y = random.random() * h
        dr.ellipse([x - r, y - r, x + r, y + r], fill=CREAM + (random.randint(5, 17),))
    for (fx, fy, fr, al) in [(1.02, -0.10, 560, 30), (-0.06, 1.08, 640, 24)]:
        cx0, cy0, r0 = fx * w, fy * h, fr * k + 10
        dr.ellipse([cx0 - r0, cy0 - r0, cx0 + r0, cy0 + r0], outline=CREAM + (al,), width=max(2, int(9 * k + 1)))
    base.alpha_composite(ov)

    # icon + shadow + glow + rings
    cx, cy = w // 2, int(h * (0.28 + 0.06 * t))
    isz = int(0.32 * u)
    # portrait phones: icon fills half the width so it reads bold and rich
    if a < 0.8:
        isz = int(0.52 * w)
    icon = Image.open(ROOT / 'public/pwa/icon-512.png').convert('RGBA').resize((isz, isz), Image.LANCZOS)
    _a = icon.split()[3]
    _rgb = ImageEnhance.Brightness(icon.convert('RGB')).enhance(1.13)
    _rgb = ImageEnhance.Color(_rgb).enhance(1.14)
    icon = _rgb.convert('RGBA'); icon.putalpha(_a)
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sh = Image.new('RGBA', icon.size, (0, 0, 0, 0)); sh.paste((16, 3, 5, 165), (0, 0, *icon.size), icon.split()[3])
    shadow.alpha_composite(sh, (cx - isz // 2, cy - isz // 2 + int(58 * k) + 8))
    base.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(max(4, int(58 * k + 2)))))
    gl = Image.new('RGBA', (w, h), (0, 0, 0, 0)); gd = ImageDraw.Draw(gl)
    gr = isz * 0.72
    gd.ellipse([cx - gr, cy - gr, cx + gr, cy + gr], fill=(255, 226, 180, 64))
    base.alpha_composite(gl.filter(ImageFilter.GaussianBlur(max(6, int(90 * k + 3)))))
    base.alpha_composite(icon, (cx - isz // 2, cy - isz // 2))
    rings = Image.new('RGBA', (w, h), (0, 0, 0, 0)); rd = ImageDraw.Draw(rings)
    GOLD = (232, 192, 122)
    for extra, wd, al, col in [(36, 10, 165, CREAM), (94, 7, 105, CREAM), (152, 4, 62, CREAM), (196, 5, 205, GOLD)]:
        r = isz // 2 + int(extra * k) + 4
        rd.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (al,), width=max(1, int(wd * k + 1)))
    base.alpha_composite(rings)

    def centered(y, text, bold, size, fill, shadow=False):
        lay = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
        f, bb = fit(ld, text, bold, size, int(w * 0.9))
        x = (w - (bb[2] - bb[0])) // 2 - bb[0]
        yy0 = int(y - bb[1])
        if shadow:
            ld.text((x, yy0 + max(2, int(12 * k))), text, font=f, fill=(30, 5, 8, 70))
            lay = lay.filter(ImageFilter.GaussianBlur(max(2, int(9 * k + 1))))
            ld = ImageDraw.Draw(lay)
        ld.text((x, yy0), text, font=f, fill=fill)
        base.alpha_composite(lay)

    centered(h * (0.47 + 0.115 * t), ar('يلا نخرج'), True, 0.138 * u, CREAM + (255,), shadow=True)
    centered(h * (0.545 + 0.17 * t), ar('دليلك للخروجات الحلوة في شبين الكوم'), False, 0.0465 * u, CREAM + (236,))
    # divider
    dy = int(h * (0.605 + 0.187 * t))
    div = Image.new('RGBA', (w, h), (0, 0, 0, 0)); dd = ImageDraw.Draw(div)
    half = int(0.075 * u); dh = max(1, int(5 * k)); dia = max(3, int(17 * k))
    dd.line([cx - half, dy, cx - dia * 2, dy], fill=(232, 192, 122, 150), width=dh)
    dd.line([cx + dia * 2, dy, cx + half, dy], fill=(232, 192, 122, 150), width=dh)
    dd.polygon([(cx, dy - dia), (cx + dia, dy), (cx, dy + dia), (cx - dia, dy)], fill=(232, 192, 122, 230))
    base.alpha_composite(div)
    centered(h * (0.645 + 0.183 * t), 'Y A L L A   N A K H R O G', True, 0.027 * u, CREAM + (168,))
    # dots
    dots = Image.new('RGBA', (w, h), (0, 0, 0, 0)); td2 = ImageDraw.Draw(dots)
    ty = int(h * (0.71 + 0.182 * t)); rr = max(2, int(17 * k)); gap = max(6, int(68 * k))
    for i, (al, col) in enumerate([(115, CREAM), (240, (232, 192, 122)), (115, CREAM)]):
        x = cx + (i - 1) * gap
        td2.ellipse([x - rr, ty - rr, x + rr, ty + rr], fill=col + (al,))
    base.alpha_composite(dots)
    return base.convert('RGB')

def main():
    if len(sys.argv) >= 2 and sys.argv[1] == '--all':
        render(2732, 2732).save(ROOT / 'play-store/splash-2732.jpg', quality=90)
        print('saved play-store/splash-2732.jpg')
        for name, tw, th in [('splash-750x1334.png',750,1334),('splash-1125x2436.png',1125,2436),('splash-1170x2532.png',1170,2532),
                             ('splash-1179x2556.png',1179,2556),('splash-1242x2208.png',1242,2208),('splash-1290x2796.png',1290,2796)]:
            render(tw, th).save(ROOT / 'public/pwa/splash' / name)
            print('saved', name)
    elif len(sys.argv) == 4:
        out, w, h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
        render(w, h).save(out)
        print('saved', out, w, h)
    else:
        print(__doc__); sys.exit(2)

if __name__ == '__main__':
    main()
