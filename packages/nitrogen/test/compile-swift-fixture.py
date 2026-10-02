#!/usr/bin/env python3
"""Compile the Swift fixture using an arm64 simulator build of the example app.

Usage: DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  python3 packages/nitrogen/test/compile-swift-fixture.py /path/to/DerivedData
"""

import argparse
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("derived_data", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[3]
build = args.derived_data.resolve()
module_maps = build / "Build/Intermediates.noindex/GeneratedModuleMaps-iphonesimulator"
products = build / "Build/Products/Debug-iphonesimulator"
if not (products / "NitroModulesAppleSwift.swiftmodule").exists():
    parser.error("Build the example app for the arm64 iOS Simulator first.")

sdk = subprocess.check_output(
    ["xcrun", "--sdk", "iphonesimulator", "--show-sdk-path"], text=True
).strip()

with tempfile.TemporaryDirectory(prefix="nitrogen-swift-compile-") as temporary:
    work = Path(temporary)
    generated = work / "generated"
    subprocess.run(
        ["bun", str(root / "packages/nitrogen/src/index.ts"), "--out", str(generated)],
        cwd=root / "packages/nitrogen/test/fixtures/swift",
        check=True,
    )
    (work / "module.modulemap").write_text(
        f'module InteropTestAppleCxx {{ header "{generated}/ios/InteropTest-Swift-Cxx-Bridge.hpp" '
        "requires cplusplus export * }"
    )
    # A concrete specialization must resolve to the Swift protocol factory,
    # without instantiating Promise<String>::State in the Swift importer.
    (generated / "ios/swift/FactoryProbe.swift").write_text(
        "import NitroModulesAppleSwift\n"
        'func probeFactory() { let promise = Promise_swift__String.pending(); promise.resolve(result: "test") }\n'
    )
    includes = [
        root / "packages/nitro-modules/Sources/NitroModulesCxx/include",
        root / "packages/nitro-modules/Sources/NitroModulesAppleCxx/include",
        root / "packages/react-nitro-hermes/hermes/API/jsi",
        root / "packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge/include",
        generated / "shared/c++", generated / "ios", generated / "ios/c++",
        work, module_maps,
    ]
    swift_command = [
        "xcrun", "swiftc",
        "-swift-version", "5", "-cxx-interoperability-mode=default",
        "-Xcc", "-std=c++20",
        "-Xcc", "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG",
        "-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib",
        "-target", "arm64-apple-ios16.0-simulator", "-sdk", sdk,
        "-I", str(products),
    ]
    for module in ["NitroModulesCxx", "NitroModulesAppleCxx", "CSimdUTF"]:
        swift_command += ["-Xcc", f"-fmodule-map-file={module_maps}/{module}.modulemap"]
    for module_map in [
        root / "packages/react-nitro-hermes/Modules/HermesJSI/module.modulemap",
        work / "module.modulemap",
    ]:
        swift_command += ["-Xcc", f"-fmodule-map-file={module_map}"]
    for include in includes:
        swift_command += ["-I", str(include)]
    swift_sources = [str(source) for source in (generated / "ios/swift").glob("*.swift")]
    subprocess.run(swift_command + [
        "-parse-as-library", "-module-name", "InteropTest",
        "-emit-module", "-emit-module-path", str(work / "InteropTest.swiftmodule"),
        "-emit-clang-header-path", str(work / "InteropTest-Swift.h"),
    ] + swift_sources, check=True)

    # Normal Swift imports retain the public initializer/properties but cannot
    # call C++ bridge members. The C++ compilation below checks those are exported.
    client = work / "Client.swift"
    public_api = (
        "import InteropTest\n"
        'let value = NativeFields(x: 1, label: "test", tags: [], status: .ok, URL: nil)\n'
        "let x = value.x\n"
    )
    client.write_text(public_api)
    subprocess.run(swift_command + ["-typecheck", str(client)], check=True)
    for member, expression in [
        ("init_cxx", 'NativeFields.init_cxx(1, "test", [], .ok, nil)'),
        ("getX_cxx", "value.getX_cxx()"),
    ]:
        client.write_text(public_api + f"let bridge = {expression}\n")
        result = subprocess.run(
            swift_command + ["-typecheck", str(client)], capture_output=True, text=True,
        )
        expected = f"'{member}' is inaccessible due to '@_spi' protection level"
        if result.returncode == 0 or expected not in result.stderr:
            raise RuntimeError(f"Expected {member} to be hidden from Swift imports:\n{result.stderr}")

    cpp_command = [
        "xcrun", "clang++", "-std=c++20", "-target", "arm64-apple-ios16.0-simulator",
        "-isysroot", sdk, "-fsyntax-only", "-Wno-nullability-extension",
        "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG",
    ]
    for include in includes:
        cpp_command += ["-I", str(include)]
    sources = list((generated / "ios/c++").glob("*.cpp"))
    sources += [generated / "ios/InteropTest-Swift-Cxx-Bridge.cpp"]
    for source in sources:
        subprocess.run(cpp_command + [str(source)], check=True)
    print("Swift and C++ fixture compiled successfully")
