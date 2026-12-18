// Protocolo da ponte com o app (ADR 0039): um JSON por linha, com a versão primeiro,
// `{"v":1,"tipo":...}`. O mesmo protocolo está em TypeScript (packages/tipos/src/notch.ts); os
// dois lados leem os exemplos de protocolo/v1.json nos testes.

import Foundation

public let versaoNotch = 1

/// Linha maior que isso é recusada sem ler (em unidades UTF-16, como no app).
public let linhaMaxNotch = 64 * 1024

public enum LimitesNotch {
  public static let versao = 64
  public static let nome = 80
  public static let texto = 280
  public static let passo = 140
  public static let time = 32
  public static let pedidos = 50
  public static let execucoes = 20
  /// pergunta no notch: até 6 opções, cada uma numa pílula
  public static let opcoes = 6
  public static let opcao = 80
  /// o que a pessoa escreve para o braço direito e a resposta curta dele
  public static let falar = 1000
  public static let fala = 600
  public static let n = 1_000_000
  /// as últimas falas da reunião que o notch mostra
  public static let falasReuniao = 3
  /// a reunião mais longa que o notch conta, em segundos (um dia)
  public static let decorrido = 86_400
  /// o volume da gravação, de 0 a 10
  public static let nivel = 10
}

/// A reunião que o app está gravando. O áudio e o texto inteiro ficam no app.
public enum EstadoReuniao: String, Equatable { case gravando, terminando, escrevendo }

public struct FalaReuniao: Equatable {
  public let eu: Bool
  public let texto: String
  public init(eu: Bool, texto: String) {
    self.eu = eu
    self.texto = texto
  }
}

public struct Reuniao: Equatable {
  public let estado: EstadoReuniao
  public let titulo: String
  public let decorrido: Int
  public let nivel: Int
  /// se o som da chamada está chegando
  public let chamada: Bool
  public let falas: [FalaReuniao]
  public init(estado: EstadoReuniao, titulo: String, decorrido: Int, nivel: Int, chamada: Bool, falas: [FalaReuniao]) {
    self.estado = estado
    self.titulo = titulo
    self.decorrido = decorrido
    self.nivel = nivel
    self.chamada = chamada
    self.falas = falas
  }
}

/// Um convite para gravar: reunião da agenda que vai começar, ou chamada que o Mac notou.
/// `fim`: gravando, a chamada parece ter acabado; o notch pergunta se para.
public enum MotivoConvite: String, Equatable { case agenda, chamada, fim }

/// Um app usando o microfone agora (sem o próprio broto).
public struct AppMicrofone: Equatable {
  public let id: String
  public let nome: String
  public init(id: String, nome: String) {
    self.id = id
    self.nome = nome
  }
}

public struct Convite: Equatable {
  public let id: String
  public let motivo: MotivoConvite
  public let titulo: String
  public let detalhe: String?
  public let link: Bool
  /// o app da chamada notada: dá para não perguntar mais por ele
  public let app: String?
  public init(id: String, motivo: MotivoConvite, titulo: String, detalhe: String?, link: Bool, app: String? = nil) {
    self.id = id
    self.motivo = motivo
    self.titulo = titulo
    self.detalhe = detalhe
    self.link = link
    self.app = app
  }
}

public enum EstadoBroto: String, Equatable { case trabalhando, esperando, dormindo }
public enum Risco: String, Equatable { case baixo, medio, alto }
public enum TipoReacao: String, Equatable { case pedido, entrega, falha }
public enum NivelReacoes: String, Equatable { case todas, poucas, nenhuma }
/// O que o pedido pede. Sem o campo, aprovação.
public enum TipoPedido: String, Equatable { case aprovacao, pergunta, abrir }
/// Onde está o que a pessoa escreveu para o braço direito.
public enum EstadoFala: String, Equatable { case enviando, respondeu, recusada, erro }
public enum MotivoErro: String, Equatable { case versaoDesconhecida = "versao_desconhecida", invalida, longa }

/// As cores do Broto que o notch conhece (as de `CORES_BROTO`, em packages/tipos).
public let coresDoAgente: Set<String> = ["ouro", "orange", "rose", "violet", "bleu", "turquoise", "vert", "ambre", "rouge", "brun", "gris", "creme", "encre"]

public struct Agente: Equatable {
  public let id: String
  public let nome: String
  public let estado: EstadoBroto
  /// cor do Broto do agente (uma das oito), quando vem
  public var cor: String? = nil
}

public struct Pedido: Equatable {
  public let id: String
  /// a versão do pedido que o notch mostra: volta no permitir e no recusar (#557)
  public let versao: String
  public let agente: String
  /// o mesmo texto do cartão no app
  public let texto: String
  /// risco alto não se aprova no notch: só abre o app
  public let risco: Risco
  public var tipo: TipoPedido = .aprovacao
  /// só na pergunta: as opções, na ordem do cartão
  public var opcoes: [String] = []
  /// a cor do Broto de quem pede
  public var cor: String? = nil
}

/// O braço direito: o único Broto do notch.
public struct Braco: Equatable {
  public let nome: String
  public var cor: String? = nil
  /// quantos do time trabalham agora
  public let trabalhando: Int
}

/// O que o servidor fez com a decisão que saiu do notch (#504).
public enum ResultadoDecisao: String, Equatable {
  /// decidido: o pedido sai da lista na próxima `pedidos`
  case feita
  /// 409: o pedido mudou ou já foi decidido em outro lugar; a lista nova vem em seguida
  case mudou
  /// o servidor recusou (sessão, permissão) ou não respondeu; o app abre no pedido
  case erro
}

public struct Execucao: Equatable {
  public let id: String
  public let agente: String
  public let passo: String
}

/// App → ajudante.
public enum Entrada: Equatable {
  case estado(time: [Agente], pedeVoce: Int)
  case pedidos([Pedido])
  case execucoes([Execucao])
  case reacao(agente: String, reacao: TipoReacao, texto: String)
  /// a resposta do servidor a um permitir ou recusar: libera o botão do pedido
  case decisao(id: String, resultado: ResultadoDecisao)
  /// o Broto da pessoa (#788): os olhos seguem o mouse? quanto ele reage?
  case prefs(olhosSeguem: Bool, reacoes: NivelReacoes, escala: Double)
  /// quem é o braço direito e quantos trabalham
  case braco(Braco)
  /// o que houve com o que a pessoa escreveu; o texto só vem com a resposta
  case fala(n: Int, estado: EstadoFala, texto: String?)
  /// em quais telas o notch aparece (o número de cada tela no sistema); nil: em todas
  case telas([Int]?)
  /// o braço direito mudou (outro workspace ou outro agente): a conversa era com o de antes
  case esquecer
  /// a reunião gravando agora; nil, nenhuma
  case reuniao(Reuniao?)
  /// o convite para gravar; nil, nenhum
  case convite(Convite?)
  case encerrar
}

/// Ajudante → app.
public enum Saida: Equatable {
  case pronto(versoes: [Int])
  case permitir(id: String, versao: String)
  case recusar(id: String, versao: String)
  case abrir(id: String?)
  /// a opção escolhida numa pergunta
  case responder(id: String, opcao: Int)
  /// o que a pessoa escreveu para o braço direito, sem destino: o app decide para onde vai
  case falar(n: Int, texto: String)
  /// gravar a reunião do convite (id) ou uma nova (nil); `entrar` abre a chamada junto
  case gravar(id: String?, entrar: Bool)
  case terminar
  case abrirReuniao
  /// a pessoa pediu para tirar o notch (botão direito na ilha)
  case esconder
  case dispensar(id: String)
  /// o microfone deste Mac está em uso, e por quais apps (sem o broto)
  case microfone(emUso: Bool, apps: [AppMicrofone])
  /// não perguntar mais pelo app da chamada deste convite
  case ignorar(id: String)
  case erro(motivo: MotivoErro, recebida: Int?)
}

public enum Leitura<T: Equatable>: Equatable {
  case ok(T)
  case recusada(MotivoErro, recebida: Int?)
}

// MARK: - leitura

private typealias Obj = [String: Any]

private func ehBooleano(_ n: NSNumber) -> Bool { CFGetTypeID(n) == CFBooleanGetTypeID() }

/// Inteiro de verdade (não booleano, sem parte fracionária).
private func inteiro(_ x: Any?) -> Int? {
  guard let n = x as? NSNumber, !ehBooleano(n) else { return nil }
  let d = n.doubleValue
  guard d.isFinite, d == d.rounded(), abs(d) < 1e15 else { return nil }
  return Int(d)
}

private func inteiro(_ x: Any?, max: Int) -> Int? {
  guard let i = inteiro(x), i >= 0, i <= max else { return nil }
  return i
}

private func ehId(_ x: Any?) -> String? {
  guard let s = x as? String else { return nil }
  let u = Array(s.utf8)
  guard !u.isEmpty, u.count <= 128 else { return nil }
  let ok = u.allSatisfy { c in
    (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5A) || (c >= 0x61 && c <= 0x7A) || c == 0x5F || c == 0x2E
      || c == 0x3A || c == 0x2D
  }
  return ok ? s : nil
}

/// A versão do pedido: letras, números, _ e -, até 64.
private func ehVersao(_ x: Any?) -> String? {
  guard let s = x as? String else { return nil }
  let u = Array(s.utf8)
  guard !u.isEmpty, u.count <= LimitesNotch.versao else { return nil }
  let ok = u.allSatisfy { c in
    (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5A) || (c >= 0x61 && c <= 0x7A) || c == 0x5F || c == 0x2D
  }
  return ok ? s : nil
}

/// Texto curto de uma linha, sem caractere de controle.
private func texto(_ x: Any?, max: Int) -> String? {
  guard let s = x as? String else { return nil }
  let n = s.utf16.count
  guard n > 0, n <= max else { return nil }
  guard s.utf16.allSatisfy({ $0 >= 0x20 && $0 != 0x7F }) else { return nil }
  return s
}

/// Só os campos esperados: campo a mais derruba a mensagem.
private func soCampos(_ o: Obj, _ campos: Set<String>) -> Bool { Set(o.keys).isSubset(of: campos) }

private func lista<T>(_ x: Any?, max: Int, _ item: (Any) -> T?) -> [T]? {
  guard let a = x as? [Any], a.count <= max else { return nil }
  var saida: [T] = []
  for y in a {
    guard let v = item(y) else { return nil }
    saida.append(v)
  }
  return saida
}

private func falaReuniao(_ x: Any) -> FalaReuniao? {
  guard let o = x as? Obj, soCampos(o, ["eu", "texto"]), let n = o["eu"] as? NSNumber, ehBooleano(n),
    let t = texto(o["texto"], max: LimitesNotch.texto)
  else { return nil }
  return FalaReuniao(eu: n.boolValue, texto: t)
}

/// A escala da largura do notch aberto: um número entre 0,8 e 1,3 (não booleano).
private func escala(_ x: Any?) -> Double? {
  guard let n = x as? NSNumber, !ehBooleano(n) else { return nil }
  let d = n.doubleValue
  return d.isFinite && d >= 0.8 && d <= 1.3 ? d : nil
}

private func booleano(_ x: Any?) -> Bool? {
  guard let n = x as? NSNumber, ehBooleano(n) else { return nil }
  return n.boolValue
}

private func reuniao(_ x: Any?) -> Reuniao? {
  guard let o = x as? Obj, soCampos(o, ["estado", "titulo", "decorrido", "nivel", "chamada", "falas"]),
    let e = o["estado"] as? String, let estado = EstadoReuniao(rawValue: e),
    let titulo = texto(o["titulo"], max: LimitesNotch.nome),
    let decorrido = inteiro(o["decorrido"], max: LimitesNotch.decorrido),
    let nivel = inteiro(o["nivel"], max: LimitesNotch.nivel), let chamada = booleano(o["chamada"]),
    let falas = lista(o["falas"], max: LimitesNotch.falasReuniao, falaReuniao)
  else { return nil }
  return Reuniao(estado: estado, titulo: titulo, decorrido: decorrido, nivel: nivel, chamada: chamada, falas: falas)
}

private func convite(_ x: Any?) -> Convite? {
  guard let o = x as? Obj, soCampos(o, ["id", "motivo", "titulo", "detalhe", "link", "app"]), let id = ehId(o["id"]),
    let m = o["motivo"] as? String, let motivo = MotivoConvite(rawValue: m),
    let titulo = texto(o["titulo"], max: LimitesNotch.nome), let link = booleano(o["link"])
  else { return nil }
  var detalhe: String? = nil
  if let d = o["detalhe"] {
    guard let t = texto(d, max: LimitesNotch.nome) else { return nil }
    detalhe = t
  }
  var app: String? = nil
  if let a = o["app"] {
    guard let t = texto(a, max: LimitesNotch.nome) else { return nil }
    app = t
  }
  return Convite(id: id, motivo: motivo, titulo: titulo, detalhe: detalhe, link: link, app: app)
}

private func agente(_ x: Any) -> Agente? {
  guard let o = x as? Obj, soCampos(o, ["id", "nome", "estado", "cor"]),
    let id = ehId(o["id"]), let nome = texto(o["nome"], max: LimitesNotch.nome),
    let e = o["estado"] as? String, let estado = EstadoBroto(rawValue: e)
  else { return nil }
  var cor: String? = nil
  if let c = o["cor"] {
    guard let s = c as? String, coresDoAgente.contains(s) else { return nil }
    cor = s
  }
  return Agente(id: id, nome: nome, estado: estado, cor: cor)
}

/// A cor, quando vem: só uma das do Broto.
private func cor(_ o: Obj) -> (ok: Bool, cor: String?) {
  guard let c = o["cor"] else { return (true, nil) }
  guard let s = c as? String, coresDoAgente.contains(s) else { return (false, nil) }
  return (true, s)
}

private func pedido(_ x: Any) -> Pedido? {
  guard let o = x as? Obj,
    soCampos(o, ["id", "versao", "agente", "texto", "risco", "tipo", "opcoes", "cor"]),
    let id = ehId(o["id"]), let versao = ehVersao(o["versao"]), let ag = texto(o["agente"], max: LimitesNotch.nome),
    let t = texto(o["texto"], max: LimitesNotch.texto),
    let r = o["risco"] as? String, let risco = Risco(rawValue: r)
  else { return nil }
  let c = cor(o)
  guard c.ok else { return nil }
  var tipo = TipoPedido.aprovacao
  if let tt = o["tipo"] {
    guard let s = tt as? String, let v = TipoPedido(rawValue: s) else { return nil }
    tipo = v
  }
  var opcoes: [String] = []
  if tipo == .pergunta {
    // a pergunta sempre tem opções
    guard let l = lista(o["opcoes"], max: LimitesNotch.opcoes, { texto($0, max: LimitesNotch.opcao) }), !l.isEmpty
    else { return nil }
    opcoes = l
  } else if o["opcoes"] != nil {
    return nil
  }
  return Pedido(id: id, versao: versao, agente: ag, texto: t, risco: risco, tipo: tipo, opcoes: opcoes, cor: c.cor)
}

private func execucao(_ x: Any) -> Execucao? {
  guard let o = x as? Obj, soCampos(o, ["id", "agente", "passo"]),
    let id = ehId(o["id"]), let ag = texto(o["agente"], max: LimitesNotch.nome),
    let passo = texto(o["passo"], max: LimitesNotch.passo)
  else { return nil }
  return Execucao(id: id, agente: ag, passo: passo)
}

/// Lê o envelope: tamanho, JSON, objeto e versão. A versão é conferida antes de qualquer campo.
private func envelope(_ linha: String) -> Result<(Obj, String), Recusa> {
  if linha.utf16.count > linhaMaxNotch { return .failure(Recusa(.longa, nil)) }
  guard let dados = linha.data(using: .utf8),
    let o = (try? JSONSerialization.jsonObject(with: dados)) as? Obj
  else { return .failure(Recusa(.invalida, nil)) }
  guard let v = inteiro(o["v"]) else { return .failure(Recusa(.invalida, nil)) }
  if v != versaoNotch { return .failure(Recusa(.versaoDesconhecida, v)) }
  guard let tipo = o["tipo"] as? String else { return .failure(Recusa(.invalida, nil)) }
  return .success((o, tipo))
}

private struct Recusa: Error {
  let motivo: MotivoErro
  let recebida: Int?
  init(_ motivo: MotivoErro, _ recebida: Int?) {
    self.motivo = motivo
    self.recebida = recebida
  }
}

/// Lê uma linha que o app manda ao ajudante.
public func leEntrada(_ linha: String) -> Leitura<Entrada> {
  let o: Obj
  let tipo: String
  switch envelope(linha) {
  case .failure(let r): return .recusada(r.motivo, recebida: r.recebida)
  case .success(let e): (o, tipo) = e
  }
  let m: Entrada?
  switch tipo {
  case "estado":
    if soCampos(o, ["v", "tipo", "time", "pedeVoce"]), let time = lista(o["time"], max: LimitesNotch.time, agente),
      let n = inteiro(o["pedeVoce"], max: 9999)
    {
      m = .estado(time: time, pedeVoce: n)
    } else { m = nil }
  case "pedidos":
    if soCampos(o, ["v", "tipo", "lista"]), let l = lista(o["lista"], max: LimitesNotch.pedidos, pedido) {
      m = .pedidos(l)
    } else { m = nil }
  case "execucoes":
    if soCampos(o, ["v", "tipo", "lista"]), let l = lista(o["lista"], max: LimitesNotch.execucoes, execucao) {
      m = .execucoes(l)
    } else { m = nil }
  case "reacao":
    if soCampos(o, ["v", "tipo", "agente", "reacao", "texto"]), let ag = texto(o["agente"], max: LimitesNotch.nome),
      let r = o["reacao"] as? String, let reacao = TipoReacao(rawValue: r),
      let t = texto(o["texto"], max: LimitesNotch.texto)
    {
      m = .reacao(agente: ag, reacao: reacao, texto: t)
    } else { m = nil }
  case "decisao":
    if soCampos(o, ["v", "tipo", "id", "resultado"]), let id = ehId(o["id"]), let r = o["resultado"] as? String,
      let resultado = ResultadoDecisao(rawValue: r)
    {
      m = .decisao(id: id, resultado: resultado)
    } else { m = nil }
  case "prefs":
    if soCampos(o, ["v", "tipo", "olhosSeguem", "reacoes", "escala"]), let b = o["olhosSeguem"] as? Bool,
      let r = o["reacoes"] as? String, let nivel = NivelReacoes(rawValue: r)
    {
      if o["escala"] == nil {
        m = .prefs(olhosSeguem: b, reacoes: nivel, escala: 1)
      } else if let e = escala(o["escala"]) {
        m = .prefs(olhosSeguem: b, reacoes: nivel, escala: e)
      } else { m = nil }
    } else { m = nil }
  case "braco":
    let c = cor(o)
    if soCampos(o, ["v", "tipo", "nome", "cor", "trabalhando"]), let nome = texto(o["nome"], max: LimitesNotch.nome),
      c.ok, let n = inteiro(o["trabalhando"], max: 9999)
    {
      m = .braco(Braco(nome: nome, cor: c.cor, trabalhando: n))
    } else { m = nil }
  case "fala":
    if soCampos(o, ["v", "tipo", "n", "estado", "texto"]), let n = inteiro(o["n"], max: LimitesNotch.n), n > 0,
      let e = o["estado"] as? String, let estado = EstadoFala(rawValue: e)
    {
      // o texto só vem com a resposta; nos outros estados, nem a mensagem do servidor
      if estado == .respondeu {
        if let t = texto(o["texto"], max: LimitesNotch.fala) {
          m = .fala(n: n, estado: estado, texto: t)
        } else { m = nil }
      } else {
        m = o["texto"] == nil ? .fala(n: n, estado: estado, texto: nil) : nil
      }
    } else { m = nil }
  case "telas":
    if soCampos(o, ["v", "tipo", "ids"]), o.keys.contains("ids") {
      if o["ids"] is NSNull {
        m = .telas(nil)
      } else if let l = lista(o["ids"], max: 16, { inteiro($0, max: 4_294_967_295) }) {
        m = .telas(l)
      } else { m = nil }
    } else { m = nil }
  case "esquecer":
    m = soCampos(o, ["v", "tipo"]) ? .esquecer : nil
  case "reuniao":
    if soCampos(o, ["v", "tipo", "reuniao"]), o.keys.contains("reuniao") {
      if o["reuniao"] is NSNull {
        m = .reuniao(nil)
      } else if let r = reuniao(o["reuniao"]) {
        m = .reuniao(r)
      } else { m = nil }
    } else { m = nil }
  case "convite":
    if soCampos(o, ["v", "tipo", "convite"]), o.keys.contains("convite") {
      if o["convite"] is NSNull {
        m = .convite(nil)
      } else if let c = convite(o["convite"]) {
        m = .convite(c)
      } else { m = nil }
    } else { m = nil }
  case "encerrar":
    m = soCampos(o, ["v", "tipo"]) ? .encerrar : nil
  default:
    m = nil
  }
  guard let m else { return .recusada(.invalida, recebida: nil) }
  return .ok(m)
}

/// Lê uma linha que o ajudante manda ao app (usada nos testes, para os dois lados concordarem).
public func leSaida(_ linha: String) -> Leitura<Saida> {
  let o: Obj
  let tipo: String
  switch envelope(linha) {
  case .failure(let r): return .recusada(r.motivo, recebida: r.recebida)
  case .success(let e): (o, tipo) = e
  }
  let m: Saida?
  switch tipo {
  case "pronto":
    if soCampos(o, ["v", "tipo", "versoes"]), let a = o["versoes"] as? [Any], !a.isEmpty, a.count <= 8 {
      let vs = a.compactMap { inteiro($0, max: 1000) }
      m = vs.count == a.count ? .pronto(versoes: vs) : nil
    } else { m = nil }
  case "permitir", "recusar":
    if soCampos(o, ["v", "tipo", "id", "versao"]), let id = ehId(o["id"]), let versao = ehVersao(o["versao"]) {
      m = tipo == "permitir" ? .permitir(id: id, versao: versao) : .recusar(id: id, versao: versao)
    } else { m = nil }
  case "abrir":
    if soCampos(o, ["v", "tipo", "id"]), o.keys.contains("id") {
      if o["id"] is NSNull {
        m = .abrir(id: nil)
      } else if let id = ehId(o["id"]) {
        m = .abrir(id: id)
      } else { m = nil }
    } else { m = nil }
  case "responder":
    if soCampos(o, ["v", "tipo", "id", "opcao"]), let id = ehId(o["id"]),
      let opcao = inteiro(o["opcao"], max: LimitesNotch.opcoes - 1)
    {
      m = .responder(id: id, opcao: opcao)
    } else { m = nil }
  case "falar":
    if soCampos(o, ["v", "tipo", "n", "texto"]), let n = inteiro(o["n"], max: LimitesNotch.n), n > 0,
      let t = texto(o["texto"], max: LimitesNotch.falar)
    {
      m = .falar(n: n, texto: t)
    } else { m = nil }
  case "gravar":
    if soCampos(o, ["v", "tipo", "id", "entrar"]), o.keys.contains("id"), let entrar = booleano(o["entrar"]) {
      if o["id"] is NSNull {
        m = .gravar(id: nil, entrar: entrar)
      } else if let id = ehId(o["id"]) {
        m = .gravar(id: id, entrar: entrar)
      } else { m = nil }
    } else { m = nil }
  case "terminar":
    m = soCampos(o, ["v", "tipo"]) ? .terminar : nil
  case "abrirReuniao":
    m = soCampos(o, ["v", "tipo"]) ? .abrirReuniao : nil
  case "esconder":
    m = soCampos(o, ["v", "tipo"]) ? .esconder : nil
  case "dispensar":
    if soCampos(o, ["v", "tipo", "id"]), let id = ehId(o["id"]) { m = .dispensar(id: id) } else { m = nil }
  case "microfone":
    if soCampos(o, ["v", "tipo", "emUso", "apps"]), let b = booleano(o["emUso"]) {
      if let lista = o["apps"] {
        if let arr = lista as? [Any], arr.count <= 8 {
          let apps = arr.compactMap { item -> AppMicrofone? in
            guard let a = item as? Obj, soCampos(a, ["id", "nome"]), let id = ehId(a["id"]),
              let nome = texto(a["nome"], max: LimitesNotch.nome)
            else { return nil }
            return AppMicrofone(id: id, nome: nome)
          }
          m = apps.count == arr.count ? .microfone(emUso: b, apps: apps) : nil
        } else { m = nil }
      } else { m = .microfone(emUso: b, apps: []) }
    } else { m = nil }
  case "ignorar":
    if soCampos(o, ["v", "tipo", "id"]), let id = ehId(o["id"]) { m = .ignorar(id: id) } else { m = nil }
  case "erro":
    let recebida = o["recebida"]
    if soCampos(o, ["v", "tipo", "motivo", "recebida"]), let s = o["motivo"] as? String,
      let motivo = MotivoErro(rawValue: s), recebida == nil || inteiro(recebida) != nil
    {
      m = .erro(motivo: motivo, recebida: inteiro(recebida))
    } else { m = nil }
  default:
    m = nil
  }
  guard let m else { return .recusada(.invalida, recebida: nil) }
  return .ok(m)
}

// MARK: - escrita

private func json(_ s: String) -> String {
  let e = JSONEncoder()
  e.outputFormatting = [.withoutEscapingSlashes]
  guard let d = try? e.encode(s), let t = String(data: d, encoding: .utf8) else { return "\"\"" }
  return t
}

/// Escreve uma mensagem do ajudante como linha, com `v` sempre primeiro.
public func escreve(_ s: Saida) -> String {
  let corpo: String
  switch s {
  case .pronto(let versoes):
    corpo = "\"tipo\":\"pronto\",\"versoes\":[\(versoes.map(String.init).joined(separator: ","))]"
  case .permitir(let id, let versao):
    corpo = "\"tipo\":\"permitir\",\"id\":\(json(id)),\"versao\":\(json(versao))"
  case .recusar(let id, let versao):
    corpo = "\"tipo\":\"recusar\",\"id\":\(json(id)),\"versao\":\(json(versao))"
  case .abrir(let id):
    corpo = "\"tipo\":\"abrir\",\"id\":\(id.map(json) ?? "null")"
  case .responder(let id, let opcao):
    corpo = "\"tipo\":\"responder\",\"id\":\(json(id)),\"opcao\":\(opcao)"
  case .falar(let n, let texto):
    corpo = "\"tipo\":\"falar\",\"n\":\(n),\"texto\":\(json(texto))"
  case .gravar(let id, let entrar):
    corpo = "\"tipo\":\"gravar\",\"id\":\(id.map(json) ?? "null"),\"entrar\":\(entrar)"
  case .terminar:
    corpo = "\"tipo\":\"terminar\""
  case .abrirReuniao:
    corpo = "\"tipo\":\"abrirReuniao\""
  case .esconder:
    corpo = "\"tipo\":\"esconder\""
  case .dispensar(let id):
    corpo = "\"tipo\":\"dispensar\",\"id\":\(json(id))"
  case .microfone(let emUso, let apps):
    let lista = apps.map { "{\"id\":\(json($0.id)),\"nome\":\(json($0.nome))}" }.joined(separator: ",")
    corpo = "\"tipo\":\"microfone\",\"emUso\":\(emUso)" + (apps.isEmpty ? "" : ",\"apps\":[\(lista)]")
  case .ignorar(let id):
    corpo = "\"tipo\":\"ignorar\",\"id\":\(json(id))"
  case .erro(let motivo, let recebida):
    corpo = "\"tipo\":\"erro\",\"motivo\":\"\(motivo.rawValue)\"" + (recebida.map { ",\"recebida\":\($0)" } ?? "")
  }
  return "{\"v\":\(versaoNotch),\(corpo)}\n"
}
