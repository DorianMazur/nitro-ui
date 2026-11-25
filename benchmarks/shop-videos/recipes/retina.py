from functools import lru_cache
import math
from PIL import Image, ImageDraw

DENSITY = 2
FONT_SCALE = 4
MASK_SCALE = FONT_SCALE // DENSITY


@lru_cache(maxsize=2048)
def glyphs(text, font, anchor):
    # Keep offsets relative to the anchor while leaving room for the resampling kernel.
    box = font.getbbox(text, anchor=anchor)
    left, top = [math.floor(n / MASK_SCALE) - 3 for n in box[:2]]
    right, bottom = [math.ceil(n / MASK_SCALE) + 3 for n in box[2:]]
    w, h = right - left, bottom - top
    hires = Image.new("L", (w * MASK_SCALE, h * MASK_SCALE))
    ctx = ImageDraw.Draw(hires)
    ctx.fontmode = "L"
    ctx.text(
        (-left * MASK_SCALE, -top * MASK_SCALE),
        text,
        font=font,
        anchor=anchor,
        fill=255,
    )
    return hires.resize((w, h), Image.Resampling.LANCZOS), left, top


class Draw:
    def __init__(self, surface):
        self.surface = surface
        self.ctx = ImageDraw.Draw(surface)

    def text(self, xy, text, font, fill, anchor=None):
        mask, dx, dy = glyphs(text, font, anchor)
        x, y = xy
        pos = (round(x * DENSITY) + dx, round(y * DENSITY) + dy)
        self.surface.paste(
            fill, (pos[0], pos[1], pos[0] + mask.width, pos[1] + mask.height), mask
        )

    def line(self, xy, fill, width=1):
        if isinstance(xy[0], (tuple, list)):
            xy = [coord for point in xy for coord in point]
        self.ctx.line(
            tuple(round(v * DENSITY) for v in xy), fill=fill, width=width * DENSITY
        )

    def rectangle(self, box, fill=None, outline=None, width=1):
        self.ctx.rectangle(
            self.box(box), fill=fill, outline=outline, width=width * DENSITY
        )

    def ellipse(self, box, fill):
        self.ctx.ellipse(self.box(box), fill=fill)

    def rounded_rectangle(self, box, radius, outline):
        self.ctx.rounded_rectangle(
            self.box(box), radius=radius * DENSITY, outline=outline, width=DENSITY
        )

    def box(self, box):
        x0, y0, x1, y1 = box
        return (
            round(x0 * DENSITY),
            round(y0 * DENSITY),
            round((x1 + 1) * DENSITY) - 1,
            round((y1 + 1) * DENSITY) - 1,
        )
