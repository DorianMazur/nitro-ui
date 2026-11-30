#!/usr/bin/env bash
set -euo pipefail

: "${PERF_MAVEN_USER:?Set the PerfKit package reader in the repository Actions secrets}"
: "${PERF_MAVEN_TOKEN:?Set the token with read access to the PerfKit GitHub Packages}"
version=$(python3 scripts/performance/prepare.py --sdk-version)
registry=https://maven.pkg.github.com/callstackincubator/performance-analytics
for artifact in performance-analytics-android performance-analytics-core-cpp; do
  path="com/callstack/$artifact/$version"
  mkdir -p "$RUNNER_TEMP/maven/$path"
  for extension in pom module aar; do
    file="$path/$artifact-$version.$extension"
    curl --silent --show-error --fail --location --proto '=https' --retry 3 \
      --user "$PERF_MAVEN_USER:$PERF_MAVEN_TOKEN" "$registry/$file" --output "$RUNNER_TEMP/maven/$file"
  done
done
