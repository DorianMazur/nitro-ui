# Strict numeric types in React's lane helpers

The experiment types `getHighestPriorityLanes` and `lanesToEventPriority` from
react-reconciler 0.34.0. Their parameters, intermediate lane mask, and returns
are `number`. Their algorithms are unchanged and checked against the installed
dependency whenever a split variant is generated. The Flow source is passed
directly to the pinned `shermes -typed`, preserving its annotations.

Three variants separate the cost of splitting functions from the effect of
checking their types. `inline` keeps the original functions inside the native
framework. `untyped` puts both in a separate native unit. `typed` uses the same
separate unit with numeric annotations and `-typed`. All other framework code
remains untyped native code; application components remain identical bytecode.
The checked-in configuration stays `inline`.

## Measurements

Apple M5 Max, macOS 27.0.1, pinned Hermes `7e5dfcd5`, native internal builtins,
Release, JIT off. Three discarded process runs, then 15 measured processes per
variant, rotating order. Both helpers are compared with the original JS over
100,099 numeric inputs each before timing, including zero, single-bit masks,
combined masks, signed boundaries, and 100,000 deterministic pseudo-random
31-bit masks. Five bundler tests pass; one deliberately changes the parameter to
`string` and confirms that the compiler rejects it.

| Median workload | Original inline functions | Split untyped | Split typed |
| --- | ---: | ---: | ---: |
| 2,000,000 calls to each lane helper | n/a | 76.849 ms | 69.583 ms |
| 5,000 React state updates, 50 labels each | 174.047 ms | 174.258 ms | 175.074 ms |
| Desktop executable | 1,529,600 B | 1,529,880 B | 1,529,880 B |
| Lane unit object file | n/a | 5,920 B | 5,648 B |

Numeric annotations reduced the isolated helper workload by 9.5%. The renderer
showed no improvement: the typed median was 0.6% above the inline baseline.
Renderer ranges overlap (inline 165.4-176.0 ms; typed 165.6-191.5 ms). These
functions are not enough of this workload to justify a renderer speedup claim.
Object files are unstripped, and executable alignment can hide small code-size
changes. Raw samples: [typed-lanes-m5-max.json](typed-lanes-m5-max.json).

The renderer workload uses actual React, the reconciler, React Nitro, and native
Yoga with JS stand-ins for UIKit objects. It excludes native text measurement
and Swift/JSI calls. This is a desktop measurement, not a device frame-rate test.
Checks and bundle loading happen outside the timed helper workload.

## Generated code

The saved [typed IR](codegen/typed-lanes.ir) declares both functions as
`(lanes: number): number [typed]`. The [untyped IR](codegen/untyped-lanes.ir)
has `lanes: any`, and `getHighestPriorityLanes` also has an `any` return.
The typed functions contain numeric and boolean IR values. The module's global
registry access remains dynamic at the boundary.

In generated C, both helpers' GC-rooted local counts drop from two to zero.
Generic negation becomes a double negation, and the switch compares numbers.
The ABI still accepts/returns `SHLegacyValue`; annotations do not turn exported
JS functions into plain C callbacks. Bitwise helpers also remain present.

The actual ARM64 output makes the change visible:

```asm
; untyped negation
bl  __sh_ljs_minus_rjs

; typed negation
fneg d1, d0
```

Full [typed C](codegen/typed-lanes.c), [untyped C](codegen/untyped-lanes.c),
[typed assembly](codegen/typed-lanes.s), and [untyped assembly](codegen/untyped-lanes.s)
are saved alongside the IR. The script regenerates them under
`.build/hermes-benchmarks/lanes/{typed,untyped}-code` using `shermes -O -g0` and
Clang `-O3`. Generated artifacts share React's MIT license in
`packages/react-nitro-runtime/StaticFramework/React-LICENSE`.

The full production framework still fails `shermes -typed`: function `.bind`,
prototype-based construction, and inferred null/function values require more
than adding annotations. [The compiler output](codegen/full-framework-typed-errors.txt)
records that limit. No claim is made that React or the framework is fully typed.

## Integration checks and reproduction

```sh
python3 benchmarks/hermes/typed_lanes.py --build-only
python3 benchmarks/hermes/typed_lanes.py --skip-build
python3 benchmarks/hermes/example.py
```

The exact example app bundle passes in all three modes in the mock host: root
registration works, `useEffect` changes the label to `Yoga :)`, and Yoga assigns
its frame. The typed arm64 iOS Simulator Release build succeeds, contains
`sh_export_nitro_framework` and `sh_export_nitro_react_lanes`, and packages a
1,972-byte app bundle. Its executable is 10,742,256 bytes.

UIKit rendering remains unverified. The first untyped native-framework launch
was blank; later CoreSimulator requests stalled. Restarting the simulator and
trying a fresh device left the new device in AddressBook migration. The desktop
checks and a successful iOS build do not establish that the screen renders.
