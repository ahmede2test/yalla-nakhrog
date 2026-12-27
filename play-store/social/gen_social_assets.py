#!/usr/bin/env python3
"""Generate Yalla Nakhrog social-media brand assets (icon #2, PR #85).

Outputs (official platform sizes):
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
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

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
BURGUNDY_LIGHT = (150, 58, 64)
CREAM = (255, 250, 244)       # #FFFAF4
GOLD = (201, 162, 75)         # #C9A24B
TITLE_AR = 'يلا نخرج'
TITLE_LATIN = 'YALLA NAKHROG'
TAGLINE = 'خروجات حلوة، قريبة منك'
PLACE = 'شبين الكوم · المنوفية'


def gradient(w, h, c1=BURGUNDY, c2=BURGUNDY_LIGHT):
    """Diagonal burgundy gradient with a soft centre glow."""
    x = np.linspace(0, 1, w)[None, :]
    y = np.linspace(0, 1, h)[:, None]
    t = (x * 0.65 + y * 0.35)[:, :, None]
    a = np.array(c1, float)[None, None, :]
    b = np.array(c2, float)[None, None, :]
    img = a + (b - a) * t
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w * 0.62)) ** 2 + ((yy - h / 2) / (h * 0.62)) ** 2)
    glow = np.clip(1 - d, 0, 1)[:, :, None] * 26
    out = np.clip(img + glow, 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGB').convert('RGBA')


def confetti(draw, w, h, n=110, seed=7):
    rnd = random.Random(seed)
    for _ in range(n):
        cx, cy = rnd.randrange(w), rnd.randrange(h)
        r = rnd.randrange(3, 11)
        color = GOLD if rnd.random() < 0.55 else CREAM
        alpha = rnd.randrange(35, 115)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (alpha,))


def paste_glyph(img, px, cx, cy):
    """Transparent door glyph ('fg' raster) centred at (cx, cy); the glyph
    itself occupies roughly the central 55% of the canvas."""
    tile = icon(px, 'fg').convert('RGBA')
    img.alpha_composite(tile, (int(cx - px / 2), int(cy - px / 2)))
    return tile


def paste_icon(img, px, cx, cy):
    tile = icon(px, 'full').convert('RGBA')
    img.alpha_composite(tile, (int(cx - px / 2), int(cy - px / 2)))
    return tile


def latin(draw, cx, baseline, size, fill, tracking=10):
    return draw_centered(draw, cx, baseline, 'semi', TITLE_LATIN, size, fill,
                         direction='ltr', script='Latn', lang='en', tracking=tracking)


def divider(draw, cx, y, half=110, color=GOLD, width=5):
    draw.line([(cx - half, y), (cx + half, y)], fill=color + (255,), width=width)


def lockup_center(img, cx, top, icon_px, title_px, latin_px, tag_px, place_px=None):
    """Centred vertical lockup; returns the y just below the lockup."""
    draw = ImageDraw.Draw(img)
    paste_glyph(img, icon_px, cx, top + icon_px / 2)
    y = top + icon_px * 0.82 + title_px * 0.95
    draw_centered(draw, cx, y, 'bold', TITLE_AR, title_px, CREAM + (255,))
    y += title_px * 0.42 + latin_px * 0.9
    latin(draw, cx, y, latin_px, GOLD + (255,))
    y += title_px * 0.34
    divider(draw, cx, y)
    y += tag_px * 1.05
    draw_centered(draw, cx, y, 'med', TAGLINE, tag_px, CREAM + (255,))
    if place_px:
        y += place_px * 1.2
        draw_centered(draw, cx, y, 'semi', PLACE, place_px, GOLD + (255,))
    return y


def lockup_side(img, cx, cy, icon_px, title_px, latin_px, tag_px):
    """Horizontal lockup (icon + text side by side) centred at (cx, cy)."""
    draw = ImageDraw.Draw(img)
    title_w = _gs.shaped_width(_gs._font_file('bold'), TITLE_AR, title_px, 'rtl', 'Arab', 'ar')
    gap = title_px * 0.5
    total_w = icon_px + gap + title_w
    ix = cx - total_w / 2 + icon_px / 2
    paste_glyph(img, icon_px, ix, cy)
    tx = cx - total_w / 2 + icon_px + gap + title_w / 2
    y = cy - title_px * 0.42
    draw_centered(draw, tx, y, 'bold', TITLE_AR, title_px, CREAM + (255,))
    y += title_px * 0.4 + latin_px * 0.95
    draw_centered(draw, tx, y, 'semi', TITLE_LATIN, latin_px, GOLD + (255,),
                  direction='ltr', script='Latn', lang='en', tracking=8)
    y += latin_px * 0.6 + tag_px * 0.95
    draw_centered(draw, tx, y, 'med', TAGLINE, tag_px, CREAM + (255,))


def save(img, name):
    path = HERE / name
    img.convert('RGB').save(path)
    print('saved', path.name, img.size)


def main():
    # 1) Avatar — full-bleed icon tile (platforms circle-crop it safely)
    save(icon(1024, 'full'), 'avatar-1024.png')

    # 2) Facebook page cover 1640x924 — centred lockup
    img = gradient(1640, 924)
    confetti(ImageDraw.Draw(img), 1640, 924)
    lockup_center(img, 820, 58, 520, 140, 44, 54, 40)
    save(img, 'facebook-cover.png')

    # 3) YouTube banner 2560x1440 — horizontal lockup inside safe area
    img = gradient(2560, 1440)
    confetti(ImageDraw.Draw(img), 2560, 1440, n=150, seed=11)
    lockup_side(img, 1280, 720, 380, 118, 40, 50)
    save(img, 'youtube-banner.png')

    # 4) X header 1500x500 — horizontal lockup, bottom-left kept clear for avatar
    img = gradient(1500, 500)
    confetti(ImageDraw.Draw(img), 1500, 500, n=70, seed=23)
    lockup_side(img, 830, 250, 420, 112, 38, 46)
    save(img, 'x-header.png')

    # 5) Launch post 1080x1080 — light cream canvas
    img = Image.new('RGBA', (1080, 1080), CREAM + (255,))
    draw = ImageDraw.Draw(img)
    confetti(draw, 1080, 1080, n=80, seed=5)
    paste_icon(img, 380, 540, 255)
    draw_centered(draw, 540, 640, 'bold', 'أهلاً بيكم في يلا نخرج', 88, BURGUNDY + (255,))
    draw_centered(draw, 540, 735, 'semi', 'خروجات شبين الكوم والمنوفية في مكان واحد', 50, (90, 60, 55, 255))
    divider(draw, 540, 795, half=130, width=6)
    draw_centered(draw, 540, 885, 'med', 'مطاعم · كافيهات · أماكن حلوة', 52, BURGUNDY + (255,))
    draw_centered(draw, 540, 985, 'semi', 'ضيف مكانك مجانًا — اللينك في البايو', 44, GOLD + (255,))
    save(img, 'launch-post-1080.png')

    # 6) Story / reel cover 1080x1920 — burgundy vertical
    img = gradient(1080, 1920)
    confetti(ImageDraw.Draw(img), 1080, 1920, n=130, seed=31)
    draw = ImageDraw.Draw(img)
    paste_glyph(img, 760, 540, 430)
    draw_centered(draw, 540, 815, 'bold', 'خروجة النهاردة؟', 118, CREAM + (255,))
    draw_centered(draw, 540, 960, 'bold', TITLE_AR, 96, GOLD + (255,))
    divider(draw, 540, 1030, half=140, width=6)
    draw_centered(draw, 540, 1145, 'med', 'مطاعم · كافيهات · أماكن حلوة في شبين', 54, CREAM + (255,))
    draw_centered(draw, 540, 1720, 'semi', 'تابعنا — اللينك في البايو', 50, GOLD + (255,))
    save(img, 'story-1080x1920.png')


if __name__ == '__main__':
    main()
