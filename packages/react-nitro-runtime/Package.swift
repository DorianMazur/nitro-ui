// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroRuntime",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "ReactNitroRuntime", targets: ["ReactNitroRuntime"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
        .package(path: "../nitro-modules"),
        .package(path: "../react-nitro-core"),
        .package(path: "../react-nitro-renderer"),
        .package(path: "../nitro-fetch"),
    ],
    targets: [
        .target(
            name: "ReactNitroRuntimeCxx",
            dependencies: [
                .product(name: "Hermes", package: "react-nitro-hermes"),
                .product(name: "NitroModules", package: "nitro-modules"),
                .product(name: "ReactNitroCore", package: "react-nitro-core"),
                .product(name: "ReactNitroRenderer", package: "react-nitro-renderer"),
                .product(name: "NitroFetch", package: "nitro-fetch"),
            ]
        ),
        .target(
            name: "ReactNitroRuntime",
            dependencies: [
                "ReactNitroRuntimeCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            swiftSettings: [
                .interoperabilityMode(.Cxx),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
