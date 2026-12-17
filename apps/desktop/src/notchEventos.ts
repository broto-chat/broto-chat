/**
 * O notch ao vivo (ADR 0039, #630). O processo principal do Electron assina o SSE do servidor
 * (`GET /api/w/:ws/eventos`) com a sessão que o app já tem e traduz o que chega em estado, pedidos,
 * execuções e reações para o ajudante. A janela não participa e o ajudante nunca vê sessão nem
 * endereço: recebe só o que mostrar.
 *
 * - Foto inicial ao ligar e de novo a cada reconexão (ou quando o servidor manda `recarregar`):
 *   o que se perdeu com a conexão fora volta de uma vez, sem reações velhas.
 * - Reconecta sozinho, esperando 1 s, 2 s, 4 s, 8 s, 15 s e depois 30 s. Sem dado por 70 s
 *   (o servidor manda um ping a cada 25 s) a conexão é tida como morta e refeita. Quando o Mac
 *   acorda (`acordou`), refaz na hora: depois de dormir a conexão costuma estar meio aberta.
 * - O que muda é juntado: no máximo uma atualização de cada tipo a cada 250 ms, e nada é
 *   reenviado se não mudou.
 * - Execuções: só o passo atual dos 3 agentes que mexeram mais recentemente.
 * - Reação só para o que acontece depois da foto: pedido novo, entrega e falha.
 * - Só o braço direito fala no notch: a reação vira um aviso dele, no máximo um a cada
 *   `AVISO_MIN_MS`. O que chega no meio espera e entra no próximo, o mais importante na frente.
 * - O "pede você" é o mesmo do Início: as aprovações e, da caixa, as perguntas e o resto.
 * - A conversa com o braço direito: o texto vai à "Conversa rápida" e a primeira
 *   resposta dele volta ao notch. O texto nunca vai a registro nenhum. Se a execução falha ou
 *   para, o notch sabe na hora (com o motivo, quando o agente o posta), sem esperar o prazo.
 * - O notch mostra um workspace por vez: o que está aberto no app (`mudaWorkspace`) ou, sem
 *   janela, o primeiro que tem braço direito. Time, pedidos, execuções, avisos e a conversa são
 *   só dele; as conexões continuam abertas em todos, para a troca ser na hora.
 */

import {
  type AgenteNotch,
  type Aprovacao,
  CORES_AGENTE_NOTCH,
  type EntradaNotch,
  type EventoAgenda,
  type Execucao,
  type ExecucaoNotch,
  type Id,
  LIMITES_NOTCH,
  type Mensagem,
  type PedidoNotch,
  pareceSegredo,
  type ReacaoNotch,
} from '@broto/tipos'
import { corDoNotch, type FotoDoNotch, linha, pedidoDoNotch, type ServidorDoNotch } from './notchServidor'

export const JUNCAO_MS = 250
export const ESPERAS_MS = [1000, 2000, 4000, 8000, 15_000, 30_000] as const
/** o servidor manda um ping a cada 25 s: sem nada por tanto tempo, a conexão morreu */
export const SEM_DADO_MS = 70_000
/** a conexão que ficou de pé tanto tempo não conta como queda seguida */
export const ESTAVEL_MS = 30_000
export const EXECUCOES_MAX = 3
/** o braço direito fala no máximo uma vez a cada tanto: 50 agentes não viram 50 avisos */
export const AVISO_MIN_MS = 45_000
/** a caixa de um workspace é relida depois de uma rajada de mensagens, não a cada uma */
export const CAIXA_MS = 1500
/** sem resposta do braço direito neste tempo, o notch diz que não deu e oferece o app */
export const FALA_MS = 180_000
/** a execução falhou: espera um pouco a mensagem com o motivo antes de dizer só que não deu */
export const MOTIVO_MS = 3000
/** a ordem do que o aviso conta primeiro */
const PESO_AVISO: Record<ReacaoNotch, number> = { pedido: 0, falha: 1, entrega: 2 }

const ATIVAS = new Set(['na_fila', 'rodando', 'esperando'])

/** O fluxo de uma conexão SSE, para os testes trocarem por um falso. */
export type AbreFluxo = (
  url: string,
  init: { signal: AbortSignal; headers: Record<string, string> },
) => Promise<{ status: number; body: ReadableStream<Uint8Array> | null }>

export interface DepsAssinante {
  /** o servidor de agora (null: sem endereço ainda). Chamado a cada foto. */
  servidor: () => ServidorDoNotch | null
  fluxo: AbreFluxo
  envia: (m: EntradaNotch) => void
  registra: (texto: string) => void
  /** uma reunião da agenda da pessoa vai começar (aviso do servidor) */
  aoReuniaoComecando?: (evento: EventoAgenda) => void
  agora?: () => number
  espera?: (ms: number, fn: () => void) => () => void
}

/** Junta pedaços do SSE em eventos `{ evento, dado }`. */
export class LeitorSse {
  private resto = ''
  private evento = 'message'
  private dado: string[] = []

  constructor(private readonly aoEvento: (evento: string, dado: string) => void) {}

  empurra(pedaco: string) {
    this.resto += pedaco
    for (;;) {
      const fim = this.resto.indexOf('\n')
      if (fim === -1) return
      const l = this.resto.slice(0, fim).replace(/\r$/, '')
      this.resto = this.resto.slice(fim + 1)
      if (l === '') {
        if (this.dado.length) this.aoEvento(this.evento, this.dado.join('\n'))
        this.evento = 'message'
        this.dado = []
      } else if (l.startsWith('event:')) this.evento = l.slice(6).trim()
      else if (l.startsWith('data:')) this.dado.push(l.slice(5).replace(/^ /, ''))
      // comentário (":") e campos desconhecidos são ignorados
    }
  }
}

type Marca = 'estado' | 'pedidos' | 'execucoes' | 'braco'

interface Novidade {
  reacao: ReacaoNotch
  texto: string
}

export class AssinanteNotch {
  private ativo = false
  private geracao = 0
  private aborta: AbortController | null = null
  private solta: (() => void) | null = null
  private cancelaEspera: (() => void) | null = null
  private cancelaJuncao: (() => void) | null = null
  private cancelaMorto: (() => void) | null = null

  private servidor: ServidorDoNotch | null = null
  private agentes = new Map<Id, { nome: string; pausado: boolean; cor?: string; ws: Id }>()
  /** pedidos pendentes, na ordem em que chegaram, com o workspace de cada um */
  private pedidos = new Map<Id, { ws: Id; p: PedidoNotch }>()
  private execucoes = new Map<Id, Execucao>()
  /** perguntas e o resto da caixa, por workspace */
  private daCaixa = new Map<Id, PedidoNotch[]>()
  private releCaixa = new Map<Id, () => void>()
  private workspaces: Id[] = []
  /** o braço direito de cada workspace */
  private bracos = new Map<Id, Id>()
  /** o workspace aberto no app (null: nenhuma janela mostra um) */
  private escolhido: Id | null = null
  /** a "Conversa rápida" com o braço direito, quando a pessoa já falou por aqui */
  private conversaRapida: Id | null = null
  /** a fala que espera a primeira resposta do braço direito */
  private falaPendente: { n: number; conversaId: Id; cancela: () => void } | null = null
  /** a falha que espera o motivo chegar */
  private cancelaMotivo: (() => void) | null = null

  private sujo = new Set<Marca>()
  private novidades: Novidade[] = []
  private ultimoAviso = Number.NEGATIVE_INFINITY
  private cancelaAviso: (() => void) | null = null
  private ultimoEnvio = new Map<Marca, string>()
  /** o braço direito que o notch mostra (workspace e agente): outro, e a conversa é esquecida */
  private bracoMostrado: string | null = null
  private ultimaJuncao = Number.NEGATIVE_INFINITY

  private readonly agora: () => number
  private readonly espera: (ms: number, fn: () => void) => () => void

  constructor(private readonly deps: DepsAssinante) {
    this.agora = deps.agora ?? Date.now
    this.espera =
      deps.espera ??
      ((ms, fn) => {
        const t = setTimeout(fn, ms)
        return () => clearTimeout(t)
      })
  }

  get ligado() {
    return this.ativo
  }

  /** O servidor da foto de agora: o que sabe de que workspace é cada pedido mostrado. */
  get servidorAtual(): ServidorDoNotch | null {
    return this.ativo ? this.servidor : null
  }

  liga() {
    if (this.ativo) return
    this.ativo = true
    this.recomeca()
  }

  /** Desliga de vez: fecha a conexão e esquece tudo (nada fica guardado fora do ajudante). */
  desliga() {
    this.ativo = false
    this.geracao++
    this.para()
    this.cancelaJuncao?.()
    this.cancelaJuncao = null
    this.servidor = null
    this.agentes.clear()
    this.pedidos.clear()
    this.execucoes.clear()
    this.daCaixa.clear()
    for (const c of this.releCaixa.values()) c()
    this.releCaixa.clear()
    this.workspaces = []
    this.bracos.clear()
    this.conversaRapida = null
    this.encerraFala()
    this.sujo.clear()
    this.novidades = []
    this.cancelaAviso?.()
    this.cancelaAviso = null
    this.ultimoEnvio.clear()
    this.bracoMostrado = null
  }

  /** O workspace que o app mostra agora; o notch passa a mostrar só ele. */
  mudaWorkspace(id: Id | null) {
    if (id === this.escolhido) return
    const antes = this.ws
    this.escolhido = id
    if (this.ws === antes) return
    // o que era do outro workspace não vale aqui: nem a conversa, nem os avisos guardados
    this.conversaRapida = null
    this.encerraFala('erro')
    this.novidades = []
    for (const m of ['estado', 'pedidos', 'execucoes', 'braco'] as const) this.sujo.add(m)
    if (this.ativo) this.agenda()
  }

  /** O workspace que o notch mostra: o aberto no app, senão o primeiro com braço direito. */
  get ws(): Id | null {
    if (this.escolhido && this.workspaces.includes(this.escolhido)) return this.escolhido
    return this.workspaces.find((w) => this.bracos.has(w)) ?? this.workspaces[0] ?? null
  }

  private get braco(): { workspaceId: Id; agenteId: Id } | null {
    const ws = this.ws
    const agenteId = ws ? this.bracos.get(ws) : undefined
    return ws && agenteId ? { workspaceId: ws, agenteId } : null
  }

  /** Para de esperar a resposta; com `estado`, diz ao notch como acabou. */
  private encerraFala(estado?: 'erro', texto?: string) {
    const f = this.falaPendente
    this.cancelaMotivo?.()
    this.cancelaMotivo = null
    if (!f) return
    f.cancela()
    this.falaPendente = null
    if (texto) this.deps.envia({ v: 1, tipo: 'fala', n: f.n, estado: 'respondeu', texto })
    else if (estado) this.deps.envia({ v: 1, tipo: 'fala', n: f.n, estado })
  }

  /**
   * O que a pessoa escreveu no notch para o braço direito. Texto que parece segredo
   * não sai daqui. Uma fala por vez; o texto não fica guardado nem vai a registro.
   */
  async falar(n: number, texto: string) {
    const responde = (estado: 'enviando' | 'recusada' | 'erro') =>
      this.deps.envia({ v: 1, tipo: 'fala', n, estado })
    if (pareceSegredo(texto)) return responde('recusada')
    const braco = this.braco
    const servidor = this.servidor
    if (!this.ativo || !braco || !servidor || this.falaPendente) return responde('erro')
    responde('enviando')
    const g = this.geracao
    const conversa = await servidor.fala(braco.workspaceId, texto)
    if (!this.vale(g)) return
    if (!conversa) return responde('erro')
    this.conversaRapida = conversa
    const cancela = this.espera(FALA_MS, () => {
      if (this.falaPendente?.n !== n) return
      this.falaPendente = null
      this.cancelaMotivo?.()
      this.cancelaMotivo = null
      responde('erro')
    })
    this.falaPendente = { n, conversaId: conversa, cancela }
  }

  /** Relê a caixa de todos os workspaces (depois de responder uma pergunta pelo notch). */
  async recarrega() {
    const servidor = this.servidor
    if (!servidor || !this.ativo) return
    for (const ws of [...this.daCaixa.keys()]) await this.leCaixa(servidor, ws)
  }

  /** O Mac acordou (ou a rede voltou): a conexão antiga não vale, refaz na hora. */
  acordou() {
    if (!this.ativo) return
    this.recomeca()
  }

  // ---- conexão

  private vale(g: number) {
    return this.ativo && g === this.geracao
  }

  private para() {
    this.aborta?.abort()
    this.aborta = null
    this.cancelaEspera?.()
    this.cancelaEspera = null
    this.cancelaMorto?.()
    this.cancelaMorto = null
    const s = this.solta
    this.solta = null
    s?.()
  }

  private recomeca() {
    this.geracao++
    this.para()
    void this.ciclo(this.geracao)
  }

  private async ciclo(g: number) {
    let falhas = 0
    while (this.vale(g)) {
      let estavel = false
      try {
        const servidor = this.deps.servidor()
        if (!servidor) throw new Error('sem endereço do servidor')
        const foto = await servidor.foto()
        if (!this.vale(g)) return
        this.servidor = servidor
        this.aplicaFoto(foto)
        const desde = this.agora()
        const motivo = await this.escuta(g, servidor, foto.workspaces)
        estavel = this.agora() - desde >= ESTAVEL_MS
        if (motivo === 'recarregar') this.deps.registra('Notch: o servidor pediu para recarregar')
      } catch (erro) {
        if (!this.vale(g)) return
        this.deps.registra(`Notch: sem o servidor (${(erro as Error).message})`)
      }
      if (!this.vale(g)) return
      falhas = estavel ? 0 : falhas + 1
      await this.dorme(g, ESPERAS_MS[Math.min(Math.max(falhas - 1, 0), ESPERAS_MS.length - 1)] ?? 30_000)
    }
  }

  private dorme(g: number, ms: number): Promise<void> {
    return new Promise((ok) => {
      if (!this.vale(g)) return ok()
      this.solta = ok
      this.cancelaEspera = this.espera(ms, () => {
        this.cancelaEspera = null
        this.solta = null
        ok()
      })
    })
  }

  /** Abre o SSE de cada workspace; volta quando qualquer um cair ou pedir recarregar. */
  private escuta(g: number, servidor: ServidorDoNotch, workspaces: Id[]): Promise<'caiu' | 'recarregar'> {
    const ac = new AbortController()
    this.aborta = ac
    return new Promise((ok) => {
      let fim = false
      const acaba = (motivo: 'caiu' | 'recarregar') => {
        if (fim) return
        fim = true
        this.cancelaMorto?.()
        this.cancelaMorto = null
        ac.abort()
        ok(motivo)
      }
      // sem nada do servidor (nem ping) por 70 s: a conexão morreu sem avisar
      const vigia = () => {
        this.cancelaMorto?.()
        this.cancelaMorto = this.espera(SEM_DADO_MS, () => {
          this.deps.registra('Notch: o servidor ficou calado; refazendo a conexão')
          acaba('caiu')
        })
      }
      vigia()
      // sem workspace (ainda sem login) não há o que ouvir: volta a olhar daqui a pouco
      if (!workspaces.length) return acaba('caiu')
      for (const ws of workspaces) {
        void this.fluxo(g, servidor, ws, ac.signal, vigia, acaba)
      }
    })
  }

  private async fluxo(
    g: number,
    servidor: ServidorDoNotch,
    ws: Id,
    signal: AbortSignal,
    vigia: () => void,
    acaba: (m: 'caiu' | 'recarregar') => void,
  ) {
    try {
      const r = await this.deps.fluxo(servidor.urlApi(`/w/${encodeURIComponent(ws)}/eventos`), {
        signal,
        headers: { accept: 'text/event-stream' },
      })
      if (r.status !== 200 || !r.body) throw new Error(`eventos ${r.status}`)
      vigia()
      const leitor = new LeitorSse((evento, dado) => {
        if (!this.vale(g)) return
        if (evento === 'recarregar') return acaba('recarregar')
        if (evento === 'aviso') this.aviso(ws, dado)
      })
      const dec = new TextDecoder()
      const reader = r.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        vigia()
        leitor.empurra(dec.decode(value, { stream: true }))
      }
      if (this.vale(g)) acaba('caiu')
    } catch (erro) {
      if (signal.aborted || !this.vale(g)) return
      this.deps.registra(`Notch: a conexão caiu (${(erro as Error).message})`)
      acaba('caiu')
    }
  }

  // ---- o que chega

  private aplicaFoto(f: FotoDoNotch) {
    this.agentes = new Map(
      f.agentes.map((a) => [
        a.id,
        { nome: a.nome, pausado: Boolean(a.pausado), cor: a.cor, ws: a.workspaceId },
      ]),
    )
    const deQual = (id: Id) => this.servidor?.workspaceDe(id) ?? f.workspaces[0] ?? ''
    this.pedidos = new Map(f.pedidos.map((p) => [p.id, { ws: deQual(p.id), p }]))
    this.execucoes = new Map(f.execucoes.filter((e) => ATIVAS.has(e.estado)).map((e) => [e.id, e]))
    this.daCaixa = new Map(f.daCaixa)
    this.workspaces = [...f.workspaces]
    this.bracos = new Map(f.bracos)
    this.novidades = []
    for (const m of ['estado', 'pedidos', 'execucoes', 'braco'] as const) this.sujo.add(m)
    this.agenda()
  }

  /** Relê a caixa de um workspace logo depois de uma rajada de mensagens. */
  private agendaCaixa(ws: Id) {
    if (this.releCaixa.has(ws)) return
    const servidor = this.servidor
    if (!servidor) return
    this.releCaixa.set(
      ws,
      this.espera(CAIXA_MS, () => {
        this.releCaixa.delete(ws)
        void this.leCaixa(servidor, ws)
      }),
    )
  }

  private async leCaixa(servidor: ServidorDoNotch, ws: Id) {
    const g = this.geracao
    const nomes = new Map([...this.agentes].map(([id, a]) => [id, { nome: a.nome, cor: a.cor }]))
    const lista = await servidor.daCaixa(ws, nomes)
    if (!this.vale(g) || !lista) return
    const antes = new Set((this.daCaixa.get(ws) ?? []).map((p) => p.id))
    this.daCaixa.set(ws, lista)
    // pergunta nova: o braço direito avisa
    for (const p of lista) if (!antes.has(p.id)) this.conta('pedido', `${p.agente} pergunta: ${p.texto}`)
    this.sujo.add('pedidos').add('estado')
    this.agenda()
  }

  /** Uma mensagem nova: a resposta que a fala espera, um recado do braço direito, ou só a caixa. */
  private mensagem(ws: Id, conversaId: Id | undefined, m: Mensagem | undefined, nova: boolean) {
    this.agendaCaixa(ws)
    if (!nova || !m || !conversaId || (m.autorTipo !== 'agente' && m.autorTipo !== 'sistema')) return
    // a execução que falhou posta só o erro (limite de uso, conta sem crédito...): vira a resposta
    const erro = (m.partes ?? []).find((p) => p.tipo === 'erro') as { texto?: string } | undefined
    const texto = linha(
      m.texto || (erro?.texto ? `Não consegui responder: ${erro.texto}` : ''),
      LIMITES_NOTCH.fala,
    )
    if (!texto) return
    const f = this.falaPendente
    if (f && f.conversaId === conversaId) {
      this.encerraFala(undefined, texto)
      return
    }
    if (m.autorTipo !== 'agente') return
    // o braço direito escreveu na conversa rápida sem ninguém esperar: vira aviso
    if (conversaId === this.conversaRapida && m.autorId === this.braco?.agenteId) this.conta('entrega', texto)
  }

  private aviso(ws: Id, dado: string) {
    let a: { tipo?: string } & Record<string, unknown>
    try {
      a = JSON.parse(dado)
    } catch {
      return
    }
    switch (a.tipo) {
      case 'agente': {
        const ag = a.agente as { id?: Id; nome?: string; pausado?: boolean; cor?: string } | undefined
        if (!ag?.id || !ag.nome) return
        this.agentes.set(ag.id, { nome: ag.nome, pausado: Boolean(ag.pausado), cor: ag.cor, ws })
        this.sujo.add('estado')
        break
      }
      case 'execucao': {
        const e = a.execucao as Execucao | undefined
        if (!e?.id) return
        this.execucao(e)
        break
      }
      case 'aprovacao': {
        const ap = a.aprovacao as Aprovacao | undefined
        if (!ap?.id) return
        this.aprovacao(ws, ap)
        break
      }
      case 'mensagem':
      case 'mensagem-alterada':
        this.mensagem(
          ws,
          a.conversaId as Id | undefined,
          a.mensagem as Mensagem | undefined,
          a.tipo === 'mensagem',
        )
        break
      case 'proposta':
        this.agendaCaixa(ws)
        return
      // uma reunião da agenda vai começar: o notch convida para gravar
      case 'reuniao-comecando':
        if (a.evento) this.deps.aoReuniaoComecando?.(a.evento as EventoAgenda)
        return
      default:
        return
    }
    this.agenda()
  }

  private nome(agenteId: Id) {
    return this.agentes.get(agenteId)?.nome ?? 'Agente'
  }

  private execucao(e: Execucao) {
    const antes = this.execucoes.get(e.id)
    if (ATIVAS.has(e.estado)) this.execucoes.set(e.id, e)
    else this.execucoes.delete(e.id)
    this.sujo.add('estado')
    this.sujo.add('execucoes')
    // a fala com o braço direito: a execução dela falhou ou parou, então não vem resposta
    const f = this.falaPendente
    if (f && e.conversaId === f.conversaId && (e.estado === 'falhou' || e.estado === 'parada')) {
      if (e.estado === 'parada') this.encerraFala('erro')
      else
        this.cancelaMotivo ??= this.espera(MOTIVO_MS, () => {
          this.cancelaMotivo = null
          this.encerraFala('erro')
        })
    }
    // só reage ao que terminou diante de nós, e só no workspace que o notch mostra
    if (!antes || e.workspaceId !== this.ws) return
    if (e.estado === 'pronta') this.reage(e.agenteId, 'entrega', e.titulo || 'Terminei')
    else if (e.estado === 'falhou') this.reage(e.agenteId, 'falha', e.titulo || 'Não deu certo')
  }

  private aprovacao(ws: Id, ap: Aprovacao) {
    const havia = this.pedidos.has(ap.id)
    const p =
      ap.estado === 'pendente'
        ? pedidoDoNotch(ap, this.nome(ap.agenteId), this.agentes.get(ap.agenteId)?.cor)
        : null
    if (!p) {
      if (this.pedidos.delete(ap.id)) this.sujo.add('pedidos').add('estado')
      return
    }
    this.pedidos.set(ap.id, { ws, p })
    this.servidor?.lembra(ap.id, ws)
    this.sujo.add('pedidos').add('estado')
    if (!havia && ws === this.ws) this.reage(ap.agenteId, 'pedido', p.texto)
  }

  /** Uma novidade de um agente: o braço direito conta, com o nome de quem fez. */
  private reage(agenteId: Id, reacao: ReacaoNotch, texto: string) {
    const nome = this.nome(agenteId)
    const t = linha(texto, LIMITES_NOTCH.texto)
    if (!t) return
    const frase =
      reacao === 'pedido'
        ? `${nome} pede você: ${t}`
        : reacao === 'falha'
          ? `${nome} travou: ${t}`
          : `${nome} terminou: ${t}`
    this.conta(reacao, frase)
  }

  private conta(reacao: ReacaoNotch, texto: string) {
    this.novidades.push({ reacao, texto })
    if (this.novidades.length > 50) this.novidades.shift()
  }

  /**
   * O aviso do braço direito: no máximo um a cada `AVISO_MIN_MS`. Conta o mais importante (pede
   * você, depois falha, depois entrega; entre iguais, o mais novo) e quantas novidades a mais.
   */
  private avisa() {
    if (!this.novidades.length) return
    const falta = AVISO_MIN_MS - (this.agora() - this.ultimoAviso)
    if (falta > 0) {
      this.cancelaAviso ??= this.espera(falta, () => {
        this.cancelaAviso = null
        this.agenda()
      })
      return
    }
    const lista = this.novidades
    this.novidades = []
    let escolhida = lista[0] as Novidade
    for (const n of lista) if (PESO_AVISO[n.reacao] <= PESO_AVISO[escolhida.reacao]) escolhida = n
    const mais = lista.length - 1
    const texto = mais
      ? `${escolhida.texto} (+${mais} ${mais === 1 ? 'novidade' : 'novidades'})`
      : escolhida.texto
    this.ultimoAviso = this.agora()
    this.deps.envia({
      v: 1,
      tipo: 'reacao',
      agente: linha(this.nomeDoBraco(), LIMITES_NOTCH.nome),
      reacao: escolhida.reacao,
      texto: linha(texto, LIMITES_NOTCH.texto),
    })
  }

  private nomeDoBraco() {
    return this.braco ? this.nome(this.braco.agenteId) : 'Seiva'
  }

  private montaBraco(): EntradaNotch | null {
    const b = this.braco
    const a = b ? this.agentes.get(b.agenteId) : undefined
    const nome = a ? linha(a.nome, LIMITES_NOTCH.nome) : ''
    if (!b || !nome) return null
    const trabalhando = new Set<Id>()
    for (const e of this.execucoesDaqui()) if (e.estado !== 'esperando') trabalhando.add(e.agenteId)
    const cor = corDoNotch(a?.cor)
    return {
      v: 1,
      tipo: 'braco',
      nome,
      ...(cor ? { cor } : {}),
      trabalhando: Math.min(trabalhando.size, 9999),
    }
  }

  /** O "pede você" inteiro: as aprovações e, da caixa, as perguntas e o resto. */
  private todosPedidos(): PedidoNotch[] {
    const ws = this.ws
    const lista = [...this.pedidos.values()].filter((x) => x.ws === ws).map((x) => x.p)
    lista.push(...((ws && this.daCaixa.get(ws)) || []))
    return lista
  }

  /** As execuções em andamento do workspace que o notch mostra. */
  private execucoesDaqui(): Execucao[] {
    const ws = this.ws
    return [...this.execucoes.values()].filter((e) => e.workspaceId === ws)
  }

  // ---- o que sai

  private agenda() {
    if (this.cancelaJuncao) return
    const falta = JUNCAO_MS - (this.agora() - this.ultimaJuncao)
    if (falta <= 0) return this.junta()
    this.cancelaJuncao = this.espera(falta, () => {
      this.cancelaJuncao = null
      this.junta()
    })
  }

  private junta() {
    this.ultimaJuncao = this.agora()
    const sujo = this.sujo
    this.sujo = new Set()
    if (sujo.has('braco') || sujo.has('estado')) {
      const b = this.montaBraco()
      // outro braço direito, mesmo com o mesmo nome: a conversa na tela era com o de antes
      const quem = this.braco ? `${this.braco.workspaceId}|${this.braco.agenteId}` : null
      if (b && quem !== this.bracoMostrado) {
        if (this.bracoMostrado) this.deps.envia({ v: 1, tipo: 'esquecer' })
        this.bracoMostrado = quem
      }
      if (b) this.manda('braco', b)
    }
    if (sujo.has('estado')) this.manda('estado', this.montaEstado())
    if (sujo.has('pedidos'))
      this.manda('pedidos', {
        v: 1,
        tipo: 'pedidos',
        lista: this.todosPedidos().slice(0, LIMITES_NOTCH.pedidos),
      })
    if (sujo.has('execucoes')) this.manda('execucoes', this.montaExecucoes())
    this.avisa()
  }

  private manda(marca: Marca, m: EntradaNotch) {
    const s = JSON.stringify(m)
    if (this.ultimoEnvio.get(marca) === s) return
    this.ultimoEnvio.set(marca, s)
    this.deps.envia(m)
  }

  private montaEstado(): EntradaNotch {
    const daqui = this.execucoesDaqui()
    const comPedido = new Set<Id>()
    for (const e of daqui) if (e.estado === 'esperando') comPedido.add(e.agenteId)
    const trabalhando = new Set<Id>()
    for (const e of daqui) if (e.estado !== 'esperando') trabalhando.add(e.agenteId)
    const ws = this.ws
    const peso = { trabalhando: 0, esperando: 1, dormindo: 2 } as const
    const time: AgenteNotch[] = []
    for (const [id, a] of this.agentes) {
      if (a.pausado || a.ws !== ws) continue
      const nome = linha(a.nome, LIMITES_NOTCH.nome)
      if (!nome) continue
      const estado = trabalhando.has(id) ? 'trabalhando' : comPedido.has(id) ? 'esperando' : 'dormindo'
      const cor = a.cor && (CORES_AGENTE_NOTCH as readonly string[]).includes(a.cor) ? a.cor : undefined
      time.push(cor ? { id, nome, estado, cor } : { id, nome, estado })
    }
    time.sort((x, y) => peso[x.estado] - peso[y.estado] || x.nome.localeCompare(y.nome, 'pt-BR'))
    return {
      v: 1,
      tipo: 'estado',
      time: time.slice(0, LIMITES_NOTCH.time),
      pedeVoce: Math.min(this.todosPedidos().length, 9999),
    }
  }

  private montaExecucoes(): EntradaNotch {
    const porAgente = new Map<Id, Execucao>()
    for (const e of this.execucoesDaqui()) {
      if (e.estado !== 'rodando') continue
      const atual = porAgente.get(e.agenteId)
      if (!atual || e.atualizadoEm > atual.atualizadoEm) porAgente.set(e.agenteId, e)
    }
    const lista: ExecucaoNotch[] = [...porAgente.values()]
      .sort((a, b) => b.atualizadoEm - a.atualizadoEm)
      .slice(0, EXECUCOES_MAX)
      .map((e) => ({
        id: e.id,
        agente: linha(this.nome(e.agenteId), LIMITES_NOTCH.nome) || 'Agente',
        passo: passoAtual(e),
      }))
    return { v: 1, tipo: 'execucoes', lista }
  }
}

/** O passo de agora, numa linha: o que está rodando, senão o último, senão o título. */
export function passoAtual(e: Pick<Execucao, 'passos' | 'titulo'>): string {
  const passos = e.passos ?? []
  const p = [...passos].reverse().find((x) => x.estado === 'rodando') ?? passos[passos.length - 1]
  return (
    linha(p?.texto ?? '', LIMITES_NOTCH.passo) || linha(e.titulo ?? '', LIMITES_NOTCH.passo) || 'Trabalhando'
  )
}
