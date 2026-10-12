---
name: react-nitro-swift-cxx
description: Implement or review Swift/C++ interoperability in react-nitro, including generated Swift bridges, header ordering, converters, module dependencies, and import access. Use for app-level bridge work, not changes to the Swift compiler itself.
---

# Swift and C++ bridge rules

Read the [contributor guidance](../react-nitro-contributor/SKILL.md) and the
[Nitrogen skill](../react-nitro-nitrogen/SKILL.md) when changing an emitter. Source
paths below are relative to the repo root.

## Preserve target layering

Shared runtime C++ consuming Swift lives in `packages/nitro-modules-swift-bridge`, above
`NitroModulesAppleSwift`, `NitroModulesAppleCxx`, and `NitroModulesCxx`. Keep the
base targets independent of the Swift-consuming bridge. Module-specific generated
converters belong in their module's SwiftBridge target. Use the
[package map](../react-nitro-contributor/references/package-map.md) and manifests
when deciding which target owns a dependency.

## Header contracts

- Public C++ headers imported by Swift supply C++ declarations and helpers. They
  must not include their own generated `Module-Swift.h`, which introduces a cycle.
- The private `Module-Swift-Cxx-Umbrella.hpp` is an implementation entry point.
  It deliberately includes complete Swift definitions and converter dependencies
  even though its suffix is `.hpp`. Consumers use the umbrella instead of naming
  internal generated Swift headers themselves.
- Place C++ prerequisites before generated Swift definitions. Dependency module
  umbrellas must precede a local generated Swift header that references their
  wrappers. Converter code that needs full Swift definitions follows those
  definitions. Do not impose extra ordering without a dependency or reproducer.
- Let `packages/nitrogen/src/autolinking/ios/createSwiftUmbrellaHeader.ts` own the
  local generated header and external module umbrellas. Foreign HybridObject JSI/native converters
  come from the owning module; do not generate competing copies in consumers.
- The runtime's
  `NitroModulesSwiftBridge/NitroModulesAppleSwift-Swift-Cxx-Umbrella.hpp` currently
  supplies prerequisites and `NitroModulesAppleSwift-Swift.h`. Runtime String and
  AnyJSON providers request their JSI converters separately. Preserve both
  dependencies unless explicitly changing that contract.
- Verify actual header search paths. A SwiftPM generated header can be flat while
  a framework header uses `Module/Header.h`. `space: 'system'` selects angle
  brackets; it does not prove the module-qualified path exists.
- Prefer target exposure and colocated bridge/umbrella headers over new `../`
  workarounds in emitted includes. Check module maps, `publicHeadersPath`, and
  handwritten includes before moving files.

Relevant source lives under `packages/nitrogen/src/autolinking/ios`,
`packages/nitrogen/src/syntax/swift`, and
`packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge`.

## Declarations and definitions

Put out-of-line implementation bodies and their dependencies in `.cpp` files.
Keep full definitions in headers when templates, inline bodies, or layout require
them. Generate and compile before claiming an include can be removed.

`SwiftConverter.hpp` explicitly requires generated Swift definitions first,
including Swift interop metadata. A standalone-header probe must respect that
contract. A broad `canImportFromCpp` flag is not equivalent to
`swift::isUsableInGenericContext<T>`.

## Converter semantics

- `JSIConverter` crosses the JS/native boundary. `SwiftConverter` converts native
  C++ and Swift representations without requiring a JS runtime.
- Keep `SwiftConverter<CppType>` defaults for unambiguous representations.
  Records and variants may share a native C++ type across modules while having
  different Swift wrappers, so they require `SwiftConverter<CppType, SwiftTarget>`.
  Preserve this disambiguation through containers and callbacks.
- Use `SwiftType.requiresExplicitSwiftTarget` for this policy. Named wrappers
  delegate it; nominal structs/enums/HybridObjects retain defaults. Lowered
  `SwiftResultType` already encodes the resolved payload in its C++ identity.
- Do not conflate `canImportFromCpp`, `canExportToCpp`, `isReferenceType`,
  `needsSwiftConversion`, and explicit-target selection. Each answers a different
  question about the representation or boundary.
- Preserve ownership across pointer adapters and temporary Swift values. Borrowed
  storage is only valid for its documented callback or call scope. Check the
  runtime helpers before adding casts or moving values across that boundary.

## Swift visibility

Collect imports according to their actual use with `getSwiftImports()` and render
them with `getImportsCode()`. A dependency exposed in a public signature needs
public access; implementation-only usage should have the narrower suitable
access. The renderer promotes duplicate module imports to the widest needed level.

Inspect both original API types and wrapped bridge types. A generated accessor
can expose a wrapper that requires an import absent from the original type.
Preserve the manifest's import-visibility features when verifying this.

Do not add `@usableFromInline` as a blanket visibility or performance fix. Consider
it when an actual `@inlinable` implementation needs an internal declaration, and
check the resulting ABI/API exposure with the compiler.

Read [validation guidance](../react-nitro-contributor/references/validation.md).
Use a real two-module fixture for external wrappers; include order and duplicate
specializations may not fail in the single-module example app.
