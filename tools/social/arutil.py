from arabic_reshaper import ArabicReshaper, config_for_true_type_font
from bidi.algorithm import get_display
from PIL import ImageFont
_cache={}
def reshaper(font_path):
    if font_path not in _cache:
        _cache[font_path]=ArabicReshaper(config_for_true_type_font(font_path))
    return _cache[font_path]
def ar(text,font_path):
    return get_display(reshaper(font_path).reshape(text))
def font(path,size):
    key=(path,size)
    if key not in _cache: _cache[key]=ImageFont.truetype(path,size)
    return _cache[key]
