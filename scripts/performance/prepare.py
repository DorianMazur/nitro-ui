"""Stage the benchmark in an expendable checkout of the revision being measured."""

import argparse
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
"""


def append_once(path, addition):
    contents = path.read_text()
    if addition not in contents:
        path.write_text(contents + addition)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
parser.add_argument("arm", choices=("baseline", "candidate"))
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
source = Path(__file__).resolve().with_name("workloads.tsx")
shutil.copyfile(source, stage / "workloads.android.harness.tsx")
