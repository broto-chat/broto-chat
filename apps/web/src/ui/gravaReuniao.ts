import { type LadoDaFala, REUNIAO_MAXIMA_MS, type Reuniao, TRECHO_REUNIAO_MAXIMO_MS } from '@broto/tipos'
import { useSyncExternalStore } from 'react'
import { api, ErroApi } from '../api'
import { ouveAvisos } from '../store'
import { codificaWav, Fatiador, Reamostrador, TAXA_DITADO } from './ditado'
import { ouveFluxo, preparaDitado } from './ditadoAoVivo'

/**
 * Como anda cada lado da reunião: o microfone é a pessoa; o som da chamada, os outros.
 * `sem-som` é a chamada compartilhada sem áudio; `recusado`, a permissão negada.
 */
export type SituacaoFonte = 'ouvindo' | 'sem-som' | 'recusado' | 'parou' | 'desligado'

export interface GravacaoReuniao {
  ws: string
  reuniaoId: string
  titulo: string
  /** as últimas falas transcritas, para o notch mostrar */
  falas: { eu: boolean; texto: string }[]
  inicio: number
  decorrido: number
  fontes: Record<LadoDaFala, SituacaoFonte>
  /** trechos já cortados esperando virar texto */
  pendentes: number
  /** o volume de agora de cada lado, de 0 a 1, para as barrinhas da gravação */
  niveis: Record<LadoDaFala, number>
  terminando: boolean
  /** o último problema ao mandar um trecho, para a tela mostrar */
  aviso: string | null
}

interface Lado {
  fecha: () => void
  reamostrador: Reamostrador | null
  fatiador: Fatiador
  fila: { inicio: number; audio: Float32Array }[]
  enviando: boolean
}

let atual: GravacaoReuniao | null = null
const lados: Partial<Record<LadoDaFala, Lado>> = {}
let relogio: ReturnType<typeof setInterval> | null = null
const ouvintes = new Set<() => void>()

const muda = (d: Partial<GravacaoReuniao> | null) => {
  atual = d === null ? null : atual ? { ...atual, ...d } : null
  for (const f of ouvintes) f()
}
const conta = () =>
  Object.values(lados).reduce((n, l) => n + (l?.fila.length ?? 0) + (l?.enviando ? 1 : 0), 0)

/** A gravação em andamento, para qualquer tela: a reunião segue gravando enquanto se navega. */
export function useGravacaoReuniao(): GravacaoReuniao | null {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => atual,
  )
}

/** Se este é o app de computador: lá o som do sistema vem sem escolher tela. */
export const noAppDoComputador = () => typeof window !== 'undefined' && 'brotoApp' in window

/** Manda os trechos de um lado, um por vez e na ordem; falha de rede tenta de novo. */
async function envia(quem: LadoDaFala) {
  const l = lados[quem]
  const g = atual
  if (!l || !g || l.enviando) return
  l.enviando = true
  try {
    while (l.fila.length) {
      const t = l.fila[0] as Lado['fila'][number]
      let tentativas = 0
      for (;;) {
        try {
          await api.trechoReuniao(g.ws, g.reuniaoId, {
            quem,
            inicio: (t.inicio / TAXA_DITADO) * 1000,
            fim: ((t.inicio + t.audio.length) / TAXA_DITADO) * 1000,
            wav: codificaWav(t.audio, TAXA_DITADO),
          })
          if (atual?.aviso) muda({ aviso: null })
          break
        } catch (e) {
          // a reunião terminou ou sumiu: o resto não tem para onde ir
          if (e instanceof ErroApi && (e.status === 404 || e.status === 409 || e.status === 415)) {
            muda({ aviso: e.message })
            l.fila.length = 0
            return
          }
          if (++tentativas >= 4) {
            muda({ aviso: 'Um trecho não virou texto: o servidor não respondeu.' })
            break
          }
          await new Promise((ok) => setTimeout(ok, 1000 * tentativas))
        }
      }
      l.fila.shift()
      muda({ pendentes: conta() })
    }
  } finally {
    l.enviando = false
    muda({ pendentes: conta() })
  }
}

const niveis: Record<LadoDaFala, number> = { eu: 0, outros: 0 }
let mostrouNivel = 0

function ouve(quem: LadoDaFala, cru: Float32Array, taxa: number) {
  const l = lados[quem]
  if (!l || atual?.terminando) return
  let soma = 0
  for (const v of cru) soma += v * v
  // fala normal fica perto de 0,05 de energia: a raiz leva isso para o meio da escala
  niveis[quem] = Math.min(1, Math.sqrt(Math.sqrt(soma / Math.max(1, cru.length))) * 1.6)
  if (Date.now() - mostrouNivel > 120) {
    mostrouNivel = Date.now()
    muda({ niveis: { ...niveis } })
  }
  l.reamostrador ??= new Reamostrador(taxa)
  for (const t of l.fatiador.empurraComPosicao(l.reamostrador.empurra(cru))) l.fila.push(t)
  if (l.fila.length) {
    muda({ pendentes: conta() })
    void envia(quem)
  }
}

async function liga(quem: LadoDaFala, stream: MediaStream) {
  const l: Lado = {
    fecha: () => {},
    reamostrador: null,
    fatiador: new Fatiador({ pausaMs: 600, maximoMs: TRECHO_REUNIAO_MAXIMO_MS }),
    fila: [],
    enviando: false,
  }
  lados[quem] = l
  l.fecha = await ouveFluxo(stream, (x, taxa) => ouve(quem, x, taxa))
}

/** O som da chamada: no app, o do sistema; no navegador, a aba ou tela que a pessoa escolher. */
async function abreSomDaChamada(): Promise<{ stream: MediaStream | null; situacao: SituacaoFonte }> {
  if (!navigator.mediaDevices?.getDisplayMedia) return { stream: null, situacao: 'desligado' }
  try {
    // o vídeo só vem porque o Chromium exige; pequeno e a 1 quadro por segundo
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 1, width: 320, height: 180 },
      audio: true,
    })
    return situacaoDoSom(s, noAppDoComputador())
  } catch {
    return { stream: null, situacao: 'recusado' }
  }
}

/**
 * O que veio do pedido do som da chamada. No Mac sem a permissão de áudio do sistema, a faixa
 * chega já encerrada e sem erro nenhum: isso é falta de permissão, não "ouvindo". O vídeo fica
 * vivo e desligado até o fim: em alguns Macs o áudio e o vídeo saem da mesma captura, e parar
 * o vídeo cala o áudio.
 */
export function situacaoDoSom(
  s: MediaStream,
  noApp: boolean,
): { stream: MediaStream | null; situacao: SituacaoFonte } {
  const audio = s.getAudioTracks().filter((t) => t.readyState !== 'ended')
  const video = s.getVideoTracks()
  if (!audio.length) {
    for (const t of s.getTracks()) t.stop()
    return { stream: null, situacao: noApp ? 'recusado' : 'sem-som' }
  }
  for (const v of video) v.enabled = false
  return { stream: new MediaStream([...audio, ...video]), situacao: 'ouvindo' }
}

/** Começa uma reunião: cria no servidor, abre o microfone e o som da chamada. */
export async function comecaReuniao(ws: string, titulo: string, eventoId?: string): Promise<Reuniao> {
  if (atual) throw new Error('Já tem uma reunião gravando. Termine aquela antes.')
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined')
    throw new Error('Este navegador não grava áudio.')
  // o som da chamada primeiro: o navegador só o libera logo depois do toque da pessoa
  const chamada = await abreSomDaChamada()
  const solta = () => {
    for (const t of chamada.stream?.getTracks() ?? []) t.stop()
  }
  const { motivo } = await preparaDitado(ws)
  if (motivo) {
    solta()
    throw new Error(motivo)
  }
  const mic = await navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .catch(() => null)
  if (!mic && !chamada.stream)
    throw new Error('Sem acesso ao microfone nem ao som da chamada. Libere nas permissões.')
  let r: Reuniao
  try {
    r = await api.criaReuniao(ws, titulo, eventoId)
  } catch (e) {
    for (const t of [...(mic?.getTracks() ?? []), ...(chamada.stream?.getTracks() ?? [])]) t.stop()
    throw e
  }
  atual = {
    ws,
    reuniaoId: r.id,
    titulo: r.titulo,
    falas: [],
    inicio: Date.now(),
    decorrido: 0,
    fontes: { eu: mic ? 'ouvindo' : 'recusado', outros: chamada.situacao },
    pendentes: 0,
    niveis: { eu: 0, outros: 0 },
    terminando: false,
    aviso: null,
  }
  if (mic) await liga('eu', mic)
  if (chamada.stream) {
    await liga('outros', chamada.stream)
    // a pessoa parou de compartilhar pelo navegador: segue só com o microfone
    chamada.stream.getAudioTracks()[0]?.addEventListener('ended', () => {
      if (atual && !atual.terminando) muda({ fontes: { ...atual.fontes, outros: 'parou' } })
    })
  }
  muda({})
  relogio = setInterval(() => {
    if (!atual) return
    const decorrido = Date.now() - atual.inicio
    muda({ decorrido })
    if (decorrido >= REUNIAO_MAXIMA_MS) void terminaReuniao()
  }, 1000)
  addEventListener('beforeunload', segura)
  // o título que a pessoa muda e as falas que chegam, para quem mostra a gravação fora da página
  paraDeOuvir = ouveAvisos((a) => {
    if (!atual) return
    if (a.tipo === 'reuniao' && a.reuniao.id === atual.reuniaoId && a.reuniao.titulo !== atual.titulo)
      muda({ titulo: a.reuniao.titulo })
    if (a.tipo === 'reuniao-trecho' && a.reuniaoId === atual.reuniaoId) {
      const falas = a.removido
        ? atual.falas.filter((f) => f.texto !== a.trecho.texto)
        : [...atual.falas, { eu: a.trecho.quem === 'eu', texto: a.trecho.texto }].slice(-3)
      muda({ falas })
    }
  })
  return r
}
let paraDeOuvir: (() => void) | null = null

/** Fechar a página no meio perderia o fim da reunião: o navegador pergunta antes. */
function segura(e: BeforeUnloadEvent) {
  e.preventDefault()
}

/** Fecha o som, espera os últimos trechos virarem texto e pede o resumo. */
export async function terminaReuniao(): Promise<void> {
  const g = atual
  if (!g || g.terminando) return
  muda({ terminando: true })
  if (relogio) clearInterval(relogio)
  relogio = null
  for (const quem of ['eu', 'outros'] as const) {
    const l = lados[quem]
    if (!l) continue
    l.fecha()
    const ultimo = l.fatiador.fechaComPosicao()
    if (ultimo) l.fila.push(ultimo)
  }
  muda({ pendentes: conta() })
  await Promise.all((['eu', 'outros'] as const).map((q) => envia(q)))
  // um envio que já estava no ar termina por conta própria: espera ele também
  while (conta() > 0) await new Promise((ok) => setTimeout(ok, 200))
  removeEventListener('beforeunload', segura)
  paraDeOuvir?.()
  paraDeOuvir = null
  delete lados.eu
  delete lados.outros
  try {
    await api.terminaReuniao(g.ws, g.reuniaoId)
  } finally {
    muda(null)
  }
}
