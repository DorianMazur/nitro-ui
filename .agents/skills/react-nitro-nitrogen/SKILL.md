---
name: react-nitro-nitrogen
description: Change or review Nitrogen type models, import handling, C++/Swift/Kotlin code generation, and autolinking in react-nitro. Use for packages/nitrogen and generated bindings; pair with the Swift/C++ skill when generated code crosses that boundary.
---

# Nitrogen code generation

Read the [contributor guidance](../react-nitro-contributor/SKILL.md) for shared
workflow and validation policy. Source paths below are relative to the repo root.

## Edit the model and emitter

Start with `packages/nitrogen/src/syntax/types`, the language-specific wrappers,
and the emitter that owns the output. Change source and regenerate checked-in
output through `bun run specs`. Do not patch generated files to hide a generator
bug or add a test project to the repository.

Keep representation policy on types. For example,
`SwiftType.requiresExplicitSwiftTarget` tells `createSwiftConverter()` which
specialization to emit. Preserve the default converter for a type with a unique
Swift representation. A generic emitter should not rediscover this with a list
of `type.kind` exceptions.

## Imports are a shared API

The current contracts live in `packages/nitrogen/src/syntax/SourceFile.ts` and
`packages/nitrogen/src/syntax/getImportCode.ts`.

- Represent C++ declarations as either a header descriptor or a forward
  declaration. An optional implementation descriptor supplies the complete type.
  An ordinary declaration include also serves as the implementation fallback.
- Use `getImportCode()` for one import. When changing collection rendering, prefer
  `getImportsCode()` over existing manual map-and-deduplicate patterns.
  Let these own syntax, deduplication, and Swift access promotion. Do not revive
  `includeNitroHeader.ts` or add emitter-local include formatters.
- Consumers should request the right context rather than inspect
  `'forwardDeclaration' in import.declaration`, maintain parallel forward
  declaration lists, or compare rendered declaration/implementation strings to
  repair their include sets.
- Request declaration imports for public/generated declaration headers and
  implementation imports for `.cpp` bodies. A field, base class, or inline
  implementation that needs a complete type must declare that requirement
  correctly. Do not copy an implementation descriptor into `declaration` to
  bypass the model. Private implementation umbrellas have their own include
  contract, described in the [interop skill](../react-nitro-swift-cxx/SKILL.md).
- Keep language dispatch in a `switch`. Prefer a shared result array and return
  where that makes collection clear. Use the `language` parameter in a case and
  pass context through nested Swift wrappers. Collect shared recursive imports
  only when they are needed in every affected language; some Swift wrappers
  intentionally differ from their underlying native type.

For example, a language-specific addition should fit into the existing dispatch:

```ts
switch (language) {
  case 'c++':
    imports.push({
      language,
      declaration: { name: 'NitroModulesCxx/Callback.hpp', space: 'system' },
    })
    break
  case 'swift':
    imports.push({ language, name: moduleName, access: 'public' })
    break
}
```

## Keep templates readable

Interpolate include blocks on their own lines. Empty lines in generated output
are acceptable. Do not embed a conditional newline beside a literal include:

```ts
const code = `
#include "${name}.hpp"
${implementationIncludes}
`
```

## Module dependencies

Use `packages/nitrogen/src/syntax/getModuleDependencies.ts` to collect external
Nitro configurations from the original specs and type graph. Traverse the
relevant nested types and inheritance, deduplicate module identities, and guard
recursive traversal. Wrapping a type for Swift must not erase its owner.

Do not infer dependencies by scanning rendered includes, looking for `-Swift.h`,
or interpreting an include prefix as a package name. Raw generated Swift headers
belong to the private umbrella. Source-import syntax and module/build dependency
metadata serve different purposes.

When changing output paths or adding a `.cpp`, inspect
`packages/nitrogen/src/autolinking`, the consuming `Package.swift`, and handwritten
public umbrella headers. Update the build wiring in the same coherent change.

Read [validation guidance](../react-nitro-contributor/references/validation.md).
For pure refactors, verify generated output stays unchanged. For dependency
changes, inspect the generated files and compile the affected native consumers.
