// O WKWebView do painel (ADR 0039, passo 3): carrega a página do notch e o broto-pet.js que vêm
// dentro do app (pasta notch-web, ao lado do binário), sem rede. Qualquer endereço que não seja
// um arquivo dessa pasta é recusado. A página só desenha a cena; os cliques voltam por aqui.

import AppKit
import NotchPonte
import NotchTela
import WebKit

/// Onde estão os arquivos da página: `notch-web` ao lado do binário (no app, Contents/Resources),
/// ou a pasta de `--web <pasta>` (desenvolvimento).
func pastaDaPagina() -> URL? {
  let args = CommandLine.arguments
  if let i = args.firstIndex(of: "--web"), args.indices.contains(i + 1) {
    return URL(fileURLWithPath: args[i + 1], isDirectory: true)
  }
  guard let exe = Bundle.main.executableURL else { return nil }
  let p = exe.deletingLastPathComponent().appendingPathComponent("notch-web", isDirectory: true)
  return FileManager.default.fileExists(atPath: p.appendingPathComponent("notch.html").path) ? p : nil
}

/// O que a página pode pedir.
enum PedidoDaPagina {
  case permitir(String)
  case recusar(String)
  case abrir(String?)
  case responder(String, opcao: Int)
  case fechar
  /// a aba do aberto
  case aba(Aba)
  /// a pessoa entrou ou saiu do campo de texto
  case foco(Bool)
  /// o campo ficou com texto ou vazio
  case texto(Bool)
  /// um clique na ilha fechada: abre na hora, sem esperar o mouse parar
  case abreNotch
  /// o que a pessoa escreveu para o braço direito; o ajudante confere e o app decide
  case falar(String)
  /// reunião: gravar (a do convite ou uma nova), terminar, abrir no app, dispensar o convite
  case gravar(String?, entrar: Bool)
  case terminar
  case abrirReuniao
  case esconder
  case dispensar(String)
  case ignorar(String)

  init?(_ corpo: Any) {
    guard let o = corpo as? [String: Any], let tipo = o["tipo"] as? String else { return nil }
    let id = o["id"] as? String
    switch (tipo, id) {
    case ("permitir", let id?): self = .permitir(id)
    case ("recusar", let id?): self = .recusar(id)
    case ("abrir", _): self = .abrir(id)
    case ("responder", let id?):
      guard let n = o["opcao"] as? NSNumber else { return nil }
      self = .responder(id, opcao: n.intValue)
    case ("fechar", _): self = .fechar
    case ("aba", _):
      guard let s = o["aba"] as? String, let a = Aba(rawValue: s) else { return nil }
      self = .aba(a)
    case ("foco", _):
      guard let b = o["sim"] as? Bool else { return nil }
      self = .foco(b)
    case ("texto", _):
      guard let b = o["tem"] as? Bool else { return nil }
      self = .texto(b)
    case ("abreNotch", _):
      self = .abreNotch
    case ("falar", _):
      guard let t = o["texto"] as? String else { return nil }
      self = .falar(t)
    case ("gravar", _):
      self = .gravar(id, entrar: (o["entrar"] as? Bool) ?? false)
    case ("terminar", _): self = .terminar
    case ("abrirReuniao", _): self = .abrirReuniao
    case ("esconder", _): self = .esconder
    case ("dispensar", let id?): self = .dispensar(id)
    case ("ignorar", let id?): self = .ignorar(id)
    default: return nil
    }
  }
}

final class PaginaDoNotch: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let vista: WKWebView
  private let pasta: URL
  private var carregada = false
  private var pendente: (cena: String, geo: String)?
  /// o que a pessoa fez na página; vem na linha principal
  var aoAgir: ((PedidoDaPagina) -> Void)?

  init(pasta: URL) {
    self.pasta = pasta
    let config = WKWebViewConfiguration()
    // sem armazenamento: nada fica em disco
    config.websiteDataStore = .nonPersistent()
    let tela = WKUserContentController()
    config.userContentController = tela
    vista = WKWebView(frame: .zero, configuration: config)
    super.init()
    tela.add(self, name: "acao")
    vista.navigationDelegate = self
    vista.setValue(false, forKey: "drawsBackground")
    vista.allowsLinkPreview = false
    vista.loadFileURL(
      pasta.appendingPathComponent("notch.html"), allowingReadAccessTo: pasta)
  }

  /// Só arquivos da própria pasta: nada de http, nada de outra pasta.
  func webView(
    _ webView: WKWebView, decidePolicyFor acao: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let u = acao.request.url, u.isFileURL,
      u.standardizedFileURL.path.hasPrefix(pasta.standardizedFileURL.path + "/")
    else {
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    carregada = true
    if let p = pendente { envia(cena: p.cena, geo: p.geo) }
  }

  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.name == "acao", let p = PedidoDaPagina(m.body) else { return }
    aoAgir?(p)
  }

  /// O mouse em pontos do painel (y para baixo), para os olhos do Broto. A página segura o ritmo.
  func mouse(x: Int, y: Int) {
    guard carregada else { return }
    vista.evaluateJavaScript("window.brotoNotch && window.brotoNotch.mouse(\(x), \(y))", completionHandler: nil)
  }

  /// Tela em repouso ou bloqueada: o Broto para.
  func repouso(_ r: Bool) {
    guard carregada else { return }
    vista.evaluateJavaScript("window.brotoNotch && window.brotoNotch.repouso(\(r))", completionHandler: nil)
  }

  /// A cena e a geometria, como JSON (a cena vem do ajudante; a geometria, do painel).
  func envia(cena: String, geo: String) {
    guard carregada else {
      pendente = (cena, geo)
      return
    }
    vista.evaluateJavaScript("window.brotoNotch && window.brotoNotch.aplica(\(cena), \(geo))", completionHandler: nil)
  }
}

/// A geometria da página: tudo em pontos, a partir do canto de cima à esquerda do painel.
func geoJSON(_ p: Posicao, area: CGRect) -> String {
  func r(_ x: CGFloat) -> Int { Int(x.rounded()) }
  let painel = p.painel
  let a = ["x": r(area.minX - painel.minX), "y": r(painel.maxY - area.maxY), "w": r(area.width), "h": r(area.height)]
  // a ilha recolhida: a altura dela é a da faixa, a do notch
  let i = ["w": r(p.ilha.width), "h": r(p.ilha.height)]
  let n = p.notch
  let o: [String: Any] = ["area": a, "ilha": i, "temNotch": true, "notch": ["w": r(n.width), "h": r(n.height)]]
  let d = (try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])) ?? Data("{}".utf8)
  return String(decoding: d, as: UTF8.self)
}
