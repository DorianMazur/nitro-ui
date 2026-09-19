# Static Hermes FFI generator

```mermaid
flowchart TD
    A["Yoga C headers"] -->|ffigen| B["native.ts — FFI wrappers"]
    B -->|"shermes -emit-c"| C["yoga.c — wrappers translated into C"]
    C -->|"C compiler"| D["Compiled bridge"]

    E["Yoga C++ implementation"] -->|"C++ compiler"| F["Compiled Yoga"]

    D --> G["Link into the app with the Hermes runtime"]
    F --> G
```

A small Bun/TypeScript generator for selected functions in public C headers.
Clang parses the header with the library's include paths, defines, and target
flags. The generator emits TypeScript native bindings and public declarations.
No Python, CastXML, or runtime FFI dependency is needed by the generator.

V1 supports C scalar values, typedefs, named enums whose constants fit `int32_t`,
and opaque pointers to structs/unions. Struct values, buffers, callbacks,
variadics, and other unsupported selections fail generation with the function
and type that need support. Only explicitly selected functions are generated.

## Generate bindings

Call `generateBindings` from Bun. Paths in `clangArgs` are relative to the working
directory passed as its second argument:

```ts
import { generateBindings } from "react-nitro-ffigen";
import type { BindingOptions } from "react-nitro-ffigen";

const options = {
  name: "layout",
  header: "yoga/Yoga.h",
  clangArgs: ["-I", "/absolute/path/to/yoga"],
  functions: [
    "YGNodeNew",
    "YGNodeStyleSetWidth",
    "YGNodeLayoutGetWidth",
    "YGNodeFreeRecursive",
  ],
} satisfies BindingOptions;

const files = await generateBindings(options, import.meta.dir);
```

The returned file map contains:

| File                       | Purpose                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `native.ts`                | Compile with Static Hermes; installs `globalThis.layout`       |
| `native.d.ts`              | Target-specific global declaration for checking `native.ts`    |
| `api.d.ts`                 | Exported application types, including distinct pointer types    |
| `ffigen_layout_adapters.h` | C adapters that normalize enum parameters/results to `int32_t` |

Shared Hermes declarations (`c_ptr`, the C scalar types, and `$SHBuiltin`) live
once in `react-nitro-ffigen/hermes`. Generated `native.d.ts` files import those
types automatically. The project containing generated bindings must have
`react-nitro-ffigen` installed; targets do not copy or maintain Hermes types.

Scalar and pointer calls use the original C prototypes through their public
header. Enum adapters let the C compiler handle the actual enum ABI, including
short enums, without assuming that all enums are C `int`. Constants come from
Clang's evaluated AST, including declarations produced by macros. Typedef chains
are resolved; mutable pointers can be used as const pointers, but not vice versa.
Different struct/union handles are incompatible in the public TypeScript API.
Boolean wrappers convert between JS booleans and Hermes' numeric `c_bool`.

Generation completes before any output files are written. A missing function,
unsupported selected type, or Clang failure does not silently omit a binding.
`generateBindings(options, cwd)` returns the
four files as a `Record<string, string>` without writing them. The required `cwd`
sets Clang's working directory for relative paths; the generator leaves the
parent process's working directory unchanged.

Import public types from the generated `api.d.ts` module:

```ts
import type { YGNodeRef } from "./generated/api";

const node: YGNodeRef = globalThis.layout.YGNodeNew();
globalThis.layout.YGNodeFreeRecursive(node);
```

The type import also supplies the declaration for the runtime global. It does not
load the compiled library; native initialization must evaluate the Hermes unit
before application code runs. Public C types are module exports and require no
global type namespace or triple-slash reference.

## Native C adapters

An adapter is a generated C wrapper that exposes a signature Hermes can call
and invokes the original library function using its declared C types. Adapter
implementations live in `src/adapters/`; they use the resolved binding descriptions
in `src/binding-types.ts`, while `src/clang-ast-types.ts` describes Clang's input AST.

The [enum adapter](src/adapters/enum.ts) handles functions with enum parameters
or return values. Hermes can represent the numeric values, but mapping every C
enum directly to `c_int` would assume its underlying integer type. Compiler flags
such as `-fshort-enums` can change that type. Instead, the generated wrapper uses
`int32_t` at the Hermes boundary (`c_i32` in the binding) and casts to/from the
original enum. For example:

```c
static inline void ffigen_yoga_YGNodeStyleSetFlexDirection(
    YGNodeRef node, int32_t direction) {
  YGNodeStyleSetFlexDirection(node, (YGFlexDirection)direction);
}
```

The C compiler handles the enum's actual calling convention. Compile the adapter
with the same target and enum-related flags as the library. Generation rejects
enum constants outside the signed 32-bit range so the adapter can preserve them.

Future APIs may need other adapters, such as for structs passed or returned by
value. Those require a concrete design for how JS supplies or reads the fields
and how native storage is managed. Struct values currently remain unsupported;
opaque struct pointers already work. Add a separate adapter when an API requires
it, using the enum module as the first concrete implementation.

## Compile and consume

Check the native source separately from the application declarations:

```sh
bun tsc --ignoreConfig --noEmit --strict --target ES2020 generated/native.ts
```

Compile it using the pinned Hermes compiler:

```sh
packages/react-nitro-hermes/.build/hermes-cmake/bin/shermes \
  -typed -parse-flow -O -emit-c -exported-unit=layout \
  -o generated/layout.c generated/native.ts
```

Compile that C with the generated directory, library headers, and matching Hermes
headers on the include path. Link it with the native library and Hermes, then
load it with `evaluateSHUnit(sh_export_layout)`, as the Yoga integration does.

Import public types from `api.d.ts` in application code. The loaded unit supplies
the runtime object:

```ts
import type { YGNodeRef } from "./generated/api";
const node: YGNodeRef = globalThis.layout.YGNodeNew();
globalThis.layout.YGNodeStyleSetWidth(node, 50);
globalThis.layout.YGNodeFreeRecursive(node);
```

Do not include `native.ts` or `native.d.ts` in that app project, or send the native
source through a bundler that erases its annotations. The generated source uses
the shared TypeScript/Flow syntax supported by the pinned compiler. Ambient
declarations are separate because `shermes` does not execute them.

Use the same library version, target, SDK, and preprocessor flags for generation
and native compilation. Generate separately for different target ABIs; typedefs
such as `size_t` are resolved for the target passed to Clang. `clang` can be
overridden in the config.

This is a low-level API: ownership and freeing remain explicit. Handles are opaque
native values, not JS objects with fields or numeric addresses to manipulate.
No nullability, error-code, lifetime, or garbage-collection policy is inferred.
Integer values use JS numbers and Hermes' conversions, so full-range 64-bit
integers are not supported. Enums accept their declared values; arbitrary bitmask
combinations need a future API-specific policy. No struct layout offsets or
general macro constants are generated.

## Yoga target (macOS)

The shared builder in `src/build.ts` generates and checks bindings, builds a
native CMake target, and emits an exported Static Hermes C unit. A target's
`ffi.config.ts` extends the binding config with its native build settings:

```ts
native: {
  sourceDir: 'upstream/yoga',
  target: 'yogacore',
},
```

Use the `TargetConfig` type from `src/build.ts` for these configs. Paths are
relative to the config directory. Invoke the builder with any target config:

```sh
bun packages/ffigen/src/build.ts packages/ffigen/targets/yoga/ffi.config.ts
```

New targets using CMake need only their source and config to use this pipeline.

The [Yoga target](targets/yoga/README.md) uses a pinned Git submodule at
`targets/yoga/upstream`. Its config selects 14 APIs for node creation, sizing,
child insertion, layout, booleans, and cleanup. No external checkout or
environment variable is needed.

Initialize the submodules after cloning the repository:

```sh
git submodule update --init --recursive
```

Build the pinned compiler first if needed using `bun run build:shermes`.
Run that command again after changing the Hermes pin or compiler build settings.
Target builds use the existing compiler and fail if it is missing.
The compiler bootstrap, generator, and Yoga target scripts use Bun/TypeScript.

Build the target from the repository root:

```sh
bun run build:yoga
```

This generates and checks the TypeScript bindings, builds native Yoga, and emits
an exported Static Hermes C unit. Outputs are under `targets/yoga/`:

- `Generated/native.ts`, `api.d.ts`, `native.d.ts`, and `ffigen_yoga_adapters.h`
- `Generated/yoga.c`, exposing `sh_export_yoga` for `evaluateSHUnit`
- `.build/yoga/libyogacore.a`, the native Yoga library for the host target

Yoga's public types are exported through `react-nitro-ffigen/yoga`:

```ts
import type { YGNodeRef } from "react-nitro-ffigen/yoga";

const node: YGNodeRef = globalThis.yoga.YGNodeNew();
globalThis.yoga.YGNodeFreeRecursive(node);
```

Declare `react-nitro-ffigen` as a dependency of packages importing these types.
The type import supplies the global `yoga` declaration without a reference directive.

`Generated/` is checked in for Xcode builds. The target's Swift package compiles
that C and upstream Yoga for the selected device/simulator. The renderer consumes
the typed API to calculate layout after React commits and apply the resulting
frames to native views. It initializes the compiled unit when each Hermes runtime
is created. See the [renderer implementation](../react-nitro-renderer/src/NitroRendererHostConfig.ts).

The target requires Clang, CMake, Ninja, Bun, and the configured Hermes CMake build.
Native build files remain in the ignored `.build/` directory. Yoga is pinned
to `9d159f2d3d8dbc777e1f82c20b94e369c113d608`, validated with this repository's
Hermes pin `7e5dfcd59b58d87aad5ea4834dc31355374f3c1c`.

## Checks

```sh
bun run --cwd packages/ffigen typecheck
bun run --cwd packages/ffigen test
```

Tests check public pointer/const/enum types, compile multiple targets using the
shared Hermes declarations, execute C enum adapters under `-fshort-enums`, and
verify that unsupported APIs and Clang errors are reported.
