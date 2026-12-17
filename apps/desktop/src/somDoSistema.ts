/**
 * O som do sistema das reuniões no Mac: o ajudante `broto-som` (Swift) captura o áudio do Mac por
 * uma tap do CoreAudio e refaz a captura sozinho quando a saída muda, o formato muda, o áudio do
 * Mac reinicia ou a captura para com algum app tocando. Aqui ele é ligado quando a página começa
 * uma reunião e desligado quando ela termina; o áudio e o estado vão para a página.
 *
 * Sem Electron: o `spawn` e quem recebe vêm de fora, para os testes.
 */
import type { ChildProcessWithoutNullStreams } from 'node:child_process'

export type EstadoSom = 'ouvindo' | 'religando' | 'sem-permissao' | 'indisponivel'

export type LinhaSom =
  | { tipo: 'estado'; estado: EstadoSom; fone: boolean; motivo?: string }
  | { tipo: 'audio'; ms: number; pcm: Buffer }

const ESTADOS: EstadoSom[] = ['ouvindo', 'religando', 'sem-permissao', 'indisponivel']

/** Uma linha do ajudante; o que não se entende vira null. */
export function leLinhaSom(linha: string): LinhaSom | null {
  let o: unknown
  try {
    o = JSON.parse(linha)
  } catch {
    return null
  }
  if (typeof o !== 'object' || o === null) return null
  const x = o as Record<string, unknown>
  if (x.tipo === 'estado' && ESTADOS.includes(x.estado as EstadoSom))
    return {
      tipo: 'estado',
      estado: x.estado as EstadoSom,
      fone: x.fone === true,
      ...(typeof x.motivo === 'string' ? { motivo: x.motivo.slice(0, 200) } : {}),
    }
  if (x.tipo === 'audio' && typeof x.ms === 'number' && Number.isFinite(x.ms) && typeof x.pcm === 'string') {
    const pcm = Buffer.from(x.pcm, 'base64')
    // PCM de 16 bits: número par de bytes, e no máximo 2 s por bloco
    if (pcm.length % 2 !== 0 || pcm.length > 64_000) return null
    return { tipo: 'audio', ms: Math.max(0, Math.round(x.ms)), pcm }
  }
  return null
}

export interface OpcoesSom {
  /** liga o ajudante; null quando não há ajudante neste Mac */
  liga: () => ChildProcessWithoutNullStreams | null
  aoEstado: (e: Extract<LinhaSom, { tipo: 'estado' }>) => void
  aoAudio: (ms: number, pcm: Buffer) => void
}

/** Um ajudante por vez, ligado só durante a reunião. */
export class SomDoSistema {
  private proc: ChildProcessWithoutNullStreams | null = null
  private sobra = ''

  constructor(private readonly o: OpcoesSom) {}

  get ligado() {
    return this.proc !== null
  }

  comeca(): boolean {
    if (this.proc) return true
    const p = this.o.liga()
    if (!p) return false
    this.proc = p
    this.sobra = ''
    p.stdout.setEncoding('utf8')
    p.stdout.on('data', (pedaco: string) => {
      this.sobra += pedaco
      // linha gigante sem fim é lixo: descarta para não crescer sem limite
      if (this.sobra.length > 1_000_000 && !this.sobra.includes('\n')) this.sobra = ''
      let i = this.sobra.indexOf('\n')
      while (i >= 0) {
        const linha = this.sobra.slice(0, i)
        this.sobra = this.sobra.slice(i + 1)
        const l = leLinhaSom(linha)
        if (l?.tipo === 'estado') this.o.aoEstado(l)
        else if (l?.tipo === 'audio') this.o.aoAudio(l.ms, l.pcm)
        i = this.sobra.indexOf('\n')
      }
    })
    p.stderr.resume()
    p.on('exit', () => {
      if (this.proc !== p) return
      this.proc = null
      // o ajudante saiu no meio da reunião: a página volta a captar pelo navegador
      this.o.aoEstado({
        tipo: 'estado',
        estado: 'indisponivel',
        fone: false,
        motivo: 'O ajudante de som fechou.',
      })
    })
    p.on('error', () => {})
    p.stdin.on('error', () => {})
    p.stdin.write('{"tipo":"comeca"}\n')
    return true
  }

  para() {
    const p = this.proc
    if (!p) return
    this.proc = null
    try {
      p.stdin.write('{"tipo":"encerra"}\n')
      p.stdin.end()
    } catch {
      // já saiu
    }
    const t = setTimeout(() => p.kill(), 2000)
    p.once('exit', () => clearTimeout(t))
  }
}
