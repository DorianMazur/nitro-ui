// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroExampleMacOS",
    platforms: [.macOS(.v12)],
    dependencies: [
        .package(path: "../../../packages/react-nitro-runtime"),
        .package(path: "../../../packages/react-nitro-renderer"),
    ],
    targets: [
        .executableTarget(
            name: "ReactNitroExampleMacOS",
            dependencies: [
                .product(name: "ReactNitroRuntime", package: "react-nitro-runtime"),
                .product(name: "ReactNitroRenderer", package: "react-nitro-renderer"),
            ],
            // Built by `bun run bundle:example:macos`.
            resources: [.copy("main.js")],
            swiftSettings: [
                .interoperabilityMode(.Cxx),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
