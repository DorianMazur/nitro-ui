# Shop comparison videos

Render the four React Nitro vs Shop videos from the original phone captures. The package includes the eight source clips, their measurements, the artwork, and a finished copy of each video in `reference/`. Rendering works offline after installing the dependencies. It runs on a desktop without a phone, Xcode, Android Studio, a Shop token, or a checkout of React Nitro.

## Render the videos

Open a terminal in the folder containing this README and `render.py`. Use Python 3.12 and FFmpeg 8.1.1 on your PATH to match the reference environment. On macOS with Homebrew, `brew install python@3.12 ffmpeg` installs the available versions. The renderer uses the FFmpeg CLI to decode footage and PyAV’s bundled libx264 encoder to write MP4s.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python render.py
```

Open `output/` for the four finished MP4s. To render a single video or choose another output directory, use the following command.

```sh
.venv/bin/python render.py --video scroll --platform ios --output my-exports
```

`--video` accepts `startup`, `scroll`, or `all`. `--platform` accepts `ios`, `android`, or `all`. Both default to `all`. The output names match the files in `reference/`.

## What the recordings measure

| Video | Source and timing | What to look for |
| --- | --- | --- |
| iOS startup | iPhone 17 Pro, Nov 23 | FCP stops at the first app frame after splash. LCP stops when real feed content appears. |
| Android startup | Samsung SM-G977B, Nov 23 | The same two milestones. Both clocks are relative to the app launch. |
| iOS scroll | iPhone 17 Pro, Nov 25, release demo based on `29c7d16a` | CPU, physical memory footprint, and accumulated late presentation time from Instruments for each of nine forward swipes. |
| Android scroll | Samsung SM-G977B, Nov 25, release demo based on `29c7d16a` | CPU and process RSS during nine forward swipes. |

Each scroll video shows an 18-second measurement window at 1.5× playback followed by a hold on the final values. The graph axes use measurement seconds. Each CPU sample describes the interval ending at that sample. The final CPU average is duration-weighted. Memory is averaged along the line connecting successive samples. The two apps ran separately against live feeds, so their card order and media can differ. The demo displays still previews for video posts.

Startup playback runs in real time. The selected iOS captures reach FCP/LCP at 0.385/1.039 seconds for Nitro and 0.906/1.928 seconds for Shop. The Android values are 0.231/1.100 seconds and 3.364/5.186 seconds respectively. These are individual runs.

## Edit or replace the material

- `captures/{startup,scroll}/{ios,android}/` holds a `nitro` and a `shop` clip with matching JSON sidecars. Keep each clip with its sidecar. iOS footage is an HEVC elementary stream. Android footage is an MP4. File names select the left and right columns.
- For startup, `ms` holds one source timestamp per decoded frame. `start`, `fcp`, and `lcp` are zero-based frame indices. The recipe multiplies each timestamp difference by `clock_scale` to obtain milliseconds. It checks the resulting FCP/LCP against `fcp_ms` and `lcp_ms`.
- For scroll, `videoTimes` holds one timestamp per decoded frame, in seconds on the same timeline as `gestures` (touch-downs) and `samples` (time, CPU percent of one core, memory in MiB). Samples bracket the entire chart window. The included iOS window is 0–18 s and the Android window is 5.3–23.3 s. Android's lead-in precedes the exported video.
- The iOS scroll sidecars also contain `hitches` with presentation `time` in seconds and `lateMs` in milliseconds. Each swipe includes the interval until the next touch-down or the end of the window. `hitchTimeMs` is the union of the measured late intervals. The renderer checks the bars against that total.
- Edit `recipes/startup.py` for timers, crop, or milestone presentation. Edit `recipes/scroll.py` for playback, chart layout, or the measurement window. The per-swipe bars are in `recipes/budget.py`. Shared colors and typography are in `recipes/skin.py`.
- The Switzer headings ship as whole-title PNG artwork. To change their lettering, edit the title list in `recipes/bake_headings.py`, obtain the Switzer variable TTF, and run `.venv/bin/python recipes/bake_headings.py /path/to/Switzer-Variable.ttf` before rendering. IBM Plex Mono is included for all dynamic labels and values. [Switzer from Fontshare](https://www.fontshare.com/fonts/switzer) · [IBM Plex Mono license](assets/fonts/OFL.txt)
