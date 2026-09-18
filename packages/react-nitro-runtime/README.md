# react-nitro-runtime

The iOS JavaScript runtime and JavaScript environment for React Nitro. Add this directory as a local Swift package and link the `ReactNitroRuntime` product.

In your JavaScript entry point, install the runtime globals before importing application code:

```ts
import 'react-nitro-runtime'
```

Importing the runtime installs performance, timers, animation-frame callbacks, `queueMicrotask`, fetch APIs, and native console logging. Global installation and console argument formatting are internal to the package.

`@react-nitro/bundler` adds this import before your app entry, so bundled apps do not need to import it themselves.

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

`ReactNitroRuntimeCxx` owns Hermes, memory-mapped file loading, Nitro installation, and registration of the core, renderer, and Nitro Fetch HybridObjects. `ReactNitroRuntime` provides the main-actor Swift API and bundle path resolution. Registration currently lists these packages explicitly; it is not generated automatically.

The app no longer needs a bridging header. Consuming Swift targets still need C++ interoperability enabled (`SWIFT_OBJC_INTEROP_MODE = objcxx` in Xcode or `.interoperabilityMode(.Cxx)` in SwiftPM), as required by [Swift's mixed-language package setup](https://www.swift.org/documentation/cxx-interop/project-build-setup/). Apps using `RegisterRootCallback` in their scene delegate should also link `ReactNitroRenderer`.
