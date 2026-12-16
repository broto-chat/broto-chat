/**
 * O notch e o servidor (ADR 0039, passo 4, #504). Quem fala com o servidor é o Electron, com a
 * sessão da pessoa; o ajudante só recebe o que mostrar.
 *
 * - Do pedido, o notch recebe o id, a versão, o nome do agente, o título do cartão e o risco.
 *   Nunca os argumentos: é ali que podem estar um caminho, um comando ou um valor.
 * - Risco alto no notch (só "abrir o app"): o que o servidor chamou de alto, ação que não volta,
 *   tudo do cofre e comando no terminal. Pedido sem versão também só abre o app.
 * - Permitir e recusar vão ao servidor como qualquer aprovação, com `onde: 'notch'` e a versão
 *   que a pessoa viu. 409 vira `mudou`; qualquer outra falha, `erro`.
 */

import type { Agente, Aprovacao, Conversa, Execucao, Id, ItemCaixa } from '@broto/tipos'
import { CORES_AGENTE_NOTCH, LIMITES_NOTCH, type PedidoNotch, type ResultadoDecisaoNotch } from '@broto/tipos'

/** Ferramentas que nunca se aprovam no notch, seja qual for o risco que o pedido trouxe. */
const SO_NO_APP = /^(cofre_|rodar_comando$)/

const VERSAO = /^[A-Za-z0-9_-]{1,64}$/

/** A versão que a ponte leva quando o pedido não tem uma: só abre o app, nunca decide. */
export const VERSAO_AUSENTE = 'sem-versao'
const ID = /^[A-Za-z0-9_.:-]{1,128}$/

/** Texto de uma linha, sem caractere de controle, cortado no limite do notch. */
export function linha(texto: string, max: number): string {
  let s = ''
  for (const c of texto) s += c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f ? ' ' : c
  s = s.replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

/** A cor do Broto, se o notch a conhece. */
export function corDoNotch(cor: string | undefined | null): string | undefined {
  return cor && (CORES_AGENTE_NOTCH as readonly string[]).includes(cor) ? cor : undefined
}

/** Só o app decide este pedido: o notch mostra "abrir o app" no lugar de Permitir. */
export function soNoApp(ap: Pick<Aprovacao, 'risco' | 'irreversivel' | 'ferramenta' | 'versao'>): boolean {
  return (
    ap.risco === 'alto' ||
    Boolean(ap.irreversivel) ||
    SO_NO_APP.test(ap.ferramenta) ||
    !VERSAO.test(ap.versao ?? '')
  )
}

/**
 * O cartão do notch para um pedido pendente, ou null quando não cabe nele (id fora do formato da
 * ponte). Pedido sem versão segue no notch, mas só abre o app.
 */
export function pedidoDoNotch(ap: Aprovacao, nomeDoAgente: string, cor?: string): PedidoNotch | null {
  if (ap.estado !== 'pendente' || !ID.test(ap.id)) return null
  const texto = linha(ap.titulo, LIMITES_NOTCH.texto)
  const agente = linha(nomeDoAgente, LIMITES_NOTCH.nome)
  if (!texto || !agente) return null
  const alto = soNoApp(ap)
  return {
    id: ap.id,
    // sem versão não há decisão no notch (só abrir); a ponte ainda pede uma no formato
    versao: VERSAO.test(ap.versao ?? '') ? (ap.versao as string) : VERSAO_AUSENTE,
    agente,
    texto,
    risco: alto ? 'alto' : ap.risco,
    tipo: 'aprovacao',
    ...(corDoNotch(cor) ? { cor: corDoNotch(cor) } : {}),
  }
}

/**
 * O resto do que pede a pessoa, da mesma caixa do Início: a pergunta com opções vira
 * `pergunta` (responde-se no notch); revisão, proposta, enquete e o resto viram `abrir`. A aprovação
 * não entra aqui: vem da lista de aprovações, com a versão e o risco.
 */
export function pedidosDaCaixa(
  itens: ItemCaixa[],
  agentes: Map<Id, { nome: string; cor?: string }>,
): PedidoNotch[] {
  const lista: PedidoNotch[] = []
  for (const i of itens) {
    if (!i.pendente || i.tipo === 'aprovacao' || i.alvo.tela === 'aprovar') continue
    const ag = i.agenteId ? agentes.get(i.agenteId) : undefined
    const agente = linha(ag?.nome ?? i.autor, LIMITES_NOTCH.nome)
    const texto = linha(i.titulo || i.texto, LIMITES_NOTCH.texto)
    if (!agente || !texto) continue
    const cor = corDoNotch(ag?.cor)
    const base = { versao: VERSAO_AUSENTE, agente, texto, risco: 'baixo' as const, ...(cor ? { cor } : {}) }
    const opcoes =
      i.acao?.tipo === 'escolhas'
        ? i.acao.opcoes.map((o) => linha(o, LIMITES_NOTCH.opcao)).filter(Boolean)
        : []
    if (
      i.acao?.tipo === 'escolhas' &&
      ID.test(i.acao.mensagemId) &&
      opcoes.length > 0 &&
      opcoes.length <= LIMITES_NOTCH.opcoes
    )
      lista.push({ ...base, id: i.acao.mensagemId, tipo: 'pergunta', opcoes })
    else {
      // a chave da caixa tem ":"; o id da ponte aceita, desde que caiba no formato
      const id = i.chave.slice(0, 128)
      if (ID.test(id)) lista.push({ ...base, id, tipo: 'abrir' })
    }
  }
  return lista
}

/** O pedido de rede, para os testes trocarem por um falso. */
export type Busca = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  status: number
  json: () => Promise<unknown>
}>

interface ContaResposta {
  pessoa: unknown
  workspaces?: { id: Id }[]
}

/** O que o assinante precisa para montar o estado: a foto de todos os workspaces da pessoa. */
export interface FotoDoNotch {
  workspaces: Id[]
  agentes: (Pick<Agente, 'id' | 'nome' | 'pausado' | 'cor'> & { workspaceId: Id })[]
  /** todos os pedidos pendentes que a pessoa vê, sem o corte do notch */
  pedidos: PedidoNotch[]
  /** perguntas e o resto da caixa que pede a pessoa, por workspace */
  daCaixa: Map<Id, PedidoNotch[]>
  /** o braço direito de cada workspace que tem um: workspace → agente */
  bracos: Map<Id, Id>
  /** só as execuções em andamento (na fila, rodando, esperando) */
  execucoes: Execucao[]
}

/**
 * Fala com o servidor pela sessão do app. `origem` é o endereço do servidor que a janela usa;
 * `busca` já leva os cookies da sessão (no app, `session.defaultSession.fetch`).
 */
export class ServidorDoNotch {
  /** de que workspace é cada pedido mostrado: a decisão vai para o mesmo */
  private wsDoPedido = new Map<Id, Id>()

  constructor(
    private readonly origem: string,
    private readonly busca: Busca,
  ) {}

  /** Endereço de uma rota da API (para o assinante abrir o SSE). */
  urlApi(caminho: string) {
    return this.url(caminho)
  }

  /** Guarda de que workspace é um pedido que chegou pelo SSE: a decisão vai para o mesmo. */
  /** O workspace de um pedido mostrado (undefined: não se sabe). */
  workspaceDe(pedidoId: Id): Id | undefined {
    return this.wsDoPedido.get(pedidoId)
  }

  lembra(pedidoId: Id, workspaceId: Id) {
    this.wsDoPedido.set(pedidoId, workspaceId)
  }

  private url(caminho: string) {
    return `${this.origem.replace(/\/+$/, '')}/api${caminho}`
  }

  /** Os pedidos pendentes de todos os workspaces da pessoa, já no formato do notch. */
  async pendentes(): Promise<PedidoNotch[]> {
    const rc = await this.busca(this.url('/conta'))
    if (rc.status !== 200) throw new Error(`conta ${rc.status}`)
    const conta = (await rc.json()) as ContaResposta
    if (!conta.pessoa) return []
    const lista: PedidoNotch[] = []
    const ws = new Map<Id, Id>()
    for (const w of conta.workspaces ?? []) {
      const base = `/w/${encodeURIComponent(w.id)}`
      const [ra, rg] = await Promise.all([
        this.busca(this.url(`${base}/aprovacoes?estado=pendente`)),
        this.busca(this.url(`${base}/agentes`)),
      ])
      if (ra.status !== 200 || rg.status !== 200) throw new Error(`aprovações ${ra.status}/${rg.status}`)
      const aps = (await ra.json()) as Aprovacao[]
      const nomes = new Map(((await rg.json()) as { id: Id; nome: string }[]).map((a) => [a.id, a.nome]))
      for (const ap of aps) {
        const p = pedidoDoNotch(ap, nomes.get(ap.agenteId) ?? 'Agente')
        if (!p) continue
        lista.push(p)
        ws.set(p.id, w.id)
      }
    }
    this.wsDoPedido = ws
    // os mais antigos primeiro: o notch mostra a cabeça da fila
    return lista.slice(0, LIMITES_NOTCH.pedidos)
  }

  /**
   * A foto inicial (e a de depois de uma reconexão): workspaces, agentes, pedidos pendentes e
   * execuções em andamento. Qualquer resposta que não seja 200 derruba a foto inteira: o
   * assinante tenta de novo, em vez de mostrar um estado pela metade.
   */
  async foto(): Promise<FotoDoNotch> {
    const rc = await this.busca(this.url('/conta'))
    if (rc.status !== 200) throw new Error(`conta ${rc.status}`)
    const conta = (await rc.json()) as ContaResposta
    const foto: FotoDoNotch = {
      workspaces: [],
      agentes: [],
      pedidos: [],
      execucoes: [],
      daCaixa: new Map(),
      bracos: new Map(),
    }
    if (!conta.pessoa) return foto
    const ws = new Map<Id, Id>()
    for (const w of conta.workspaces ?? []) {
      const base = `/w/${encodeURIComponent(w.id)}`
      const [ra, rg, re, rw] = await Promise.all([
        this.busca(this.url(`${base}/aprovacoes?estado=pendente`)),
        this.busca(this.url(`${base}/agentes`)),
        this.busca(this.url(`${base}/execucoes?estados=na_fila,rodando,esperando`)),
        this.busca(this.url(base)),
      ])
      if (ra.status !== 200 || rg.status !== 200 || re.status !== 200)
        throw new Error(`foto ${ra.status}/${rg.status}/${re.status}`)
      const aps = (await ra.json()) as Aprovacao[]
      const agentes = (await rg.json()) as Agente[]
      const porId = new Map(agentes.map((a) => [a.id, a]))
      foto.workspaces.push(w.id)
      for (const a of agentes)
        foto.agentes.push({ id: a.id, nome: a.nome, pausado: a.pausado, cor: a.cor, workspaceId: w.id })
      for (const ap of aps) {
        const ag = porId.get(ap.agenteId)
        const p = pedidoDoNotch(ap, ag?.nome ?? 'Agente', ag?.cor)
        if (!p) continue
        foto.pedidos.push(p)
        ws.set(p.id, w.id)
      }
      foto.execucoes.push(...((await re.json()) as Execucao[]))
      // o braço direito e a caixa são extras: sem eles o notch segue com as aprovações
      if (rw.status === 200) {
        const principal = ((await rw.json()) as { workspace?: { ajustes?: { principalId?: Id | null } } })
          .workspace?.ajustes?.principalId
        const ag = principal ? porId.get(principal) : undefined
        if (ag && !ag.arquivado) foto.bracos.set(w.id, ag.id)
      }
      const extras = await this.daCaixa(w.id, porId)
      if (extras) foto.daCaixa.set(w.id, extras)
    }
    this.wsDoPedido = ws
    for (const [w, lista] of foto.daCaixa) for (const p of lista) this.wsDoPedido.set(p.id, w)
    return foto
  }

  /** As perguntas e o resto da caixa que pede a pessoa num workspace; null se não deu para ler. */
  async daCaixa(ws: Id, agentes: Map<Id, { nome: string; cor?: string }>): Promise<PedidoNotch[] | null> {
    let r: { status: number; json: () => Promise<unknown> }
    try {
      r = await this.busca(this.url(`/w/${encodeURIComponent(ws)}/caixa`))
    } catch {
      return null
    }
    if (r.status !== 200) return null
    const caixa = (await r.json()) as { itens?: ItemCaixa[] }
    const lista = pedidosDaCaixa(caixa.itens ?? [], agentes)
    for (const p of lista) this.wsDoPedido.set(p.id, ws)
    return lista
  }

  /** Responder uma pergunta pelo notch: a mesma rota do cartão de opções no app. */
  async responde(id: Id, opcao: number): Promise<ResultadoDecisaoNotch> {
    const ws = this.wsDoPedido.get(id)
    if (!ws) return 'mudou'
    let r: { status: number }
    try {
      r = await this.busca(
        this.url(`/w/${encodeURIComponent(ws)}/mensagens/${encodeURIComponent(id)}/escolha`),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ opcao }),
        },
      )
    } catch {
      return 'erro'
    }
    if (r.status >= 200 && r.status < 300) return 'feita'
    if (r.status === 409 || r.status === 404) return 'mudou'
    return 'erro'
  }

  /**
   * Manda o que a pessoa escreveu no notch para a "Conversa rápida" com o braço direito:
   * o servidor acha ou cria a conversa; a mensagem leva `onde: 'notch'`. Devolve a conversa, ou
   * null se não deu (sessão, permissão, rede). O texto não vai a nenhum registro.
   */
  async fala(ws: Id, texto: string): Promise<Id | null> {
    try {
      const base = `/w/${encodeURIComponent(ws)}`
      const rc = await this.busca(this.url(`${base}/conversa-rapida`), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
      if (rc.status !== 200 && rc.status !== 201) return null
      const conversa = (await rc.json()) as Pick<Conversa, 'id'>
      if (!conversa?.id) return null
      const rm = await this.busca(
        this.url(`${base}/conversas/${encodeURIComponent(conversa.id)}/mensagens`),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ texto, onde: 'notch' }),
        },
      )
      return rm.status >= 200 && rm.status < 300 ? conversa.id : null
    } catch {
      return null
    }
  }

  /** Permitir ou recusar pelo notch: a trilha registra `onde: 'notch'` e a versão vista. */
  async decide(id: Id, decisao: 'aprovada' | 'recusada', versao: string): Promise<ResultadoDecisaoNotch> {
    const ws = this.wsDoPedido.get(id)
    if (!ws) return 'mudou'
    // sem versão o servidor recusaria com 409 e o notch recarregaria o mesmo pedido em laço
    if (versao === VERSAO_AUSENTE || !VERSAO.test(versao)) return 'erro'
    let r: { status: number }
    try {
      r = await this.busca(this.url(`/w/${encodeURIComponent(ws)}/aprovacoes/${encodeURIComponent(id)}`), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decisao, versao, onde: 'notch', metodo: 'toque' }),
      })
    } catch {
      return 'erro'
    }
    if (r.status >= 200 && r.status < 300) return 'feita'
    if (r.status === 409) return 'mudou'
    return 'erro'
  }
}
