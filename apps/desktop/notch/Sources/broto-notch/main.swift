// Ajudante do notch do Mac (ADR 0039). Passo 3: o painel com o broto (WKWebView, sem rede).
// Lê do stdin um JSON por linha, responde no stdout. Sai quando o app manda encerrar ou fecha o
// stdin. Não abre rede, não lê arquivo, não guarda nada.
//
// `broto-notch --tem-notch` só responde 1 (alguma tela tem notch) ou 0 e sai: o app usa isso
// para decidir se o ajuste "Broto no notch" vem ligado (passo 5).
//
// A linha principal é do AppKit (painel, avisos de tela, movimento reduzido, economia de
// energia); o stdin é lido numa linha à parte.

import AppKit
import Foundation
import NotchPonte
import NotchTela

if CommandLine.arguments.dropFirst().first == "--tem-notch" {
  print(temNotch() ? "1" : "0")
  exit(0)
}

let ajudante = Ajudante()
let saida = FileHandle.standardOutput
// tudo que mexe no ajudante passa por esta fila: as linhas do app e as leituras do sistema
let fila = DispatchQueue(label: "broto-notch")

// sem o app do outro lado do pipe, o ajudante não tem para quem falar: encerra em silêncio
signal(SIGPIPE, SIG_IGN)

func manda(_ linha: String) {
  do {
    try saida.write(contentsOf: Data(linha.utf8))
  } catch {
    exit(0)
  }
}

let app = NSApplication.shared
// sem ícone no Dock e sem menu: o ajudante não é um app que a pessoa abre
app.setActivationPolicy(.accessory)
// Um painel por tela: por padrão em todas; o app pode escolher só algumas. A cena é a mesma, mas só
// a tela em que o mouse parou mostra o notch aberto; as outras ficam fechadas (ou com o aviso).
var notches: [Int: Notch] = [:]
/// a tela do notch aberto (mexido só na fila do ajudante)
var dono: Int?
var telasEscolhidas: [Int]?
var avisoAgendado = 0
var fichaAberto = 0

// economia de energia, bateria baixa e movimento reduzido param a animação (passo 5)
let sistema = Sistema(fila: fila) { energia, reduz in
  ajudante.mudaEnergia(energia)
  ajudante.mudaReduzMovimento(reduz)
}
// a cena que a página desenha: refeita a cada mudança do ajudante (roda na fila dele)
func areaDe(_ v: Vista) -> AreaVista {
  switch v {
  case .recolhido: return .recolhido
  case .aviso: return .aviso
  case .aberto: return .aberto
  }
}
// Abrir pede o mouse parado sobre o notch por 0,3 s: passar por cima não abre. Um clique abre na
// hora. Sair recolhe 0,6 s depois (voltar nesse tempo cancela), e aberto recolhe sozinho em 15 s.
// Cada entrada ou saída vale uma ficha: o tempo velho não fecha o aberto novo. Com texto escrito no
// campo, nada disso recolhe: só o × ou o Esc.
func recolheSeLivre(_ ficha: Int, depois: Double) {
  fila.asyncAfter(deadline: .now() + depois) {
    guard ficha == fichaAberto else { return }
    if ajudante.prendeAberto {
      recolheSeLivre(ficha, depois: depois)
    } else {
      ajudante.mudaAberto(false)
    }
  }
}
func abre(_ tela: Int, ficha: Int) {
  let mudouDeTela = dono != tela
  dono = tela
  if ajudante.abertoPelaPessoa, mudouDeTela { ajudante.aoMudar?() }
  ajudante.mudaAberto(true)
  recolheSeLivre(ficha, depois: Ajudante.fechaSozinhoApos)
}
func mouse(_ tela: Int, _ dentro: Bool) {
  fichaAberto += 1
  let ficha = fichaAberto
  if dentro {
    fila.asyncAfter(deadline: .now() + Ajudante.esperaDaEntrada) {
      if ficha == fichaAberto { abre(tela, ficha: ficha) }
    }
  } else {
    recolheSeLivre(ficha, depois: Ajudante.esperaDaSaida)
  }
}
// o que a pessoa fez na página: permitir, recusar ou abrir; o ajudante decide e manda ao app
func age(_ tela: Int, _ pedido: PedidoDaPagina) {
  let a: AcaoPessoa
  switch pedido {
  case .permitir(let id): a = .permitir(id)
  case .recusar(let id): a = .recusar(id)
  case .abrir(let id): a = .abrir(id)
  case .responder(let id, let opcao): a = .responder(id, opcao: opcao)
  case .gravar(let id, let entrar): a = .gravar(id, entrar: entrar)
  case .terminar: a = .terminar
  case .abrirReuniao: a = .abrirReuniao
  case .esconder: a = .esconder
  case .dispensar(let id): a = .dispensar(id)
  case .ignorar(let id): a = .ignorar(id)
  case .fechar:
    // o × do cabeçalho: recolhe; o mouse só reabre ao sair da ilha e voltar
    fichaAberto += 1
    ajudante.mudaDigitando(false)
    ajudante.mudaAberto(false)
    return
  case .abreNotch:
    fichaAberto += 1
    abre(tela, ficha: fichaAberto)
    return
  case .aba(let aba):
    ajudante.mudaAba(aba)
    return
  case .foco(let sim):
    ajudante.mudaDigitando(sim)
    return
  case .texto(let tem):
    ajudante.mudaTemTexto(tem)
    return
  case .falar(let texto):
    if let linha = ajudante.falar(texto) { manda(linha) }
    return
  }
  if let linha = ajudante.acao(a, origem: .clique) { manda(linha) }
}

/// Liga e desliga os painéis conforme as telas ligadas e a escolha do app. Na linha principal.
func refazTelas(_ escolhidas: [Int]?) {
  let ligadas = NSScreen.screens.compactMap { Notch.numero($0) }
  let querem = Set(ligadas.filter { escolhidas == nil || escolhidas!.contains($0) })
  for (n, notch) in notches where !querem.contains(n) {
    notch.encerra()
    notches[n] = nil
  }
  for n in querem where notches[n] == nil {
    let notch = Notch(numero: n)
    notch.aoMouse = { dentro in fila.async { mouse(n, dentro) } }
    notch.aoAgir = { pedido in fila.async { age(n, pedido) } }
    notches[n] = notch
  }
  fila.async { ajudante.aoMudar?() }
}
// telas que ligam ou desligam: refaz os painéis
_ = NotificationCenter.default.addObserver(
  forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
) { _ in refazTelas(telasEscolhidas) }


ajudante.aoMudar = {
  let escolhidas = ajudante.telas
  let teclado = ajudante.digitando
  let donoAgora = dono
  // só duas cenas: a da tela do mouse e a das outras (montadas aqui, na fila do ajudante)
  let vDono = ajudante.vistaAtual
  let vOutras: Vista =
    vDono == .aberto ? (ajudante.avisoAtivo || ajudante.convite != nil ? .aviso : .recolhido) : vDono
  let doDono = (cenaJSON(ajudante, vista: vDono), areaDe(vDono))
  let dasOutras = (cenaJSON(ajudante, vista: vOutras), areaDe(vOutras))
  let escala = CGFloat(ajudante.escalaAberta)
  DispatchQueue.main.async {
    for (_, notch) in notches where notch.escala != escala {
      notch.escala = escala
      notch.atualiza()
    }
    if escolhidas != telasEscolhidas {
      telasEscolhidas = escolhidas
      refazTelas(escolhidas)
      return
    }
    for (n, notch) in notches {
      let (cena, area) = n == donoAgora ? doDono : dasOutras
      notch.aplica(cena: cena, vista: area)
      notch.aceitaTeclado(teclado && n == donoAgora)
    }
  }
  // o aviso dura 3 s; reação mais nova adia, e o tempo velho não tira
  if ajudante.avisoAtivo, ajudante.avisoSeq != avisoAgendado {
    avisoAgendado = ajudante.avisoSeq
    let seq = avisoAgendado
    fila.asyncAfter(deadline: .now() + Ajudante.duracaoAviso) { ajudante.fimDoAviso(seq: seq) }
  }
}
refazTelas(nil)
fila.sync {
  ajudante.aoMudar?()
  ajudante.mudaEnergia(energiaAgora())
  ajudante.mudaReduzMovimento(reduzMovimentoAgora())
  manda(ajudante.inicio())
}
sistema.comeca()
// o microfone em uso por outro app pode ser uma chamada: o app decide se convida para gravar
let microfone = Microfone(fila: fila) { emUso, apps in manda(escreve(.microfone(emUso: emUso, apps: apps))) }
microfone.comeca()

// o stdin é lido numa thread própria: a principal fica com o laço de eventos do AppKit
let leitor = Thread {
  while let linha = readLine(strippingNewline: true) {
    let encerrado: Bool = fila.sync {
      let antes = Set(ajudante.pedidos.map(\.id))
      for resposta in ajudante.recebe(linha) { manda(resposta) }
      // um toque leve no trackpad quando chega um pedido novo (só sente quem está com o dedo nele)
      if ajudante.pedidos.contains(where: { !antes.contains($0.id) }) {
        DispatchQueue.main.async {
          NSHapticFeedbackManager.defaultPerformer.perform(.generic, performanceTime: .now)
        }
      }
      return ajudante.encerrado
    }
    if encerrado { break }
  }
  exit(0)
}
leitor.start()
app.run()
