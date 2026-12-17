import XCTest

@testable import NotchPonte

private let gravando =
  "{\"v\":1,\"tipo\":\"reuniao\",\"reuniao\":{\"estado\":\"gravando\",\"titulo\":\"Daily\",\"decorrido\":75,\"nivel\":6,\"chamada\":true,\"falas\":[{\"eu\":false,\"texto\":\"Quinta às dez.\"}]}}"
private let convite =
  "{\"v\":1,\"tipo\":\"convite\",\"convite\":{\"id\":\"evt_1\",\"motivo\":\"agenda\",\"titulo\":\"Daily\",\"detalhe\":\"começa às 10:00\",\"link\":true}}"

final class ReuniaoTests: XCTestCase {
  func testConviteFicaNoAvisoAteAPessoaDecidir() {
    let a = Ajudante()
    XCTAssertEqual(a.recebe(convite), [])
    XCTAssertEqual(a.vistaAtual, .aviso)
    XCTAssertEqual(a.aba, .reuniao)
    // o aviso de 3 s acaba, o convite não
    a.fimDoAviso(seq: a.avisoSeq)
    XCTAssertEqual(a.vistaAtual, .aviso)
    // dispensar de outro convite não vale; o deste, sim
    XCTAssertNil(a.acao(.dispensar("outro")))
    XCTAssertEqual(a.acao(.dispensar("evt_1")), "{\"v\":1,\"tipo\":\"dispensar\",\"id\":\"evt_1\"}\n")
    XCTAssertNil(a.convite)
    XCTAssertEqual(a.vistaAtual, .recolhido)
  }

  func testGravarOConviteEntraNaChamadaSoComLink() {
    let a = Ajudante()
    _ = a.recebe(convite)
    // tecla com o notch fora de foco não grava nada
    XCTAssertNil(a.acao(.gravar("evt_1", entrar: true), origem: .teclado(painelEmFoco: false)))
    XCTAssertNil(a.acao(.gravar("outro", entrar: true)))
    XCTAssertEqual(a.acao(.gravar("evt_1", entrar: true)), "{\"v\":1,\"tipo\":\"gravar\",\"id\":\"evt_1\",\"entrar\":true}\n")
    XCTAssertNil(a.convite)
    // sem convite, gravar é uma reunião nova, sem entrar em chamada nenhuma
    XCTAssertEqual(a.acao(.gravar(nil, entrar: true)), "{\"v\":1,\"tipo\":\"gravar\",\"id\":null,\"entrar\":false}\n")
  }

  func testGravandoAReuniaoVaiParaACenaEOConviteSai() throws {
    let a = Ajudante()
    _ = a.recebe(convite)
    XCTAssertEqual(a.recebe(gravando), [])
    XCTAssertNil(a.convite)
    XCTAssertEqual(a.aba, .reuniao)
    XCTAssertEqual(a.vistaAtual, .recolhido)
    // gravando, não dá para começar outra; dá para terminar e abrir
    XCTAssertNil(a.acao(.gravar(nil, entrar: false)))
    XCTAssertEqual(a.acao(.terminar), "{\"v\":1,\"tipo\":\"terminar\"}\n")
    XCTAssertEqual(a.acao(.abrirReuniao), "{\"v\":1,\"tipo\":\"abrirReuniao\"}\n")
    // convite que chega gravando é ignorado
    _ = a.recebe(convite)
    XCTAssertNil(a.convite)
    let cena = try XCTUnwrap(
      JSONSerialization.jsonObject(with: Data(cenaJSON(a).utf8)) as? [String: Any])
    let r = try XCTUnwrap(cena["reuniao"] as? [String: Any])
    XCTAssertEqual(r["titulo"] as? String, "Daily")
    XCTAssertEqual(r["decorrido"] as? Int, 75)
    XCTAssertEqual((r["falas"] as? [[String: Any]])?.first?["texto"] as? String, "Quinta às dez.")
    XCTAssertEqual(cena["aba"] as? String, "reuniao")
  }

  func testTerminarSoGravandoEAAbaVoltaQuandoAcaba() {
    let a = Ajudante()
    XCTAssertNil(a.acao(.terminar))
    XCTAssertNil(a.acao(.abrirReuniao))
    _ = a.recebe(gravando)
    _ = a.recebe(
      "{\"v\":1,\"tipo\":\"reuniao\",\"reuniao\":{\"estado\":\"escrevendo\",\"titulo\":\"Daily\",\"decorrido\":90,\"nivel\":0,\"chamada\":false,\"falas\":[]}}"
    )
    // escrevendo as notas, terminar de novo não vale
    XCTAssertNil(a.acao(.terminar))
    _ = a.recebe("{\"v\":1,\"tipo\":\"reuniao\",\"reuniao\":null}")
    XCTAssertNil(a.reuniao)
    XCTAssertEqual(a.aba, .pede)
  }
}
