"""Rebuild the editable wordmarks from a locally installed Switzer variable TTF."""

import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageFont
from retina import Draw, DENSITY, FONT_SCALE

OUTPUT = Path(__file__).resolve().parents[1] / "assets" / "headings"
# Text, logical font size, tracking in logical pixels
TITLES = [
    ("App start", 50, -2.0),
    ("Scroll performance", 50, -2.0),
    ("CPU & memory", 50, -2.0),
    ("React Nitro", 32, -1.0),
    ("Shop", 32, -1.0),
    ("React Nitro", 37, -1.3),
    ("Shop", 37, -1.3),
    ("CPU usage", 28, -0.95),
    ("Memory", 28, -0.95),
    ("Time over frame budget", 28, -0.95),
    ("CPU usage", 31, -0.95),
    ("Memory", 31, -0.95),
]


def bake(font_path):
    index = {}
    for text, size, tracking in TITLES:
        font = ImageFont.truetype(str(font_path), size * FONT_SCALE)
        font.set_variation_by_axes([600])
        width = int(font.getlength(text) / FONT_SCALE) + 60
        canvas = Image.new("RGB", (width * DENSITY, 180 * DENSITY), "white")
        draw = Draw(canvas)
        start, baseline = 20, 100
        x = float(start)
        for i, char in enumerate(text):
            draw.text((x, baseline), char, font=font, fill="#09090b", anchor="ls")
            if i + 1 < len(text):
                pair = text[i : i + 2]
                x += (
                    font.getlength(pair) - font.getlength(pair[1])
                ) / FONT_SCALE + tracking
        white = Image.new("RGB", canvas.size, "white")
        bounds = ImageChops.difference(white, canvas).getbbox()
        name = text.lower().replace(" & ", "-and-").replace(" ", "-")
        filename = f"{name}-{size}.png"
        canvas.crop(bounds).save(OUTPUT / filename)
        index[f"{text}/{size}"] = {
            "file": filename,
            "offset": [bounds[0] - start * DENSITY, bounds[1] - baseline * DENSITY],
        }
    (OUTPUT / "index.json").write_text(json.dumps(index, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("font", type=Path)
    bake(parser.parse_args().font)
