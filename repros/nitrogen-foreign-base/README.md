# Nitrogen: conflicting Swift bridge aliases across modules

Two Swift-backed HybridObjects, each with only a constructor:

- `Base` belongs to `ReproBase` and allows inheritance.
- `Derived` belongs to `ReproDerived` and extends `Base`.

With Bun and Xcode command-line tools installed, run from the repository root:

```sh
bun install --ignore-scripts
bash repros/nitrogen-foreign-base/reproduce.sh
```

The script generates both modules, then syntax-checks the derived module's actual
generated C++ bridge. No Swift implementations or app build are needed. Generated
files stay in ignored `.build` directories. The repository pins `nitrogen` and
`nitro-core` to `1.0.0-alpha.nightly.83.ga257a54f4d6f`.

Expected: both modules generate and their bridge declarations compile.

Actual: generation succeeds, but Clang exits with code 1:

```text
ReproDerivedAppleCxx.h:44:9: error: type alias redefinition with different types
```

Within the same `margelo::nitro::repro::derived::swift_bridge` namespace, Nitrogen
emits two aliases with the same name and different owner tags:

```cpp
using Result_void_ = Result<void*, margelo::nitro::repro::base::swift_bridge::ResultTag>;
using Result_void_ = Result<void*, margelo::nitro::repro::derived::swift_bridge::ResultTag>;
```
