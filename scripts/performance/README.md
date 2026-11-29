# Paired Release benchmarks on ADC

The workflow builds the example app from the PR base and head. Each APK embeds the same benchmark entry and workload, compiled with that revision's Android Release pipeline. React, its reconciler and the Nitro renderer run through Static Hermes. The benchmark app loads its optimized Hermes bytecode from the APK. It uses the existing Harness test collector, executor, assertions and render root. The regular functional E2E suite has its own entry.

## Running the comparison

Enable `ENABLE_ANDROID_PERFORMANCE=true` for same-repository PRs. A manual workflow dispatch accepts two Git refs, a maximum pair count and a precision target. The build uses `PERF_MAVEN_USER` and `PERF_MAVEN_TOKEN` with read access to the SDK's GitHub Packages, plus the existing ADC and CI S3 credentials.

The optional `workload` dispatch input selects a repository-relative fixture from the workflow revision for both builds. Locally, pass the same `--workload path/to/workloads.tsx` to both invocations of `prepare.py`. The driver checks the fixture digest on every launch. The default fixture shows the Harness registration and the two timing fields used by the stopping rule.

For a local run, use expendable baseline and candidate checkouts next to the prototype checkout. Preparation stages the SDK, app entry and benchmark-only Android receiver in each checkout. Set the Maven variables in the build environment and use the same Android toolchain as example CI.

```sh
for arm in baseline candidate; do
  root="../$arm"
  git -C "$root" submodule update --init --recursive
  python3 scripts/performance/prepare.py "$root" "$arm"
  (cd "$root" && bun install && cd apps/example && bun run android --release --build-only --abi arm64-v8a)
  metadata="$root/apps/example/.nitro/android/apks/release.json"
  cp "$(jq -er '.elements[0].outputFile' "$metadata")" "../$arm.apk"
done
bun install --frozen-lockfile --ignore-scripts
adc run --purpose ci --form-factor phone --api-level 35 --width 720 --height 1600 --dpi 320 -- \
  python3 scripts/performance/run.py --pairs 64 --target-pp 5 --output ../performance-run \
    --baseline ../baseline ../baseline.apk --candidate ../candidate ../candidate.apk
python3 scripts/performance/analyze.py --session ../performance-run/session.json ../performance-run/raw.jsonl
```

## Measurements

Both package IDs stay installed on one leased VM. The driver checks the installed APK hashes, clears both packages, warms up each arm and starts a fresh process for every measurement. Each adjacent pair of launches alternates AB, BA. 32,768 MMKV reads and twelve React commits updating 48 rows are timed on the device. React timing ends at commit. Display presentation is a different measurement.

For each launch, the CI host forwards a loopback port with ADB. The app returns a unique launch nonce, the embedded workload digest, the compiled Static Hermes framework ID and the actual read count. A benchmark-only broadcast receiver restricted to Android's DUMP permission reads the SDK's current session through its native API. The host acknowledges SDK CPU snapshots bracketing the workload and saves the final PSS sample. The process CPU delta also includes work between those samples outside the two timed sections. The APK can run with the debuggable flag disabled.

During an earlier Debug calibration on macOS, another service answered the shared Harness host's IPv4 request for `/client.js` with HTTP 404. That run ended after 23 of 40 planned launches. The Release prototype binds its CI receiver directly to `127.0.0.1:0` and forwards the port assigned to that open socket.

Set both refs to the same commit for an A/A calibration. For a positive control, add `--candidate-read-passes 141` to increase the candidate's MMKV passes from 128 to 141 (10.15625% more reads) with the same APK and bytecode. Use `--fixed` to collect every planned pair and replay earlier decisions. Keep interrupted series separate and restart a complete campaign on a fresh lease.

## Precision and stopping

The default maximum is 64 measured pairs, plus one warmup per arm. At 20, 24, 32, 48 and 64 pairs, the runner estimates the change in the two primary timings. Each AB/BA block contributes one average log ratio. The estimate is the median of those blocks, expressed as a percent change. For a higher ceiling, the additional predefined looks are 96, 128, 192 and 256 pairs. An even ceiling of at least 20 includes the preceding looks and the chosen ceiling. The interval calculation uses that entire schedule from the start.

A two-sided order-statistic interval uses the binomial sign distribution. The total error budget is 5% per lease across the two primary metrics and all planned looks (Bonferroni). The rule assumes independent blocks with a common median effect within the lease. Both endpoints must be within the requested number of percentage points of the estimate for both timings before the run may stop early. At the cap the run reports any remaining uncertainty. Serial correlation, device drift and differences between host days limit transfer of an interval to future leases. [Median confidence limits](https://itl.nist.gov/div898/software/dataplot/refman1/auxillar/mediancl.htm) · [Simultaneous confidence intervals](https://online.stat.psu.edu/stat505/Lesson05)

The practical comparison band is ±5%. An interval wholly above +5% signals a regression, wholly below −5% signals an improvement, and wholly inside the band supports practical equivalence. Crossing a boundary leaves that decision open even if the estimate is precise. SDK CPU and PSS are secondary observations. The job publishes the result in the GitHub summary and writes per-launch JSON, SDK data and checkpoint decisions to the private CI bucket. Performance classifications are advisory. Build errors, failed Harness tests and incomplete sessions fail the job.
