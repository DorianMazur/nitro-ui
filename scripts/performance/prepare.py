"""Stage the benchmark in an expendable checkout of the revision being measured."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil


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


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
parser.add_argument("arm", choices=("baseline", "candidate"))
parser.add_argument("--workload", type=Path, default=Path(__file__).with_name("workloads.tsx"),
                    help="Harness workload to embed in both APKs")
args = parser.parse_args()

app = args.checkout.resolve() / "apps/example"
package = app / "package.json"
manifest = json.loads(package.read_text())
manifest["dependencies"]["@callstack/performance-analytics-react-nitro"] = "0.1.0"
package.write_text(json.dumps(manifest, indent=2) + "\n")
append_once(app / "android/settings.gradle.kts", MAVEN_REPOSITORY)
append_once(app / "android/app/build.gradle.kts", APP_ID)
stage = app / ".nitro/performance"
stage.mkdir(parents=True, exist_ok=True)
(stage / "arm").write_text(args.arm + "\n")
sources = Path(__file__).resolve().parent
benchmark = app / "src/performance"
benchmark.mkdir(parents=True, exist_ok=True)
shutil.copyfile(sources / "entry.tsx", benchmark / "entry.tsx")
workload = benchmark / "workloads.tsx"
shutil.copyfile(args.workload, workload)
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
