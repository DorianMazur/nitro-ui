import bisect
import json
import subprocess
from fractions import Fraction
from pathlib import Path

import av
import numpy as np
from PIL import Image, ImageDraw
from retina import Draw, DENSITY
from skin import PAPER, INK, MUTED, BORDER, GREEN, RED, marker, heading, header, mono

import sys

platform = sys.argv[1]
folder = Path(sys.argv[2])
capture_dir = Path(__file__).resolve().parents[1] / "captures" / "startup" / platform
ext = ".hevc" if platform == "ios" else ".mp4"
device_label = (
    "iPhone 17 Pro  ·  iOS 27.2.1"
    if platform == "ios"
    else "Samsung SM-G977B  ·  Android 12"
)
phone_h = 1088 if platform == "ios" else 1056
source_crop = "crop=1206:2624:0:0," if platform == "ios" else ""
visible_h = 956 if platform == "ios" else 918
dy = visible_h - 956


movie = folder / f"shop-start-{platform}-light.mp4"
width, height = 1120, 1304 + dy
phone_w = 500
phone_y = 166
columns = [38, 582]
background, white, secondary, mint, red, rule = PAPER, INK, MUTED, GREEN, RED, BORDER
clock = Fraction(1, 1000000)
pre_roll = 1200000
fps = 60
headline, small, meta, label_font, timer_font = (
    37,
    mono(25),
    mono(18),
    mono(20, 500),
    mono(43, 500),
)
video_w, video_h = phone_w * DENSITY, phone_h * DENSITY
visible_pixels = visible_h * DENSITY
corner = Image.new("L", (video_w * 2, visible_pixels * 2))
ImageDraw.Draw(corner).rounded_rectangle(
    (0, 0, video_w * 2 - 1, visible_pixels * 2 - 1), radius=60 * DENSITY, fill=255
)
mask = corner.resize((video_w, visible_pixels), Image.Resampling.LANCZOS)


def load_run(name):
    result = json.loads((capture_dir / (name + ".json")).read_text())
    stamps = result["ms"]
    scale = result["clock_scale"] * 1000
    start = stamps[result["start"]]
    ts = [round((stamp - start) * scale) for stamp in stamps]
    milestones = [ts[result[key]] for key in ("fcp", "lcp")]
    for key, stamp in zip(("fcp", "lcp"), milestones):
        assert stamp == round(result[key + "_ms"] * 1000)
    return dict(name=name, times=ts, marks=milestones)


runs = [load_run("nitro"), load_run("shop")]
best = [min(pair) for pair in zip(runs[0]["marks"], runs[1]["marks"])]
last_content = max(run["marks"][1] for run in runs)
duration = pre_roll + last_content + 2200000
# Keep the time of each detected event exactly representable in the MP4.
pts = [round(i * 1000000 / fps) for i in range(round(duration * fps / 1000000))]
for run in runs:
    for event in run["marks"]:
        output_stamp = pre_roll + event
        i = round(output_stamp * fps / 1000000)
        pts[i] = output_stamp
assert pts == sorted(set(pts))


def start_decode(run):
    times = run["times"]
    first = bisect.bisect_right(times, -pre_roll) - 1
    last = bisect.bisect_right(times, pts[-1] - pre_roll) - 1
    assert 0 <= first < last < len(times)
    vf = f"trim=start_frame={first}:end_frame={last + 1},{source_crop}scale={video_w}:{video_h}:flags=lanczos,setpts=N/(60*TB)"
    proc = subprocess.Popen(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-threads",
            "3",
            "-filter_threads",
            "2",
            "-i",
            str(capture_dir / (run["name"] + ext)),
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
        ],
        stdout=subprocess.PIPE,
    )
    run.update(proc=proc, idx=first - 1, image=None)


def phone_at(run, t):
    idx = bisect.bisect_right(run["times"], t) - 1
    while run["idx"] < idx:
        data = run["proc"].stdout.read(video_w * video_h * 3)
        if len(data) != video_w * video_h * 3:
            raise RuntimeError("Missing source frame")
        run["idx"] += 1
        if run["idx"] == idx:
            run["image"] = Image.frombytes("RGB", (video_w, video_h), data)
    return run["image"]


base = Image.new("RGB", (width * DENSITY, height * DENSITY), background)
d = Draw(base)
header(
    d,
    width,
    height,
    16,
    38,
    61,
    83,
    "App start",
    device_label.replace("  ·  ", "  /  "),
    meta,
)
for k, (x, name) in enumerate(zip(columns, ["React Nitro", "Shop"])):
    marker(d, x, 124, k)
    heading(d, (x + 23, 135), name, headline)
    d.rounded_rectangle(
        (x - 1, phone_y - 1, x + phone_w, phone_y + visible_h),
        radius=31,
        outline="#d4d4d8",
    )
    d.rectangle((x - 1, 1146 + dy, x + phone_w, 1278 + dy), outline=BORDER)
    d.line((x + 250, 1146 + dy, x + 250, 1278 + dy), fill=BORDER)
cross_font = mono(32, 500)


def draw_clock(draw, x, key, time, mark, fastest):
    finished = time >= mark
    val = min(max(time, 0), mark)
    result_color = mint if mark == fastest else red
    color = result_color if finished else white
    txt = f"{round(val / 1000) / 1000:.3f}"
    draw.text((x + 15, 1163 + dy), key, font=label_font, fill=MUTED)
    if finished:
        if mark == fastest:
            draw.line(
                [(x + 195, 1177 + dy), (x + 200, 1182 + dy), (x + 211, 1171 + dy)],
                fill=color,
                width=3,
            )
        else:
            draw.text(
                (x + 203, 1177 + dy), "×", font=cross_font, fill=color, anchor="mm"
            )
    draw.text((x + 15, 1197 + dy), txt, font=timer_font, fill=color)
    draw.text((x + 155, 1211 + dy), "s", font=small, fill=color)


for run in runs:
    start_decode(run)
opts = {"movflags": "+faststart", "video_track_timescale": "1000000"}
tmp = movie.with_suffix(".partial.mp4")
with av.open(str(tmp), "w", options=opts) as dst:
    stream = dst.add_stream("libx264", rate=fps)
    stream.width, stream.height = width * DENSITY, height * DENSITY
    stream.pix_fmt = "yuv420p"
    stream.time_base = clock
    ctx = stream.codec_context
    ctx.time_base = clock
    ctx.max_b_frames = 0
    ctx.colorspace = ctx.color_primaries = ctx.color_trc = 1
    ctx.color_range = 1
    stream.options = {
        "crf": "13",
        "preset": "fast",
        "threads": "4",
        "tune": "animation",
    }
    for stamp in pts:
        t = stamp - pre_roll
        canvas = base.copy()
        draw = Draw(canvas)
        for x, run in zip(columns, runs):
            screen = phone_at(run, t).crop((0, 0, video_w, visible_pixels))
            canvas.paste(screen, (x * DENSITY, phone_y * DENSITY), mask)
            for cell, key, mark, fastest in zip(
                (x, x + 250), ("FCP", "LCP"), run["marks"], best
            ):
                draw_clock(draw, cell, key, t, mark, fastest)
        frame = av.VideoFrame.from_ndarray(np.asarray(canvas), format="rgb24")
        frame = frame.reformat(
            format="yuv420p", dst_colorspace=av.video.reformatter.Colorspace.ITU709
        )
        frame.pts = stamp
        frame.time_base = clock
        for packet in stream.encode(frame):
            dst.mux(packet)
    for packet in stream.encode():
        dst.mux(packet)
for run in runs:
    assert run["proc"].wait() == 0
tmp.replace(movie)
print(movie)
