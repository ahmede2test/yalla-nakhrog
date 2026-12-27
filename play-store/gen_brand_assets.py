#!/usr/bin/env python3
"""Generate the approved Yalla Nakhrog app icon (#2) at every required size.

One master artwork (cream open door + warm amber slab + plus, on deep wine)
rendered from a single vector-style drawing, then rasterised to:
  - PWA install icons (public/pwa/icon-*.png, opaque full-bleed)
  - maskable icon (opaque, artwork scaled inside the safe zone)
  - favicon.ico, brand/icon.png
  - Android legacy + adaptive foreground + monochrome (play-store/app-icons)
  - iOS AppIcon set (alpha-free, full-bleed)

Artwork bounding box is ~48% x 56% of the tile, inside Android's 66dp safe
area of the 108dp adaptive canvas (61.1%), so launchers cannot crop the door
or the plus on any mask shape. The splash generator imports `icon_tile`.
"""
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
MASTER = 2048

CREAM = (255, 246, 233)
WINE_TOP = np.array([151, 56, 62], np.float32)     # #97383E
WINE_BOT = np.array([124, 39, 45], np.float32)     # #7C272D
SLAB_TOP = np.array([248, 188, 114], np.float32)   # #F8BC72
SLAB_BOT = np.array([239, 143, 69], np.float32)    # #EF8F45
IN_TOP = np.array([206, 116, 57], np.float32)      # #CE7439
IN_BOT = np.array([168, 83, 36], np.float32)       # #A85324


def _vgrad(size, top, bot):
    """Vertical gradient RGBA array (size x size)."""
    t = np.linspace(0, 1, size, dtype=np.float32)[:, None]
    arr = top[None, :] * (1 - t) + bot[None, :] * t
    arr = np.repeat(arr[:, None, :], size, axis=1)
    out = np.zeros((size, size, 4), np.float32)
    out[..., :3] = arr
    out[..., 3] = 255
    return out


def _arch(cx, top_y, r, bottom, unit):
    """Polyline of an arch door outline (unit=1000 space, scaled to px)."""
    pts = [(cx - r, bottom), (cx - r, top_y)]
    for i in range(1, 25):
        th = np.pi - (np.pi * i / 24)
        pts.append((cx + r * np.cos(th), top_y - r * np.sin(th)))
    pts.append((cx + r, top_y))
    pts.append((cx + r, bottom))
    return [(x * unit, y * unit) for x, y in pts]


def _art_layer(size, mono=False):
    """Door + slab + plus artwork on transparent, sized `size` px (1000-unit design)."""
    u = size / 1000.0
    art = Image.new('RGBA', (size, size), (0, 0, 0, 0))

    if not mono:
        # warm interior behind the open slab
        mask = Image.new('L', (size, size), 0)
        md = ImageDraw.Draw(mask)
        md.polygon(_arch(500, 362, 123, 760, u), fill=255)
        grad = Image.fromarray(_vgrad(size, IN_TOP, IN_BOT).astype(np.uint8))
        art.paste(grad, (0, 0), mask)
        # amber door slab (open, in perspective)
        smask = Image.new('L', (size, size), 0)
        sd = ImageDraw.Draw(smask)
        slab = [(408, 332), (562, 376), (562, 716), (408, 758)]
        sd.polygon([(x * u, y * u) for x, y in slab], fill=255)
        sgrad = Image.fromarray(_vgrad(size, SLAB_TOP, SLAB_BOT).astype(np.uint8))
        art.paste(sgrad, (0, 0), smask)
        d = ImageDraw.Draw(art)
        d.line([(x * u, y * u) for x, y in slab + [slab[0]]], fill=CREAM + (255,),
               width=max(2, int(20 * u)), joint='curve')
        frame_fill = CREAM + (255,)
        knob_fill = (124, 39, 45, 255)
    else:
        d = ImageDraw.Draw(art)
        slab = [(408, 332), (562, 376), (562, 716), (408, 758)]
        d.polygon([(x * u, y * u) for x, y in slab], fill=(0, 0, 0, 255))
        frame_fill = (0, 0, 0, 255)
        knob_fill = None

    # door frame arch + threshold
    d.line(_arch(500, 360, 140, 760, u), fill=frame_fill, width=max(2, int(34 * u)), joint='curve')
    d.line([(300 * u, 760 * u), (700 * u, 760 * u)], fill=frame_fill,
           width=max(2, int(34 * u)))
    for x in (360, 640):  # round caps at frame feet
        r = 17 * u
        d.ellipse([x * u - r, 760 * u - r, x * u + r, 760 * u + r], fill=frame_fill)
    # knob
    kx, ky, kr = 530 * u, 550 * u, 20 * u
    if knob_fill:
        d.ellipse([kx - kr, ky - kr, kx + kr, ky + kr], fill=knob_fill)
    else:  # monochrome: punch the knob out as a hole
        alpha = art.split()[3]
        ad = ImageDraw.Draw(alpha)
        ad.ellipse([kx - kr, ky - kr, kx + kr, ky + kr], fill=0)
        art.putalpha(alpha)
    # plus mark, upper left
    px, py, arm, w = 296 * u, 276 * u, 48 * u, max(2, int(30 * u))
    d.line([(px, py - arm), (px, py + arm)], fill=frame_fill, width=w)
    d.line([(px - arm, py), (px + arm, py)], fill=frame_fill, width=w)
    r = w / 2
    for cxp, cyp in [(px, py - arm), (px, py + arm), (px - arm, py), (px + arm, py)]:
        d.ellipse([cxp - r, cyp - r, cxp + r, cyp + r], fill=frame_fill)
    return art


def _glow(size, peak):
    """Soft warm radial glow centred behind the door."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    d = np.sqrt((xx - 0.5 * size) ** 2 + (yy - 0.47 * size) ** 2) / (0.36 * size)
    a = (np.clip(1 - d, 0, 1) ** 2) * peak
    out = np.zeros((size, size, 4), np.float32)
    out[..., 0], out[..., 1], out[..., 2] = 255, 196, 128
    out[..., 3] = a
    return Image.fromarray(out.astype(np.uint8))


def _master(mode):
    size = MASTER
    if mode == 'tile':
        base = Image.fromarray(_vgrad(size, WINE_TOP, WINE_BOT).astype(np.uint8))
        # gentle radial lightening toward the top centre
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
        d = np.sqrt((xx - 0.5 * size) ** 2 + (yy - 0.30 * size) ** 2) / (0.85 * size)
        lift = (np.clip(1 - d, 0, 1) ** 2 * 14)[..., None]
        arr = np.asarray(base.convert('RGB')).astype(np.float32) + lift * np.array([1.0, 0.75, 0.55], np.float32)
        base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
        base.alpha_composite(_glow(size, 56))
        base.alpha_composite(_art_layer(size))
        # rounded-tile clip (transparent corners) for splash use
        u = size / 1000.0
        clip = Image.new('L', (size, size), 0)
        ImageDraw.Draw(clip).rounded_rectangle([0, 0, size - 1, size - 1],
                                               radius=220 * u, fill=255)
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.paste(base, (0, 0), clip)
        return out
    if mode in ('full', 'maskable'):
        base = Image.fromarray(_vgrad(size, WINE_TOP, WINE_BOT).astype(np.uint8))
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
        d = np.sqrt((xx - 0.5 * size) ** 2 + (yy - 0.30 * size) ** 2) / (0.85 * size)
        lift = (np.clip(1 - d, 0, 1) ** 2 * 14)[..., None]
        arr = np.asarray(base.convert('RGB')).astype(np.float32) + lift * np.array([1.0, 0.75, 0.55], np.float32)
        base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
        base.alpha_composite(_glow(size, 56))
        art = _art_layer(size)
        if mode == 'maskable':  # shrink artwork a touch deeper into the safe zone
            small = art.resize((int(size * 0.84), int(size * 0.84)), Image.LANCZOS)
            art = Image.new('RGBA', (size, size), (0, 0, 0, 0))
            off = (size - small.size[0]) // 2
            art.alpha_composite(small, (off, off))
        base.alpha_composite(art)
        return base
    if mode == 'fg':
        base = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        base.alpha_composite(_glow(size, 30))
        base.alpha_composite(_art_layer(size))
        return base
    if mode == 'mono':
        return _art_layer(size, mono=True)
    raise ValueError(mode)


_CACHE = {}


def icon(px, mode='full'):
    """Rasterise the approved icon at `px` (square). Modes: full/maskable/fg/mono/tile."""
    if mode not in _CACHE:
        _CACHE[mode] = _master(mode)
    if px == MASTER:
        return _CACHE[mode].copy()
    return _CACHE[mode].resize((px, px), Image.LANCZOS)


def icon_tile(px):
    """Rounded-corner tile with transparent corners (for splash compositing)."""
    return icon(px, 'tile')


def _save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print('icon', path.relative_to(ROOT), img.size)


def main():
    pwa = ROOT / 'public/pwa'
    for s in (72, 96, 128, 144, 152, 180, 192, 384, 512):
        _save(icon(s, 'full'), pwa / f'icon-{s}.png')
    _save(icon(512, 'maskable'), pwa / 'maskable-512.png')
    icon(256, 'full').save(ROOT / 'public/favicon.ico',
                           sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print('icon public/favicon.ico (16..256)')
    _save(icon(512, 'full'), ROOT / 'public/brand/icon.png')

    densities = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    android = ROOT / 'play-store/app-icons/android'
    for name, px in densities.items():
        folder = android / f'mipmap-{name}'
        _save(icon(px, 'full'), folder / 'ic_launcher.png')
        _save(icon(px, 'full'), folder / 'ic_launcher_round.png')
        fg_px = px * 108 // 48  # adaptive canvas is 108dp vs legacy 48dp
        _save(icon(fg_px, 'fg'), folder / 'ic_launcher_foreground.png')
        _save(icon(fg_px, 'mono'), folder / 'ic_launcher_foreground_monochrome.png')

    ios = ROOT / 'play-store/app-icons/ios/AppIcon.appiconset'
    for png in sorted(ios.glob('*.png')):
        m = re.match(r'Icon-(\d+)(?:@(\d+)x)?\.png$', png.name)
        if not m:
            continue
        px = int(m.group(1)) * int(m.group(2) or 1)
        _save(icon(px, 'full'), png)


if __name__ == '__main__':
    main()
