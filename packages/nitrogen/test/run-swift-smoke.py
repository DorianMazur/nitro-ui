#!/usr/bin/env python3
"""Run the Swift interop smoke test in a booted iOS Simulator.

Usage: DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  python3 packages/nitrogen/test/run-swift-smoke.py /path/to/Example.app SIMULATOR_ID

The app bundle is copied before replacing main.js. The test installs and launches
that copy in the selected simulator, then terminates it when the test finishes.
"""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("app", type=Path)
parser.add_argument("simulator")
args = parser.parse_args()
bundle = "com.margelo.React-Nitro-Example"
completed = threading.Event()
failures = []


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        payload = "Hello \x00 Swift 👋 café 日本語".encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("X-Nitrogen", "direct-swift")
        self.end_headers()
        self.wfile.write(payload)
        if self.path.startswith("/FAIL"):
            failures.append(self.path)
            completed.set()
        elif self.path == "/PASS":
            completed.set()

    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(prefix="nitrogen-swift-smoke-") as temporary:
        work = Path(temporary)
        app = work / args.app.name
        shutil.copytree(args.app, app, symlinks=True)
        source = Path(__file__).with_name("swift-interop-smoke.js").read_text()
        address = f"http://127.0.0.1:{server.server_port}"
        (app / "main.js").write_text(source.replace("http://127.0.0.1:18736", address))
        subprocess.run(["xcrun", "simctl", "install", args.simulator, str(app)], check=True)
        with (work / "console.log").open("w+") as console:
            process = subprocess.Popen(
                ["xcrun", "simctl", "launch", "--terminate-running-process", "--console-pty",
                 args.simulator, bundle],
                stdout=console, stderr=subprocess.STDOUT,
            )
            try:
                if not completed.wait(60):
                    failures.append("Timed out waiting for the app to report its result")
            finally:
                subprocess.run(
                    ["xcrun", "simctl", "terminate", args.simulator, bundle],
                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
                server.shutdown()
            console.seek(0)
            if failures:
                print(console.read())
                raise SystemExit("Swift interop smoke test failed: " + "; ".join(failures))
            print("Swift interop smoke test passed")
