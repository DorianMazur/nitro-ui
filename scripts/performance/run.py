"""Install both instrumented APKs and run a paired Harness experiment on one ADC lease."""

import argparse
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import subprocess

from install import install
from precision import DEFAULT_MAX_PAIRS, PrecisionPlan, evaluate_precision


HERE = Path(__file__).resolve().parent
WORKLOAD = Path("apps/example/src/performance/workloads.tsx")
VARIANTS = ("baseline", "candidate")


def output(command):
    return subprocess.check_output(command, text=True, timeout=120).strip()


def now():
    return datetime.now(timezone.utc).isoformat()


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as data:
        for chunk in iter(lambda: data.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for variant in VARIANTS:
        parser.add_argument(f"--{variant}", required=True, nargs=2, type=Path, metavar=("CHECKOUT", "APK"))
    parser.add_argument("--pairs", type=int, default=DEFAULT_MAX_PAIRS, help="Maximum number of measured pairs")
    parser.add_argument("--target-pp", type=float, default=5.0, help="Precision target in percentage points")
    parser.add_argument("--fixed", action="store_true", help="Complete every pair for calibration")
    parser.add_argument("--candidate-read-passes", type=int, default=128, help="128 for ordinary PR comparisons")
    parser.add_argument("--first", choices=VARIANTS, default="baseline")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if args.pairs < 2 or args.pairs % 2:
        parser.error("--pairs must be a positive even number")
    if args.candidate_read_passes <= 0:
        parser.error("--candidate-read-passes must be positive")
    plan = None
    if args.pairs >= 20 or not args.fixed:
        try:
            plan = PrecisionPlan(max_pairs=args.pairs, target_pp=args.target_pp)
        except ValueError as error:
            parser.error(str(error))
    serial = os.environ["ANDROID_SERIAL"]
    lease = os.environ["ADC_LEASE_ID"]
    adb = ["adb", "-s", serial]
    arms = {}
    for variant in VARIANTS:
        root, apk = getattr(args, variant)
        fixture = root / WORKLOAD
        arms[variant] = {
            "applicationId": f"com.margelo.reactnitro.example.{variant}",
            "ref": output(["git", "-C", root, "rev-parse", "HEAD"]),
            "apkSha256": sha256(apk),
            "fixtureSha256": sha256(fixture),
            "readPasses": args.candidate_read_passes if variant == "candidate" else 128,
        }
    same_workload = arms["baseline"]["fixtureSha256"] == arms["candidate"]["fixtureSha256"]
    if not same_workload:
        parser.error("The baseline and candidate must embed the same workload source")

    args.output.mkdir(parents=True, exist_ok=False)
    leases = json.loads(output(["adc", "leases"]))["leases"]
    device = next(item["device_id"] for item in leases if item["id"] == lease)
    props = ("ro.build.fingerprint", "ro.product.cpu.abi", "ro.product.model", "ro.hardware", "ro.build.version.sdk")
    metadata = {
        "started": now(), "lease": lease, "deviceId": device,
        "properties": {key: output([*adb, "shell", "getprop", key]) for key in props},
        "cpusOnline": output([*adb, "shell", "cat", "/sys/devices/system/cpu/online"]),
        "pairs": args.pairs, "first": args.first, "positiveControl": args.candidate_read_passes != 128,
        "buildType": "release", "adaptive": not args.fixed,
        "precisionPlan": plan.as_dict() if plan else None, "precisionLooks": [],
        "arms": arms,
    }
    write_json(args.output / "session.json", metadata)

    for variant in VARIANTS:
        _, apk = getattr(args, variant)
        install(adb, apk)
        package = arms[variant]["applicationId"]
        path = output([*adb, "shell", "pm", "path", package])
        if not path.startswith("package:") or "\n" in path:
            raise ValueError(f"APK did not install as {package}")
        installed_apk = path.removeprefix("package:")
        checksum = output([*adb, "shell", "sha256sum", installed_apk])
        if checksum.split()[0] != arms[variant]["apkSha256"]:
            raise ValueError(f"The installed {package} differs from {apk}")
        cleared = output([*adb, "shell", "pm", "clear", package])
        if cleared != "Success":
            raise ValueError(f"Could not clear {package} before warmup: {cleared}")

    first = VARIANTS if args.first == "baseline" else VARIANTS[::-1]
    raw_path = args.output / "raw.jsonl"
    with raw_path.open("x") as raw:
        for pair in range(args.pairs + 1):
            # Pair zero warms both arms. Reverse the order for each subsequent pair.
            order = first if pair % 2 else first[::-1]
            for position, variant in enumerate(order, start=1):
                package = arms[variant]["applicationId"]
                name = f"pair-{pair:02d}-{position}-{variant}" if pair else f"warmup-{variant}"
                result_file = args.output / f"{name}.json"
                passes = arms[variant]["readPasses"]
                command = ["bun", HERE / "launch.ts", serial, package, result_file.resolve(), str(passes)]
                started = now()
                print(f"{started} {name}", flush=True)
                try:
                    subprocess.run(command, check=True, timeout=180)
                finally:
                    subprocess.run([*adb, "shell", "am", "force-stop", package], check=True, timeout=30)
                result = json.loads(result_file.read_text())
                if result["fixtureSha256"] != arms[variant]["fixtureSha256"] or result["readPasses"] != passes:
                    raise ValueError(f"{name} ran a different workload from the planned one")
                if pair:
                    row = {
                        "session": lease, "pair": pair, "position": position, "variant": variant,
                        "started": started, "finished": now(), "metrics": result["metrics"],
                    }
                    raw.write(json.dumps(row, allow_nan=False) + "\n")
                    raw.flush()
            if plan is not None and pair in plan.looks:
                decision = evaluate_precision(raw_path, plan)
                metadata["precisionLooks"].append(decision)
                write_json(args.output / "session.json", metadata)
                print(f"After {pair} pairs: {decision['reason']}", flush=True)
                if metadata["adaptive"] and decision["stop"]:
                    break
    metadata["completedPairs"] = pair
    metadata["finished"] = now()
    write_json(args.output / "session.json", metadata)


if __name__ == "__main__":
    main()
