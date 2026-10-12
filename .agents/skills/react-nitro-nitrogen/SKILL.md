---
name: react-nitro-nitrogen
description: Apply react-nitro's review conventions when editing Nitrogen generators, type models, imports, or autolinking.
---

- Avoid nested ternaries and ternaries inside generated-code templates, including conditional whitespace or newlines. Use `if`/`else` or `switch` outside templates to select generated bodies.
- Prefer one generated implementation when it works across the supported types without a meaningful correctness or performance cost. Add branches only for necessary differences; each branch expands the test matrix. Keep unconditional wrappers in the final declaration template instead of assembling them conditionally around body strings.
- Always write generated code in multiline template literals with `.trim()`. Use actual line breaks, never `\n` escapes for layout; `.join('\n')` is the exception.
- Always use `indent(...)` for interpolated code, with matching indentation before `${...}` for its first line.
- Name generated bodies by direction, e.g. `swiftToCppConverterCode`, before passing them to helpers. Do not bury multiline strings in arguments or object properties.
- Use typed options objects destructured immediately in the parameter list for helpers with several code fragments or types, as in `createSwiftConverter` and `createSwiftJSIConverter`.
- Extract mapping, filtering, sorting, deduplication, comparisons, and other nontrivial expressions into named variables before generated-code templates. Split long chains into multiple variables when it improves readability. Interpolate the results, leaving only final `.join(...)` and `indent(...)` calls inline. Shared renderers such as `getImportsCode()` can return complete strings.
- Prefer `switch (language)` over `if` chains, ternaries, or inline language-check returns so additional languages fit the same dispatch. Collect imports in a shared result and pass import context through nested wrappers.
- Avoid `??=` when it hides initialization.
- Use `getImportCode()` / `getImportsCode()` for import rendering and deduplication. Model declaration and implementation dependencies separately; do not repair them by comparing emitted strings or overriding descriptors at the caller.
- Collect module dependencies from specs and their type graph, including nested types and inheritance. Preserve ownership through wrapping; do not infer modules from include paths.
- Put type-specific policy on `Type`/`SwiftType` as overridable properties or methods, e.g. `canBePassedByReference` and `requiresExplicitSwiftTarget`, rather than repeating `type.kind` checks in shared emitters.
- Accept incidental blank lines from empty include blocks. Avoid arbitrary gaps between related literal includes.

```ts
const code = `
function whatever() {
  ${indent(maybeMultiLine, '  ')}
}
`.trim()
```
