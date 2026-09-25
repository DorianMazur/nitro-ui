# String enum regression tests

From `packages/nitrogen`, run:

```sh
bun run tests/string-enums.ts
bun run tests/string-enums.ts --benchmark
swift run --package-path tests/string-enums -c release --sanitize address StringEnumTests
```

Requires Bun, Swift 6.4, and the initialized Hermes submodule. The runner generates
fresh enum converters and builds a C++ executable against the pinned Hermes VM.
Generated files and build products stay in `.build/`.

The tests cover Hermes's normal string access, forced UTF-16 storage, mixed
ASCII/UTF-16 chunks, and JSI's fallback implementation. Borrowed data is poisoned
after each forced chunk, and runtime reentry during a callback is rejected.
The optional benchmark compares matching and string creation with the previous
UTF-8/std::string converters using the same runtime and inputs; its timings are
informational.
