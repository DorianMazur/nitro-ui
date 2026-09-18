# Yoga target

Yoga's native source lives in the `upstream` Git submodule, pinned to
`9d159f2d3d8dbc777e1f82c20b94e369c113d608`. `ffi.config.ts` selects the 13 functions
currently supported by this target. Add functions there as the target grows;
unsupported signatures are reported by the generator.

The config also specifies `upstream/yoga` as the CMake source directory and
`yogacore` as the native target. The shared builder at `../../src/build.ts`
handles generation, type checking, native compilation, and the Hermes unit.
Yoga's own test script exercises its layout API.

From the repository root:

```sh
git submodule update --init --recursive
bun run build:yoga
```

If the Hermes compiler has not been configured yet, first run the repository's
existing `bun run compile:ffi` bootstrap. The target needs Bun, Clang, CMake, and
Ninja. The current native build targets the macOS host.

The build produces `.build/generated/` with TypeScript bindings, public types,
enum adapters, and `yoga.c`, an exported Static Hermes unit. It also produces
`.build/yoga/libyogacore.a`. Compile the generated C against the matching Hermes
headers and link Yoga; load the unit with `evaluateSHUnit(sh_export_yoga)` before
using `globalThis.yoga`. Include `api.d.ts` in the application TypeScript project.

To build and run the layout integration test:

```sh
bun run test:yoga
```

The test checks a 50 × 20 child layout, enum arguments, child count, both boolean
values, and explicit tree cleanup. It also checks the generated native source and
public API usage with TypeScript.
