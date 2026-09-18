# JS addition vs Hermes FFI

Measured on September 18, 2026, in the example app. The FFI path took **23.9% less
time**, equivalent to **1.31× the throughput**, for this function-call workload.

| Implementation | Median batch time, 1.6 million calls | Time per loop iteration |
| --- | ---: | ---: |
| Interpreted JS `return left + right` | 66.22 ms | 41.4 ns |
| Interpreted caller → compiled JS FFI wrapper → C addition | 50.39 ms | 31.5 ns |

These are medians across 45 batches per implementation, collected over three
fresh app launches (15 batches per launch). Each implementation performed 72
million measured calls in total. All checksums passed. Times include the shared
loop and checksum accumulation; they are not isolated instruction latencies.

## Runs

| Launch | JS median | FFI median | FFI / JS elapsed time |
| --- | ---: | ---: | ---: |
| 1 | 65.77 ms | 49.96 ms | 0.760× |
| 2 | 66.71 ms | 50.70 ms | 0.760× |
| 3 | 65.57 ms | 50.00 ms | 0.763× |

[Raw samples and environment metadata](benchmarks/ios-simulator-release.json)
include every batch duration and expected checksum.

## Environment and method

- Apple M2 Pro host, macOS 27.0, Xcode 27.0 (27A266a).
- iPhone 18 Pro simulator, iOS 27.0, arm64. These are host CPU measurements,
  not measurements of a physical iPhone.
- Release Hermes and C library; Swift compiled per file with `-O`. The exact
  build settings and reproduction steps are in [README.md](README.md#benchmark).
- Hermes `260318099.0.3`, commit `7e5dfcd59b58d87aad5ea4834dc31355374f3c1c`;
  no source changes, JIT disabled, no debugger attached.
- Both paths use the same interpreted loop and indirect function call. Inputs
  vary as `index & 1023` and `round + 0.25`; results contribute to a checksum
  validated outside the timed interval.
- Four 50,000-call warm-up batches per function, followed by calibration. Both
  paths use the same calibrated iteration count. JS and FFI alternate going
  first in the measured rounds.
- The monotonic native `performance.now()` clock is read twice per batch.
  No logging, React rendering, or result-array allocation occurs in the timed loop.
- The compiled wrapper object retains an unresolved reference to
  `react_nitro_ffi_add`, confirming that the separate C function call was not
  inlined away during compilation.

The comparison applies to calling this compiled FFI module from the app's
interpreted JavaScript. It does not isolate FFI overhead from the benefit of
compiling the JS wrapper, and it does not measure a fully compiled JS application.
