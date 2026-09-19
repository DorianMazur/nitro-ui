#!/bin/sh
set -e

export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
bundler_dir="$(cd "$(dirname "$0")" && pwd)"
cd "$SRCROOT"

mode=release
if [ "$CONFIGURATION" = "Debug" ]; then
  mode=debug
fi

# Generate the bundle for this configuration before Xcode packages the app.
bundle=".nitro/$mode/main.js"
bun run "$bundler_dir/src/build.ts" src/index.tsx "$bundle" "$mode"
cp "$bundle" "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/main.js"
