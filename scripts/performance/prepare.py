"""Stage the benchmark in an expendable checkout of the revision being measured."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess


MAVEN_REPOSITORY = """
dependencyResolutionManagement.repositories {
  exclusiveContent {
    forRepository {
      maven {
        url = uri("https://maven.pkg.github.com/callstackincubator/performance-analytics")
        credentials {
          username = providers.environmentVariable("PERF_MAVEN_USER").get()
          password = providers.environmentVariable("PERF_MAVEN_TOKEN").get()
        }
      }
    }
    filter { includeGroup("com.callstack") }
  }
}
"""

APP_ID = """
android.defaultConfig {
  val arm = rootProject.file("../.nitro/performance/arm").readText().trim()
  applicationIdSuffix = ".$arm"
}

dependencies {
  releaseImplementation("com.callstack:performance-analytics-android:0.1.0")
}
"""


def append_once(path, addition):
    contents = path.read_text()
    if addition not in contents:
        path.write_text(contents + addition)


sources = Path(__file__).resolve().parent
default_workload = sources / "workloads.tsx"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
parser.add_argument("arm", choices=("baseline", "candidate"))
parser.add_argument("--workload", type=Path, default=default_workload,
                    help="Harness workload to embed in both APKs")
parser.add_argument("--thread-counters", action="store_true",
                    help="Measure current-thread CPU cycles and instructions in the default Release workload")
args = parser.parse_args()

checkout = args.checkout.resolve()
app = checkout / "apps/example"
counter_sources = sources / "thread-counters"
cpp = checkout / "packages/react-nitro-runtime/android/src/main/cpp/AndroidRuntime.cpp"
header = cpp.with_name("BenchmarkThreadCounters.hpp")
native_code = cpp.read_text() if cpp.is_file() else ""
has_bindings = header.name in native_code or "react_nitro_benchmark::install(" in native_code
fixture_source = args.workload.read_bytes()
if args.thread_counters:
    if fixture_source != default_workload.read_bytes():
        parser.error("--thread-counters requires the standard workloads.tsx with its registered counter boundaries")
    if header.exists() and header.read_bytes() != (counter_sources / header.name).read_bytes():
        parser.error("The checkout contains a different counter implementation. Use a fresh disposable checkout.")
    cpp_target = cpp.relative_to(checkout).as_posix()
    patch = counter_sources / "instrument.patch"
    apply_cpp = ["git", "apply", "--include=" + cpp_target]
    check = [*apply_cpp, "--check"]
    if has_bindings:
        check.append("--reverse")
    if subprocess.run([*check, patch], cwd=checkout).returncode:
        parser.error("The counter bindings do not match this Android runtime. Use a compatible disposable checkout.")
elif has_bindings or header.exists():
    parser.error("The checkout already contains thread counters. Use --thread-counters or a fresh disposable checkout.")
elif b"__nitroStartBenchmarkCounters(" in fixture_source or b"__nitroEndBenchmarkCounters(" in fixture_source:
    parser.error("The selected workload uses native counter bindings. Use the standard fixture with --thread-counters.")

package = app / "package.json"
manifest = json.loads(package.read_text())
manifest["dependencies"]["@callstack/performance-analytics-react-nitro"] = "0.1.0"
package.write_text(json.dumps(manifest, indent=2) + "\n")
append_once(app / "android/settings.gradle.kts", MAVEN_REPOSITORY)
append_once(app / "android/app/build.gradle.kts", APP_ID)
stage = app / ".nitro/performance"
stage.mkdir(parents=True, exist_ok=True)
(stage / "arm").write_text(args.arm + "\n")
benchmark = app / "src/performance"
benchmark.mkdir(parents=True, exist_ok=True)
shutil.copyfile(sources / "entry.tsx", benchmark / "entry.tsx")
workload = benchmark / "workloads.tsx"
workload.write_bytes(fixture_source)
if args.thread_counters:
    fixture_target = workload.relative_to(checkout).as_posix()
    subprocess.run(["git", "apply", "--include=" + fixture_target, patch], cwd=checkout, check=True)
    if not has_bindings:
        subprocess.run([*apply_cpp, patch], cwd=checkout, check=True)
    shutil.copyfile(counter_sources / header.name, header)
digest = hashlib.sha256(workload.read_bytes()).hexdigest()
(benchmark / "provenance.ts").write_text(f"export const fixtureSha256 = '{digest}'\n")
config_path = app / "app.json"
config = json.loads(config_path.read_text())
config["entry"] = "src/performance/entry.tsx"
config_path.write_text(json.dumps(config, indent=2) + "\n")

release = app / "android/app/src/release"
kotlin = release / "java/com/margelo/reactnitro/example"
kotlin.mkdir(parents=True, exist_ok=True)
shutil.copyfile(sources / "BenchmarkSnapshot.kt", kotlin / "BenchmarkSnapshot.kt")
xml = release / "res/xml"
xml.mkdir(parents=True, exist_ok=True)
(xml / "benchmark_network.xml").write_text("""<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
""")
(release / "AndroidManifest.xml").write_text("""<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application android:networkSecurityConfig="@xml/benchmark_network">
    <receiver android:name=".BenchmarkSnapshot" android:exported="true" android:permission="android.permission.DUMP" />
  </application>
</manifest>
""")
