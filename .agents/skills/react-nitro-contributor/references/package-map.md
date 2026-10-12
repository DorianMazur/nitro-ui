# Package and target ownership

Treat manifests as the source of truth when this map and the checkout differ.

| Location | Responsibility |
| --- | --- |
| `packages/nitrogen/src` | TypeScript specs, type representations, C++/Swift/Kotlin emitters, and autolinking |
| `packages/nitro-modules/src` | TypeScript-facing Nitro Modules APIs |
| `packages/nitro-modules/Sources/NitroModulesCxx` | Shared C++ runtime types, JSI converters, ownership, and dispatch |
| `packages/nitro-modules/Sources/NitroModulesAppleCxx` | Apple C++ types imported by Swift and bridge helpers |
| `packages/nitro-modules/Sources/NitroModulesAppleSwift` | Swift runtime APIs built on the base C++ targets |
| `packages/nitro-modules-swift-bridge` | C++ code that consumes Swift definitions, including native and JSI Swift converters |
| `packages/react-nitro-core`, `packages/react-nitro-networking`, `packages/react-nitro-renderer` | Native application modules, TypeScript specs, generated bindings, and package integration |
| `packages/react-nitro-runtime`, `packages/react-nitro-hermes` | Application runtime and Hermes/JSI integration |
| `packages/bundler`, `packages/react-nitro-ffigen`, `packages/react-nitro-yoga` | Bundling, FFI generation, and Yoga integration respectively |
| `apps/React Nitro Example` | Integration app and Xcode project |

`react-nitro-core` is an application module. It is distinct from the shared
Nitro Modules runtime in `packages/nitro-modules`.

## Dependency direction

The Swift-consuming bridge depends on the Swift runtime, which depends on the
base C++ targets:

```text
NitroModulesSwiftBridge
  -> NitroModulesAppleSwift
       -> NitroModulesAppleCxx
            -> NitroModulesCxx
       -> NitroModulesCxx
```

Do not add a reverse dependency from a base target to the Swift-consuming bridge.
Check `packages/nitro-modules/Package.swift`,
`packages/nitro-modules-swift-bridge/Package.swift`, and
`packages/nitro-modules/Sources/README.md` when changing this boundary.

## Generated module layout

- Specs normally live in a module's `src/specs`, with configuration in `nitro.json`.
- `nitrogen/generated/shared/c++` holds the shared native API.
- `nitrogen/generated/ios/swift` holds generated Swift APIs and bridge types.
- `nitrogen/generated/ios/c++` holds Apple C++ adapters, converters, and the private
  Swift umbrella plus public C++ bridge header. Autolinking and some bridge `.cpp`
  files also live at the `ios` root; inspect the emitter before moving them.
- A module's `Package.swift` connects its shared C++, Apple C++, Swift, and
  SwiftBridge targets. Check `publicHeadersPath`, `sources`, `exclude`, module maps,
  and handwritten umbrella headers when changing generated paths.
- `packages/react-nitro-core/Package.swift` and its
  `Sources/ReactNitroCoreAppleCxx/include/ReactNitroCoreAppleCxx/ReactNitroCoreAppleCxx.h`
  provide a concrete example of that wiring.

An include-directory prefix, a Swift target name, a product name, and a Nitro
module's configuration are different identifiers. Do not infer package or build
dependencies from a header path. Native dependency generation for SwiftPM,
Gradle, or CMake needs the relevant module metadata and an explicit task scope.

Vendored Hermes and Yoga code have their own conventions. Keep unrelated vendored
changes out of runtime or generator PRs.
