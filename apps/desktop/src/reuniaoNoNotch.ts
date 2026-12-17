/**
 * As reuniões no notch: o app leva ao ajudante o que a página do broto está gravando e
 * os convites para gravar (a reunião da agenda que vai começar, ou uma chamada que o Mac notou), e
 * leva de volta à página o que a pessoa tocou no notch.
 *
 * Quem grava é a página (o microfone e o som da chamada vivem nela); aqui só se decide o que o
 * notch mostra e o que a página faz. Sem Electron: as saídas e o relógio vêm de fora, para os testes.
 */

import {
  type AppNoMicrofone,
  type ConviteNotch,
  type EntradaNotch,
  type EventoAgenda,
  escreveNotch,
  LIMITES_NOTCH,
  leEntradaNotch,
  type ReuniaoNotch,
  type SaidaNotch,
} from '@broto/tipos'

/** O que a página do broto faz a pedido do notch. */
export type AcaoNaPagina =
  | { tipo: 'gravar'; eventoId?: string; titulo?: string }
  | { tipo: 'terminar' }
  | { tipo: 'abrir' }

/** O que a página conta: a reunião gravando, se ela usa o microfone e as notas que ficaram prontas. */
export interface EstadoDaPagina {
  reuniao: ReuniaoNotch | null
  /** a página está com o microfone aberto (ditado, mensagem de voz ou reunião) */
  microfone: boolean
  /** o título da reunião cujas notas acabaram de ficar prontas */
  pronta?: string
}

export interface DepsReuniaoNotch {
  envia: (m: EntradaNotch) => void
  pagina: (a: AcaoNaPagina) => void
  abreLink: (url: string) => void
  abreJanela: () => void
  registra: (texto: string) => void
  /** os apps que a pessoa pediu para não perguntar (ids) */
  ignorados?: () => string[]
  /** a pessoa pediu para não perguntar mais por este app */
  ignora?: (app: AppNoMicrofone) => void
  agora?: () => number
  espera?: (ms: number, fn: () => void) => () => void
}

/** Microfone em uso por outro app há este tempo: parece uma chamada. */
export const CHAMADA_APOS_MS = 15_000
/** Depois de convidar por um app, não pergunta de novo por ele neste tempo. */
export const SILENCIO_CHAMADA_MS = 10 * 60_000
/** O app da chamada soltou o microfone e não voltou neste tempo: a reunião parece ter acabado. */
export const FIM_APOS_MS = 5000
/** Sem resposta, para de gravar este tempo depois de perguntar se a reunião acabou. */
export const PARA_SOZINHO_MS = 30_000
/** Um evento da agenda que começa até este tempo antes ou depois dá nome à chamada notada. */
const EVENTO_PERTO_MS = 15 * 60_000

/**
 * Apps que usam o microfone sem ser chamada: ditado, assistentes, gravadores de tela, editores
 * de áudio. Pelo id do pacote ou pelo nome, sem diferenciar maiúsculas.
 */
export const NAO_SAO_CHAMADA = [
  'com.apple.siri',
  'corespeechd',
  'com.apple.voicememos',
  'com.apple.garageband',
  'superwhisper',
  'wispr',
  'macwhisper',
  'voiceink',
  'whisper',
  'loom',
  'obs',
  'cleanshot',
  'screen studio',
  'screenstudio',
  'com.microsoft.vscode',
  'com.openai.chat',
  'com.anthropic.claude',
  'raycast',
  'audacity',
]
const naoEChamada = (a: AppNoMicrofone) => {
  const x = `${a.id} ${a.nome}`.toLowerCase()
  return NAO_SAO_CHAMADA.some((p) => x.includes(p))
}
/** O convite da agenda some este tempo depois do começo da reunião. */
export const CONVITE_ATE_DEPOIS_MS = 10 * 60_000

const ID = /^[A-Za-z0-9_.:-]{1,128}$/

/** Corta para caber no notch, sem quebra de linha nem caractere de controle. */
const curto = (t: string, max: number) => {
  let s = ''
  for (const c of t.replace(/\s+/g, ' ').trim()) {
    const n = c.charCodeAt(0)
    if (n >= 0x20 && n !== 0x7f) s += c
  }
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

export class ReuniaoNoNotch {
  private convite: { c: ConviteNotch; evento: EventoAgenda | null } | null = null
  private gravando = false
  private microfoneDaPagina = false
  private microfoneEmUso = false
  /** os apps de chamada no microfone agora (sem o broto, sem ditado nem gravador) */
  private appsNoMic: AppNoMicrofone[] = []
  /** se o ajudante diz quais apps (macOS 14 ou mais novo); sem isso, só "em uso" */
  private sabeApps = false
  private silencioAte = 0
  private readonly silencioDoApp = new Map<string, number>()
  /** o app do convite de chamada que está no notch */
  private appDoConvite: AppNoMicrofone | null = null
  /** gravando: os apps da chamada que está sendo gravada; soltar todos parece o fim dela */
  private appsDaGravacao = new Set<string>()
  private naoPerguntaFim = false
  private cancelaFim: (() => void) | null = null
  private cancelaParada: (() => void) | null = null
  /** eventos da agenda recentes, para dar nome à chamada notada */
  private readonly eventos = new Map<string, EventoAgenda>()
  private readonly dispensados = new Set<string>()
  private cancelaChamada: (() => void) | null = null
  private cancelaConvite: (() => void) | null = null
  private readonly agora: () => number
  private readonly espera: (ms: number, fn: () => void) => () => void

  constructor(private readonly d: DepsReuniaoNotch) {
    this.agora = d.agora ?? Date.now
    this.espera =
      d.espera ??
      ((ms, fn) => {
        const t = setTimeout(fn, ms)
        return () => clearTimeout(t)
      })
  }

  /** O que a página contou. Só passa ao notch o que o protocolo aceita. */
  /** A página está gravando uma reunião agora (para perguntar antes de sair). */
  get gravandoAgora() {
    return this.gravando
  }

  estadoDaPagina(e: EstadoDaPagina) {
    const r = e.reuniao
      ? {
          ...e.reuniao,
          titulo: curto(e.reuniao.titulo, LIMITES_NOTCH.nome) || 'Reunião',
          falas: e.reuniao.falas
            .slice(-LIMITES_NOTCH.falasReuniao)
            .map((f) => ({ eu: f.eu, texto: curto(f.texto, LIMITES_NOTCH.texto) }))
            .filter((f) => f.texto),
        }
      : null
    const m: EntradaNotch = { v: 1, tipo: 'reuniao', reuniao: r }
    if (!leEntradaNotch(escreveNotch(m).trim()).ok) {
      this.d.registra('Notch: o estado da reunião veio fora do formato, ignorado')
      return
    }
    this.microfoneDaPagina = e.microfone
    const comecou = !this.gravando && r !== null
    const parou = this.gravando && r === null
    this.gravando = r !== null
    // gravando, o convite já foi atendido; os apps no microfone agora são os da chamada
    if (comecou) {
      this.tiraConvite()
      this.appsDaGravacao = new Set(this.appsNoMic.map((a) => a.id))
      this.naoPerguntaFim = false
    }
    if (parou) {
      this.appsDaGravacao.clear()
      this.cancelaFim?.()
      this.cancelaFim = null
      this.cancelaParada?.()
      this.cancelaParada = null
      if (this.convite?.c.motivo === 'fim') this.tiraConvite()
    }
    this.d.envia(m)
    if (e.pronta)
      this.d.envia({
        v: 1,
        tipo: 'reacao',
        agente: 'broto',
        reacao: 'entrega',
        texto: curto(`Notas prontas: ${e.pronta}`, LIMITES_NOTCH.texto),
      })
  }

  /** O servidor avisou que uma reunião da agenda vai começar. */
  eventoComecando(e: EventoAgenda) {
    this.eventos.set(`${e.id}:${e.inicio}`, e)
    for (const [k, ev] of this.eventos) if (ev.fim < this.agora() - EVENTO_PERTO_MS) this.eventos.delete(k)
    // remarcado, avisa de novo: a chave é o evento e a hora
    if (this.gravando || this.dispensados.has(`${e.id}:${e.inicio}`)) return
    const id = ID.test(e.id) ? e.id : `evt-${Math.abs(hash(e.id))}`
    const pessoas = e.participantes.length > 1 ? ` · ${e.participantes.length} pessoas` : ''
    this.poeConvite(
      {
        id,
        motivo: 'agenda',
        titulo: curto(e.titulo, LIMITES_NOTCH.nome) || 'Reunião',
        detalhe: curto(
          `${e.inicio > this.agora() ? `começa às ${hora(e.inicio)}` : 'começou'}${pessoas}`,
          LIMITES_NOTCH.nome,
        ),
        link: Boolean(e.link),
      },
      e,
      Math.max(0, e.inicio + CONVITE_ATE_DEPOIS_MS - this.agora()),
    )
  }

  /** O que a pessoa fez no notch, sobre reunião. */
  saida(m: SaidaNotch) {
    switch (m.tipo) {
      case 'gravar': {
        if (this.gravando) return
        const c = this.convite
        if (m.id !== null && c?.c.id !== m.id)
          return this.d.registra('Notch: gravar um convite que não está no notch, ignorado')
        const evento = m.id !== null ? (c?.evento ?? null) : null
        this.tiraConvite()
        // a chamada abre pelo app; a gravação, pela página (que pede o som com o toque da pessoa)
        if (m.entrar && evento?.link) this.d.abreLink(evento.link)
        this.d.pagina(
          evento ? { tipo: 'gravar', eventoId: evento.id, titulo: evento.titulo } : { tipo: 'gravar' },
        )
        return
      }
      case 'terminar':
        if (this.gravando) this.d.pagina({ tipo: 'terminar' })
        return
      case 'abrirReuniao':
        this.d.abreJanela()
        this.d.pagina({ tipo: 'abrir' })
        return
      case 'dispensar': {
        const c = this.convite
        if (c?.c.id !== m.id) return
        this.dispensados.add(c.evento ? `${c.evento.id}:${c.evento.inicio}` : m.id)
        if (c.c.motivo === 'chamada') this.silencioAte = this.agora() + SILENCIO_CHAMADA_MS
        // "continuar gravando": não pergunta de novo nesta gravação
        if (c.c.motivo === 'fim') {
          this.naoPerguntaFim = true
          this.cancelaParada?.()
          this.cancelaParada = null
        }
        this.tiraConvite()
        return
      }
      case 'ignorar': {
        const app = this.appDoConvite
        if (this.convite?.c.id !== m.id || !app) return
        this.d.ignora?.(app)
        this.d.registra(`Notch: não perguntar mais por ${app.nome}`)
        this.tiraConvite()
        return
      }
      case 'microfone':
        return this.microfone(m.emUso, m.apps)
    }
  }

  /**
   * O microfone do Mac mudou: em uso ou não, e por quais apps. Um app de chamada no microfone por
   * um tempo, sem o broto gravando, parece uma chamada: o notch convida para gravar (uma vez a cada
   * 10 min por app; nunca pelos que a pessoa pediu para não perguntar nem por ditado e gravador).
   * Gravando, o app da chamada soltar o microfone e não voltar em 5 s parece o fim: o notch
   * pergunta, e para sozinho em 30 s se ninguém responder.
   */
  private microfone(emUso: boolean, apps?: AppNoMicrofone[]) {
    this.microfoneEmUso = emUso
    if (apps !== undefined) this.sabeApps = true
    const ignorados = new Set(this.d.ignorados?.() ?? [])
    this.appsNoMic = emUso ? (apps ?? []).filter((a) => !ignorados.has(a.id) && !naoEChamada(a)) : []
    if (this.gravando) return this.confereFim()
    this.cancelaChamada?.()
    this.cancelaChamada = null
    const candidato = () =>
      this.sabeApps
        ? this.appsNoMic.find((a) => (this.silencioDoApp.get(a.id) ?? 0) <= this.agora())
        : this.microfoneEmUso && !this.microfoneDaPagina
          ? null
          : undefined
    if (!this.microfoneEmUso || candidato() === undefined) {
      if (this.convite?.c.motivo === 'chamada') this.tiraConvite()
      return
    }
    this.cancelaChamada = this.espera(CHAMADA_APOS_MS, () => {
      this.cancelaChamada = null
      const app = candidato()
      if (app === undefined || this.gravando || this.convite) return
      if (this.agora() < this.silencioAte) return
      if (app) this.silencioDoApp.set(app.id, this.agora() + SILENCIO_CHAMADA_MS)
      const evento = this.eventoPerto()
      const titulo = evento
        ? `Você está em ${evento.titulo}?`
        : app
          ? `Parece uma chamada no ${app.nome}`
          : 'Parece uma chamada'
      this.poeConvite(
        {
          id: `chamada-${this.agora()}`,
          motivo: 'chamada',
          titulo: curto(titulo, LIMITES_NOTCH.nome),
          link: false,
          ...(app ? { app: curto(app.nome, LIMITES_NOTCH.nome) } : {}),
        },
        evento,
        null,
      )
      this.appDoConvite = app ?? null
    })
  }

  /** O evento da agenda que começa perto de agora (até 15 min antes ou depois). */
  private eventoPerto(): EventoAgenda | null {
    const agora = this.agora()
    let melhor: EventoAgenda | null = null
    for (const e of this.eventos.values())
      if (
        Math.abs(e.inicio - agora) <= EVENTO_PERTO_MS &&
        (!melhor || Math.abs(e.inicio - agora) < Math.abs(melhor.inicio - agora))
      )
        melhor = e
    return melhor
  }

  /** Gravando: o app da chamada ainda está no microfone? Se saiu, pergunta se acabou. */
  private confereFim() {
    // a gravação começou antes do app da chamada abrir: o primeiro que aparecer é o dela
    if (!this.appsDaGravacao.size) for (const a of this.appsNoMic) this.appsDaGravacao.add(a.id)
    if (!this.sabeApps || !this.appsDaGravacao.size || this.naoPerguntaFim) return
    const ainda = this.appsNoMic.some((a) => this.appsDaGravacao.has(a.id))
    if (ainda) {
      // voltou: nada acabou
      this.cancelaFim?.()
      this.cancelaFim = null
      if (this.convite?.c.motivo === 'fim') {
        this.cancelaParada?.()
        this.cancelaParada = null
        this.tiraConvite()
      }
      return
    }
    if (this.cancelaFim || this.convite?.c.motivo === 'fim') return
    this.cancelaFim = this.espera(FIM_APOS_MS, () => {
      this.cancelaFim = null
      if (!this.gravando || this.appsNoMic.some((a) => this.appsDaGravacao.has(a.id))) return
      const id = `fim-${this.agora()}`
      this.poeConvite(
        { id, motivo: 'fim', titulo: 'A reunião acabou?', detalhe: 'paro de gravar em 30 s', link: false },
        null,
        null,
      )
      this.cancelaParada = this.espera(PARA_SOZINHO_MS, () => {
        this.cancelaParada = null
        if (!this.gravando || this.convite?.c.id !== id) return
        this.tiraConvite()
        this.d.registra('Notch: a chamada acabou, a gravação parou sozinha')
        this.d.pagina({ tipo: 'terminar' })
      })
    })
  }

  private poeConvite(c: ConviteNotch, evento: EventoAgenda | null, duraMs: number | null) {
    this.cancelaConvite?.()
    this.convite = { c, evento }
    this.d.envia({ v: 1, tipo: 'convite', convite: c })
    this.cancelaConvite =
      duraMs === null
        ? null
        : this.espera(duraMs, () => {
            if (this.convite?.c.id === c.id) this.tiraConvite()
          })
  }

  private tiraConvite() {
    this.cancelaConvite?.()
    this.cancelaConvite = null
    this.appDoConvite = null
    if (!this.convite) return
    this.convite = null
    this.d.envia({ v: 1, tipo: 'convite', convite: null })
  }
}

/** Um número estável para um id que não cabe no formato do notch. */
function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return h
}
