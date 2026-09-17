# Nitro Fetch

Local Apple-platform port of [Margelo Nitro Fetch](https://github.com/margelo/react-native-nitro-fetch),
copied from commit [`82b7fd424c6f5bfc7bd4bf14596e35048c6fa1ba`](https://github.com/margelo/react-native-nitro-fetch/tree/82b7fd424c6f5bfc7bd4bf14596e35048c6fa1ba),
version 1.7.0. The upstream MIT license is in `LICENSE`.

## SwiftPM

Add this local package and link its `NitroFetch` product. It depends on the sibling
`nitro-modules` package, which supplies the standalone JSI and Nitro bindings.

```swift
.package(path: "../nitro-fetch")

// In the consuming target:
.product(name: "NitroFetch", package: "nitro-fetch")
```

Register the Hybrid Objects once during native startup, before importing the JS package:

```cpp
#include <NitroFetchAppleCxx/NitroFetchAutolinking.hpp>

margelo::nitro::nitrofetch::registerHybridObjectConstructors();
```

The host must install Nitro in its JS runtime, keep the runtime alive, and dispatch
native callbacks and Promise continuations on the runtime's thread.

To resume requests saved by `prefetchOnAppStart`, call this at app startup:

```swift
import NitroFetch

NitroAutoPrefetcher.prefetchOnStart()
```

## JavaScript

Add `"nitro-fetch": "workspace:*"` to the consuming workspace's dependencies.
The package exports TypeScript source for the bundler; no separate JS build is needed.

```ts
import { fetch } from 'nitro-fetch'

const response = await fetch('https://example.com/main.js')
const source = await response.text()
```

The package includes the upstream streams polyfill. The host still supplies web
APIs used by the requested features, including `TextEncoder`/`TextDecoder`, `URL`,
`AbortController`, `Blob`, and timers. Importing this package does not install a
global `fetch`.

## Local changes

- SwiftPM replaces CocoaPods. Generated bindings use this repo's Nitro module names.
- Nitro imports resolve to the sibling package's source so generation works before
  its declarations have been built.
- React Native's native network inspector and Blob bridge are removed. `blob()`
  uses the host's standard `Blob` constructor and preserves binary data.
- Startup prefetch is explicit; there is no Objective-C `+load` hook.
- This port targets iOS and macOS. Android and Expo build integration are omitted
  because the local Nitro generator currently supports Apple autolinking only.
- Upstream optional worklet helpers are retained, but require a compatible worklet
  runtime and have not been ported or tested here.

## Bindings and tests

From this directory:

```sh
bun run specs
bun test src/__tests__/Response.test.ts
```

The specs command uses the workspace generator and removes its CocoaPods helper.
Generated bindings are checked in. Changes to the TypeScript specs should always
regenerate these files rather than edit them directly.
