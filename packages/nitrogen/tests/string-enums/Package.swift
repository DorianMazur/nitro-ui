// swift-tools-version: 6.4

import Foundation
import PackageDescription

let nitroHeaders = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent()
    .appendingPathComponent("../../../nitro-modules/Sources/NitroModulesCxx/include")
    .standardizedFileURL.path

let package = Package(
    name: "StringEnumTests",
    platforms: [.macOS(.v12)],
    dependencies: [.package(path: "../../../react-nitro-hermes")],
    targets: [
        .executableTarget(
            name: "StringEnumTests",
            dependencies: [.product(name: "Hermes", package: "react-nitro-hermes")],
            path: ".",
            exclude: ["README.md"],
            sources: ["StringEnums.cpp"],
            cxxSettings: [
                .headerSearchPath(".build/generated"),
                .unsafeFlags(["-I", nitroHeaders, "-Wno-nullability-extension"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
