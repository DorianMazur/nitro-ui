# Yoga access paths on a physical iPhone

React Native 0.87.1 Release binaries, Hermes 250829098.0.17, one runtime and one Yoga binary. JF’s existing FFI generator is recompiled with the matching Hermes compiler. The JS workload is interpreted in all paths; only the FFI wrappers are compiled.

3 independent app launches; 8 warmups and 30 measured samples per case/path/launch. 5,616 complete frame comparisons passed. No outliers removed.

Thermal states before/after samples: `{0: 10260}` (0 = nominal). Low Power Mode: `False`.

The total includes JS calls, native node/props construction, attaching children, and layout. The Fabric commit path additionally uses the real `nativeFabricUIManager.completeRoot` binding, including root cloning, reconciliation, layout, revision publication and mounting-coordinator handoff. It ends before mounting diff generation and UIKit mounting. React reconciliation and surface startup are outside the measurement. A fresh empty surface is prepared before each Fabric commit sample.

## Total, including Fabric commit

Median milliseconds. This is measured with one outer timer, not a sum of phase medians.

| Nodes | Shape | Props | FFI | Direct Yoga JSI | Fabric + layout | Fabric + commit | Fabric commit / FFI |
|---:|---|---|---:|---:|---:|---:|---:|
| 100 | wide | size | 0.1076 | 0.1184 | 0.6023 | 0.6134 | 5.70× |
| 100 | wide | flex | 0.1179 | 0.1456 | 0.6887 | 0.6998 | 5.93× |
| 100 | balanced | size | 0.1118 | 0.1267 | 0.6177 | 0.6261 | 5.60× |
| 100 | balanced | flex | 0.2061 | 0.2437 | 1.2882 | 1.3033 | 6.32× |
| 1000 | wide | size | 0.5576 | 0.6768 | 3.8430 | 3.7310 | 6.69× |
| 1000 | wide | flex | 0.6403 | 0.8099 | 4.1810 | 4.0971 | 6.40× |
| 1000 | balanced | size | 0.6018 | 0.6920 | 3.7491 | 3.6606 | 6.08× |
| 1000 | balanced | flex | 0.6848 | 0.8506 | 4.1576 | 4.1060 | 6.00× |
| 5000 | wide | size | 2.0632 | 2.3774 | 12.9786 | 13.0910 | 6.34× |
| 5000 | wide | flex | 2.4063 | 2.9993 | 15.0146 | 15.0643 | 6.26× |
| 5000 | balanced | size | 2.2278 | 2.5619 | 13.3635 | 13.4652 | 6.04× |
| 5000 | balanced | flex | 2.5913 | 3.1934 | 15.3421 | 15.4206 | 5.95× |

## Empty-node creation

Median microseconds per node; no styles, attachment or layout.

| Nodes | FFI | Direct Yoga JSI | Fabric | Fabric / FFI |
|---:|---:|---:|---:|---:|
| 100 | 0.360 | 0.383 | 5.026 | 13.96× |
| 1000 | 0.482 | 0.514 | 8.216 | 17.06× |
| 5000 | 0.134 | 0.144 | 2.016 | 15.02× |

## Phase breakdown: 1,000 nodes, balanced flex tree

All values in milliseconds. Layout is nested inside Fabric commit; do not add it again.

| Path | Create + props | Attach | Layout or commit | Total median | Total p95 |
|---|---:|---:|---:|---:|---:|
| ffi | 0.2924 | 0.0953 | 0.2919 | 0.6848 | 0.7140 |
| jsi_yoga | 0.4278 | 0.1239 | 0.2951 | 0.8506 | 0.9010 |
| fabric_layout | 3.2761 | 0.3071 | 0.5772 | 4.1576 | 4.4258 |
| fabric_commit | 3.2262 | 0.3037 | 0.5975 | 4.1060 | 4.2569 |

## Separate Yoga diagnostic pass: 1,000 nodes, balanced flex tree

Yoga’s LayoutPassStart/End events measure the inner Yoga pass. Event subscription also adds per-node callback overhead, so these diagnostic samples are excluded from every headline timing. The diagnostic total and its inner Yoga duration come from the same sample.

| Path | Diagnostic total ms | Inner Yoga ms | Yoga layouts | Yoga measures | Cached layouts |
|---|---:|---:|---:|---:|---:|
| ffi | 0.6458 | 0.2760 | 1000 | 0 | 0 |
| jsi_yoga | 0.8070 | 0.2925 | 1000 | 0 | 0 |
| fabric_layout | 4.1403 | 0.2955 | 1000 | 0 | 0 |
| fabric_commit | 3.9215 | 0.2929 | 1001 | 0 | 0 |

## Interpretation and limits

- This measures the FFI approach under the same engine as Fabric, not the complete current JF app or its pinned Hermes build.
- Direct Yoga JSI is a diagnostic binding, not an alternative implementation of Fabric. It uses the same opaque-pointer representation and Yoga calls as FFI.
- Fabric retains real component descriptors, prop parsing, families, event emitters, JS instance handles, shadow nodes and ownership. The gap cannot be called shadow-node allocation cost alone.
- Props, child indices, JS handle objects and output arrays are prepared outside timing. Both paths receive equivalent native layout inputs; React style flattening is excluded.
- Fresh trees are used for every sample. Root constraints are 320 × 640, LTR, point scale 1 and matching Yoga errata. Frames and handle uniqueness are checked outside timing.
- Paths rotate within each round. Setup, correctness checks, freeing and explicit GC run outside the total. GC may still occur during timed allocation; this is not an amortized lifecycle/GC benchmark.
- The empty surface is initialized outside timing. No Scheduler delegate, platform view allocation, mount diff, UIKit mounting or frame presentation is included. The Fabric commit implementation itself is the shipping binary.
- These are initial-tree measurements. Updates, shadow-tree cloning across updates, text measurement and full React rendering need separate workloads.

Raw measurements are in `run-*.json`; per-case distributions are in `summary.json`.
