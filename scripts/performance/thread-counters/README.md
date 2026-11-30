# Current-thread hardware counters

In GitHub Actions, dispatch **Android performance (ADC)** with the `thread_counters` checkbox enabled. This collects a fixed 64 pairs with the standard MMKV and React fixture on a device with a usable CPU performance monitoring unit. For local builds, stage the same option in both disposable Release checkouts.

```sh
python3 scripts/performance/prepare.py ../baseline baseline --thread-counters
python3 scripts/performance/prepare.py ../candidate candidate --thread-counters
```

Preparation stages two Hermes host functions and brackets each timed section in the embedded Harness fixture. The first opens grouped Linux hardware events for CPU cycles and retired instructions on the calling thread. The second closes the window, verifies the thread identity, and returns both counts, group enabled and running nanoseconds, thread CPU milliseconds and the OS thread ID. Both hardware events count user-space execution on that thread. Kernel and hypervisor execution are excluded. The render interval includes other work on the same thread between the first rerender and the final commit.

The instrumented app sends `mmkvCounters` and `renderCounters`. The host saves them under `counters.mmkv` and `counters.render` and adds the corresponding cycles, instructions and thread CPU times to `metrics`. Compare `runningNs` with `enabledNs` before interpreting the raw counts. An unsupported event, denied access or unusable reading fails the instrumented measurement. The Android app calls the kernel from its own UID.

Generate the fixed-horizon report from the directory containing `session.json`, `raw.jsonl` and the individual launch records.

```sh
python3 scripts/performance/thread-counters/analyze_fixed.py --markdown ../performance-run
```

Both arms can be prepared repeatedly in the same mode. For the regular timing fixture after a counter build, use a fresh checkout. The counter fixture and ordinary fixture have distinct digests.
