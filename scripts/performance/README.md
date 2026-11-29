# Android performance on ADC

The Android performance workflow builds the example app from two Git revisions. It stages the same Harness test and Callstack Performance Analytics SDK 0.1.0 into both builds. Each revision supplies its own JavaScript packages and native code. The baseline and candidate APKs have separate package IDs and stay installed throughout one ADC lease.

To compare a PR, enable the repository variable `ENABLE_ANDROID_PERFORMANCE=true`. Same-repository PRs compare the base and head SHAs. The workflow also accepts two refs through `workflow_dispatch`. Set both inputs to the same commit for an A/A calibration. The Maven download needs repository secrets `PERF_MAVEN_USER` and `PERF_MAVEN_TOKEN` for a user with read access to the SDK's GitHub Packages. The ADC and S3 credentials are shared with the functional E2E workflow.

The runner warms up both packages, starts a fresh process for each measurement, and alternates pairs in AB, BA order. The Debug Harness runs 32,768 native MMKV reads and 12 React commits that update 48 rows. The app times those two operations with its monotonic clock. The SDK separately records process CPU and PSS. CPU counts process-wide work between the SDK samples surrounding the test, including the one-second settling period and SDK activity. PSS is the final snapshot. The measured React commits can precede presentation on the display.

Callstack's Nitro adapter exposes `init` and `flushNow`. The host uses ADB reverse for Harness and receives the timed workload result on loopback. It reads the flushed SDK session from the Debug app's private directory via `adb exec-out run-as`, checks sample timestamps and saves the original payload with each launch. This prototype depends on the storage layout in SDK 0.1.0.

The GitHub job summary shows each variant's median and variation, paired changes, an interval by lease and separate results for each launch order. Raw readings, build SHAs, APK and fixture hashes, device properties, SDK sessions and warmups go to the existing private CI bucket. Failed or partial runs preserve the data produced up to the failure. The job reports performance differences without a pass/fail threshold. Test, instrumentation and incomplete-run failures fail the job.

## Calibration on November 29, 2026

Two A/A runs of 24 pairs on separate ADC Android 15 arm64 VMs used commit `b4d118ea`. The MMKV time changed by +1.2% (95% interval −7.0% to +4.8%) and +0.3% (−2.0% to +2.8%). The React update time changed by −0.7% and +1.7%. The measured launches took about 7½ minutes per VM. The default is 24 pairs. A small timing threshold still needs calibration across further devices and days.

On a third VM, increasing only the candidate's MMKV reads by 25% raised its time by 20.0% (+17.5% to +35.5%) across 20 pairs. The unchanged React workload moved +0.3%. A fourth VM compared the same main revision with PR #717 (`ac356ba5`, optimized Debug Hermes). Across 12 pairs MMKV time fell 90.5%, React update time fell 85.1%, and process CPU time fell 57.4%. [PR #717](https://github.com/margelo/react-nitro/pull/717)

## Run the same experiment outside Actions

Use two expendable checkouts of the revisions to test. Run the following from a third checkout with the prototype and its Bun dependencies installed. The preparation step changes the example app and its dependency lock in the expendable checkouts. Set the two Maven credential variables in the build environment, initialize submodules and use the Android toolchain from the existing example CI.

```sh
for arm in baseline candidate; do
  root="../$arm"
  git -C "$root" submodule update --init --recursive
  python3 scripts/performance/prepare.py "$root" "$arm"
  (cd "$root" && bun install && cd apps/example && bun run android --build-only)
  metadata="$root/apps/example/.nitro/android/apks/debug.json"
  cp "$(jq -er '.elements[0].outputFile' "$metadata")" "../$arm.apk"
done

adc run --purpose ci --form-factor phone --api-level 35 --width 720 --height 1600 --dpi 320 -- \
  python3 scripts/performance/run.py --pairs 24 --output ../performance-run \
    --baseline ../baseline ../baseline.apk --candidate ../candidate ../candidate.apk
python3 scripts/performance/analyze.py --expect-pairs 24 ../performance-run/raw.jsonl
```

For a positive control, copy the staged fixture from the candidate's `apps/example/.nitro/performance/` directory, increase `readPasses` from 128 to 160, and pass the copy's path to `run.py --control-fixture`. The runner records the differing workload hashes. This exercises detection of 25% additional MMKV reads.

## Incomplete local runs

During calibration on macOS, the Harness selected a port where an existing process on IPv4 loopback answered the app's request for `/client.js` with HTTP 404. The launch timed out before the benchmark ran. The raw JSONL stopped at 23 of 40 measurements and the analyzer rejected the incomplete series. The experiment was repeated from warmup on a fresh lease. When investigating a similar failure, save the Android dev error and check the host listener with `lsof -nP -iTCP:<port> -sTCP:LISTEN`.
