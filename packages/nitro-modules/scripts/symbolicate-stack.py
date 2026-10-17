#!/usr/bin/env python3
"""Resolve native frames in Nitro stackFrames JSON using matching Apple dSYMs."""

import argparse
import json
from pathlib import Path
import re
import subprocess
import sys


UUID_PATTERN = re.compile(r"UUID: ([0-9A-Fa-f-]{36}) \(([^)]+)\)")


def address(value):
    """Addresses are hex strings in JSON so JavaScript cannot round them."""
    if not isinstance(value, str) or not re.fullmatch(r"0x[0-9a-fA-F]+", value):
        raise ValueError(f"Invalid native address: {value!r}")
    return hex(int(value, 16))


def load_symbols(paths):
    symbols = {}
    for path in paths:
        if path.is_dir():
            dwarf = path / "Contents" / "Resources" / "DWARF"
            if not dwarf.is_dir():
                raise ValueError(f"Not a dSYM bundle: {path}")
            binaries = sorted(candidate for candidate in dwarf.iterdir() if candidate.is_file())
        else:
            binaries = [path]
        for binary in binaries:
            result = subprocess.run(
                ["xcrun", "dwarfdump", "--uuid", str(binary)],
                capture_output=True,
                text=True,
                check=True,
            )
            for uuid, architecture in UUID_PATTERN.findall(result.stdout):
                symbols.setdefault(uuid.upper(), (binary, architecture))
    return symbols


def symbolicate(frames, symbols):
    groups = {}
    for index, frame in enumerate(frames):
        if frame.get("kind") != "native":
            continue
        uuid = frame.get("imageUUID", "").upper()
        if uuid not in symbols:
            continue
        # The runtime has already corrected return PCs. Never subtract again.
        pc = address(frame.get("symbolicationAddress"))
        load = address(frame.get("imageLoadAddress"))
        binary, architecture = symbols[uuid]
        groups.setdefault((binary, architecture, load), []).append((index, pc))

    resolved = {}
    for (binary, architecture, load), entries in groups.items():
        try:
            result = subprocess.run(
                ["xcrun", "atos", "-arch", architecture, "-o", str(binary), "-l", load]
                + [pc for _, pc in entries],
                capture_output=True,
                text=True,
                check=True,
            )
        except subprocess.CalledProcessError as error:
            print(f"Could not symbolicate {binary}: {error.stderr.strip()}", file=sys.stderr)
            continue
        lines = result.stdout.splitlines()
        if len(lines) != len(entries):
            print(f"Unexpected atos output for {binary}; keeping native offsets.", file=sys.stderr)
            continue
        for (index, _), line in zip(entries, lines):
            line = line.strip()
            if line and not line.startswith("0x"):
                resolved[index] = "    at " + line
    return resolved


def format_frame(frame):
    kind = frame.get("kind")
    if kind == "javascript":
        return frame["text"]
    if kind == "boundary":
        return "    --- " + frame["label"] + " ---"
    if kind == "native":
        symbol = frame.get("symbol") or "<unknown>"
        image = frame.get("imageName")
        if image:
            location = image + "+" + address(frame.get("imageOffset"))
        else:
            location = address(frame.get("symbolicationAddress"))
        return f"    at {symbol} ({location})"
    raise ValueError(f"Unknown frame kind: {kind!r}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", default="-", help="stackFrames JSON file, or - for stdin")
    parser.add_argument("--dsym", action="append", type=Path, default=[], help="Matching dSYM bundle or DWARF file; repeat for each image")
    args = parser.parse_args()
    try:
        if args.input == "-":
            data = json.load(sys.stdin)
        else:
            with open(args.input, encoding="utf-8") as source:
                data = json.load(source)
        frames = data.get("stackFrames") if isinstance(data, dict) else data
        if not isinstance(frames, list) or any(not isinstance(frame, dict) for frame in frames):
            raise ValueError("Expected a frame array or an object with a stackFrames array")
        symbols = load_symbols(args.dsym)
        resolved = symbolicate(frames, symbols)
        lines = []
        if isinstance(data, dict) and ("name" in data or "message" in data):
            name = data.get("name", "Error")
            message = data.get("message", "")
            lines.append(f"{name}: {message}" if name and message else name or message)
        lines.extend(resolved.get(index) or format_frame(frame) for index, frame in enumerate(frames))
        print("\n".join(lines))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{parser.prog}: {error}\n")


if __name__ == "__main__":
    main()
