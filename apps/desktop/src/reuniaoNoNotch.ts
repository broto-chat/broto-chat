/**
 * As reuniões no notch: o app leva ao ajudante o que a página do broto está gravando e
 * os convites para gravar (a reunião da agenda que vai começar, ou uma chamada que o Mac notou), e
 * leva de volta à página o que a pessoa tocou no notch.
 *
 * Quem grava é a página (o microfone e o som da chamada vivem nela); aqui só se decide o que o
 * notch mostra e o que a página faz. Sem Electron: as saídas e o relógio vêm de fora, para os testes.
 */

import {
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
  agora?: () => number
  espera?: (ms: number, fn: () => void) => () => void
}

/** Microfone em uso por outro app há este tempo: parece uma chamada. */
export const CHAMADA_APOS_MS = 20_000
/** Dispensou o convite de uma chamada: o broto não pergunta de novo por este tempo. */
export const SILENCIO_CHAMADA_MS = 30 * 60_000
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
  private silencioAte = 0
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
    this.gravando = r !== null
    // gravando, o convite já foi atendido
    if (comecou) this.tiraConvite()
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
    if (this.gravando || this.dispensados.has(e.id)) return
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
        this.dispensados.add(c.evento?.id ?? m.id)
        if (c.c.motivo === 'chamada') this.silencioAte = this.agora() + SILENCIO_CHAMADA_MS
        this.tiraConvite()
        return
      }
      case 'microfone':
        return this.microfone(m.emUso)
    }
  }

  /**
   * O microfone do Mac ligou ou desligou (qualquer app). Ligado por um tempo, sem o broto
   * gravando nem usando o microfone, parece uma chamada: o notch convida para gravar.
   */
  private microfone(emUso: boolean) {
    this.microfoneEmUso = emUso
    this.cancelaChamada?.()
    this.cancelaChamada = null
    if (!emUso) {
      if (this.convite?.c.motivo === 'chamada') this.tiraConvite()
      return
    }
    this.cancelaChamada = this.espera(CHAMADA_APOS_MS, () => {
      this.cancelaChamada = null
      if (!this.microfoneEmUso || this.gravando || this.microfoneDaPagina || this.convite) return
      if (this.agora() < this.silencioAte) return
      this.poeConvite(
        { id: `chamada-${this.agora()}`, motivo: 'chamada', titulo: 'Parece uma chamada', link: false },
        null,
        null,
      )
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
