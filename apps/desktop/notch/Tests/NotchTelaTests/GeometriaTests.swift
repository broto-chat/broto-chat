import CoreGraphics
import XCTest

@testable import NotchTela

// Telas com as medidas de Macs de verdade (em pontos).

/// MacBook Pro 14": notch de 188 pt no meio, área segura de 32 pt.
private let macComNotch = DadosTela(
  id: "EMBUTIDA", quadro: CGRect(x: 0, y: 0, width: 1512, height: 982),
  visivel: CGRect(x: 0, y: 0, width: 1512, height: 950), topoSeguro: 32,
  auxEsquerda: CGRect(x: 0, y: 950, width: 662, height: 32),
  auxDireita: CGRect(x: 850, y: 950, width: 662, height: 32))

/// MacBook Air sem notch: barra de menu de 24 pt.
private let macSemNotch = DadosTela(
  id: "AIR", quadro: CGRect(x: 0, y: 0, width: 1440, height: 900),
  visivel: CGRect(x: 0, y: 0, width: 1440, height: 876), topoSeguro: 0, auxEsquerda: nil, auxDireita: nil)

/// Monitor externo à direita do Mac com notch, mais alto, com a barra de menu dele (25 pt).
private let externo = DadosTela(
  id: "EXTERNO", quadro: CGRect(x: 1512, y: -200, width: 2560, height: 1440),
  visivel: CGRect(x: 1512, y: -200, width: 2560, height: 1415), topoSeguro: 0, auxEsquerda: nil,
  auxDireita: nil)

final class GeometriaTests: XCTestCase {
  func testComNotchAIlhaEOProprioNotchComAbas() {
    XCTAssertTrue(macComNotch.temNotch)
    let p = posicao(em: macComNotch)
    XCTAssertEqual(p.notch, CGRect(x: 662, y: 950, width: 188, height: 32))
    // uma orelha de 44 pt de cada lado, encostada no topo
    XCTAssertEqual(p.ilha, CGRect(x: 618, y: 950, width: 276, height: 32))
    // painel do tamanho do notch aberto mais as orelhas, centrado no notch e colado no topo
    XCTAssertEqual(p.painel.midX, 756)
    XCTAssertEqual(p.painel.maxY, 982)
    XCTAssertEqual(p.painel.width, Medidas.larguraAberta + 2 * Medidas.orelha)
    XCTAssertTrue(p.painel.contains(p.ilha))
  }

  func testOTamanhoEscolhidoMudaSoALarguraDoAberto() {
    let padrao = posicao(em: macComNotch)
    let maior = posicao(em: macComNotch, escala: 1.15)
    XCTAssertEqual(maior.painel.width, Medidas.larguraAberta * 1.15 + 2 * Medidas.orelha, accuracy: 0.01)
    XCTAssertEqual(maior.ilha, padrao.ilha)
    XCTAssertEqual(areaDaVista(maior, .aberto, escala: 1.15).width, Medidas.larguraAberta * 1.15, accuracy: 0.01)
    XCTAssertEqual(areaDaVista(maior, .aberto, escala: 1.15).height, areaDaVista(padrao, .aberto).height)
    XCTAssertEqual(areaDaVista(maior, .recolhido, escala: 1.15), padrao.ilha)
  }

  func testNotchForaDoMeioSegueAsAreasAuxiliares() {
    let t = DadosTela(
      id: nil, quadro: CGRect(x: 0, y: 0, width: 1000, height: 600),
      visivel: CGRect(x: 0, y: 0, width: 1000, height: 570), topoSeguro: 30,
      auxEsquerda: CGRect(x: 0, y: 570, width: 400, height: 30),
      auxDireita: CGRect(x: 600, y: 570, width: 400, height: 30))
    XCTAssertEqual(posicao(em: t).notch, CGRect(x: 400, y: 570, width: 200, height: 30))
  }

  func testSemNotchDesenhaUmNotchDaAlturaDaBarra() {
    XCTAssertFalse(macSemNotch.temNotch)
    let p = posicao(em: macSemNotch)
    // o mesmo jeito do notch de verdade: largura padrão, centrado, encostado no topo, da altura da
    // barra de menu (24 pt), com uma aba de cada lado
    XCTAssertEqual(p.notch, CGRect(x: 720 - 92, y: 876, width: 184, height: 24))
    XCTAssertEqual(p.ilha, CGRect(x: 720 - 92 - 44, y: 876, width: 272, height: 24))
    XCTAssertTrue(p.painel.contains(p.ilha))
  }

  func testMonitorExternoUsaAsCoordenadasDele() {
    let p = posicao(em: externo)
    XCTAssertEqual(p.notch.midX, 1512 + 1280)
    XCTAssertEqual(p.ilha.maxY, 1240)
    XCTAssertEqual(p.ilha.height, 25)
    XCTAssertEqual(p.painel.maxY, 1240)
    XCTAssertTrue(externo.quadro.contains(p.painel))
  }

  func testBarraEscondidaUsaAAlturaPadrao() {
    let t = DadosTela(
      id: nil, quadro: CGRect(x: 0, y: 0, width: 1440, height: 900),
      visivel: CGRect(x: 0, y: 0, width: 1440, height: 900), topoSeguro: 0, auxEsquerda: nil, auxDireita: nil)
    XCTAssertEqual(alturaDaBarra(t, padrao: 24), 24)
    XCTAssertEqual(posicao(em: t, alturaBarra: 24).ilha.height, 24)
  }

  func testAreaSeguraSemAreasAuxiliaresEUmNotchDeLarguraPadrao() {
    let t = DadosTela(
      id: nil, quadro: macComNotch.quadro, visivel: macComNotch.visivel, topoSeguro: 32, auxEsquerda: nil,
      auxDireita: nil)
    XCTAssertTrue(t.temNotch)
    // não vira pílula embaixo do notch físico: largura padrão, centrado
    XCTAssertEqual(
      posicao(em: t).notch, CGRect(x: 756 - Medidas.larguraNotchPadrao / 2, y: 950, width: 184, height: 32))
  }

  func testVaoDoTamanhoDaTelaNaoEMedida() {
    let t = DadosTela(
      id: nil, quadro: macComNotch.quadro, visivel: macComNotch.visivel, topoSeguro: 32,
      auxEsquerda: CGRect(x: 0, y: 950, width: 0, height: 32),
      auxDireita: CGRect(x: 1512, y: 950, width: 0, height: 32))
    XCTAssertNil(t.vaoMedido)
    XCTAssertEqual(posicao(em: t).notch.width, Medidas.larguraNotchPadrao)
  }

  func testVaoDeLarguraZeroNaoViraATelaInteira() {
    // as duas áreas auxiliares somam a tela inteira: vão de 0 pt
    let t = DadosTela(
      id: nil, quadro: macComNotch.quadro, visivel: macComNotch.visivel, topoSeguro: 32,
      auxEsquerda: CGRect(x: 0, y: 950, width: 756, height: 32),
      auxDireita: CGRect(x: 756, y: 950, width: 756, height: 32))
    XCTAssertNil(t.vaoMedido)
    let p = posicao(em: t)
    XCTAssertEqual(p.notch.width, Medidas.larguraNotchPadrao)
    XCTAssertEqual(p.ilha.width, Medidas.larguraNotchPadrao + 2 * Medidas.abaRecolhida)
    XCTAssertEqual(p.painel.width, Medidas.larguraAberta + 2 * Medidas.orelha)
  }

  func testNotchPertoDaBordaNaoPoePainelParaFora() {
    // notch medido encostado na esquerda: o painel de 600 pt não pode começar antes da tela
    let t = DadosTela(
      id: nil, quadro: CGRect(x: 0, y: 0, width: 1000, height: 600),
      visivel: CGRect(x: 0, y: 0, width: 1000, height: 570), topoSeguro: 30,
      auxEsquerda: CGRect(x: 0, y: 570, width: 50, height: 30),
      auxDireita: CGRect(x: 250, y: 570, width: 750, height: 30))
    let p = posicao(em: t)
    XCTAssertEqual(p.notch, CGRect(x: 50, y: 570, width: 200, height: 30))
    XCTAssertTrue(t.quadro.contains(p.painel))
    XCTAssertTrue(t.quadro.contains(p.ilha))
    XCTAssertEqual(p.painel.minX, 0)
    XCTAssertTrue(p.painel.contains(p.notch))
  }

  func testTelaEstreitaComNotchNaoPoePainelNemIlhaParaFora() {
    let t = DadosTela(
      id: nil, quadro: CGRect(x: 0, y: 0, width: 300, height: 140),
      visivel: CGRect(x: 0, y: 0, width: 300, height: 110), topoSeguro: 30, auxEsquerda: nil,
      auxDireita: nil)
    let p = posicao(em: t)
    XCTAssertTrue(t.quadro.contains(p.painel))
    XCTAssertTrue(t.quadro.contains(p.ilha))
    XCTAssertEqual(p.painel.width, 300)
    XCTAssertEqual(p.painel.height, 140)
  }

  func testPainelAbertoNaMedidaDaSpec() {
    let p = posicao(em: macComNotch)
    // 660 do aberto e uma orelha de 14 de cada lado
    XCTAssertEqual(p.painel.size, CGSize(width: 688, height: 340))
  }

  func testAbertoEAvisoDeixamEspacoParaAsOrelhas() {
    // a ilha aberta não encosta na borda do painel: as orelhas, fora dela, não são cortadas
    for t in [macComNotch, macSemNotch, externo] {
      let p = posicao(em: t)
      for v in [AreaVista.aberto, .aviso] {
        let a = areaDaVista(p, v)
        XCTAssertGreaterThanOrEqual(a.minX - p.painel.minX, Medidas.orelha)
        XCTAssertGreaterThanOrEqual(p.painel.maxX - a.maxX, Medidas.orelha)
      }
    }
  }

  func testTelaEstreitaNaoPoePainelParaFora() {
    let t = DadosTela(
      id: nil, quadro: CGRect(x: 100, y: 0, width: 400, height: 200),
      visivel: CGRect(x: 100, y: 0, width: 400, height: 176), topoSeguro: 0, auxEsquerda: nil, auxDireita: nil)
    let p = posicao(em: t)
    XCTAssertTrue(t.quadro.contains(p.painel))
    XCTAssertEqual(p.painel.width, 400)
    XCTAssertEqual(p.painel.height, 200)
  }

  // Escolha da tela

  func testPrefereATelaComNotchMesmoQueNaoSejaAPrimeira() {
    XCTAssertEqual(indiceDaTela([externo, macComNotch]), 1)
  }

  func testSemNotchFicaNaTelaDaBarraDeMenu() {
    XCTAssertEqual(indiceDaTela([macSemNotch, externo]), 0)
    XCTAssertEqual(indiceDaTela([externo]), 0)
  }

  func testTelaEscolhidaPeloUUIDVenceSeEstiverLigada() {
    XCTAssertEqual(indiceDaTela([macComNotch, externo], escolhida: "EXTERNO"), 1)
    // desligada (cabo tirado): volta ao padrão
    XCTAssertEqual(indiceDaTela([macComNotch], escolhida: "EXTERNO"), 0)
  }

  func testMacFechadoComMonitorExternoVaiParaOExterno() {
    // tampa fechada: a tela embutida some da lista
    XCTAssertEqual(indiceDaTela([externo], escolhida: "EMBUTIDA"), 0)
  }

  func testSemTelaNenhuma() {
    XCTAssertNil(indiceDaTela([]))
  }

  // Tela cheia

  private let telaCG = quadroCG(macComNotch.quadro, alturaPrincipal: 982)

  func testQuadroCGDaTelaPrincipalEODoExterno() {
    XCTAssertEqual(telaCG, CGRect(x: 0, y: 0, width: 1512, height: 982))
    // externo mais alto e mais baixo que a principal: y CG = 982 - 1240
    XCTAssertEqual(
      quadroCG(externo.quadro, alturaPrincipal: 982), CGRect(x: 1512, y: -258, width: 2560, height: 1440))
  }

  func testAppEmTelaCheiaEscondeOPainel() {
    let j = [JanelaVisivel(camada: 0, pid: 42, quadroCG: telaCG)]
    XCTAssertTrue(emTelaCheia(j, telaCG: telaCG, meuPid: 7))
  }

  func testJanelaMaximizadaNaoETelaCheia() {
    // cobre tudo menos a barra de menu
    let j = [JanelaVisivel(camada: 0, pid: 42, quadroCG: CGRect(x: 0, y: 32, width: 1512, height: 950))]
    XCTAssertFalse(emTelaCheia(j, telaCG: telaCG, meuPid: 7))
  }

  func testBarraDeMenuEDockEOProprioPainelNaoContam() {
    let j = [
      JanelaVisivel(camada: 24, pid: 1, quadroCG: telaCG),
      JanelaVisivel(camada: 20, pid: 2, quadroCG: telaCG),
      JanelaVisivel(camada: 0, pid: 7, quadroCG: telaCG),
    ]
    XCTAssertFalse(emTelaCheia(j, telaCG: telaCG, meuPid: 7))
  }

  func testTelaCheiaEmOutraTelaNaoEscondeNestaTela() {
    let outra = quadroCG(externo.quadro, alturaPrincipal: 982)
    let j = [JanelaVisivel(camada: 0, pid: 42, quadroCG: outra)]
    XCTAssertFalse(emTelaCheia(j, telaCG: telaCG, meuPid: 7))
    XCTAssertTrue(emTelaCheia(j, telaCG: outra, meuPid: 7))
  }

  func testArredondamentoDeMeioPontoAindaETelaCheia() {
    let j = [JanelaVisivel(camada: 0, pid: 42, quadroCG: CGRect(x: 0, y: 0.5, width: 1512, height: 981.5))]
    XCTAssertTrue(emTelaCheia(j, telaCG: telaCG, meuPid: 7))
  }
}

final class AreaDaVistaTests: XCTestCase {
  private let tela = DadosTela(
    id: "a", quadro: CGRect(x: 0, y: 0, width: 1800, height: 1169), visivel: CGRect(x: 0, y: 0, width: 1800, height: 1131),
    topoSeguro: 38, auxEsquerda: CGRect(x: 0, y: 1131, width: 790, height: 38),
    auxDireita: CGRect(x: 1010, y: 1131, width: 790, height: 38))

  func testRecolhidoEAIlhaEAbertoEOPainel() {
    let p = posicao(em: tela)
    XCTAssertEqual(areaDaVista(p, .recolhido), p.ilha)
    // as duas abas: 660 × (faixa 38 + folga 4 + cartão 200 + campo 70 + 10)
    let v = areaDaVista(p, .aberto)
    XCTAssertEqual(v.width, 660)
    XCTAssertEqual(v.height, CGFloat(322))
    XCTAssertEqual(v.midX, p.notch.midX, accuracy: 0.5)
    XCTAssertEqual(v.maxY, p.painel.maxY)
  }

  func testOAbertoCabeNoPainelEmQualquerFaixa() {
    for faixa in [20.0, 24, 38, 44] {
      let h = alturaDoAberto(faixa: CGFloat(faixa))
      XCTAssertLessThanOrEqual(h, Medidas.alturaAberta)
    }
  }

  func testAvisoCrescePraBaixoCentradoNoNotchSemSairDoPainel() {
    let p = posicao(em: tela)
    let a = areaDaVista(p, .aviso)
    XCTAssertEqual(a.midX, p.notch.midX, accuracy: 0.5)
    XCTAssertEqual(a.maxY, p.painel.maxY)
    XCTAssertEqual(a.width, Medidas.larguraAviso)
    XCTAssertEqual(a.height, 38 + Medidas.alturaAvisoExtra)
    XCTAssertTrue(p.painel.contains(a))
    XCTAssertTrue(a.contains(p.ilha))
  }

  func testPilulaSemNotchTambemCabeNoPainel() {
    let externa = DadosTela(
      id: "b", quadro: CGRect(x: 0, y: 0, width: 3440, height: 1440), visivel: CGRect(x: 0, y: 0, width: 3440, height: 1415),
      topoSeguro: 0, auxEsquerda: nil, auxDireita: nil)
    let p = posicao(em: externa)
    XCTAssertTrue(p.painel.contains(areaDaVista(p, .aviso)))
  }
}
