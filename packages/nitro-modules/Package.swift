// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroModules",
    products: [
        .library(
            name: "NitroModules",
            targets: [
                "NitroModulesCxx",
                "NitroModulesAppleCxx",
                "NitroModulesAppleSwift",
            ]
        ),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
    ],
    targets: [
        .target(
            name: "NitroModulesCxx",
            dependencies: [
                .product(name: "Hermes", package: "react-nitro-hermes"),
                .product(name: "HermesJSI", package: "react-nitro-hermes"),
            ],
            cxxSettings: [
                .define("JSI_UNSTABLE"),
                .unsafeFlags(["-Wall", "-Wextra", "-Wpedantic"]),
            ]
        ),
        .target(
            name: "NitroModulesAppleCxx",
            dependencies: ["NitroModulesCxx"],
            cxxSettings: [
                .unsafeFlags(["-Wall", "-Wextra", "-Wpedantic"]),
            ]
        ),
        .target(
            name: "NitroModulesAppleSwift",
            dependencies: ["NitroModulesCxx", "NitroModulesAppleCxx"],
            swiftSettings: [
                // Temporarily relax concurrency checking while migrating Promise to Swift 6.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .enableUpcomingFeature("ApproachableConcurrency"),
                .interoperabilityMode(.Cxx),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
