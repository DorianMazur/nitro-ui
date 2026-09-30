#!/usr/bin/env python3
"""Launch the iOS demo, optionally provisioning its Keychain from a local token file."""

import argparse
import os
from pathlib import Path
import subprocess


def main():
    script_path = Path(__file__)
    resolved_path = script_path.resolve()
    repository = resolved_path.parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--device", default="booted", help="Simulator UUID or booted")
    parser.add_argument("--app", type=Path, help="Install this built .app before launching")
    parser.add_argument("--saved-token", action="store_true", help="Use the token already in Keychain")
    options = parser.parse_args()
    environment = os.environ.copy()
    environment.pop("SIMCTL_CHILD_DISCORD_TOKEN", None)
    if not options.saved_token:
        token_file = repository / ".discord-token.local"
        if not token_file.is_file():
            parser.error("Save your token in .discord-token.local, or use --saved-token.")
        contents = token_file.read_text()
        token = contents.strip()
        if not token or "\n" in token or "\r" in token:
            parser.error(".discord-token.local must contain a single non-empty token.")
        environment["SIMCTL_CHILD_DISCORD_TOKEN"] = token
    if options.app:
        app_path = str(options.app)
        subprocess.run(["xcrun", "simctl", "install", options.device, app_path], check=True)
    subprocess.run(
        ["xcrun", "simctl", "launch", "--terminate-running-process", options.device,
         "com.margelo.React-Nitro-Example"],
        env=environment,
        check=True,
    )


if __name__ == "__main__":
    main()
