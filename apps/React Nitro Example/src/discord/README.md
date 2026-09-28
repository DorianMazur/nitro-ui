# Discord home experiment

A portrait iOS fixture screen built entirely with React Nitro. The supplied Android screenshot guides the proportions, colors, names, activity cards, and floating You Bar. Account photos, custom fonts, avatar decorations, server logos, and the illustrated nameplate are approximated. The bundled avatar artwork is copied from the supplied Discord source (`images/native/avatars`); this is local experiment material.

The screen has 25 direct messages, 12 server icons plus an add-server tile, and four horizontally scrolling activity cards. All three lists use UIKit `UICollectionView`. Buttons and navigation are intentionally inert; no account or network connection is required.

From the repository root:

```sh
bun install
bun run build:yoga
bun run specs
bun run bundle:example
open 'apps/React Nitro Example/React Nitro Example.xcodeproj'
```

Run the **React Nitro Example** scheme on an iOS 16+ simulator or device. Rebundle after TypeScript changes. The native asset catalog contains all demo images.

Use the native **Release** build configuration when evaluating scrolling performance. Debug also compiles the Hermes engine without optimization, which adds substantial main-thread cost. The Xcode configuration does not change the JavaScript bundle's React development mode.

Renderer checks:

```sh
bun run typecheck
bun test packages/react-nitro-renderer/test
```

Scroll the DM list to **The beginning** and back, scroll the server rail to its plus tile, and swipe the activity cards horizontally. The header and You Bar stay fixed. Rows consume a React context provided above the collections.
