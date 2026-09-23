# react-nitro-runtime

The iOS JavaScript runtime and JavaScript environment for React Nitro. Add this directory as a local Swift package and link the `ReactNitroRuntime` product.

`@react-nitro/bundler` installs the runtime before your app runs. In debug builds, the embedded bundle installs it before starting the dev client, which fetches the app bundle. In release builds, the bundler installs it before your app entry. The runtime provides performance, timers, animation-frame callbacks, native console logging, fetch, and microtasks. The bundler also replaces `__DEV__` with `true` in development and `false` in release builds.

Add `react-nitro-runtime` to `compilerOptions.types` in the app's `tsconfig.json` to make those globals available to TypeScript. Do not import the runtime in the app entry.

For application TypeScript configs, use `"lib": ["ESNext"]` and list only the types the app needs in `"types"` to exclude browser and automatically included Node/Bun globals. In this repository, extend `config/tsconfig.hermes.json`; keep build tools in a separate TypeScript project with their own environment types.

The declarations describe the APIs currently installed by the runtime:

- `performance.now()` and `performance.timeOrigin`.
- `console.log`, `debug`, `info`, `warn`, and `error`.
- `fetch(url: string)` returning the native response from `react-nitro-networking`, without request options or browser `Request`, `Response`, and `Headers` constructors.
- `setTimeout` and `setInterval` with a callback and a required delay in milliseconds, returning numeric IDs; `clearTimeout` and `clearInterval` accept those IDs.
- `requestAnimationFrame`, `cancelAnimationFrame`, and `queueMicrotask`.

Do not add `DOM`, `@types/node`, or `@types/bun` to the application's environment: they advertise APIs that Hermes does not provide. The runtime types do not remove declarations loaded by other dependencies. Run `bun run typecheck` from the repository root to check the app and runtime packages.

```swift
import ReactNitroRuntime

// Keep the runtime alive for as long as the app uses JavaScript.
@MainActor
final class Application {
  private let runtime = JSRuntime()

  func start() throws {
    let result = try runtime.runJavaScript(fromFile: "main.js")
    print(result)
  }
}
```

Files are resolved relative to `Bundle.main` by default; pass `JSRuntime(bundle: ...)` to load resources from another bundle. Include the JavaScript file in the consuming app's resources. Loading and execution errors are thrown to Swift; successful results are stringified as before.

For separate preparation and execution, use `try runtime.prepareJavaScript(fromFile:)` and `try runtime.runPreparedJavaScript(preparedJavaScript:)`. Keep memory-mapped source files unchanged while prepared JavaScript is alive.

Pass a C-compatible callback to `JSRuntime(onReload:)` to expose `globalThis.__reload()` to the development client. The callback should schedule runtime replacement after the current JavaScript call returns.

`ReactNitroRuntimeCxx` owns Hermes, memory-mapped file loading, Nitro installation, and registration of the core, renderer, and networking HybridObjects. `ReactNitroRuntime` provides the main-actor Swift API and bundle path resolution. Registration currently lists these packages explicitly; it is not generated automatically.

The app no longer needs a bridging header. Consuming Swift targets still need C++ interoperability enabled (`SWIFT_OBJC_INTEROP_MODE = objcxx` in Xcode or `.interoperabilityMode(.Cxx)` in SwiftPM), as required by [Swift's mixed-language package setup](https://www.swift.org/documentation/cxx-interop/project-build-setup/). Apps using `RegisterRootCallback` in their scene delegate should also link `ReactNitroRenderer`.
