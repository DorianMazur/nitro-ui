---
name: react-nitro-core
description: Change or review the shared Nitro Modules runtime in react-nitro, including JSI converters, HybridObjects, borrowing references, callbacks, promises, and dispatch. Use for packages/nitro-modules and adjacent runtime adapters; the react-nitro-core application package alone is not the trigger.
---

# Nitro Modules runtime

Read the [contributor guidance](../react-nitro-contributor/SKILL.md). Use the
[Swift/C++ skill](../react-nitro-swift-cxx/SKILL.md) for Swift-consuming adapters.
Source paths below are relative to the repository root.

## Ownership and target boundaries

Shared runtime code belongs in `packages/nitro-modules/Sources/NitroModulesCxx`.
Apple helpers imported by Swift belong in `NitroModulesAppleCxx`; shared runtime
C++ depending on Swift definitions belongs in the separate SwiftBridge package.
Generated module converters live in that module's SwiftBridge target. Follow the
[package map](../react-nitro-contributor/references/package-map.md) before adding
a dependency.

Review the actual ownership model before replacing a handle or cast:

- `BorrowingReference` can be forcibly invalidated. Sharing the handle does not
  guarantee the JSI value or runtime remains alive. Respect empty references and
  teardown invalidation through `JSICache`.
- Runtime-bound JSI values must be used in their originating runtime context.
  Preserve runtime identity checks when converting or reusing JS-backed values.
- A weak dispatcher is a lifetime boundary. Do not strengthen it incidentally
  to make a callback survive shutdown.
- Preserve the HybridObject's native/Swift wrapper relationship. Converters should
  reuse the existing object identity rather than introduce competing ownership.
- JS-backed `ArrayBuffer` storage depends on its runtime. Obtain owning storage
  or copy on the runtime thread before using borrowed bytes elsewhere. Native
  ownership keeps storage alive; it does not provide synchronization.

Read the relevant files under
`packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx`, especially
`BorrowingReference.hpp`, `JSICache.hpp`, `HybridObject.hpp`, `ArrayBuffer.hpp`,
and `Dispatcher.hpp`.
Inspect their implementation files when changing lifecycle behavior.

## Callback and promise behavior

- `Callback.hpp` stores native and JS implementations with different execution
  paths. Native `callAsync` currently invokes the function immediately and wraps
  its result in a resolved promise; JS calls dispatch to the runtime context.
  Preserve that behavior unless the task explicitly changes it.
- JS `callSync` requires the runtime's dispatcher context. Preserve weak-dispatcher
  checks, invalid-handle checks, and microtask draining around JS invocation.
- Preserve native and JS exception behavior and the distinction between a return
  value, an async result, and `callAndForget`. A native conversion wrapper can
  still perform result conversion and throw when its result is discarded.
- `InlineCallback.hpp` represents a borrowed, non-escaping call. Use its explicit
  escape operation when storing a callback beyond that scope; do not silently
  treat it as an escapable `Callback`.
- In Swift callback adapters, preserve the native/JS implementation distinction.
  Reusing the JS implementation retains its runtime, function handle, and weak
  dispatcher. Avoid rebuilding it through an extra JS round trip.
- Promise conversion forwards rejection and converts the resolution value.
  Preserve the current exception contract; do not silently convert every native
  conversion exception into rejection or swallow it.
- Keep promise state alive while listeners run, and invoke listeners after
  releasing the state mutex. Preserve reentrancy and listeners added after
  completion as well as those registered beforehand.

Check `Callback.hpp`, `InlineCallback.hpp`, `Promise.hpp`, and the associated
`JSIConverter+*.hpp` files. Native Swift adapters live in
`packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge/include/NitroModulesSwiftBridge/SwiftConverter+Callback.hpp`
and `SwiftConverter+Promise.hpp`.

## Converters and validation

Retain existing converter contracts for empty containers, nested optionals,
numeric validity, string lengths/encoding, and runtime ownership when touching
those paths. Inspect a specialization's implementation before assuming
`canConvert()` deeply validates every element.

`JSIDecodable`, `JSIEncodable`, and `JSITypeCheckable` are separate capabilities.
Preserve value categories when encoding; a container conversion must not consume
its elements accidentally. HybridObject-to-JS conversion goes through `toObject`
and its runtime-specific caching and memory-pressure handling.

String conversion has counted-length paths for embedded nulls and encoding
handling. The fast UTF-16 path is selected by the package's build configuration;
do not assume every JSI runtime has the same constructor implementation.

Use [validation guidance](../react-nitro-contributor/references/validation.md).
Choose probes for changed behavior, including empty/expired handles, runtime
teardown, native versus JS callbacks, or nested conversion where relevant.
Do not commit temporary harnesses or add a test project under the current policy.
