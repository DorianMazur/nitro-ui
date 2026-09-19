# Yoga target

Yoga's native source lives in the `upstream` Git submodule, pinned to
`9d159f2d3d8dbc777e1f82c20b94e369c113d608`.

Initialize it from the repository root:

```sh
git submodule update --init --recursive
```

The renderer depends on the upstream Swift package's `yoga` product. Xcode
compiles Yoga's C++ sources for the selected Apple platform and exposes its
public C API through `<yoga/Yoga.h>`.

Build the example app from the repository root:

```sh
xcodebuild \
  -project 'apps/React Nitro Example/React Nitro Example.xcodeproj' \
  -scheme 'React Nitro Example' \
  -configuration Debug \
  -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO build
```
