// Onde o notch fica na tela (ADR 0039, passo 2). Só contas, sem AppKit: o painel lê as telas do
// NSScreen, passa para cá e só aplica o resultado. Assim cada caso (com notch, sem notch, monitor
// externo, tela cheia) tem teste sem precisar de tela.
//
// Coordenadas: as do AppKit (origem no canto de baixo da tela principal, y para cima), salvo onde
// o nome diz CG (origem no canto de cima, y para baixo, como o CGWindowList devolve).

import CoreGraphics

/// O que o painel precisa saber de uma tela, lido do NSScreen.
public struct DadosTela: Equatable {
  /// UUID do monitor (estável entre religadas, ao contrário do número da tela)
  public let id: String?
  /// `frame`
  public let quadro: CGRect
  /// `visibleFrame`: sem a barra de menu e o Dock
  public let visivel: CGRect
  /// `safeAreaInsets.top`: maior que zero só em tela com notch
  public let topoSeguro: CGFloat
  /// `auxiliaryTopLeftArea` e `auxiliaryTopRightArea`: a barra de menu de cada lado do notch
  public let auxEsquerda: CGRect?
  public let auxDireita: CGRect?

  public init(
    id: String?, quadro: CGRect, visivel: CGRect, topoSeguro: CGFloat, auxEsquerda: CGRect?,
    auxDireita: CGRect?
  ) {
    self.id = id
    self.quadro = quadro
    self.visivel = visivel
    self.topoSeguro = topoSeguro
    self.auxEsquerda = auxEsquerda
    self.auxDireita = auxDireita
  }

  /// Tem notch: área segura no topo. Só tela com notch tem `safeAreaInsets.top` maior que zero.
  public var temNotch: Bool { topoSeguro > 0 }

  /// O vão entre as duas áreas auxiliares, quando dá para medir: maior que zero e menor que a
  /// tela. Sem isso, o notch fica com a largura padrão, centrado.
  public var vaoMedido: (x: CGFloat, largura: CGFloat)? {
    guard let e = auxEsquerda, let d = auxDireita else { return nil }
    let l = quadro.width - e.width - d.width
    guard l > 0, l < quadro.width else { return nil }
    return (quadro.minX + e.width, l)
  }
}

/// Medidas do painel. O painel já nasce do tamanho do notch aberto (passo 3); fora da ilha o
/// clique atravessa.
public enum Medidas {
  /// O painel nasce com folga sobre o aberto: 660 de largura e a altura do aberto na faixa mais
  /// alta, mais uma orelha de cada lado. Fora do aberto o clique atravessa.
  public static let larguraAberta: CGFloat = 660
  /// a orelha: a curva com que a ilha escorre para dentro da borda da tela, fora da ilha, de cada
  /// lado. O painel guarda esse espaço para ela não ser cortada no aberto (as orelhas de notch.css).
  public static let orelha: CGFloat = 14
  public static let alturaAberta: CGFloat = 340
  /// recolhido: uma orelha de cada lado do notch, para o braço direito e o "pede você"
  public static let abaRecolhida: CGFloat = 44
  /// notch sem as áreas auxiliares medidas, ou desenhado em tela sem notch: a largura dos MacBook
  /// com notch
  public static let larguraNotchPadrao: CGFloat = 184
  /// barra de menu quando ela está escondida (some sozinha ou tela cheia)
  public static let alturaBarraPadrao: CGFloat = 24
}

/// Onde pôr o painel numa tela.
public struct Posicao: Equatable {
  /// o quadro do painel (NSPanel.setFrame)
  public let painel: CGRect
  /// a ilha recolhida, o que aparece: o notch com uma aba de cada lado para o broto do time. É
  /// também a área do mouse: dentro dela o painel recebe o clique; fora, o clique atravessa para a
  /// janela de baixo.
  public let ilha: CGRect
  /// o notch: o de verdade, medido, ou, em tela sem notch, um desenhado da altura da barra de menu
  public let notch: CGRect
}

/// Calcula onde fica o notch na tela.
/// - Com notch: o notch é o vão entre as duas áreas auxiliares, da altura da área segura do topo.
///   Sem as áreas medidas, a largura padrão, centrado.
/// - Sem notch (Mac sem notch ou monitor externo): um notch desenhado, da largura padrão e da
///   altura da barra de menu, centrado. A ilha tem o mesmo jeito nos dois casos.
/// A ilha é o notch com uma aba de cada lado, para o broto do time (passo 3).
public func posicao(
  em tela: DadosTela, alturaBarra: CGFloat = Medidas.alturaBarraPadrao, escala: CGFloat = 1
) -> Posicao {
  let q = tela.quadro
  let altura = tela.temNotch ? tela.topoSeguro : alturaDaBarra(tela, padrao: alturaBarra)
  let padrao = min(Medidas.larguraNotchPadrao, q.width)
  let vao = (tela.temNotch ? tela.vaoMedido : nil) ?? (q.midX - padrao / 2, padrao)
  let notch = CGRect(x: vao.x, y: q.maxY - altura, width: vao.largura, height: altura)
  let ilha = notch.insetBy(dx: -Medidas.abaRecolhida, dy: 0).intersection(q)
  let largura = max(Medidas.larguraAberta * escala, ilha.width) + 2 * Medidas.orelha
  let painel = painelCentrado(em: notch.midX, quadro: q, largura: largura)
  return Posicao(painel: painel, ilha: ilha, notch: notch)
}

/// A altura da barra de menu nesta tela. Escondida (some sozinha ou tela cheia), a padrão.
public func alturaDaBarra(_ tela: DadosTela, padrao: CGFloat = Medidas.alturaBarraPadrao) -> CGFloat {
  let medida = tela.quadro.maxY - tela.visivel.maxY
  return medida > 0 ? medida : padrao
}

private func painelCentrado(em meio: CGFloat, quadro q: CGRect, largura: CGFloat) -> CGRect {
  let l = min(largura, q.width)
  let x = min(max(meio - l / 2, q.minX), q.maxX - l)
  let h = min(Medidas.alturaAberta, q.height)
  return CGRect(x: x, y: q.maxY - h, width: l, height: h)
}

/// Qual tela recebe o notch: a que a pessoa escolheu (pelo UUID, se ainda estiver ligada), senão
/// a que tem notch, senão a da barra de menu (a primeira). Com o Mac fechado, a tela embutida some
/// da lista e o notch vai para a da barra de menu.
public func indiceDaTela(_ telas: [DadosTela], escolhida: String? = nil) -> Int? {
  guard !telas.isEmpty else { return nil }
  if let escolhida, let i = telas.firstIndex(where: { $0.id == escolhida }) { return i }
  return telas.firstIndex(where: { $0.temNotch }) ?? 0
}

/// Uma janela da lista do sistema (CGWindowListCopyWindowInfo, só as visíveis). Camada, dono e
/// quadro não pedem a permissão de gravar a tela.
public struct JanelaVisivel: Equatable {
  public let camada: Int
  public let pid: Int32
  public let quadroCG: CGRect

  public init(camada: Int, pid: Int32, quadroCG: CGRect) {
    self.camada = camada
    self.pid = pid
    self.quadroCG = quadroCG
  }
}

/// O quadro de uma tela nas coordenadas CG. `alturaPrincipal`: a altura da tela da barra de menu,
/// que é a origem das duas.
public func quadroCG(_ quadro: CGRect, alturaPrincipal: CGFloat) -> CGRect {
  CGRect(x: quadro.minX, y: alturaPrincipal - quadro.maxY, width: quadro.width, height: quadro.height)
}

/// Algum app está em tela cheia nesta tela: uma janela comum (camada 0), de outro processo, que
/// cobre a tela inteira, barra de menu inclusive. Janela só maximizada não cobre a barra e não
/// conta. O painel já não entra no espaço de tela cheia (sem `fullScreenAuxiliary`); isto cobre
/// também apresentação e jogo que tomam a tela sem criar espaço próprio.
public func emTelaCheia(_ janelas: [JanelaVisivel], telaCG: CGRect, meuPid: Int32) -> Bool {
  janelas.contains { j in
    j.camada == 0 && j.pid != meuPid && quaseIgual(j.quadroCG, telaCG)
  }
}

private func quaseIgual(_ a: CGRect, _ b: CGRect) -> Bool {
  abs(a.minX - b.minX) <= 1 && abs(a.minY - b.minY) <= 1 && abs(a.width - b.width) <= 1
    && abs(a.height - b.height) <= 1
}

/// O que o notch mostra, do ponto de vista da área: recolhido, aviso ou aberto.
public enum AreaVista: Equatable {
  case recolhido
  case aviso
  case aberto
}

extension Medidas {
  /// o aviso cresce até esta largura e ganha esta altura abaixo da ilha: a frase fica toda abaixo
  /// do notch, nunca atrás dele
  public static let larguraAviso: CGFloat = 440
  public static let alturaAvisoExtra: CGFloat = 52
}

extension Medidas {
  /// o aberto: a faixa do notch guarda as abas e o "trabalhando"; abaixo dela, 4 pt e o
  /// cartão da aba; embaixo do cartão, o campo de pedir à Seiva, o mesmo nas duas abas (8 pt,
  /// o campo de 44, 4 pt e o aviso do cofre); 10 pt de borda embaixo
  public static let folgaTopo: CGFloat = 4
  public static let cartao: CGFloat = 200
  public static let campo: CGFloat = 70
  public static let respiroBaixo: CGFloat = 10
}

/// Altura do aberto, igual nas duas abas: a faixa da ilha, a folga, o cartão, o campo e o respiro.
public func alturaDoAberto(faixa: CGFloat) -> CGFloat {
  faixa + Medidas.folgaTopo + Medidas.cartao + Medidas.campo + Medidas.respiroBaixo
}

/// A área que a vista ocupa na tela, nas coordenadas da tela: o que se desenha e onde o painel
/// recebe o mouse. Sempre dentro do painel, com espaço para uma orelha de cada lado. Recolhido é
/// a ilha; aviso é a ilha mais larga e mais alta; aberto tem 660 de largura, centrado no notch.
public func areaDaVista(_ p: Posicao, _ v: AreaVista, escala: CGFloat = 1) -> CGRect {
  // onde a vista pode ir sem cortar as orelhas (em tela estreita demais, o painel inteiro)
  let livre = p.painel.width > 2 * Medidas.orelha ? p.painel.insetBy(dx: Medidas.orelha, dy: 0) : p.painel
  switch v {
  case .recolhido:
    return p.ilha
  case .aberto:
    let largura = min(max(Medidas.larguraAberta * escala, p.ilha.width), livre.width)
    let altura = min(alturaDoAberto(faixa: p.ilha.height), p.painel.height)
    let meio = p.notch.midX
    let x = min(max(meio - largura / 2, livre.minX), livre.maxX - largura)
    return CGRect(x: x, y: p.painel.maxY - altura, width: largura, height: altura)
  case .aviso:
    let largura = min(max(p.ilha.width, Medidas.larguraAviso), livre.width)
    let altura = min(p.ilha.height + Medidas.alturaAvisoExtra, p.painel.height)
    let meio = p.notch.midX
    let x = min(max(meio - largura / 2, livre.minX), livre.maxX - largura)
    return CGRect(x: x, y: p.painel.maxY - altura, width: largura, height: altura)
  }
}
