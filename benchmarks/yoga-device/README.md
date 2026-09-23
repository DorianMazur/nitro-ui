# Yoga / Fabric device benchmark

Run JF's generated Static Hermes FFI approach and React Native's real Fabric
bindings on a physical iPhone. The app contains the shipping **React Native
0.87.1 Release** frameworks and **Hermes 250829098.0.17**. All paths share the
same runtime and Yoga binary. The existing JF generator produces the FFI wrappers,
recompiled with the matching Hermes compiler. This measures the access paths;
it does not measure the complete JF renderer or its different pinned Hermes.

## Run

Requires Xcode, an unlocked paired iPhone with Developer Mode enabled, a usable
development signing profile, Bun and the repository's installed dependencies,
CMake, Ninja, Python 3, and Ruby with the `xcodeproj` gem.

From the repository root:

```sh
python3 benchmarks/yoga-device/run.py \
  --device YOUR_PHYSICAL_IPHONE_UDID \
  --team YOUR_APPLE_DEVELOPMENT_TEAM
```

The script checks that the device is physical, downloads pinned official source
and Release artifacts with SHA-256 verification, builds the matching compiler,
generates bindings and an Xcode project, signs and installs the app, and runs
three independent launches. **Only the compiler runs on macOS; all benchmark
workloads run on the iPhone.** The app stays visible and disables auto-lock while
running. The script stops it after its completion marker and retrieves
`Documents/results.json` from the sandbox.

Use `--skip-build` to repeat an existing build, `--runs 1` for one launch, and
`--output PATH` to keep another result set. Output includes raw JSON samples,
distribution summaries and `report.md`. Build artifacts and device console logs
are ignored by Git. Builds use an existing signing profile; the script does not
change Apple account settings or request new provisioning profiles.

## Measured paths

| Path | Construction | Finish |
|---|---|---|
| `ffi` | Generated Static Hermes FFI → Yoga C API | `YGNodeCalculateLayout` |
| `jsi_yoga` | Diagnostic JSI host functions → identical Yoga C calls | `YGNodeCalculateLayout` |
| `fabric_layout` | Shipping `nativeFabricUIManager.createNode` / `appendChild` | Shipping `YogaLayoutableShadowNode::layoutTree` |
| `fabric_commit` | Same shipping Fabric bindings | Shipping `createChildSet` / `appendChildToSet` / `completeRoot` |

The **Fabric commit total** measures the JS-driven layout-tree pipeline:
node creation, props, child attachment and real commit, including Yoga layout,
layout metrics, root cloning, revision publication and the mounting-coordinator
handoff. A fresh empty native surface is prepared outside each sample. No
Scheduler delegate is installed, so the handoff does not allocate UIKit views.
Mount diff generation, UIKit mounting, React reconciliation and presentation are
outside this experiment.

`fabric_layout` isolates layout from commit machinery. It is a diagnostic
boundary, not a substitute implementation of a Fabric commit. `jsi_yoga` helps
distinguish JS/native binding cost from Fabric's additional structures and prop
work; it is not a second Fabric renderer.

## Workload and timing

- 100, 1,000 and 5,000 nodes, including the explicit fixture root.
- Empty detached nodes; wide and balanced four-child trees with either two size
  props or size plus flex direction, alignment and justification.
- Equivalent flat native props; React style flattening and element creation are
  outside this benchmark.
- Eight warmups and 30 samples per case/path/launch. Path order rotates every
  round. The UI run loop gets a 10 ms break between samples.
- Fresh nodes and an unlaid-out tree in every sample. Siblings are attached in
  matching order, descendants before parents.
- Native monotonic clock boundaries around create/props, attach, finish and the
  complete operation. Total is one interval, not a sum of phase medians.
- Node references remain live until timing ends. Fixture props, JS handles and
  arrays are allocated before timing; cleanup and forced GC are outside it.
  GC can still occur during measured work. This is not an amortized lifecycle
  or GC benchmark.
- Root size/constraints 320 × 640, LTR, point scale 1, matching Yoga errata.
- Handle uniqueness and every node's x/y/width/height are checked after every
  layout sample. The first fixture establishes a reference; all subsequent paths
  and rounds must match within 0.00001 points.
- Thermal state is recorded before/after each sample; Low Power Mode is recorded
  per launch. No outliers are discarded.

A **separate diagnostic sample** subscribes to Yoga's layout-pass events and
records the inner Yoga duration and layout/cache counts. Subscription adds work
on each visited node, so these samples never enter headline distributions. Do
not subtract traced Yoga duration from an untraced total and call that exact
Fabric overhead.

This first suite covers initial construction and commit. It does not establish
update performance, text measurement cost, memory overhead, whole-renderer
performance or user-visible frame latency.

## Implementation

- `generate-ffi.ts`: repository FFI generator with pinned RN Yoga headers.
- `generate-project.rb`: isolated Release app; production projects stay intact.
- `Benchmark.mm`: shipping Fabric binding, view descriptor, timing/validation
  helpers, and direct Yoga JSI control.
- `workload.js`: shared workloads and output equivalence checks.
- `run.py`: build, sign, run, retrieve. `summarize.py`: report and distributions.
