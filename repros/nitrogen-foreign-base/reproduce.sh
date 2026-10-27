#!/usr/bin/env bash
set -euo pipefail

repro_dir=$(dirname -- "${BASH_SOURCE[0]}")
cd "$repro_dir"
repo_root="$PWD/../.."

for module in base derived; do
  (
    cd "$module"
    bun "$repo_root/node_modules/nitrogen/bin/nitrogen.js" --out .build --log-level error
  )
done

xcrun clang++ -std=c++20 -fsyntax-only -Wno-nullability-extension \
  -I "$repo_root/node_modules/nitro-core/native/apple/include" \
  -I "$repo_root/node_modules/nitro-core/native/cpp/include" \
  -I "$repo_root/packages/react-nitro-hermes/Modules/HermesJSI" \
  -I base/.build/ios/ReproBaseAppleCxx/include \
  -I derived/.build/ios/ReproDerivedAppleCxx/include \
  derived/.build/ios/ReproDerivedAppleCxx/ReproDerivedAppleCxx.cpp
