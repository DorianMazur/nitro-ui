// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroFetch",
    platforms: [.iOS(.v15), .macOS(.v12)],
    products: [
        .library(name: "NitroFetch", targets: ["NitroFetch", "NitroFetchSwiftBridge"]),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
    ],
    targets: [
        .target(
            name: "NitroFetchCxx",
            dependencies: [.product(name: "NitroModules", package: "nitro-modules")],
            path: "nitrogen/generated/shared/c++",
            publicHeadersPath: "."
        ),
        .target(
            name: "NitroFetchAppleCxx",
            dependencies: ["NitroFetchCxx"]
        ),
        .target(
            name: "NitroFetch",
            dependencies: [
                "NitroFetchAppleCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: ".",
            exclude: [
                "node_modules", "src", "Sources", "README.md", "LICENSE",
                "package.json", "nitro.json", "tsconfig.json", "nitrogen/generated/shared",
                "nitrogen/generated/ios/c++",
                "nitrogen/generated/ios/NitroFetch-Swift-Cxx-Bridge.cpp",
                "nitrogen/generated/ios/NitroFetchAutolinking.cpp",
            ],
            sources: [
                "ios", "nitrogen/generated/ios/swift",
                "nitrogen/generated/ios/NitroFetchAutolinking.swift",
            ],
            swiftSettings: [
                .swiftLanguageMode(.v5),
                .interoperabilityMode(.Cxx),
            ]
        ),
        .target(
            name: "NitroFetchSwiftBridge",
            dependencies: ["NitroFetch", "NitroFetchAppleCxx"],
            path: "nitrogen/generated/ios",
            sources: ["c++", "NitroFetch-Swift-Cxx-Bridge.cpp", "NitroFetchAutolinking.cpp"],
            publicHeadersPath: "c++",
            cxxSettings: [
                .headerSearchPath("."),
                .headerSearchPath("c++"),
                .unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
