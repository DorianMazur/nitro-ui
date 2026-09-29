#!/bin/sh
set -eu

if [ "$CONFIGURATION" = Debug ]; then
  exit 0
fi

output="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/main.js"
mkdir -p "$(dirname "$output")"
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$SRCROOT/../.."
bun run packages/bundler/src/build.ts "$SRCROOT/src/index.tsx" "$output"
