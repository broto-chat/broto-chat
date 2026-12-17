import XCTest

@testable import SomPonte

final class VigiaTests: XCTestCase {
  func testCapturaQueParouComAppTocandoERefeita() {
    XCTAssertTrue(Vigia.parou(entregou: true, ultimoMs: 0, agoraMs: 3500, algoTocando: true))
  }

  func testSilencioDeVerdadeNaoEQueda() {
    // nada tocando: a captura não entrega nada, e está certo
    XCTAssertFalse(Vigia.parou(entregou: true, ultimoMs: 0, agoraMs: 60_000, algoTocando: false))
  }

  func testAntesDaPrimeiraEntregaAindaEstaComecando() {
    XCTAssertFalse(Vigia.parou(entregou: false, ultimoMs: 0, agoraMs: 10_000, algoTocando: true))
  }

  func testPausaCurtaNaoEQueda() {
    XCTAssertFalse(Vigia.parou(entregou: true, ultimoMs: 1000, agoraMs: 3000, algoTocando: true))
  }

  func testFone() {
    XCTAssertTrue(Saida.ehFone(nome: "AirPods Pro de Ana", bluetooth: true, usb: false, embutidaComFone: false))
    XCTAssertTrue(Saida.ehFone(nome: "Alto-falantes do MacBook", bluetooth: false, usb: false, embutidaComFone: true))
    XCTAssertFalse(Saida.ehFone(nome: "Alto-falantes do MacBook", bluetooth: false, usb: false, embutidaComFone: false))
    XCTAssertFalse(Saida.ehFone(nome: "JBL Charge 5 speaker", bluetooth: true, usb: false, embutidaComFone: false))
    XCTAssertFalse(Saida.ehFone(nome: "Monitor LG", bluetooth: false, usb: true, embutidaComFone: false))
  }

  func testPonte() {
    XCTAssertEqual(MensagemSom.pedido(#"{"tipo":"comeca"}"#), "comeca")
    XCTAssertNil(MensagemSom.pedido(#"{"tipo":"apaga"}"#))
    XCTAssertNil(MensagemSom.pedido("lixo"))
    let a = MensagemSom.audio(ms: 120, amostras: [0, 1, -1])
    XCTAssertTrue(a.hasSuffix("\n"))
    XCTAssertTrue(a.contains(#""ms":120"#))
    XCTAssertTrue(MensagemSom.estado("ouvindo", fone: true).contains(#""fone":true"#))
    XCTAssertEqual(paraInt16([2, -2, 0]), [32767, -32767, 0])
  }
}
