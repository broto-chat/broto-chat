import { LIMITE_DITADO_MS } from '@broto/tipos'
import { useRef, useState } from 'react'
import { api } from '../cliente/api'
import { useSoltaMicrofoneAoSair } from '../ganchos/microfone'
import { codificaWav, Fatiador, juntaDitos, Reamostrador, TAXA_DITADO } from './ditado'
import { marcaMicrofone } from './microfoneEmUso'

export const SEM_SOM = 'O microfone não mandou som. Confira se ele está ligado e liberado.'
export const SEM_FALA = 'Não deu para entender. Fale de novo, mais perto do microfone.'

/**
 * Se dá para ditar neste espaço e se o texto provisório vale a pena: com o modelo no próprio
 * servidor ele sai de graça; numa API, cada pedaço custa, então o texto entra a cada pausa.
 */
export async function preparaDitado(ws: string): Promise<{ motivo: string | null; provisorio: boolean }> {
  const v = await api.voz(ws).catch(() => null)
  // sem resposta, tenta assim mesmo: o erro de verdade vem do ditado
  if (!v) return { motivo: null, provisorio: false }
  if (v.transcreve) return { motivo: null, provisorio: v.local }
  const baixando = v.locais.find((x) => x.situacao.estado === 'baixando')?.situacao
  return {
    motivo:
      baixando?.estado === 'baixando'
        ? `O modelo de voz ainda está baixando (${Math.floor((100 * baixando.feitos) / Math.max(1, baixando.total))}%).`
        : 'A voz ainda não vira texto aqui. Escolha um motor em Ajustes › IA e uso › Voz.',
    provisorio: false,
  }
}

/** Junta o som do microfone em pedaços de umas 2 mil amostras, fora da linha principal. */
const PROCESSADOR = `registerProcessor('broto-microfone', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(entradas) {
    const c = entradas[0] && entradas[0][0]
    if (c) for (let i = 0; i < c.length; i++) {
      this.b[this.n++] = c[i]
      if (this.n === this.b.length) { this.port.postMessage(this.b); this.b = new Float32Array(2048); this.n = 0 }
    }
    return true
  }
})`

/** Abre o microfone e chama `recebe` com o som cru, na taxa do aparelho. Devolve como fechar. */
async function abreMicrofone(recebe: (x: Float32Array, taxa: number) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined')
    throw new Error('Este navegador não grava áudio.')
  const stream = await navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .catch(() => {
      throw new Error('Sem acesso ao microfone. Libere nas permissões do navegador.')
    })
  const solta = marcaMicrofone()
  const fecha = await ouveFluxo(stream, recebe).catch((e) => {
    solta()
    throw e
  })
  return () => {
    fecha()
    solta()
  }
}

/**
 * Passa o som de um fluxo (microfone, ou o áudio da chamada) para `recebe`, cru e na taxa do
 * aparelho, em pedaços de umas 2 mil amostras. Devolve como fechar: solta o fluxo junto.
 */
export async function ouveFluxo(
  stream: MediaStream,
  recebe: (x: Float32Array, taxa: number) => void,
): Promise<() => void> {
  const ctx = new AudioContext()
  const fonte = ctx.createMediaStreamSource(stream)
  let no: AudioNode
  try {
    const url = URL.createObjectURL(new Blob([PROCESSADOR], { type: 'text/javascript' }))
    await ctx.audioWorklet.addModule(url)
    URL.revokeObjectURL(url)
    const w = new AudioWorkletNode(ctx, 'broto-microfone')
    w.port.onmessage = (e) => recebe(e.data as Float32Array, ctx.sampleRate)
    no = w
  } catch {
    // navegador sem AudioWorklet: o processador antigo, na linha principal, faz o mesmo
    const p = ctx.createScriptProcessor(4096, 1, 1)
    p.onaudioprocess = (e) => recebe(e.inputBuffer.getChannelData(0).slice(), ctx.sampleRate)
    no = p
  }
  fonte.connect(no)
  // sem saída ligada, alguns navegadores não chamam o processador; o ganho zero não deixa ecoar
  const mudo = ctx.createGain()
  mudo.gain.value = 0
  no.connect(mudo).connect(ctx.destination)
  await ctx.resume().catch(() => {})
  return () => {
    for (const t of stream.getTracks()) t.stop()
    fonte.disconnect()
    no.disconnect()
    void ctx.close().catch(() => {})
  }
}

interface Sessao {
  ws: string
  fecha: () => void
  fatiador: Fatiador
  reamostrador: Reamostrador | null
  /** trechos fechados esperando virar texto, em ordem */
  fila: { i: number; audio: Float32Array }[]
  /** o texto de cada trecho, pela ordem em que foram ditos */
  ditos: string[]
  /** número do próximo trecho a fechar: é a ele que o provisório pertence */
  proximo: number
  provisorio: string
  /** tamanho do trecho aberto da última vez que virou provisório */
  provisorioDe: number
  provisorioEm: number
  comProvisorio: boolean
  emVoo: boolean
  inicio: number
  recebeuSom: boolean
  erro: string | null
  terminando: boolean
  aoFicarOciosa: (() => void) | null
}

/**
 * Ditado ao vivo: o microfone fica aberto, a fala é cortada nas pausas e cada trecho vira texto
 * enquanto a pessoa continua falando. `aoMudar` recebe o texto até agora; `aoAcabar`, o final.
 */
export function useDitadoAoVivo(o: {
  aoMudar: (texto: string) => void
  aoAcabar: (texto: string) => void
  aoErro: (mensagem: string) => void
}) {
  const [estado, setEstado] = useState<'parado' | 'ouvindo' | 'terminando'>('parado')
  const [decorrido, setDecorrido] = useState(0)
  const s = useRef<Sessao | null>(null)
  const cb = useRef(o)
  cb.current = o
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null)

  const paraRelogio = () => {
    if (relogio.current) clearInterval(relogio.current)
    relogio.current = null
  }
  // ao sair da tela, solta o microfone e esquece o que estava a caminho
  useSoltaMicrofoneAoSair(() => {
    if (relogio.current) clearInterval(relogio.current)
    s.current?.fecha()
    s.current = null
  })

  const mostra = (x: Sessao) => {
    if (s.current === x) cb.current.aoMudar(juntaDitos([...x.ditos, x.provisorio]))
  }

  /** Manda o próximo pedaço para o servidor: primeiro os trechos fechados, depois o provisório. */
  const bombeia = (x: Sessao) => {
    if (x.emVoo || s.current !== x) return
    const t = x.fila.shift()
    if (t) {
      x.emVoo = true
      api
        .dita(x.ws, codificaWav(t.audio, TAXA_DITADO))
        .then((dito) => {
          x.ditos[t.i] = dito
          // o provisório era deste trecho: agora o texto de verdade toma o lugar
          if (t.i >= x.proximo - 1 && !x.fila.length) x.provisorio = ''
        })
        .catch((e) => {
          x.ditos[t.i] = ''
          x.erro ??= (e as Error).message
        })
        .finally(() => {
          x.emVoo = false
          mostra(x)
          bombeia(x)
        })
      return
    }
    if (x.terminando) {
      x.aoFicarOciosa?.()
      return
    }
    // o trecho em andamento, de novo a cada segundo, enquanto cresce
    const aberto = x.comProvisorio && Date.now() - x.provisorioEm > 900 ? x.fatiador.aberto() : null
    if (!aberto || aberto.length < TAXA_DITADO * 0.6 || aberto.length - x.provisorioDe < TAXA_DITADO * 0.4)
      return
    const de = x.proximo
    x.emVoo = true
    x.provisorioEm = Date.now()
    x.provisorioDe = aberto.length
    api
      .dita(x.ws, codificaWav(aberto, TAXA_DITADO))
      .then((dito) => {
        // o trecho pode ter fechado enquanto isso: aí o texto dele já vem pela fila
        if (x.proximo === de) x.provisorio = dito
      })
      .catch(() => {})
      .finally(() => {
        x.emVoo = false
        mostra(x)
        bombeia(x)
      })
  }

  const recebe = (x: Sessao, cru: Float32Array, taxa: number) => {
    if (s.current !== x || x.terminando) return
    x.reamostrador ??= new Reamostrador(taxa)
    const som = x.reamostrador.empurra(cru)
    if (!x.recebeuSom && som.some((v) => v !== 0)) x.recebeuSom = true
    for (const audio of x.fatiador.empurra(som)) {
      x.fila.push({ i: x.proximo++, audio })
      x.provisorioDe = 0
    }
    bombeia(x)
  }

  const comeca = async (ws: string) => {
    if (s.current) return
    const { motivo, provisorio } = await preparaDitado(ws)
    if (motivo) return cb.current.aoErro(motivo)
    const x: Sessao = {
      ws,
      fecha: () => {},
      fatiador: new Fatiador(),
      reamostrador: null,
      fila: [],
      ditos: [],
      proximo: 0,
      provisorio: '',
      provisorioDe: 0,
      provisorioEm: 0,
      comProvisorio: provisorio,
      emVoo: false,
      inicio: Date.now(),
      recebeuSom: false,
      erro: null,
      terminando: false,
      aoFicarOciosa: null,
    }
    s.current = x
    try {
      x.fecha = await abreMicrofone((cru, taxa) => recebe(x, cru, taxa))
    } catch (e) {
      s.current = null
      return cb.current.aoErro((e as Error).message)
    }
    // cancelado enquanto o navegador pedia a permissão
    if (s.current !== x) return x.fecha()
    x.inicio = Date.now()
    setEstado('ouvindo')
    setDecorrido(0)
    relogio.current = setInterval(() => {
      const d = Date.now() - x.inicio
      setDecorrido(d)
      bombeia(x)
      if (d >= LIMITE_DITADO_MS) void termina()
    }, 250)
  }

  /** Fecha o microfone, espera os últimos trechos virarem texto e entrega o resultado. */
  const termina = async () => {
    const x = s.current
    if (!x || x.terminando) return
    x.terminando = true
    paraRelogio()
    x.fecha()
    setEstado('terminando')
    const ultimo = x.fatiador.fecha()
    if (ultimo) x.fila.push({ i: x.proximo++, audio: ultimo })
    await new Promise<void>((ok) => {
      x.aoFicarOciosa = ok
      bombeia(x)
    })
    if (s.current !== x) return
    s.current = null
    setEstado('parado')
    const texto = juntaDitos(x.ditos)
    if (texto) cb.current.aoAcabar(texto)
    if (x.erro) cb.current.aoErro(x.erro)
    else if (!texto) cb.current.aoErro(x.recebeuSom ? SEM_FALA : SEM_SOM)
  }

  /** Larga tudo: o microfone fecha e o que estava a caminho é esquecido. */
  const cancela = () => {
    paraRelogio()
    s.current?.fecha()
    s.current = null
    setEstado('parado')
  }

  return { estado, decorrido, comeca, termina, cancela }
}
