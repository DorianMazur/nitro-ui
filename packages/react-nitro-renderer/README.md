# React Nitro Renderer

Install JavaScript dependencies from the repository root with `bun install`.

The JavaScript package exports the native `Application` instance for creating views,
view controllers, and windows and registering the app's root callback:

```ts
import "react-nitro-runtime";
import { Application } from "react-nitro-renderer";
```

## Native renderer

The Swift package exposes the `ReactNitroRenderer` library and depends on the
local `../nitro-modules` package. Add Swift sources under
`Sources/ReactNitroRenderer/` and use `import NitroModulesAppleSwift` to access
Nitro's Swift types. C++ interoperability is enabled for Nitro's C++-backed types.

Generated sources are compiled in dependency order:

- `ReactNitroRendererCxx`: `nitrogen/generated/shared/c++`.
- `ReactNitroRendererAppleCxx`: the generated C++ bridge declarations and the public autolinking header.
- `ReactNitroRenderer`: handwritten Swift (including `HybridExampleObject`), `nitrogen/generated/ios/swift`, and `ReactNitroRendererAutolinking.swift`.
- `ReactNitroRendererSwiftBridge`: `nitrogen/generated/ios/c++`, the generated bridge implementation, and `ReactNitroRendererAutolinking.cpp`.

The `ReactNitroRenderer` product includes both the Swift module and its C++ wrappers.
Generated Swift imports `ReactNitroRendererAppleCxx` explicitly. Keep changes to
generated code in Nitrogen's templates and regenerate with `bun run specs`.

Register the generated constructors before creating HybridObjects from JavaScript:

```cpp
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAutolinking.hpp>

margelo::nitro::renderer::registerHybridObjectConstructors();
```

Build the Swift package from this directory:

```bash
swift build
```

Use Swift 6.4's default Swift Build backend (or Xcode). The C++ wrappers use its
`GENERATED_MODULEMAP_DIR` to include Swift's generated header after the C++ types
it references; importing that header as an isolated Clang module loses those types.

Generate native bindings from the TypeScript specs with `bun run specs`.

## Text fonts

For the Discord experiment, `Text` uses gg sans globally. `fontWeight` selects
`ggsans-Normal`, `ggsans-Medium`, `ggsans-Semibold`, or `ggsans-Bold`;
`fontSize` and `lineHeight` retain their existing behavior. The host app must bundle
the four corresponding TTFs and register them in `UIAppFonts`, as the example does.
A missing font fails explicitly. Font changes invalidate Yoga's text measurement.

## Launch screen

Set `UILaunchStoryboardName` in the app's Info.plist to show its launch storyboard
while iOS starts the process. After creating a window, call
`window.showLaunchScreen("LaunchScreen")` before rendering the React root to retain
the same storyboard as a native overlay. Call `window.hideLaunchScreen()` from the
app's first layout effect to fade it out over 100 ms once React has committed content.
Both methods are idempotent; a missing storyboard throws. The overlay follows the
window's bounds and does not add a minimum startup delay.

## CollectionView experiment

`CollectionView<T>` uses `UICollectionView` with fixed-size cells. A vertical list takes `itemHeight`; a horizontal list additionally takes `horizontal` and `itemWidth`. Supply `data`, `renderItem`, `keyExtractor`, and optionally `getItemType` for distinct native reuse pools. Insets use `{ top, right, bottom, left }` in points.

There is one reconciler and one application React tree. The native collection requests a cell via a synchronous Nitro callback. A new native cell adds a slot to the bounded React pool; reusing a cell updates only that slot's component state with `flushSyncFromReconciler`. Unchanged item assignments and bounds do not trigger a render. A `CollectionCell` hosts the native cell's existing content view. These remain logical React children, so providers, hooks, and effects behave normally. UIKit owns their frames. The collection's children are detached Yoga roots laid out against their cell bounds after the React commit; only dirty roots are recalculated.

The slot key is the native cell ID. The content key is the item key: assigning a different item resets that row's component state. Persistent item state should live above the list or in an external store. No per-cell React roots or pre-rendering of the complete dataset are used. Unmount clears the native render callback.

The experiment supports fixed dimensions, full dataset replacement, stable keys, and reuse by type. It does not implement variable-height measurement, sticky sections, animated insert/delete, or nested synchronous collections inside a cell. Keep `data`, `keyExtractor`, and `getItemType` references stable when they have not changed.

Additional primitives are `Image` (asset, SF Symbol, or URI), `LinearGradient`, and `MaskedView`. Masking uses the first native child as the alpha mask, with an absolute Yoga wrapper supplied by the React component. `useSafeAreaInsets()` reads the root view controller's current native insets and updates when its layout changes.
