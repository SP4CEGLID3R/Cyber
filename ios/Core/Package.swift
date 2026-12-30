// swift-tools-version: 6.0
// Logika aplikacji bez interfejsu: buduje się i testuje też na Linuksie (`swift test --package-path ios/Core`).
import PackageDescription

let package = Package(
    name: "CQCore",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "CQCore", targets: ["CQCore"])],
    targets: [
        .target(name: "CQCore"),
        .testTarget(name: "CQCoreTests", dependencies: ["CQCore"]),
    ]
)
