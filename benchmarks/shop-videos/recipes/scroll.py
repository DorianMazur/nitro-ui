from bisect import bisect_right
from fractions import Fraction
from pathlib import Path
import json
import math
import subprocess
import sys
import av
import numpy as np
from PIL import Image, ImageDraw
from retina import Draw, DENSITY
from skin import PAPER, INK, SECONDARY, MUTED, BORDER, VIOLET, GRAPHITE, marker, heading, header, mono

PLATFORM = sys.argv[1]
IOS = PLATFORM == "ios"
from budget import BudgetChart, SwipeTrace

NAMES = ("nitro", "shop")
capture_dir = Path(__file__).resolve().parents[1] / "captures" / "scroll" / PLATFORM
CAPTURES = [json.loads((capture_dir / (name + ".json")).read_text()) for name in NAMES]
OUTPUT = Path(sys.argv[2]) / f"shop-scroll-{PLATFORM}-light.mp4"
CUT, END = (0.0, 18.0) if IOS else (5.3, 23.3)
SPEED, FPS = 1.5, 60
PLAY_FRAMES = round((END - CUT) * FPS / SPEED)
REVEAL_FRAMES, HOLD_FRAMES = 36, 90
FRAMES = PLAY_FRAMES + 1 + REVEAL_FRAMES + HOLD_FRAMES
W, H = 1440, 856
XPOS = (42, 370)
PHONE_H = 634
PHONE_W = 292 if IOS else 300
BG, PANEL, TEXT, RULE = PAPER, PAPER, INK, BORDER
COLORS = (VIOLET, GRAPHITE)
APP_NAMES = ("React Nitro", "Shop")
if IOS:
    CARDS = ((718, 125, 1398, 319), (718, 343, 1398, 537), (718, 561, 1398, 808))
    card_size, unit_size, value_size = 28, 14, 17
    divisions = (0, 2, 4)
    title_gap, right_gap, unit_gap = 34, 24, 31
    grid_top, grid_bottom, axis_inset = 82, 32, 23
    layer_top, layer_bottom, legend_gap = 76, 26, 57
else:
    CARDS = ((718, 130, 1398, 445), (718, 493, 1398, 808))
    card_size, unit_size, value_size = 31, 16, 20
    divisions = range(5)
    title_gap, right_gap, unit_gap = 43, 25, 40
    grid_top, grid_bottom, axis_inset = 113, 42, 31
    layer_top, layer_bottom, legend_gap = 105, 35, 77
PHONE_Y = CARDS[-1][3] + 1 - PHONE_H
LABEL_CENTER_Y = PHONE_Y - 36
LEFT, RIGHT = 822, 1372
LEGEND_LEFT = 744
phone_title, card_title, unit, legend, valuefont = (
    32,
    card_size,
    mono(unit_size),
    mono(unit_size, 500),
    mono(value_size, 500),
)


def points_for(run, field):
    s = [(row[0], row[field]) for row in run["samples"] if row[field] is not None]
    times = np.array([p[0] for p in s])
    vals = np.array([p[1] for p in s])
    assert times[0] <= CUT and times[-1] >= END
    inner = times[(times > CUT) & (times < END)]
    times_clipped = np.concatenate(([CUT], inner, [END]))
    values_clipped = np.interp(times_clipped, times, vals)
    if field == 1:
        # CPU samples describe the measured interval ending at each timestamp.
        spans = np.maximum(0, np.minimum(times[1:], END) - np.maximum(times[:-1], CUT))
        assert abs(spans.sum() - (END - CUT)) < 0.00001
        avg = float(np.dot(spans, vals[1:]) / spans.sum())
    else:
        # Memory is a point reading; integrate the line between sampled values.
        avg = float(np.trapezoid(values_clipped, times_clipped) / (END - CUT))
    return times_clipped, values_clipped, avg


chart = None
if IOS:
    traces = [SwipeTrace(capture, END) for capture in CAPTURES]
    chart = BudgetChart(
        CARDS[-1],
        LEFT,
        RIGHT,
        traces,
        COLORS,
        APP_NAMES,
        (card_title, unit, legend, valuefont),
        END,
    )
series = [[points_for(run, field) for run in CAPTURES] for field in (1, 2)]


def ceiling(rows):
    maximum = max(float(max(vals)) for _, vals, _ in rows)
    return 4 * next(
        step
        for step in (5, 10, 20, 25, 50, 75, 100, 150, 200, 250, 500)
        if 4 * step >= maximum
    )


limits = [ceiling(rows) for rows in series]


def x_for(t):
    return LEFT + (RIGHT - LEFT) * (t - CUT) / (END - CUT)


def y_for(i, val):
    top, bottom = CARDS[i][1] + grid_top, CARDS[i][3] - grid_bottom
    return bottom - (bottom - top) * val / limits[i]


base = Image.new("RGB", (W * DENSITY, H * DENSITY), BG)
draw = Draw(base)
device_name = (
    "iPhone 17 Pro  /  iOS 27.2.1" if IOS else "Samsung SM-G977B  /  Android 12"
)
header(
    draw,
    W,
    H,
    18,
    42,
    73,
    102,
    "Scroll performance" if IOS else "CPU & memory",
    device_name,
    mono(19),
)
for k, (x, name) in enumerate(zip(XPOS, APP_NAMES)):
    marker(draw, x, LABEL_CENTER_Y, k)
    heading(draw, (x + 21, LABEL_CENTER_Y + 10), name, phone_title)
    draw.rounded_rectangle(
        (x - 1, PHONE_Y - 1, x + PHONE_W, PHONE_Y + PHONE_H),
        radius=18,
        outline="#d4d4d8",
    )
if chart is not None:
    chart.draw_base(draw, PAPER)
for i, box in enumerate(CARDS[:2]):
    x, y, r, b = box
    draw.rectangle(box, fill=PAPER, outline=BORDER)
    heading(draw, (x + 26, y + title_gap), ("CPU usage", "Memory")[i], card_title)
    description = ("100% = one core", "Physical footprint" if IOS else "RSS")[i]
    draw.text(
        (r - right_gap, y + unit_gap), description, font=unit, fill=MUTED, anchor="rs"
    )
    for division in divisions:
        tick = limits[i] * division / 4
        label = f"{tick:g}%" if i == 0 else f"{tick:g} MiB"
        tick_y = y_for(i, tick)
        draw.text((LEFT - 13, tick_y), label, font=unit, fill=MUTED, anchor="rm")
    duration = END - CUT
    for seconds in (0, 5, 10, 15, duration):
        tick_x = x_for(CUT + seconds)
        anchor = "mt" if seconds < duration else "rt"
        draw.text(
            (tick_x, b - axis_inset),
            f"{seconds:g} s",
            font=unit,
            fill=MUTED,
            anchor=anchor,
        )
VIDEO_W, VIDEO_H = PHONE_W * DENSITY, PHONE_H * DENSITY
phone_mask = Image.new("L", (VIDEO_W * 2, VIDEO_H * 2))
ImageDraw.Draw(phone_mask).rounded_rectangle(
    (0, 0, VIDEO_W * 2 - 1, VIDEO_H * 2 - 1), radius=34 * DENSITY, fill=255
)
phone_mask = phone_mask.resize((VIDEO_W, VIDEO_H), Image.Resampling.LANCZOS)


def decode_source(name, run):
    times = run["videoTimes"]
    first = bisect_right(times, CUT) - 1
    last = bisect_right(times, END) - 1
    suffix = ".hevc" if IOS else ".mp4"
    crop = "crop=1206:2624:0:0," if IOS else ""
    vf = f"trim=start_frame={first}:end_frame={last + 1},{crop}scale={VIDEO_W}:{VIDEO_H}:flags=lanczos,setpts=N/(60*TB)"
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-threads",
        "3",
        "-filter_threads",
        "2",
        "-i",
        str(capture_dir / (name + suffix)),
        "-vf",
        vf,
        "-enc_time_base",
        "1:60000",
        "-fps_mode",
        "passthrough",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    return {"times": times, "frame": first - 1, "process": proc, "image": None}


def screen_at(source, t):
    idx = bisect_right(source["times"], t) - 1
    while source["frame"] < idx:
        data = source["process"].stdout.read(VIDEO_W * VIDEO_H * 3)
        assert len(data) == VIDEO_W * VIDEO_H * 3
        source["frame"] += 1
        if source["frame"] == idx:
            source["image"] = Image.frombytes("RGB", (VIDEO_W, VIDEO_H), data)
    return source["image"]


def format_value(i, v, avg):
    if i == 0:
        return f"{v:.1f}%" if avg else f"{v:.0f}%"
    return f"{v:.0f} MiB"


def draw_card(canvas, i, t, progress):
    # Supersample the paths so slow-moving and near-horizontal lines remain continuous.
    box = CARDS[i]
    sx, sy = LEFT - 6, box[1] + layer_top
    width, height = RIGHT - LEFT + 12, box[3] - sy - layer_bottom
    scale = 4
    layer = Image.new("RGB", (width * scale, height * scale), PANEL)
    lines = ImageDraw.Draw(layer)

    def xy(ts, vs):
        return ((x_for(ts) - sx) * scale, (y_for(i, vs) - sy) * scale)

    for seconds in range(5, math.ceil(END - CUT), 5):
        time = CUT + seconds
        lines.line([xy(time, 0), xy(time, limits[i])], fill="#ededee", width=scale)
    for division in divisions:
        value = limits[i] * division / 4
        lines.line([xy(CUT, value), xy(END, value)], fill=BORDER, width=scale)
    for k, color in enumerate(COLORS):
        times, vals, avg = series[i][k]
        current = float(np.interp(t, times, vals))
        coords = [xy(ts, v) for ts, v in zip(times, vals) if ts < t]
        coords.append(xy(t, current))
        if len(coords) > 1:
            lines.line(coords, fill=color, width=3 * scale, joint="curve")
        hx, hy = coords[-1]
        radius = 3.4 * scale
        lines.ellipse((hx - radius, hy - radius, hx + radius, hy + radius), fill=color)
    if progress > 0:
        last_x = LEFT + (RIGHT - LEFT) * progress
        for k, color in enumerate(COLORS):
            avg = series[i][k][2]
            dy = (y_for(i, avg) - sy) * scale
            for x in range(LEFT, math.ceil(last_x), 18):
                end = min(x + 10, last_x)
                lines.line(
                    ((x - sx) * scale, dy, (end - sx) * scale, dy),
                    fill=color,
                    width=2 * scale,
                )
    canvas.paste(
        layer.resize((width * DENSITY, height * DENSITY), Image.Resampling.LANCZOS),
        (sx * DENSITY, sy * DENSITY),
    )
    labels = Draw(canvas)
    y = box[1] + legend_gap
    for k, (name, color) in enumerate(zip(APP_NAMES, COLORS)):
        x = LEGEND_LEFT + 320 * k
        times, vals, avg = series[i][k]
        if progress > 0:
            labels.line((x, y, x + 6, y), fill=color, width=2)
            labels.line((x + 10, y, x + 16, y), fill=color, width=2)
            display = "AVG " + format_value(i, avg, True)
        else:
            marker(labels, x + 3, y, k)
            display = format_value(i, float(np.interp(t, times, vals)), False)
        labels.text((x + 25, y), name.upper(), font=legend, fill=SECONDARY, anchor="lm")
        labels.text((x + 282, y), display, font=valuefont, fill=color, anchor="rm")


sources = [decode_source(name, run) for name, run in zip(NAMES, CAPTURES)]
tmp = OUTPUT.with_suffix(".partial.mp4")
with av.open(str(tmp), "w", options={"movflags": "+faststart"}) as mux:
    stream = mux.add_stream("libx264", rate=FPS)
    stream.width = W * DENSITY
    stream.height = H * DENSITY
    stream.pix_fmt = "yuv420p"
    stream.options = {
        "crf": "13",
        "preset": "fast",
        "threads": "4",
        "tune": "animation",
    }
    stream.codec_context.colorspace = stream.codec_context.color_primaries = (
        stream.codec_context.color_trc
    ) = 1
    for z in range(FRAMES):
        t = min(END, CUT + z * SPEED / FPS)
        progress = min(1.0, max(0.0, (z - PLAY_FRAMES) / REVEAL_FRAMES))
        if z <= PLAY_FRAMES + REVEAL_FRAMES:
            canvas = base.copy()
            for source, x in zip(sources, XPOS):
                canvas.paste(
                    screen_at(source, t), (x * DENSITY, PHONE_Y * DENSITY), phone_mask
                )
            for i in range(2):
                draw_card(canvas, i, t, progress)
            if chart is not None:
                chart.draw_at(canvas, t)
            rgb = np.asarray(canvas)
        frame = av.VideoFrame.from_ndarray(rgb, format="rgb24").reformat(
            format="yuv420p", dst_colorspace=av.video.reformatter.Colorspace.ITU709
        )
        frame.pts = z
        frame.time_base = Fraction(1, FPS)
        for packet in stream.encode(frame):
            mux.mux(packet)
    for packet in stream.encode():
        mux.mux(packet)
for source in sources:
    source["process"].stdout.close()
    assert source["process"].wait() == 0
tmp.replace(OUTPUT)
print(OUTPUT)
