import {
  type LadoDaFala,
  REUNIAO_MAXIMA_MS,
  type Reuniao,
  TRECHO_REUNIAO_ALVO_MS,
  TRECHO_REUNIAO_MAXIMO_MS,
  TRECHO_REUNIAO_MINIMO_MS,
} from '@broto/tipos'
import { useSyncExternalStore } from 'react'
import { api, ErroApi } from '../cliente/api'
import { ouveAvisos } from '../cliente/store'
import { codificaWav, Fatiador, Reamostrador, TAXA_DITADO } from './ditado'
import { ouveFluxo, preparaDitado } from './ditadoAoVivo'
import { esqueceTrecho, guardaTrecho, trechosGuardados } from './trechosGuardados'

/**
 * Como anda cada lado da reunião: o microfone é a pessoa; o som da chamada, os outros.
 * `sem-som` é a chamada compartilhada sem áudio; `recusado`, a permissão negada.
 */
export type SituacaoFonte = 'ouvindo' | 'religando' | 'sem-som' | 'recusado' | 'parou' | 'desligado'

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
  /** trechos cortados esperando o servidor; cada um também fica guardado no navegador */
  fila: ItemDaFila[]
  enviando: boolean
  /** amostras desde o começo da reunião em que este fluxo começou (o som religado começa depois) */
  deslocamento: number
}

/** O cortador de cada lado da reunião: corte adaptativo, com 600 ms de som antes da fala. */
const novoFatiador = () =>
  new Fatiador({
    pausaMs: 600,
    antesMs: 600,
    minimoMs: TRECHO_REUNIAO_MINIMO_MS,
    alvoMs: TRECHO_REUNIAO_ALVO_MS,
    maximoMs: TRECHO_REUNIAO_MAXIMO_MS,
  })

interface ItemDaFila {
  id: string
  /** ms desde o começo da reunião */
  inicio: number
  fim: number
  wav: Uint8Array<ArrayBuffer>
}

/** Corta um trecho para a fila: vira WAV, ganha id e fica guardado no navegador até chegar. */
function poeNaFila(quem: LadoDaFala, l: Lado, t: { inicio: number; audio: Float32Array }) {
  const g = atual
  if (!g) return
  const inicio = ((t.inicio + l.deslocamento) / TAXA_DITADO) * 1000
  const item: ItemDaFila = {
    id: novoIdDeTrecho(),
    inicio,
    fim: inicio + (t.audio.length / TAXA_DITADO) * 1000,
    wav: codificaWav(t.audio, TAXA_DITADO) as Uint8Array<ArrayBuffer>,
  }
  l.fila.push(item)
  void guardaTrecho({ ...item, ws: g.ws, reuniaoId: g.reuniaoId, quem, em: Date.now() })
}
const novoIdDeTrecho = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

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
          await api.trechoReuniao(g.ws, g.reuniaoId, { quem, inicio: t.inicio, fim: t.fim, wav: t.wav })
          void esqueceTrecho(t.id)
          if (atual?.aviso) muda({ aviso: null })
          break
        } catch (e) {
          // a reunião terminou ou sumiu: o resto não tem para onde ir
          if (e instanceof ErroApi && (e.status === 404 || e.status === 409 || e.status === 415)) {
            muda({ aviso: e.message })
            for (const x of l.fila) void esqueceTrecho(x.id)
            l.fila.length = 0
            return
          }
          // sem servidor agora: o trecho fica guardado no navegador e vai depois
          if (++tentativas >= 4) {
            muda({ aviso: 'Sem conexão com o servidor: os trechos ficam guardados e vão quando ela voltar.' })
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
  for (const t of l.fatiador.empurraComPosicao(l.reamostrador.empurra(cru))) poeNaFila(quem, l, t)
  if (l.fila.length) {
    muda({ pendentes: conta() })
    void envia(quem)
  }
}

async function liga(quem: LadoDaFala, stream: MediaStream) {
  const antes = lados[quem]
  const l: Lado = {
    fecha: () => {},
    reamostrador: null,
    fatiador: novoFatiador(),
    // o que ainda não foi enviado do fluxo anterior continua na fila
    fila: antes?.fila ?? [],
    enviando: antes?.enviando ?? false,
    // o fluxo começa agora: os tempos contam do começo da reunião (religado ou retomado, depois)
    deslocamento: atual ? Math.max(0, Math.round(((Date.now() - atual.inicio) / 1000) * TAXA_DITADO)) : 0,
  }
  lados[quem] = l
  l.fecha = await ouveFluxo(stream, (x, taxa) => ouve(quem, x, taxa))
  if (quem === 'outros') vigiaSomDaChamada(stream)
}

// ---- o som da chamada que cai no meio

// ---- o som do sistema pelo ajudante do Mac

/** A ponte do app de Mac com o ajudante de som (ver apps/desktop/src/principal/notch/somDoSistema.ts). */
interface PonteSom {
  comeca: () => Promise<boolean>
  para: () => Promise<void>
  aoEstado: (f: (e: unknown) => void) => () => void
  aoAudio: (f: (ms: number, pcm: Uint8Array) => void) => () => void
}
const ponteSom = (): PonteSom | undefined =>
  (window as { brotoApp?: { plataforma?: string; som?: PonteSom } }).brotoApp?.som

type EstadoNativo = { estado: 'ouvindo' | 'religando' | 'sem-permissao' | 'indisponivel'; fone: boolean }
const leEstadoNativo = (e: unknown): EstadoNativo | null => {
  if (typeof e !== 'object' || e === null) return null
  const x = e as Record<string, unknown>
  return ['ouvindo', 'religando', 'sem-permissao', 'indisponivel'].includes(x.estado as string)
    ? { estado: x.estado as EstadoNativo['estado'], fone: x.fone === true }
    : null
}
const SITUACAO_NATIVA: Record<EstadoNativo['estado'], SituacaoFonte> = {
  ouvindo: 'ouvindo',
  religando: 'religando',
  'sem-permissao': 'recusado',
  indisponivel: 'desligado',
}

/**
 * Onde pôr um bloco do ajudante: ele diz em que ms da captura o bloco começa. Um buraco (a
 * captura refeita no meio) vira silêncio, para os tempos da transcrição seguirem certos; no
 * máximo 10 min de silêncio de uma vez. Bloco atrasado entra em seguida, sem voltar no tempo.
 */
export function silencioAntes(recebidas: number, ms: number, taxa = TAXA_DITADO): number {
  const alvo = Math.round((ms / 1000) * taxa)
  const falta = alvo - recebidas
  // menos de 100 ms é só a folga do relógio
  if (falta < taxa / 10) return 0
  return Math.min(falta, taxa * 600)
}

let somNativo: { solta: () => void; fone: boolean } | null = null
/** quando o ajudante começou a captar (o ms 0 dos blocos dele) */
let inicioNativo = 0

/**
 * Liga o ajudante de som do Mac. Espera o primeiro estado (até 3 s): ouvindo, religando ou sem
 * permissão seguem com ele (ele tenta de novo sozinho); indisponível ou sem resposta, null, e a
 * página capta pelo navegador.
 */
async function abreSomNativo(): Promise<{ situacao: SituacaoFonte; fone: boolean } | null> {
  const ponte = ponteSom()
  if (!ponte) return null
  let primeiro: (e: EstadoNativo | null) => void = () => {}
  const chegou = new Promise<EstadoNativo | null>((ok) => {
    primeiro = ok
  })
  const tira = ponte.aoEstado((e) => primeiro(leEstadoNativo(e)))
  inicioNativo = Date.now()
  const ligou = await ponte.comeca().catch(() => false)
  const estado = ligou
    ? await Promise.race([chegou, new Promise<null>((ok) => setTimeout(() => ok(null), 3000))])
    : null
  tira()
  if (!estado || estado.estado === 'indisponivel') {
    void ponte.para().catch(() => {})
    return null
  }
  return { situacao: SITUACAO_NATIVA[estado.estado], fone: estado.fone }
}

/** O lado dos outros pelo ajudante: o áudio vai para o mesmo fatiador; o estado, para a tela. */
function ligaNativo(fone: boolean) {
  const ponte = ponteSom()
  if (!ponte) return
  const l: Lado = {
    fecha: () => {},
    reamostrador: null,
    fatiador: novoFatiador(),
    fila: lados.outros?.fila ?? [],
    enviando: lados.outros?.enviando ?? false,
    // os ms do ajudante contam de quando ele começou; a reunião pode ter começado antes
    deslocamento: atual ? Math.max(0, Math.round(((inicioNativo - atual.inicio) / 1000) * TAXA_DITADO)) : 0,
  }
  lados.outros = l
  let recebidas = 0
  const tiraAudio = ponte.aoAudio((ms, pcm) => {
    if (lados.outros !== l) return
    const n = Math.floor(pcm.byteLength / 2)
    const dados = new DataView(pcm.buffer, pcm.byteOffset, n * 2)
    const silencio = silencioAntes(recebidas, ms)
    const x = new Float32Array(silencio + n)
    for (let i = 0; i < n; i++) x[silencio + i] = dados.getInt16(i * 2, true) / 32768
    recebidas += x.length
    ouve('outros', x, TAXA_DITADO)
  })
  const tiraEstado = ponte.aoEstado((e) => {
    const s = leEstadoNativo(e)
    if (!s || !atual || atual.terminando || lados.outros !== l) return
    if (s.estado === 'indisponivel') {
      // o ajudante saiu: tenta pelo navegador, sem parar a reunião
      somNativo?.solta()
      somNativo = null
      void religaSomDaChamada(false)
      return
    }
    if (atual.fontes.outros !== SITUACAO_NATIVA[s.estado])
      muda({ fontes: { ...atual.fontes, outros: SITUACAO_NATIVA[s.estado] } })
  })
  somNativo = {
    fone,
    solta: () => {
      tiraAudio()
      tiraEstado()
      void ponte.para().catch(() => {})
    },
  }
  l.fecha = () => {
    somNativo?.solta()
    somNativo = null
  }
}

/** Muda por tanto tempo seguido conta como caído (uma troca de fone emudece por um instante). */
const MUDO_MAXIMO_MS = 4000
const RELIGAR_TENTATIVAS = 3
let religando = false
let tentativasDeReligar = 0

/** Fica de olho na faixa do som da chamada: terminou ou ficou muda, religa. */
function vigiaSomDaChamada(stream: MediaStream) {
  const faixa = stream.getAudioTracks()[0]
  if (!faixa) return
  let mudo: ReturnType<typeof setTimeout> | null = null
  const caiu = () => {
    if (mudo) clearTimeout(mudo)
    mudo = null
    if (!lados.outros || !atual || atual.terminando) return
    // no navegador, religar abre de novo a escolha da aba: fica com a pessoa, pelo botão
    if (noAppDoComputador()) void religaSomDaChamada(false)
    else muda({ fontes: { ...atual.fontes, outros: 'parou' } })
  }
  faixa.addEventListener('ended', caiu)
  faixa.addEventListener('mute', () => {
    if (!mudo) mudo = setTimeout(caiu, MUDO_MAXIMO_MS)
  })
  faixa.addEventListener('unmute', () => {
    if (mudo) clearTimeout(mudo)
    mudo = null
  })
}

/**
 * Religa o som da chamada sem parar a reunião: o trecho que estava aberto vai para a fila, o
 * fluxo novo continua contando o tempo da reunião. Sozinho tenta poucas vezes; pelo botão
 * Religar (`daPessoa`), sempre.
 */
export async function religaSomDaChamada(daPessoa = true): Promise<boolean> {
  const g = atual
  if (!g || g.terminando || religando) return false
  if (!daPessoa && ++tentativasDeReligar > RELIGAR_TENTATIVAS) {
    muda({ fontes: { ...g.fontes, outros: 'parou' } })
    return false
  }
  religando = true
  try {
    // com o ajudante do Mac, religar é ligar o ajudante de novo
    if (somNativo) {
      const l = lados.outros
      l?.fecha()
      const nativo = await abreSomNativo()
      if (nativo && atual && !atual.terminando && atual.reuniaoId === g.reuniaoId) {
        ligaNativo(nativo.fone)
        muda({ fontes: { ...atual.fontes, outros: nativo.situacao } })
        return true
      }
    }
    const l = lados.outros
    if (l) {
      l.fecha()
      const aberto = l.fatiador.fechaComPosicao()
      if (aberto) poeNaFila('outros', l, aberto)
      if (l.fila.length) void envia('outros')
    }
    const chamada = await abreSomDaChamada()
    if (!atual || atual.terminando || atual.reuniaoId !== g.reuniaoId) {
      for (const t of chamada.stream?.getTracks() ?? []) t.stop()
      return false
    }
    if (!chamada.stream) {
      muda({ fontes: { ...atual.fontes, outros: 'parou' } })
      return false
    }
    await liga('outros', chamada.stream)
    if (daPessoa) tentativasDeReligar = 0
    muda({ fontes: { ...atual.fontes, outros: 'ouvindo' } })
    return true
  } finally {
    religando = false
  }
}

/** O som da chamada: no app, o do sistema; no navegador, a aba ou tela que a pessoa escolher. */
async function abreSomDaChamada(): Promise<{ stream: MediaStream | null; situacao: SituacaoFonte }> {
  if (!navigator.mediaDevices?.getDisplayMedia) return { stream: null, situacao: 'desligado' }
  try {
    // o vídeo só vem porque o Chromium exige; pequeno, e a página o descarta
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
 * chega já encerrada e sem erro nenhum: isso é falta de permissão, não "ouvindo". O vídeo que o
 * Chromium exige sai na hora: guardado, ele já foi visto calar o áudio da captura no meio.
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
  for (const v of video) v.stop()
  return { stream: new MediaStream(audio), situacao: 'ouvindo' }
}

/** Começa uma reunião: cria no servidor, abre o microfone e o som da chamada. */
export function comecaReuniao(ws: string, titulo: string, eventoId?: string): Promise<Reuniao> {
  return grava(ws, { titulo, ...(eventoId ? { eventoId } : {}) })
}

/**
 * Continua uma reunião que ficou gravando (o app fechou ou a página recarregou no meio): o que já
 * foi dito fica, e o que vier entra no tempo certo depois.
 */
export function continuaReuniao(ws: string, reuniao: Reuniao): Promise<Reuniao> {
  return grava(ws, { existente: reuniao })
}

async function grava(
  ws: string,
  o: { titulo: string; eventoId?: string } | { existente: Reuniao },
): Promise<Reuniao> {
  if (atual) throw new Error('Já tem uma reunião gravando. Termine aquela antes.')
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined')
    throw new Error('Este navegador não grava áudio.')
  // No Mac, o ajudante do app capta o som do sistema e se refaz sozinho; fora dele (ou sem ele),
  // o navegador. O som da chamada vem primeiro: o navegador só o libera logo depois do toque.
  const nativo = await abreSomNativo()
  const chamada = nativo ? { stream: null, situacao: nativo.situacao } : await abreSomDaChamada()
  const solta = () => {
    for (const t of chamada.stream?.getTracks() ?? []) t.stop()
  }
  const { motivo } = await preparaDitado(ws)
  if (motivo) {
    solta()
    if (nativo) void ponteSom()?.para()
    throw new Error(motivo)
  }
  // com fone, o microfone não ouve a chamada: tirar eco só abafaria a voz da pessoa
  const mic = await navigator.mediaDevices
    .getUserMedia({
      audio: { echoCancellation: !nativo?.fone, noiseSuppression: true, autoGainControl: true },
    })
    .catch(() => null)
  if (!mic && !chamada.stream && !nativo)
    throw new Error('Sem acesso ao microfone nem ao som da chamada. Libere nas permissões.')
  let r: Reuniao
  try {
    r = 'existente' in o ? o.existente : await api.criaReuniao(ws, o.titulo, o.eventoId)
  } catch (e) {
    for (const t of [...(mic?.getTracks() ?? []), ...(chamada.stream?.getTracks() ?? [])]) t.stop()
    if (nativo) void ponteSom()?.para()
    throw e
  }
  atual = {
    ws,
    reuniaoId: r.id,
    titulo: r.titulo,
    falas: [],
    // retomada: conta do começo de verdade; nova: de quando o som começou a ser captado
    inicio: 'existente' in o ? o.existente.inicio : nativo ? inicioNativo : Date.now(),
    decorrido: 0,
    fontes: { eu: mic ? 'ouvindo' : 'recusado', outros: chamada.situacao },
    pendentes: 0,
    niveis: { eu: 0, outros: 0 },
    terminando: false,
    aviso: null,
  }
  if (mic) await liga('eu', mic)
  if (nativo) {
    tentativasDeReligar = 0
    ligaNativo(nativo.fone)
  } else if (chamada.stream) {
    tentativasDeReligar = 0
    // se cair no meio (troca de fone, a pessoa parou de compartilhar), religa sem parar a reunião
    await liga('outros', chamada.stream)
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
    if (ultimo) poeNaFila(quem, l, ultimo)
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

/**
 * Manda os trechos que ficaram guardados no navegador (a página fechou, o app caiu ou a rede
 * sumiu). Os da gravação de agora seguem pela fila dela. O servidor recusou de vez (reunião
 * apagada ou terminada): esquece.
 */
let reenviando = false
export async function reenviaGuardados(): Promise<number> {
  if (reenviando) return 0
  reenviando = true
  let mandados = 0
  try {
    const naFila = new Set(Object.values(lados).flatMap((l) => l?.fila.map((x) => x.id) ?? []))
    const guardados = (await trechosGuardados()).filter((t) => !naFila.has(t.id)).sort((a, b) => a.em - b.em)
    for (const t of guardados) {
      try {
        await api.trechoReuniao(t.ws, t.reuniaoId, { quem: t.quem, inicio: t.inicio, fim: t.fim, wav: t.wav })
        await esqueceTrecho(t.id)
        mandados++
      } catch (e) {
        if (e instanceof ErroApi && [400, 403, 404, 409, 413, 415].includes(e.status))
          await esqueceTrecho(t.id)
        // sem servidor agora: tenta na próxima
        else break
      }
    }
  } finally {
    reenviando = false
  }
  return mandados
}
