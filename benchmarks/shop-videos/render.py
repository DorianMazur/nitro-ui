"""Render the recorded Shop and React Nitro comparisons."""

import argparse
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--platform", choices=("all", "ios", "android"), default="all")
    parser.add_argument("--video", choices=("all", "scroll", "startup"), default="all")
    parser.add_argument("--output", type=Path, default=ROOT / "output")
    args = parser.parse_args()
    if shutil.which("ffmpeg") is None:
        parser.error("Install FFmpeg and add ffmpeg to PATH.")
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    platforms = ("ios", "android") if args.platform == "all" else (args.platform,)
    videos = ("scroll", "startup") if args.video == "all" else (args.video,)
    for platform in platforms:
        for video in videos:
            script = ROOT / "recipes" / f"{video}.py"
            subprocess.run(
                [sys.executable, str(script), platform, str(output)], check=True
            )


if __name__ == "__main__":
    main()
