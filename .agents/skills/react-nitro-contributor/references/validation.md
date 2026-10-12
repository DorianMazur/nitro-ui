# Validation matched to the change

Run commands from the repository root unless a working directory is specified.
Consult current manifests before using these examples. Keep verification fixtures,
logs, and benchmark projects in a temporary directory outside the checkout.

## Choose useful checks

| Change | Useful evidence |
| --- | --- |
| Nitrogen TypeScript | `bun run typecheck`; use `bun run typecheck` from `packages/nitrogen` for a narrower check |
| Generator behavior | `bun run specs`, then inspect generated diffs; this command builds Nitrogen before regenerating package specs |
| Refactor intended to preserve output | Compare generated files before and after, including file additions/removals and contents |
| Generated C++ or Swift, include layout, or target dependencies | Compile affected native targets; use the example app for changes crossing target boundaries |
| External module imports | Generate a temporary producer and consumer, compile their Swift modules and generated C++ units |
| Runtime ownership or callbacks | Exercise affected lifetime, teardown, dispatch, and exception paths with an appropriate temporary native/JSI harness |
| Documentation or skills only | Validate skill metadata and references and review realistic usage; no native rebuild is needed |

Successful TypeScript checking and spec generation do not prove generated native
code compiles. An iOS build does not validate Kotlin/Android output. Check the
current Android support in `packages/nitrogen/src/nitrogen.ts` before promising
end-to-end Android validation.

## Native builds

Use an installed Xcode toolchain compatible with the package manifests. If
`xcode-select -p` points at Command Line Tools, set `DEVELOPER_DIR` to the installed
Xcode developer directory for the build. Do not commit local SDK paths.

```sh
xcodebuild \
  -project 'apps/React Nitro Example/React Nitro Example.xcodeproj' \
  -scheme 'React Nitro Example' \
  -configuration Debug \
  -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO
```

Confirm which architectures the build actually compiled before reporting coverage.
Use the relevant package's documented Swift build for a smaller native change
when that package can be built independently.

## Focused temporary probes

- For declaration/implementation splits, verify the header's documented include
  contract and compile its implementation with the necessary complete types.
  Ordinary declaration headers should stand on their own; private converter
  headers that explicitly require generated Swift definitions need that preamble.
- For module dependencies, cover the routes the change affects: properties,
  returns, parameters, nested containers, callbacks, and inheritance. Verify that
  foreign converters are emitted by their owner only.
- For Swift import visibility, compile with the features enabled by the current
  package manifests. Include both exported signatures and body-only dependencies.
- When a compiler error appears, preserve a reproducer and compare with the base
  revision or an equivalent raw-header setup. Report confirmed preexisting errors
  separately. Do not suppress diagnostics or expand the PR to unrelated compiler
  issues just to claim a passing matrix.
- Reuse successful evidence while source, generated output, and relevant toolchain
  settings are unchanged. Add checks when a new change or unresolved risk warrants
  them; avoid repeated full builds without a reason.

## Performance claims

Moving code out of headers can change clean-build cost, incremental-build cost,
and runtime optimization differently. Measure the metric the user asked about.
Use the same compiler, configuration, architecture, optimization/LTO settings,
and workload for both revisions. Distinguish compilation, linking, and execution.

A small fixture with extra translation units does not establish the effect on a
large module. For widely reused types, include multiple consumers and repeated
signatures. Report the workload, repeated measurements, and uncertainty; do not
turn one timing into a general percentage or a runtime-performance claim.
