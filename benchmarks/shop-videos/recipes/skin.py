from pathlib import Path
from PIL import ImageFont
from retina import DENSITY, FONT_SCALE
import json
from functools import lru_cache
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "assets"
FONTS = ASSETS / "fonts"
HEADINGS = ASSETS / "headings"
heading_index = json.loads((HEADINGS / "index.json").read_text())
PAPER, INK, SECONDARY, MUTED, BORDER = (
    "#ffffff",
    "#09090b",
    "#27272a",
    "#606069",
    "#e4e4e7",
)
VIOLET, GRAPHITE = "#7008e7", "#52525b"
GREEN, RED = "#006045", "#9f0712"


def mono(size, weight=400):
    return ImageFont.truetype(
        str(FONTS / ("PlexMedium.ttf" if weight == 500 else "PlexRegular.ttf")),
        size * FONT_SCALE,
    )


def crossing(draw, x, y):
    draw.rectangle((x - 4, y - 4, x + 4, y + 4), fill=PAPER)
    draw.rectangle((x - 1, y - 1, x + 1, y + 1), fill="#71717a")


@lru_cache(maxsize=32)
def load_heading(filename):
    with Image.open(HEADINGS / filename) as source:
        return source.convert("RGB")


def heading(draw, pos, text, size):
    entry = heading_index[f"{text}/{size}"]
    offset_x, offset_y = entry["offset"]
    x, y = pos
    origin = (round(x * DENSITY) + offset_x, round(y * DENSITY) + offset_y)
    draw.surface.paste(load_heading(entry["file"]), origin)


def marker(draw, x, y, series):
    if series == 0:
        draw.ellipse((x, y - 5, x + 10, y + 5), fill=VIOLET)
    else:
        draw.rectangle((x + 1, y - 4, x + 9, y + 4), fill=GRAPHITE)


def frame_rules(draw, w, h, line_y, edge):
    for x in (edge, w - 1 - edge):
        draw.line((x, 0, x, h), fill=BORDER, width=1)
    draw.line((0, line_y, w - 1, line_y), fill=BORDER, width=1)
    for x in (edge, w - 1 - edge):
        crossing(draw, x, line_y)


def header(draw, w, h, edge, x, baseline, line_y, title, device, meta):
    frame_rules(draw, w, h, line_y, edge)
    heading(draw, (x, baseline), title, 50)
    draw.text((w - x, baseline - 5), device, font=meta, fill=MUTED, anchor="rs")
