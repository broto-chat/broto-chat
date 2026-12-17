/**
 * O ajudante do notch fora do Mac: as mesmas regras do ajudante em Swift (`NotchPonte/Ajudante`),
 * dentro do app. Fala a mesma ponte (`@broto/tipos`, notch): recebe linhas de `EntradaNotch` e
 * devolve linhas de `SaidaNotch`. A janela (`notchJanela.ts`) só desenha a cena e repassa o que a
 * pessoa fez.
 *
 * - Sem notch no Windows: a ilha flutua no topo da tela, sem faixa reservada em cima. Fechada é uma
 *   pílula com o braço direito e o número do "pede você"; o aviso desce um pouco; aberta, o cartão.
 * - Aberto vence aviso, aviso vence fechado. O aviso dura 3 s; aviso novo adia o fim.
 * - Abrir pede o mouse parado sobre a ilha por 0,3 s (passar por cima não abre); um clique abre na
 *   hora. Mouse que sai recolhe 0,6 s depois; aberto recolhe sozinho em 15 s. Com texto escrito no
 *   campo, nada disso recolhe: só o fechar ou o Esc.
 * - Uma ilha por tela (todas, ou as que a pessoa escolheu): só a do mouse mostra o aberto.
 * - Decidir, responder e falar valem uma vez até o app responder.
 * - O texto digitado vive só aqui e na página, e some ao recolher ou encerrar.
 *
 * Sem Electron: o relógio e as saídas vêm de fora, para os testes.
 */

import {
  type AgenteNotch,
  type BracoNotch,
  type ConviteNotch,
  type EntradaNotch,
  type EstadoFalaNotch,
  type ExecucaoNotch,
  escreveNotch,
  LIMITES_NOTCH,
  leEntradaNotch,
  type PedidoNotch,
  type ReacaoNotch,
  type ResultadoDecisaoNotch,
  type ReuniaoNotch,
  type SaidaNotch,
  VERSAO_NOTCH,
} from '@broto/tipos'

export type VistaNotch = 'recolhido' | 'aviso' | 'aberto'
export type AbaNotch = 'pede' | 'conversa' | 'reuniao'

/** As medidas da ilha flutuante (a mesma página do Mac, sem a faixa do notch). */
export const MEDIDAS_FLUTUANTE = {
  /** a janela: do tamanho do maior aberto, com folga para a sombra */
  janela: { w: 700, h: 320 },
  topo: 10,
  recolhido: { w: 150, h: 32 },
  aviso: { w: 440, h: 58 },
  /** o aberto tem a mesma altura nas duas abas: o cartão e, embaixo, o campo de pedir */
  aberto: { w: 660, h: 290 },
} as const

export const DURACAO_AVISO_MS = 3000
export const FECHA_SOZINHO_MS = 15_000
export const ESPERA_DA_SAIDA_MS = 600
export const ESPERA_DA_ENTRADA_MS = 300
export const QUADROS_RECOLHIDO = 4

/** O que a página pode pedir, já conferido pela janela. */
export type PedidoDaPagina =
  | { tipo: 'permitir' | 'recusar'; id: string }
  | { tipo: 'abrir'; id: string | null }
  | { tipo: 'responder'; id: string; opcao: number }
  | { tipo: 'fechar' }
  | { tipo: 'aba'; aba: AbaNotch }
  | { tipo: 'foco'; sim: boolean }
  | { tipo: 'texto'; tem: boolean }
  | { tipo: 'abreNotch' }
  | { tipo: 'falar'; texto: string }
  | { tipo: 'mouse'; dentro: boolean }
  | { tipo: 'gravar'; id: string | null; entrar: boolean }
  | { tipo: 'terminar' }
  | { tipo: 'abrirReuniao' }
  | { tipo: 'dispensar'; id: string }
  | { tipo: 'ignorar'; id: string }

const ID = /^[A-Za-z0-9_.:-]{1,128}$/

/** Confere o que veio da página: só formas conhecidas, nada a mais. */
export function lePedidoDaPagina(x: unknown): PedidoDaPagina | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const id = typeof o.id === 'string' && ID.test(o.id) ? o.id : undefined
  switch (o.tipo) {
    case 'permitir':
    case 'recusar':
      return id ? { tipo: o.tipo, id } : null
    case 'abrir':
      return o.id === null || o.id === undefined
        ? { tipo: 'abrir', id: null }
        : id
          ? { tipo: 'abrir', id }
          : null
    case 'responder':
      return id &&
        Number.isInteger(o.opcao) &&
        (o.opcao as number) >= 0 &&
        (o.opcao as number) < LIMITES_NOTCH.opcoes
        ? { tipo: 'responder', id, opcao: o.opcao as number }
        : null
    case 'fechar':
      return { tipo: 'fechar' }
    case 'aba':
      return o.aba === 'pede' || o.aba === 'conversa' || o.aba === 'reuniao'
        ? { tipo: 'aba', aba: o.aba }
        : null
    case 'gravar':
      return { tipo: 'gravar', id: id ?? null, entrar: o.entrar === true }
    case 'terminar':
      return { tipo: 'terminar' }
    case 'abrirReuniao':
      return { tipo: 'abrirReuniao' }
    case 'dispensar':
      return id ? { tipo: 'dispensar', id } : null
    case 'ignorar':
      return id ? { tipo: 'ignorar', id } : null
    case 'foco':
      return typeof o.sim === 'boolean' ? { tipo: 'foco', sim: o.sim } : null
    case 'texto':
      return typeof o.tem === 'boolean' ? { tipo: 'texto', tem: o.tem } : null
    case 'abreNotch':
      return { tipo: 'abreNotch' }
    case 'mouse':
      return typeof o.dentro === 'boolean' ? { tipo: 'mouse', dentro: o.dentro } : null
    case 'falar':
      return typeof o.texto === 'string' ? { tipo: 'falar', texto: o.texto } : null
    default:
      return null
  }
}

export interface AreaNotch {
  x: number
  y: number
  w: number
  h: number
}

export interface DepsAjudante {
  /** uma linha para o app (já com `\n`) */
  saida: (linha: string) => void
  /** algo que a tela mostra mudou: cada janela pede a sua cena (`cenaDe`, `geoDe`, `tecladoDe`) */
  muda: () => void
  /** o app escolheu as telas (null: todas) */
  telas?: (ids: number[] | null) => void
  espera?: (ms: number, fn: () => void) => () => void
}

export class AjudanteNotch {
  time: AgenteNotch[] = []
  pedeVoce = 0
  pedidos: PedidoNotch[] = []
  execucoes: ExecucaoNotch[] = []
  braco: BracoNotch | null = null
  olhosSeguem = true
  nivelReacoes: 'todas' | 'poucas' | 'nenhuma' = 'todas'
  ultimaReacao: { agente: string; reacao: ReacaoNotch; texto: string } | null = null
  decidindo = new Set<string>()
  ultimoResultado: { id: string; resultado: ResultadoDecisaoNotch } | null = null
  aba: AbaNotch = 'pede'
  conversa: { eu: boolean; texto: string }[] = []
  falando: number | null = null
  ultimaFalha: EstadoFalaNotch | null = null
  digitando = false
  temTexto = false
  /** em quais telas a ilha aparece; null: em todas */
  telas: number[] | null = null
  /** a reunião que o app está gravando */
  reuniao: ReuniaoNotch | null = null
  /** o convite para gravar: segura o aviso até a pessoa decidir */
  convite: ConviteNotch | null = null
  /** a tela da ilha aberta */
  dono: string | null = null
  avisoAtivo = false
  aberto = false
  reduz = false
  encerrado = false

  private ultimoN = 0
  private avisoSeq = 0
  private fichaAberto = 0
  private readonly espera: (ms: number, fn: () => void) => () => void

  constructor(private readonly deps: DepsAjudante) {
    this.espera =
      deps.espera ??
      ((ms, fn) => {
        const t = setTimeout(fn, ms)
        return () => clearTimeout(t)
      })
  }

  /** A primeira linha: as versões que o ajudante fala. */
  inicio() {
    this.deps.saida(escreveNotch({ v: 1, tipo: 'pronto', versoes: [VERSAO_NOTCH] }))
    this.muda()
  }

  get vista(): VistaNotch {
    if (this.aberto) return 'aberto'
    return this.avisoAtivo || this.convite ? 'aviso' : 'recolhido'
  }

  /** Só com texto escrito no campo o mouse que sai não recolhe (o texto se perderia). */
  get prendeAberto() {
    return this.aberto && this.digitando && this.temTexto
  }

  /** Lê uma linha do app. Linha recusada responde `erro`, como o ajudante em Swift. */
  recebe(linha: string) {
    if (!linha.trim()) return
    const r = leEntradaNotch(linha)
    if (!r.ok) {
      const e: SaidaNotch =
        r.recebida === undefined
          ? { v: 1, tipo: 'erro', motivo: r.motivo }
          : { v: 1, tipo: 'erro', motivo: r.motivo, recebida: r.recebida }
      this.deps.saida(escreveNotch(e))
      return
    }
    this.aplica(r.mensagem)
    this.muda()
  }

  private aplica(m: EntradaNotch) {
    switch (m.tipo) {
      case 'estado':
        this.time = m.time
        this.pedeVoce = m.pedeVoce
        return
      case 'pedidos':
        this.pedidos = m.lista
        for (const id of this.decidindo) if (!m.lista.some((p) => p.id === id)) this.decidindo.delete(id)
        return
      case 'execucoes':
        this.execucoes = m.lista
        return
      case 'decisao':
        if (!this.decidindo.delete(m.id)) return
        this.ultimoResultado = { id: m.id, resultado: m.resultado }
        return
      case 'reacao': {
        this.ultimaReacao = { agente: m.agente, reacao: m.reacao, texto: m.texto }
        this.avisoAtivo = true
        const seq = ++this.avisoSeq
        this.espera(DURACAO_AVISO_MS, () => {
          if (seq !== this.avisoSeq || !this.avisoAtivo) return
          this.avisoAtivo = false
          this.muda()
        })
        return
      }
      case 'prefs':
        this.olhosSeguem = m.olhosSeguem
        this.nivelReacoes = m.reacoes
        return
      case 'braco': {
        const { v: _v, tipo: _t, ...b } = m
        this.braco = b
        return
      }
      case 'esquecer':
        this.conversa = []
        this.falando = null
        this.ultimaFalha = null
        return
      case 'fala':
        if (m.n !== this.falando) return
        if (m.estado === 'enviando') return
        if (m.estado === 'respondeu' && m.texto) this.anota(false, m.texto)
        if (m.estado === 'recusada' || m.estado === 'erro') {
          // o texto recusado não fica na tela nem na memória
          if (this.conversa.at(-1)?.eu) this.conversa.pop()
          this.ultimaFalha = m.estado
        }
        this.falando = null
        return
      case 'telas':
        this.telas = m.ids
        this.deps.telas?.(m.ids)
        return
      case 'reuniao': {
        const comecou = !this.reuniao && m.reuniao
        this.reuniao = m.reuniao
        // gravando, o convite já foi atendido e o aberto mostra a reunião
        if (comecou) {
          this.convite = null
          this.aba = 'reuniao'
        } else if (!m.reuniao && this.aba === 'reuniao' && !this.convite) this.aba = 'pede'
        return
      }
      case 'convite':
        this.convite = this.reuniao ? null : m.convite
        if (this.convite) this.aba = 'reuniao'
        return
      case 'encerrar':
        this.encerrado = true
        this.conversa = []
        return
    }
  }

  private anota(eu: boolean, texto: string) {
    this.conversa.push({ eu, texto })
    if (this.conversa.length > 6) this.conversa.splice(0, this.conversa.length - 6)
  }

  /** O que a pessoa fez na página. */
  age(p: PedidoDaPagina, quem = 'principal') {
    switch (p.tipo) {
      case 'mouse':
        return this.mouse(p.dentro, quem)
      case 'abreNotch': {
        const ficha = ++this.fichaAberto
        return this.abre(quem, ficha)
      }
      case 'texto':
        if (p.tem === this.temTexto || (p.tem && !this.aberto)) return
        this.temTexto = p.tem
        return
      case 'fechar':
        this.fichaAberto++
        this.digitando = false
        this.mudaAberto(false)
        return
      case 'aba':
        if (p.aba !== this.aba) {
          this.aba = p.aba
          this.muda()
        }
        return
      case 'foco':
        if (p.sim === this.digitando || (p.sim && !this.aberto)) return
        this.digitando = p.sim
        this.muda()
        return
      case 'falar':
        return this.falar(p.texto)
      case 'gravar': {
        if (this.reuniao) return
        if (p.id === null) return this.manda({ v: 1, tipo: 'gravar', id: null, entrar: false })
        const c = this.convite
        if (c?.id !== p.id) return
        this.convite = null
        this.muda()
        return this.manda({ v: 1, tipo: 'gravar', id: p.id, entrar: p.entrar && c.link })
      }
      case 'terminar':
        if (this.reuniao?.estado !== 'gravando') return
        return this.manda({ v: 1, tipo: 'terminar' })
      case 'abrirReuniao':
        if (!this.reuniao) return
        return this.manda({ v: 1, tipo: 'abrirReuniao' })
      case 'dispensar':
        if (this.convite?.id !== p.id) return
        this.convite = null
        this.muda()
        return this.manda({ v: 1, tipo: 'dispensar', id: p.id })
      case 'ignorar':
        if (this.convite?.id !== p.id || !this.convite.app) return
        this.convite = null
        this.muda()
        return this.manda({ v: 1, tipo: 'ignorar', id: p.id })
      case 'abrir':
        if (p.id !== null && !this.pedidos.some((x) => x.id === p.id)) return
        return this.manda({ v: 1, tipo: 'abrir', id: p.id })
      case 'responder': {
        const x = this.pedidos.find((y) => y.id === p.id)
        if (x?.tipo !== 'pergunta' || p.opcao >= (x.opcoes?.length ?? 0) || this.decidindo.has(p.id)) return
        this.decidindo.add(p.id)
        this.muda()
        return this.manda({ v: 1, tipo: 'responder', id: p.id, opcao: p.opcao })
      }
      case 'permitir':
      case 'recusar': {
        const x = this.pedidos.find((y) => y.id === p.id)
        if (!x) return
        const tipo = x.tipo ?? 'aprovacao'
        if (tipo === 'pergunta') return
        if (tipo === 'abrir' || (p.tipo === 'permitir' && x.risco === 'alto'))
          return this.manda({ v: 1, tipo: 'abrir', id: p.id })
        if (this.decidindo.has(p.id)) return
        this.decidindo.add(p.id)
        this.muda()
        return this.manda({ v: 1, tipo: p.tipo, id: p.id, versao: x.versao })
      }
    }
  }

  private falar(texto: string) {
    const t = texto.trim()
    let semControle = true
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i)
      if (c < 0x20 || c === 0x7f) semControle = false
    }
    if (this.falando !== null || !this.braco || !t || t.length > LIMITES_NOTCH.falar || !semControle) return
    this.ultimoN = this.ultimoN >= LIMITES_NOTCH.n ? 1 : this.ultimoN + 1
    this.falando = this.ultimoN
    this.ultimaFalha = null
    this.temTexto = false
    this.anota(true, t)
    this.aba = 'conversa'
    this.muda()
    this.manda({ v: 1, tipo: 'falar', n: this.ultimoN, texto: t })
  }

  /** O mouse entrou ou saiu da ilha de uma tela: entrar e parar abre; sair recolhe um pouco depois. */
  mouse(dentro: boolean, quem = 'principal') {
    const ficha = ++this.fichaAberto
    if (dentro)
      this.espera(ESPERA_DA_ENTRADA_MS, () => {
        if (ficha === this.fichaAberto) this.abre(quem, ficha)
      })
    else this.recolheSeLivre(ficha, ESPERA_DA_SAIDA_MS)
  }

  private abre(quem: string, ficha: number) {
    const mudouDeTela = this.dono !== quem
    this.dono = quem
    if (this.aberto && mudouDeTela) this.muda()
    this.mudaAberto(true)
    this.recolheSeLivre(ficha, FECHA_SOZINHO_MS)
  }

  private recolheSeLivre(ficha: number, ms: number) {
    this.espera(ms, () => {
      if (ficha !== this.fichaAberto) return
      if (this.prendeAberto) return this.recolheSeLivre(ficha, ms)
      this.mudaAberto(false)
    })
  }

  private mudaAberto(a: boolean) {
    if (a === this.aberto) return
    this.aberto = a
    if (!a) {
      this.digitando = false
      this.temTexto = false
    }
    this.muda()
  }

  /** Movimento reduzido do sistema: o Broto só troca de pose. */
  mudaReduz(r: boolean) {
    if (r === this.reduz) return
    this.reduz = r
    this.muda()
  }

  podeDecidir(id: string) {
    return this.pedidos.some((p) => p.id === id) && !this.decidindo.has(id)
  }

  /** A vista de uma tela: o aberto só na do mouse; nas outras, o aviso ou o fechado. */
  vistaDe(quem: string): VistaNotch {
    const v = this.vista
    if (v !== 'aberto' || quem === this.dono) return v
    return this.avisoAtivo || this.convite ? 'aviso' : 'recolhido'
  }

  /** A área de uma tela, nas coordenadas da janela dela. */
  area(quem = this.dono ?? 'principal'): AreaNotch {
    const M = MEDIDAS_FLUTUANTE
    const vista = this.vistaDe(quem)
    const t = vista === 'aberto' ? M.aberto : vista === 'aviso' ? M.aviso : M.recolhido
    return { x: Math.round((M.janela.w - t.w) / 2), y: M.topo, w: t.w, h: t.h }
  }

  /** A cena de uma tela para a página: o mesmo JSON que o ajudante em Swift monta. */
  cena(quem = this.dono ?? 'principal'): Record<string, unknown> {
    const vista = this.vistaDe(quem)
    const c: Record<string, unknown> = {
      vista,
      movimento: this.reduz
        ? { tipo: 'parado' }
        : vista === 'recolhido'
          ? { tipo: 'quadros', fps: QUADROS_RECOLHIDO }
          : { tipo: 'cheio' },
      reduz: this.reduz,
      pedeVoce: this.pedeVoce,
      prefs: { olhosSeguem: this.olhosSeguem, reacoes: this.nivelReacoes },
      time: this.time,
      pedidos: this.pedidos.map((p) => ({
        id: p.id,
        agente: p.agente,
        texto: p.texto,
        risco: p.risco,
        tipo: p.tipo ?? 'aprovacao',
        ...(p.opcoes ? { opcoes: p.opcoes } : {}),
        ...(p.cor ? { cor: p.cor } : {}),
        podePermitir: p.risco !== 'alto' && (p.tipo ?? 'aprovacao') === 'aprovacao',
        podeDecidir: this.podeDecidir(p.id),
      })),
      execucoes: this.execucoes,
      aba: this.aba,
      conversa: this.conversa,
      falando: this.falando !== null,
    }
    if (this.avisoAtivo && vista !== 'recolhido' && this.ultimaReacao) c.aviso = this.ultimaReacao
    if (this.braco) c.braco = this.braco
    if (this.ultimaFalha) c.falha = this.ultimaFalha
    if (this.ultimoResultado) c.resultado = this.ultimoResultado
    if (this.reuniao) c.reuniao = this.reuniao
    if (this.convite) c.convite = this.convite
    return c
  }

  private manda(m: SaidaNotch) {
    this.deps.saida(escreveNotch(m))
  }

  /** A geometria de uma tela para a página. */
  geo(quem = this.dono ?? 'principal'): Record<string, unknown> {
    return {
      area: this.area(quem),
      ilha: { w: MEDIDAS_FLUTUANTE.recolhido.w, h: MEDIDAS_FLUTUANTE.recolhido.h },
      temNotch: false,
      solta: true,
    }
  }

  /** Só a janela da ilha aberta recebe o teclado, e só com a pessoa no campo. */
  teclado(quem: string) {
    return this.digitando && this.aberto && quem === this.dono
  }

  private muda() {
    this.deps.muda()
  }
}
