/**
 * Transcrição neste servidor, de graça e sem rede depois de baixar: o sherpa-onnx roda o modelo
 * (Parakeet TDT v3 ou Whisper Small) na CPU. O binário nativo e o modelo vêm da internet na primeira
 * vez, com versão e hash fixos, e ficam na pasta de dados. Assim funciona igual no Docker, no código
 * e no executável compilado, que não tem node_modules.
 */
import { createHash } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { mkdir, open, rename, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { arch, availableParallelism, platform } from 'node:os'
import { join } from 'node:path'
import {
  type CatalogoVozLocal,
  type EstadoModeloVoz,
  MODELOS_VOZ_LOCAIS,
  type ModeloVozLocal,
} from '@broto/tipos'

const VERSAO_SHERPA = '2.0.4'

/** O pacote nativo de cada plataforma no registro do npm, com o sha512 do .tgz. */
const PACOTES_SHERPA: Record<string, { sha512: string; bytes: number }> = {
  'darwin-arm64': {
    sha512: 's4NckU2HXB+cdWVELMnSGcTEzPUXB4lHGipESIuCWnUdsLWE68YmGuxczykgaWqci5uHFp2Szd19YRcjsSAv4Q==',
    bytes: 36_968_201,
  },
  'darwin-x64': {
    sha512: '5xy7EAeHETMxumpvH9XVNCu6ObK9SuSdqgYUoU73Ov3POAh7VM0axUGjPrfenRrdfkoomcs2jaTg48NvHama1Q==',
    bytes: 40_578_989,
  },
  'linux-x64': {
    sha512: 'jN2ZD8zg7WNLJtE9+qBytyQ6okyppEEfnjOZYE2dRQL1fLlfCwpA94y2W1RoF99dI6KxYHanvWILIqs0jsRSBQ==',
    bytes: 36_196_172,
  },
  'linux-arm64': {
    sha512: 'iou2bxfwlEhQ+mx5D44dBL3RtpkZGdPmpFUrNEy2wORZRVJHZKSI4o+GyafWw/IkCpRF9eCGGZtFM0K1Nx6eMA==',
    bytes: 42_987_615,
  },
  'win-x64': {
    sha512: 'Lf1A2KpglbuiGpGDZYmZmsCmo52VzpKJD/3UU2ZGbva1vx2SdrOy6regSTJEJ5+qLS+eyJTYZ6O78gwWNFPR3g==',
    bytes: 24_531_005,
  },
  'win-arm64': {
    sha512: 'kYLuNMj2Gl+smZhqwrxeVa1t+TyM4Q/flcQ05aAWgt9xZp82augzRZCOozrROZ+Ez/z4teI1d92KmNp5tB/lww==',
    bytes: 24_467_521,
  },
}

/** "darwin-arm64", "linux-x64", "win-x64"…; null quando não há pacote nativo para esta máquina. */
export function plataformaSherpa(p: string = platform(), a: string = arch()): string | null {
  const nome = `${p === 'win32' ? 'win' : p}-${a}`
  return PACOTES_SHERPA[nome] ? nome : null
}

/**
 * O áudio de um WAV PCM de 16 bits em amostras de -1 a 1, misturando os canais em um.
 * null quando não é WAV ou não é PCM de 16 bits.
 */
export function lePcm(wav: Uint8Array): { amostras: Float32Array; taxa: number } | null {
  if (wav.length < 44) return null
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  const tag = (i: number) =>
    String.fromCharCode(wav[i] ?? 0, wav[i + 1] ?? 0, wav[i + 2] ?? 0, wav[i + 3] ?? 0)
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null
  let canais = 0
  let taxa = 0
  let bits = 0
  let formato = 0
  for (let i = 12; i + 8 <= wav.length; ) {
    const id = tag(i)
    const tamanho = v.getUint32(i + 4, true)
    const inicio = i + 8
    if (id === 'fmt ' && inicio + 16 <= wav.length) {
      formato = v.getUint16(inicio, true)
      canais = v.getUint16(inicio + 2, true)
      taxa = v.getUint32(inicio + 4, true)
      bits = v.getUint16(inicio + 14, true)
    } else if (id === 'data') {
      if (formato !== 1 || bits !== 16 || canais < 1 || !taxa) return null
      const fim = Math.min(wav.length, inicio + tamanho)
      const quadros = Math.floor((fim - inicio) / (2 * canais))
      const amostras = new Float32Array(quadros)
      for (let q = 0; q < quadros; q++) {
        let soma = 0
        for (let c = 0; c < canais; c++) soma += v.getInt16(inicio + (q * canais + c) * 2, true)
        amostras[q] = soma / canais / 32768
      }
      return { amostras, taxa }
    }
    i = inicio + tamanho + (tamanho % 2)
  }
  return null
}

/** O que o servidor usa do binário do sherpa-onnx. */
export interface AddonSherpa {
  createOfflineRecognizerAsync(config: unknown): Promise<unknown>
  createOfflineStream(reconhecedor: unknown): unknown
  acceptWaveformOffline(fluxo: unknown, onda: { samples: Float32Array; sampleRate: number }): void
  decodeOfflineStreamAsync(reconhecedor: unknown, fluxo: unknown): Promise<string>
}

export interface OpcoesVozLocal {
  dataDir: string
  /** fetch dos downloads (os testes trocam) */
  busca?: typeof fetch
  /** carrega o binário nativo de um caminho (os testes trocam) */
  carregaAddon?: (caminho: string) => AddonSherpa
  /** abre um .tgz numa pasta (os testes trocam) */
  extrai?: (tgz: string, destino: string) => Promise<void>
  /** quanto tempo parado antes de soltar o modelo da memória */
  ociosoMs?: number
  plataforma?: string | null
  /** troca o catálogo de modelos e o pacote nativo (os testes, que não baixam o de verdade) */
  catalogo?: CatalogoVozLocal[]
  pacote?: { sha512: string; bytes: number }
  log?: { warn: (msg: string, dados?: Record<string, unknown>) => void }
}

const extraiComTar = async (tgz: string, destino: string) => {
  const p = Bun.spawn(['tar', '-xzf', tgz, '-C', destino], { stdout: 'ignore', stderr: 'pipe' })
  if ((await p.exited) !== 0)
    throw new Error(`não deu para abrir o pacote: ${(await new Response(p.stderr).text()).trim()}`)
}

const carregaComRequire = (caminho: string) => createRequire(import.meta.url)(caminho) as AddonSherpa

export class VozLocal {
  private readonly busca: typeof fetch
  private readonly carregaAddon: (caminho: string) => AddonSherpa
  private readonly extrai: (tgz: string, destino: string) => Promise<void>
  private readonly ociosoMs: number
  private readonly plataforma: string | null
  private readonly baixando = new Map<ModeloVozLocal, { feitos: number; total: number }>()
  private readonly erros = new Map<ModeloVozLocal, string>()
  private addon: AddonSherpa | null = null
  private carregado: { id: ModeloVozLocal; reconhecedor: Promise<unknown> } | null = null
  private fila: Promise<unknown> = Promise.resolve()
  private relogio: ReturnType<typeof setTimeout> | null = null

  constructor(private readonly o: OpcoesVozLocal) {
    this.busca = o.busca ?? fetch
    this.carregaAddon = o.carregaAddon ?? carregaComRequire
    this.extrai = o.extrai ?? extraiComTar
    this.ociosoMs = o.ociosoMs ?? 10 * 60_000
    this.plataforma = o.plataforma === undefined ? plataformaSherpa() : o.plataforma
  }

  /** os modelos que este servidor oferece */
  get modelos(): ModeloVozLocal[] {
    return (this.o.catalogo ?? MODELOS_VOZ_LOCAIS).map((m) => m.id)
  }

  /** se esta máquina tem um binário do sherpa-onnx para baixar */
  get disponivel() {
    return this.plataforma !== null
  }

  private pastaRuntime() {
    return join(this.o.dataDir, 'voz', 'runtime', `sherpa-${VERSAO_SHERPA}-${this.plataforma}`)
  }
  private caminhoAddon() {
    return join(this.pastaRuntime(), 'package', 'sherpa-onnx.node')
  }
  private pastaModelo(id: ModeloVozLocal) {
    return join(this.o.dataDir, 'voz', 'modelos', id)
  }
  private catalogo(id: ModeloVozLocal): CatalogoVozLocal {
    const m = (this.o.catalogo ?? MODELOS_VOZ_LOCAIS).find((x) => x.id === id)
    if (!m) throw new Error('Modelo de voz desconhecido.')
    return m
  }
  private arquivoPronto(caminho: string, bytes: number) {
    try {
      return statSync(caminho).size === bytes
    } catch {
      return false
    }
  }
  private runtimePronto() {
    return existsSync(this.caminhoAddon())
  }
  /** só os arquivos que passaram pelo hash ganham o nome final; aqui basta conferir o tamanho */
  private modeloPronto(id: ModeloVozLocal) {
    const m = this.catalogo(id)
    return m.arquivos.every((a) => this.arquivoPronto(join(this.pastaModelo(id), a.nome), a.bytes))
  }

  situacao(id: ModeloVozLocal): EstadoModeloVoz {
    const b = this.baixando.get(id)
    if (b) return { estado: 'baixando', feitos: b.feitos, total: b.total }
    const erro = this.erros.get(id)
    if (erro) return { estado: 'erro', motivo: erro }
    return this.disponivel && this.runtimePronto() && this.modeloPronto(id)
      ? { estado: 'pronto' }
      : { estado: 'ausente' }
  }

  pronto(id: ModeloVozLocal) {
    return this.situacao(id).estado === 'pronto'
  }

  /** Começa a baixar em segundo plano; quem quer saber do progresso lê `situacao`. */
  baixa(id: ModeloVozLocal) {
    if (!this.disponivel) throw new Error('Este servidor não roda modelos de voz locais.')
    if (this.baixando.has(id) || this.pronto(id)) return
    this.erros.delete(id)
    const m = this.catalogo(id)
    const pasta = this.pastaModelo(id)
    const faltam = m.arquivos.filter((a) => !this.arquivoPronto(join(pasta, a.nome), a.bytes))
    const pacote =
      this.o.pacote ?? (PACOTES_SHERPA[this.plataforma as string] as { sha512: string; bytes: number })
    const semRuntime = !this.runtimePronto()
    const total = faltam.reduce((s, a) => s + a.bytes, 0) + (semRuntime ? pacote.bytes : 0)
    const progresso = { feitos: 0, total }
    this.baixando.set(id, progresso)
    void (async () => {
      try {
        if (semRuntime) await this.baixaRuntime(pacote.sha512, pacote.bytes, progresso)
        await mkdir(pasta, { recursive: true })
        for (const a of faltam) {
          const url = `https://huggingface.co/${m.repositorio}/resolve/${m.revisao}/${a.nome}`
          await this.baixaArquivo(url, join(pasta, a.nome), 'sha256', a.sha256, 'hex', progresso, a.bytes)
        }
      } catch (e) {
        this.erros.set(id, (e as Error).message)
        this.o.log?.warn('download do modelo de voz falhou', { modelo: id, erro: String(e) })
      } finally {
        this.baixando.delete(id)
      }
    })()
  }

  private async baixaRuntime(sha512: string, bytes: number, progresso: { feitos: number; total: number }) {
    const pasta = this.pastaRuntime()
    const nome = `sherpa-onnx-${this.plataforma}`
    const tgz = `${pasta}.tgz`
    await mkdir(join(pasta, '..'), { recursive: true })
    await this.baixaArquivo(
      `https://registry.npmjs.org/${nome}/-/${nome}-${VERSAO_SHERPA}.tgz`,
      tgz,
      'sha512',
      sha512,
      'base64',
      progresso,
      bytes,
    )
    const parcial = `${pasta}.parcial`
    await rm(parcial, { recursive: true, force: true })
    await mkdir(parcial, { recursive: true })
    try {
      await this.extrai(tgz, parcial)
      await rm(pasta, { recursive: true, force: true })
      await rename(parcial, pasta)
    } finally {
      await rm(tgz, { force: true })
      await rm(parcial, { recursive: true, force: true })
    }
  }

  /** Baixa para um .parcial conferindo o hash; só com o hash certo o arquivo ganha o nome final. */
  private async baixaArquivo(
    url: string,
    destino: string,
    algoritmo: 'sha256' | 'sha512',
    esperado: string,
    formato: 'hex' | 'base64',
    progresso: { feitos: number; total: number },
    estimado: number,
  ) {
    const parcial = `${destino}.parcial`
    const r = await this.busca(url, { redirect: 'follow' })
    if (!r.ok || !r.body) throw new Error(`o download respondeu ${r.status}`)
    // o tamanho de verdade acerta a barra (o do pacote nativo é só uma estimativa)
    const real = Number(r.headers.get('content-length'))
    if (real > 0) progresso.total += real - estimado
    const hash = createHash(algoritmo)
    const f = await open(parcial, 'w', 0o600)
    try {
      const leitor = r.body.getReader()
      for (;;) {
        const { done, value } = await leitor.read()
        if (done) break
        hash.update(value)
        await f.write(value)
        progresso.feitos += value.length
      }
    } catch (e) {
      throw new Error(`o download parou no meio: ${(e as Error).message}`)
    } finally {
      await f.close()
    }
    if (hash.digest(formato) !== esperado) {
      await rm(parcial, { force: true })
      throw new Error('O arquivo baixado não confere. Tente de novo.')
    }
    await rename(parcial, destino)
  }

  async apaga(id: ModeloVozLocal) {
    if (this.baixando.has(id)) throw new Error('Espere o download terminar.')
    if (this.carregado?.id === id) this.solta()
    this.erros.delete(id)
    await rm(this.pastaModelo(id), { recursive: true, force: true })
  }

  private solta() {
    this.carregado = null
    if (this.relogio) clearTimeout(this.relogio)
    this.relogio = null
  }

  private reconhecedor(id: ModeloVozLocal): Promise<unknown> {
    if (this.carregado?.id === id) return this.carregado.reconhecedor
    this.addon ??= this.carregaAddon(this.caminhoAddon())
    const addon = this.addon
    const m = this.catalogo(id)
    const arq = (n: string) => join(this.pastaModelo(id), n)
    const [a, b, c, d] = m.arquivos.map((x) => arq(x.nome)) as [string, string, string, string]
    const comum = { numThreads: Math.min(4, availableParallelism()), provider: 'cpu', debug: 0 }
    const modelConfig =
      m.tipo === 'transducer'
        ? {
            ...comum,
            transducer: { encoder: a, decoder: b, joiner: c },
            tokens: d,
            modelType: 'nemo_transducer',
          }
        : { ...comum, whisper: { encoder: a, decoder: b, language: '', task: 'transcribe' }, tokens: c }
    const reconhecedor = addon.createOfflineRecognizerAsync({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig,
    })
    this.carregado = { id, reconhecedor }
    // se não carregar, a próxima tentativa começa do zero
    reconhecedor.catch(() => {
      if (this.carregado?.reconhecedor === reconhecedor) this.carregado = null
    })
    return reconhecedor
  }

  /** O que foi dito, ou null quando não se entendeu nada. Uma transcrição por vez. */
  transcreve(id: ModeloVozLocal, pcm: { amostras: Float32Array; taxa: number }): Promise<string | null> {
    if (!this.pronto(id)) return Promise.reject(new Error('O modelo de voz ainda não foi baixado.'))
    const vez = this.fila.then(async () => {
      if (this.relogio) clearTimeout(this.relogio)
      try {
        const addon = this.addon ?? this.carregaAddon(this.caminhoAddon())
        this.addon = addon
        const rec = await this.reconhecedor(id)
        const fluxo = addon.createOfflineStream(rec)
        addon.acceptWaveformOffline(fluxo, { samples: pcm.amostras, sampleRate: pcm.taxa })
        const r = JSON.parse(await addon.decodeOfflineStreamAsync(rec, fluxo)) as { text?: string }
        const t = (r.text ?? '').replace(/\s+/g, ' ').trim()
        return t || null
      } finally {
        // parado por um tempo, o modelo sai da memória (são perto de 1 GB)
        this.relogio = setTimeout(() => this.solta(), this.ociosoMs)
        this.relogio.unref?.()
      }
    })
    this.fila = vez.catch(() => {})
    return vez
  }
}
