// As regras do som do sistema, sem CoreAudio: testáveis sem som nem permissão.
//
// A captura do som do sistema (uma "tap" do CoreAudio) não entrega nada enquanto nenhum app toca
// som. Então ficar sem áudio só é queda quando algum app está tocando: aí a captura é refeita.

import Foundation

/// Quando refazer a captura do som do sistema.
public enum Vigia {
  /// sem áudio por tanto tempo, com algum app tocando, é captura parada
  public static let paradaMs: Double = 3000
  /// depois de uma troca de saída, espera o aparelho novo assentar
  public static let assentarMs: Double = 250
  /// a captura que não abriu tenta de novo neste intervalo, até a gravação parar
  public static let tentarDeNovoMs: Double = 1000

  /// A captura parou de entregar áudio enquanto algum app toca: refazer.
  /// `entregou` é se ela já entregou algo desde que abriu (antes disso, ainda está começando).
  public static func parou(entregou: Bool, ultimoMs: Double, agoraMs: Double, algoTocando: Bool) -> Bool {
    entregou && algoTocando && agoraMs - ultimoMs >= paradaMs
  }
}

/// Se a saída de som é um fone: com fone, o microfone não ouve a chamada e não precisa tirar eco.
/// Conservador: na dúvida, não é fone (tirar eco à toa custa menos que deixar eco passar).
public enum Saida {
  public static func ehFone(nome: String, bluetooth: Bool, usb: Bool, embutidaComFone: Bool) -> Bool {
    if embutidaComFone { return true }
    guard bluetooth || usb else { return false }
    let n = nome.lowercased()
    let alto = ["speaker", "caixa", "pill", "soundlink", "homepod", "sonos", "boombox", "jbl charge", "echo"]
    if alto.contains(where: { n.contains($0) }) { return false }
    let fone = [
      "airpods", "beats", "headphone", "headset", "fone", "earbud", "buds", "wh-", "wf-", "qc", "quietcomfort",
      "jabra", "plantronics", "poly ", "sennheiser", "bose",
    ]
    return fone.contains(where: { n.contains($0) })
  }
}

/// A ponte com o app: uma linha JSON por mensagem.
public enum MensagemSom {
  public static func estado(_ estado: String, fone: Bool, motivo: String? = nil) -> String {
    var o: [String: Any] = ["tipo": "estado", "estado": estado, "fone": fone]
    if let motivo { o["motivo"] = motivo }
    return linha(o)
  }

  /// Um bloco de áudio: PCM de 16 bits, 16 kHz, mono, e quando ele começa (ms desde o começo).
  public static func audio(ms: Int, amostras: [Int16]) -> String {
    let dados = amostras.withUnsafeBufferPointer { Data(buffer: $0) }
    return linha(["tipo": "audio", "ms": ms, "pcm": dados.base64EncodedString()])
  }

  public static func linha(_ o: [String: Any]) -> String {
    guard let d = try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]),
      let s = String(data: d, encoding: .utf8)
    else { return "{}\n" }
    return s + "\n"
  }

  /// O pedido do app: "comeca", "para" ou "encerra". Linha que não se entende vira nil.
  public static func pedido(_ linha: String) -> String? {
    guard let d = linha.data(using: .utf8),
      let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any],
      let t = o["tipo"] as? String, ["comeca", "para", "encerra"].contains(t)
    else { return nil }
    return t
  }
}

/// Float em [-1, 1] para PCM de 16 bits, sem estourar.
public func paraInt16(_ x: [Float]) -> [Int16] {
  x.map { Int16(max(-1, min(1, $0)) * 32767) }
}
