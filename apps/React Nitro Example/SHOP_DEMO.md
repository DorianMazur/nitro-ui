# Shop Demo

Open **Shop Demo** in React Nitro Example. The For You screen loads the signed-in Shop home feed and shows the returned shelves in order. Search filters the products from the feed. Saved items and the bag live in the current app session.

The demo sends the `HomeFeed` GraphQL POST to `server.shop.app` using the account bearer token and a fresh client session ID per app process. The initial request asks for four sections. Reaching the end of the visible feed requests six more with the previous live response’s `endCursor`. Pages append to the existing list until the server returns `hasNextPage: false`. Compact merchant cards show a horizontal product shelf and blend the cover image into the feed’s `dominantCoverColor`.

For the comparison videos, see the [offline video handoff](../../benchmarks/shop-videos/README.md).

To build the example app, first create its local request configuration from the repository root.

```sh
cp 'apps/React Nitro Example/React Nitro Example/shopFeedRequest.example.json' \
  'apps/React Nitro Example/React Nitro Example/shopFeedRequest.json'
```

The example file is an empty build-time placeholder. Running the live feed requires an authorized request configuration from the project owner. Place it in the local `shopFeedRequest.json` file before building. Git ignores that path. The Swift startup prefetch and JavaScript loader use the same configuration. Each app launch requests a fresh feed.

## Build directly into the feed

From the repository root, with an iOS simulator running and the repository dependencies installed:

```sh
xcodebuild \
  -project 'apps/React Nitro Example/React Nitro Example.xcodeproj' \
  -scheme 'React Nitro Example' -configuration Release \
  -sdk iphonesimulator -destination 'platform=iOS Simulator,name=iPhone 17' \
  -derivedDataPath /tmp/react-nitro-shop \
  CODE_SIGNING_ALLOWED=NO \
  NITRO_EXAMPLE_ENTRY=src/shopIndex.tsx \
  NITRO_EXAMPLE_LAUNCH_SCREEN=shop_launch_screen \
  NITRO_SHOP_STARTUP_PREFETCH=YES \
  PRODUCT_BUNDLE_IDENTIFIER=com.margelo.React-Nitro-Shop \
  'INFOPLIST_KEY_CFBundleDisplayName=Shop Demo'
xcrun simctl install booted '/tmp/react-nitro-shop/Build/Products/Release-iphonesimulator/React Nitro Example.app'
xcrun simctl launch booted com.margelo.React-Nitro-Shop
```

Use the selected simulator's UDID in the `simctl` commands if more than one simulator is running.

The standalone build uses a native purple launch screen with the white Shop wordmark. [Shop wordmark asset](https://shopify-assets.shopifycdn.com/shop-assets/static_uploads/web/shop_logo/shop-logo-default.png)

### Android

From `apps/React Nitro Example`, connect one Android phone over USB and run these commands to install and open the signed Release build. The launcher shows **Shop Demo** (`com.margelo.reactnitro.shop`).

```sh
phone_serial=$(adb -d get-serialno)
phone_abi=$(adb -s "$phone_serial" shell getprop ro.product.cpu.abi)
ORG_GRADLE_PROJECT_shopDemo=true bun run android --build-only --release --abi "$phone_abi"
adb -s "$phone_serial" install -r android/app/build/outputs/apk/release/app-release.apk
adb -s "$phone_serial" shell am start -W -a android.intent.action.MAIN \
  -c android.intent.category.LAUNCHER \
  -n com.margelo.reactnitro.shop/com.margelo.reactnitro.example.MainActivity
```

## Earlier startup comparison

These measurements predate the switch to the signed-in `HomeFeed`. The first product and media timings describe the earlier demo and catalog.

All times start at the first visible change in the app opening animation. The first milestone is the visible feed layout with its loading placeholders. The second is the first frame showing the large feed image or video.

| Build | Feed layout visible | Large media visible |
| --- | ---: | ---: |
| Exact in Cheever's video | ~0.20 s | ~0.67 s |
| Shop in Cheever's video | ~0.70 s | ~3.23 s |
| React Nitro demo, iPhone 17 Pro median | 0.24 s | 1.12 s |
| React Nitro demo, simulator median | 0.46 s | 1.18 s |

In the 30 fps tweet video, launch begins at frame 17. Exact reaches the two milestones at frames 23 and 37. Shop reaches them at frames 38 and 114. The clip labels these as separate recordings from the same phone, taken from a cohort of 20 pairs. The values above describe the published example. [Cheever's comparison](https://x.com/ccheever/status/2119764298239275185)

The iPhone 17 Pro ran iOS 27.0.1 and a signed Release build with native prefetch enabled. Each of ten launches started a fresh process with disk caches left in place. The phone was connected by USB for frame capture. The large photo appeared in 0.95–1.48 s. The collection card first appeared at a median of 0.94 s, after the GraphQL response provided the photo URL.

Ten subsequent pairs alternated the demo and App Store Shop 3.19.0 on that same iPhone. Every measured launch started a fresh process from the Home Screen with disk caches left in place. The feed layout and large media appeared at medians of 0.24 s and 1.06 s in the demo, and 0.84 s and 1.82 s in Shop. The median paired difference was 0.60 s for the feed layout and 0.67 s for the first large media. Shop used its signed-in personalized feed. The demo used the public sample catalog. One interrupted capture was repeated.

React Nitro was recorded on an iPhone 17 simulator running iOS 27.0 on an Apple M2 Pro. Each of three launches started a fresh process via `simctl launch` in the Release build. Disk caches were left in place and the UI test runner was stopped. Screen recording timestamps put the feed layout at 0.45–0.47 s and the collection photo at 1.16–1.24 s. The simulator, public sample catalog and static photo limit direct performance comparisons with Cheever's on-device video.

The initial seven-launch recording had medians of 2.01 s and 2.91 s with the UI test runner active. Restarting the runner increased the median interval between UIKit's tracing initialization and scene creation from 46 ms to 1.59 s. Instruments attributed the added main-thread work to dyld loading UIKit's accessibility bundle. After the runner exited, that interval returned to 43 ms. The instrumented release reached scene activation in 335 ms with the runner stopped, compared with 306 ms for a plain UIKit view in the same binary. Hermes initialization and bundle evaluation took about 5 ms. The initial GraphQL request took 802 ms at the median over the original seven launches.

Cheever describes Exact's first screen as precomputed at build time and drawn by Rust before the JavaScript runtime runs. React Nitro mounts this demo's first screen after starting Hermes. A GraphQL response then provides the CDN image URLs. [Cheever's thread](https://en.rattibha.com/thread/2119764253242695754)

## Image loading

The home feed requests fresh GraphQL data on each process launch. It starts the first feed image as soon as the response is parsed and shares that request with its image view. The vertical list creates sections and cover rows on demand. Product cards request square Shopify CDN thumbnails sized for their display, and the product detail still uses the original image.

## Native prefetch experiment

Launch the standalone iOS build with the prefetch argument. Swift starts the feed POST before running the JavaScript bundle. The first matching JS fetch takes the same in-flight request. Swift and JavaScript read the request definition from `shopFeedRequest.json`.

```sh
xcrun simctl launch --terminate-running-process booted com.margelo.React-Nitro-Shop --shop-startup-prefetch
```

Pass `NITRO_SHOP_STARTUP_PREFETCH=YES` when building the standalone app to enable prefetch on launches from the Home Screen.

Ten alternating pairs used the same Release binary on the iPhone 17 simulator with the UI test runner stopped and disk caches left in place. Each launch sent one GraphQL POST. The native variant started that POST 84 ms earlier and displayed the collection photo 56 ms earlier at the median of the paired differences. The photo appeared sooner in eight of ten pairs.

| Milestone | Control median | Native prefetch median |
| --- | ---: | ---: |
| POST starts after UIKit tracing initializes | 114 ms | 31 ms |
| Feed layout visible from opening animation | 454 ms | 457 ms |
| Collection photo visible from opening animation | 1,209 ms | 1,157 ms |
