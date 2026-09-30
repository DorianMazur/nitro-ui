# Discord home experiment

A portrait iOS Discord home screen built with React Nitro. It loads the account profile,
server icons, DM/group channels, and the latest message for rows requested by the native
`UICollectionView`. Buttons and navigation remain inert. Presence, activities, unread
state, server ordering/folders, and live events are outside this REST-only version.

The native launch screen uses the logo and background assets from the supplied
Discord iOS source (`Modules/Discord/Resources/Images.xcassets`). It centers the logo
in a 120×120-point area. The app uses the dark appearance to match the home screen.
The same storyboard stays over the window until React's first commit, then fades
out over 100 ms. It does not wait for network data or impose an artificial delay.

All native text uses the supplied gg sans TTFs, bundled under `React Nitro Example/Fonts`
and registered through `UIAppFonts`. For this experiment, `HybridLabel` maps the existing
regular, medium, semibold, and bold weights directly to gg sans at the requested size.
A missing font fails explicitly. Italics and extra-bold are not currently exposed.

## Build and launch

From the repository root:

```sh
bun install
bun run build:yoga
bun run specs
bun run bundle:example
open 'apps/React Nitro Example/React Nitro Example.xcodeproj'
```

Build the **React Nitro Example** scheme for an iOS 16+ simulator. Use the native **Release**
configuration when evaluating scrolling; Debug also compiles Hermes without optimization.
The Xcode configuration does not change the JavaScript bundle's React development mode.

Save the Discord user token as one line in `.discord-token.local` at the repository root.
The file is gitignored. There is no authentication UI. After installing the app, launch:

```sh
python3 scripts/run-discord-demo.py
```

Use `--device <simulator-uuid>` if multiple simulators are booted, or
`--app '/path/to/React Nitro Example.app'` to install a build before launching.
The script passes the token through the simulator process environment, never a command
argument. App startup writes it to Keychain. Later launches can use the app icon or:

```sh
python3 scripts/run-discord-demo.py --saved-token
```

To replace an expired token, update the local file and run the script without `--saved-token`.
Credentials are not bundled into JavaScript or written to MMKV.

## Data flow

Startup synchronously restores the last successful metadata snapshot from MMKV before
React renders, then refreshes it through these GET endpoints:

- `/users/@me`
- `/users/@me/guilds?limit=200` (with pagination when necessary)
- `/users/@me/channels`

A requested DM row gets `/channels/{id}/messages?limit=1` only if its cached preview does
not match `last_message_id`. The reusable cell pool bounds active rows; queued rows that
are reassigned before their request starts are skipped. Requests run serially and respect
Discord's rate-limit headers and `retry_after`. A rejected token stops queued requests.
The demo does not send messages or mark channels read.

MMKV stores only the fields displayed by this screen and one normalized preview per
visited channel. Metadata and previews have separate keys. Avatars and icons load directly
from Discord's CDN through the native image view. Each row subscribes to its own preview;
message arrivals do not replace the list's data array. Both lists share the app's React tree
and context, with UIKit placing the bounded pool of native cell views.

The MMKV namespace is a SHA-256 hash of a credential-specific identifier, so changing the
token starts with a separate cache. Offline refresh retains saved data and shows an error.
Cache format validation discards invalid entries. Relaunch to retry a failed refresh;
there is no background polling or Gateway connection.

## Checks

```sh
bun run typecheck
bun test 'apps/React Nitro Example/test' packages/react-nitro-renderer/test
```

Tests cover cache restoration, revalidation, preview deduplication, recycled-row request
skipping, per-row notifications, rate limits, authorization failures, and the shared-tree
collection renderer. For a native smoke test, load the account, relaunch with `--saved-token`,
and scroll both lists. The header and profile bar stay fixed.
