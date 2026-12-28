#!/usr/bin/env python3
"""Generate Yalla Nakhrog social-media brand assets (icon #2, PR #85/#88).

v2 (PR #88, owner-requested "distinctive" covers): warm real cafe photo
(public/images/cafe-2.webp) under a burgundy wash, the door glyph inside
a glowing gold double-ring badge, soft text shadows. Same lockup copy
and the same official output sizes as v1:

  avatar-1024.png            1024x1024  profile picture (FB/IG/TikTok/X/WhatsApp/YouTube)
  facebook-cover.png         1640x924   Facebook page cover
  youtube-banner.png         2560x1440  YouTube channel banner (lockup inside the 1235x338 safe area)
  x-header.png               1500x500   X (Twitter) header
  launch-post-1080.png       1080x1080  first post square (Facebook/Instagram/LinkedIn)
  story-1080x1920.png        1080x1920  story/reel cover frame (Instagram/Facebook/TikTok)

Arabic text is shaped with HarfBuzz via gen-splash.draw_centered (same
pipeline as the store splash). Run:
  PYTHONPATH=/tmp/pylibs python3 play-store/social/gen_social_assets.py
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PLAY = HERE.parent
ROOT = PLAY.parent
sys.path.insert(0, str(PLAY))
from gen_brand_assets import icon  # noqa: E402

_spec = importlib.util.spec_from_file_location('gen_splash', PLAY / 'gen-splash.py')
_gs = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_gs)
draw_centered = _gs.draw_centered

BURGUNDY = (125, 45, 50)      # #7D2D32
DARK = (32, 9, 12)            # text shadow
CREAM = (255, 250, 244)       # #FFFAF4
GOLD = (201, 162, 75)         # #C9A24B
TITLE_AR = 'يلا نخرج'
TITLE_LATIN = 'YALLA NAKHROG'
TAGLINE = 'خروجات حلوة، قريبة منك'
PLACE = 'شبين الكوم · المنوفية'
PHOTO = ROOT / 'public/images/cafe-2.webp'


# ---------------------------------------------------------------- helpers
def crop_cover(w, h, fx=0.5, fy=0.55):
    """Warm cafe photo cropped to exactly w×h around a focus point."""
    src = Image.open(PHOTO).convert('RGB')
    iw, ih = src.size
    scale = max(w / iw, h / ih)
    nw, nh = int(iw * scale + 0.5), int(ih * scale + 0.5)
    src = src.resize((nw, nh), Image.LANCZOS)
    left = min(max(int((nw - w) * fx), 0), nw - w)
    top = min(max(int((nh - h) * fy), 0), nh - h)
    return src.crop((left, top, left + w, top + h)).convert('RGBA')


def wash(img, mode, cx=None, cy=None):
    """Burgundy wash over the photo so cream/gold text stays readable."""
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    if mode == 'bottom':                       # strong at the bottom
        a = 0.16 + 0.72 * (yy / h) ** 1.4
    elif mode == 'cover':                      # overall + centre pool
        ccx = w / 2 if cx is None else cx
        ccy = h * 0.52 if cy is None else cy
        d = np.sqrt(((xx - ccx) / (w * 0.42)) ** 2 + ((yy - ccy) / (h * 0.42)) ** 2)
        a = 0.34 + 0.85 * np.clip(1 - d, 0, 1) ** 1.5 + 0.30 * (yy / h)
    else:                                      # 'side': even wash + centre pool
        ccx = w / 2 if cx is None else cx
        ccy = h / 2 if cy is None else cy
        d = np.sqrt(((xx - ccx) / (w * 0.40)) ** 2 + ((yy - ccy) / (h * 0.55)) ** 2)
        a = 0.42 + 0.75 * np.clip(1 - d, 0, 1) ** 1.5
    a = np.clip(a, 0, 0.93)[:, :, None]
    base = np.array(img.convert('RGB'), float)
    burg = np.array(BURGUNDY, float)[None, None, :]
    out = burg * a + base * (1 - a)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')


def paste_glyph(img, px, cx, cy):
    """Transparent door glyph ('fg' raster); glyph ≈ central 55% of canvas."""
    tile = icon(px, 'fg').convert('RGBA')
    img.alpha_composite(tile, (int(cx - px / 2), int(cy - px / 2)))
    return tile


def sparkle(draw, cx, cy, s, color=GOLD + (255,)):
    draw.line([(cx - s, cy), (cx + s, cy)], fill=color, width=4)
    draw.line([(cx, cy - s), (cx, cy + s)], fill=color, width=4)
    draw.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=color)


def ring_badge(img, cx, cy, r):
    """Door glyph inside a glowing gold double ring, with sparkles."""
    glow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - r * 1.22, cy - r * 1.22, cx + r * 1.22, cy + r * 1.22],
               fill=GOLD + (52,))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(28)))
    paste_glyph(img, int(r * 2.6), cx, cy)
    draw = ImageDraw.Draw(img)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=GOLD + (255,),
                 width=max(4, r // 20))
    r2 = r * 0.87
    draw.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline=GOLD + (170,),
                 width=max(2, r // 45))
    sparkle(draw, cx - r * 1.28, cy - r * 0.62, max(7, r // 12))
    sparkle(draw, cx + r * 1.22, cy + r * 0.48, max(6, r // 15))
    sparkle(draw, cx + r * 0.55, cy - r * 1.30, max(5, r // 18))


def shadow_text(draw, cx, baseline, weight, text, size, fill, **kw):
    draw_centered(draw, cx + 3, baseline + 4, weight, text, size, DARK + (165,), **kw)
    return draw_centered(draw, cx, baseline, weight, text, size, fill, **kw)


def latin(draw, cx, baseline, size, fill, tracking=10):
    return shadow_text(draw, cx, baseline, 'semi', TITLE_LATIN, size, fill,
                       direction='ltr', script='Latn', lang='en', tracking=tracking)


def divider(draw, cx, y, half=120, width=5):
    draw.line([(cx - half, y), (cx + half, y)], fill=GOLD + (255,), width=width)
    draw.ellipse([cx - 6, y - 6, cx + 6, y + 6], fill=GOLD + (255,))


def lockup_center(img, cx, badge_cy, r, title_px, latin_px, tag_px, place_px=None):
    draw = ImageDraw.Draw(img)
    ring_badge(img, cx, badge_cy, r)
    y = badge_cy + r + title_px * 0.98
    shadow_text(draw, cx, y, 'bold', TITLE_AR, title_px, CREAM + (255,))
    y += title_px * 0.42 + latin_px * 0.9
    latin(draw, cx, y, latin_px, GOLD + (255,))
    y += title_px * 0.36
    divider(draw, cx, y)
    y += tag_px * 1.05
    shadow_text(draw, cx, y, 'med', TAGLINE, tag_px, CREAM + (255,))
    if place_px:
        y += place_px * 1.2
        shadow_text(draw, cx, y, 'semi', PLACE, place_px, GOLD + (255,))
    return y


def lockup_side(img, cx, cy, r, title_px, latin_px, tag_px):
    """Horizontal lockup (ring badge + text) centred at (cx, cy)."""
    draw = ImageDraw.Draw(img)
    title_w = _gs.shaped_width(_gs._font_file('bold'), TITLE_AR, title_px, 'rtl', 'Arab', 'ar')
    gap = title_px * 0.55
    total_w = r * 2 + gap + title_w
    ix = cx - total_w / 2 + r
    ring_badge(img, ix, cy, r)
    tx = cx - total_w / 2 + r * 2 + gap + title_w / 2
    y = cy - title_px * 0.40
    shadow_text(draw, tx, y, 'bold', TITLE_AR, title_px, CREAM + (255,))
    y += title_px * 0.40 + latin_px * 0.95
    latin(draw, tx, y, latin_px, GOLD + (255,), tracking=8)
    y += latin_px * 0.6 + tag_px * 0.95
    shadow_text(draw, tx, y, 'med', TAGLINE, tag_px, CREAM + (255,))


def panel_canvas(w, h, photo_frac, fy=0.55):
    """Editorial split: photo on top fading into a burgundy panel below."""
    photo_h = int(h * photo_frac)
    top_c = np.array((143, 49, 53), float)     # #8F3135
    bot_c = np.array((93, 33, 37), float)      # deep burgundy
    grad = np.linspace(0, 1, h)[:, None, None] * np.ones((1, w, 1))
    arr = top_c[None, None, :] + (bot_c - top_c)[None, None, :] * grad
    canvas = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    photo = crop_cover(w, photo_h, fy=fy)
    canvas.alpha_composite(photo, (0, 0))
    # fade the photo's bottom edge into the panel colour
    pa = np.array(canvas, float)
    fade = 190
    for i in range(fade):
        y = photo_h - fade + i
        t = i / fade
        a = t * t * (3 - 2 * t)
        row_burg = top_c + (bot_c - top_c) * (y / h)
        burg4 = np.concatenate([row_burg, [255.0]])[None, :]
        pa[y] = burg4 * a + pa[y] * (1 - a)
    return Image.fromarray(np.clip(pa, 0, 255).astype(np.uint8), 'RGBA'), photo_h


def pill_text(draw, cx, cy, text, size, fill=CREAM + (255,)):
    """Gold-outlined pill with centred text (fixed-width safe)."""
    path = _gs._font_file('semi')
    tw = _gs.shaped_width(path, text, size, 'rtl', 'Arab', 'ar')
    pad_x, hh = 46, size * 1.95
    draw.rounded_rectangle([cx - tw / 2 - pad_x, cy - hh / 2, cx + tw / 2 + pad_x, cy + hh / 2],
                           radius=hh / 2, outline=GOLD + (255,), width=3)
    draw_centered(draw, cx, cy + size * 0.36, 'semi', text, size, fill)


def save(img, name):
    path = HERE / name
    img.convert('RGB').save(path)
    print('saved', path.name, img.size)


def main():
    # 1) Avatar — full-bleed icon tile (platforms circle-crop it safely)
    save(icon(1024, 'full'), 'avatar-1024.png')

    # 2) Facebook page cover 1640x924 — photo + centred ring lockup
    img = wash(crop_cover(1640, 924, fy=0.62), 'cover')
    lockup_center(img, 820, 296, 132, 158, 46, 54, 40)
    save(img, 'facebook-cover.png')

    # 3) YouTube banner 2560x1440 — horizontal lockup inside safe area
    img = wash(crop_cover(2560, 1440, fy=0.58), 'side')
    lockup_side(img, 1280, 720, 118, 118, 40, 50)
    save(img, 'youtube-banner.png')

    # 4) X header 1500x500 — horizontal lockup, bottom-left kept clear for avatar
    img = wash(crop_cover(1500, 500, fy=0.60), 'side')
    lockup_side(img, 840, 250, 104, 112, 38, 46)
    save(img, 'x-header.png')

    # 5) Launch post 1080x1080 — editorial split (photo top, burgundy panel)
    img, ph = panel_canvas(1080, 1080, 0.60, fy=0.55)
    draw = ImageDraw.Draw(img)
    ring_badge(img, 540, ph, 128)
    shadow_text(draw, 540, ph + 196, 'bold', 'أهلاً بيكم في يلا نخرج', 84, CREAM + (255,))
    divider(draw, 540, ph + 242, half=120, width=5)
    shadow_text(draw, 540, ph + 298, 'med', 'خروجات شبين الكوم والمنوفية في مكان واحد', 46, CREAM + (255,))
    pill_text(draw, 540, ph + 372, 'ضيف مكانك مجانًا — اللينك في البايو', 42)
    save(img, 'launch-post-1080.png')

    # 6) Story / reel cover 1080x1920 — editorial split, vertical rhythm
    img, ph = panel_canvas(1080, 1920, 0.52, fy=0.42)
    draw = ImageDraw.Draw(img)
    ring_badge(img, 540, ph, 150)
    shadow_text(draw, 540, ph + 255, 'bold', 'خروجة النهاردة؟', 112, CREAM + (255,))
    shadow_text(draw, 540, ph + 375, 'bold', TITLE_AR, 92, GOLD + (255,))
    divider(draw, 540, ph + 425, half=130, width=6)
    shadow_text(draw, 540, ph + 528, 'med', 'مطاعم · كافيهات · أماكن حلوة في شبين', 52, CREAM + (255,))
    pill_text(draw, 540, ph + 745, 'تابعنا — اللينك في البايو', 48)
    save(img, 'story-1080x1920.png')


if __name__ == '__main__':
    main()
