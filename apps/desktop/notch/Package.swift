// swift-tools-version:5.9
// Ajudantes do app de Mac: o notch (ADR 0039), que só desenha o notch, e o som do sistema das
// reuniões. Os dois falam com o app por stdin/stdout.
import Foundation
import PackageDescription

// o broto-som é um executável solto: o Info.plist dele (a frase da permissão do áudio do sistema)
// vai dentro do binário
let plistDoSom = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
  .appendingPathComponent("Sources/broto-som/Info.plist").path

let package = Package(
  name: "broto-notch",
  platforms: [.macOS(.v12)],
  products: [
    .executable(name: "broto-notch", targets: ["broto-notch"]),
    .executable(name: "broto-som", targets: ["broto-som"]),
  ],
  targets: [
    // O protocolo da ponte e o estado do ajudante, sem AppKit: testável sem tela.
    .target(name: "NotchPonte"),
    // Onde o notch fica em cada tela, só contas, sem AppKit: testável sem tela.
    .target(name: "NotchTela"),
    .executableTarget(name: "broto-notch", dependencies: ["NotchPonte", "NotchTela"]),
    // As regras do som do sistema (quando refazer, fone ou não, a ponte), sem CoreAudio.
    .target(name: "SomPonte"),
    .executableTarget(
      name: "broto-som",
      dependencies: ["SomPonte"],
      exclude: ["Info.plist"],
      linkerSettings: [
        .unsafeFlags(["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", plistDoSom])
      ]),
    .testTarget(name: "NotchPonteTests", dependencies: ["NotchPonte"]),
    .testTarget(name: "SomPonteTests", dependencies: ["SomPonte"]),
    .testTarget(name: "NotchTelaTests", dependencies: ["NotchTela"]),
  ]
)
