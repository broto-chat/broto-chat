/**
 * Processos em segundo plano dos agentes (ADR 0080): um servidor de desenvolvimento, um build
 * longo, testes que demoram. O comando roda num grupo de processos próprio, com a saída num
 * arquivo da pasta do agente, e continua depois que a ferramenta volta. O mesmo gerente serve
 * à máquina do agente e à pasta no servidor.
 */
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

export type EstadoProcesso = 'rodando' | 'terminou' | 'parado' | 'perdido'

export interface Processo {
  id: string
  agente: string
  nome: string
  comando: string
  pid: number
  estado: EstadoProcesso
  inicio: number
  fim: number | null
  codigo: number | null
  /** portas que o processo disse que abriu (localhost:3000, porta 5173…) */
  portas: number[]
  /** os nomes das chaves do cofre que ele recebeu e se levou o GitHub do time: a saída é lida mascarada */
  segredos?: string[]
  github?: boolean
}

export interface VistaProcesso extends Processo {
  /** as últimas linhas da saída (stdout e stderr juntos) */
  saida: string
  bytes: number
}

/** Até quantos processos rodando por agente. */
export const MAX_PROCESSOS = 6
/** Acima disto, a saída para de ser gravada (o processo continua). */
const LIMITE_LOG = 20 * 1024 * 1024
const PASTA = '.broto/processos'

/** As portas que a saída anuncia: "localhost:3000", "0.0.0.0:8080", "port 5173", "porta 4000". */
export function portasDaSaida(t: string): number[] {
  const r = new Set<number>()
  for (const m of t.matchAll(/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::\]|\[::1\]):(\d{2,5})\b/g))
    r.add(Number(m[1]))
  for (const m of t.matchAll(/\b(?:port|porta|listening on|escutando)\s*:?\s*(\d{2,5})\b/gi))
    r.add(Number(m[1]))
  return [...r].filter((p) => p >= 80 && p <= 65535).sort((a, b) => a - b)
}

/** O fim de um arquivo, em até `bytes`, cortado na primeira linha inteira. */
function fimDoArquivo(caminho: string, bytes: number) {
  if (!existsSync(caminho)) return { texto: '', tamanho: 0 }
  const tamanho = statSync(caminho).size
  const n = Math.min(bytes, tamanho)
  const buf = Buffer.alloc(n)
  const fd = openSync(caminho, 'r')
  try {
    readSync(fd, buf, 0, n, tamanho - n)
  } finally {
    closeSync(fd)
  }
  let t = buf.toString('utf8')
  if (n < tamanho) t = t.slice(t.indexOf('\n') + 1)
  return { texto: t, tamanho }
}

const vivo = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export class GerenteDeProcessos {
  /** processos desta vida do programa (os de antes ficam no arquivo de estado de cada pasta) */
  private filhos = new Map<string, ReturnType<typeof Bun.spawn>>()

  constructor(private o: { ambiente?: (agente: string) => Record<string, string | undefined> } = {}) {}

  private pastaDe(pasta: string) {
    const p = join(pasta, PASTA)
    mkdirSync(p, { recursive: true })
    return p
  }

  private leEstado(pasta: string): Processo[] {
    try {
      return JSON.parse(readFileSync(join(this.pastaDe(pasta), 'estado.json'), 'utf8')) as Processo[]
    } catch {
      return []
    }
  }

  private gravaEstado(pasta: string, lista: Processo[]) {
    // os 40 mais novos: o resto sai do estado (os logs continuam na pasta)
    writeFileSync(join(this.pastaDe(pasta), 'estado.json'), JSON.stringify(lista.slice(-40), null, 1))
  }

  private atualiza(pasta: string, id: string, f: (p: Processo) => Processo) {
    this.gravaEstado(
      pasta,
      this.leEstado(pasta).map((p) => (p.id === id ? f(p) : p)),
    )
  }

  /** Todos os processos de um agente; quem não está mais vivo e não deixou código vira "perdido". */
  lista(agente: string, pasta: string): Processo[] {
    let mudou = false
    const lista = this.leEstado(pasta).map((p) => {
      if (p.agente !== agente || p.estado !== 'rodando' || this.filhos.has(p.id) || vivo(p.pid)) return p
      mudou = true
      return { ...p, estado: 'perdido' as const, fim: p.fim ?? Date.now() }
    })
    if (mudou) this.gravaEstado(pasta, lista)
    return lista.filter((p) => p.agente === agente)
  }

  inicia(d: {
    agente: string
    pasta: string
    comando: string
    nome?: string
    cwd?: string
    env?: Record<string, string>
    segredos?: string[]
    github?: boolean
  }): Processo {
    const rodando = this.lista(d.agente, d.pasta).filter((p) => p.estado === 'rodando')
    if (rodando.length >= MAX_PROCESSOS)
      throw new Error(`já há ${MAX_PROCESSOS} processos rodando: pare um antes (processo_parar)`)
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const log = join(this.pastaDe(d.pasta), `${id}.log`)
    const fd = openSync(log, 'a')
    const cmd =
      process.platform === 'win32'
        ? ['powershell', '-NoProfile', '-NonInteractive', '-Command', d.comando]
        : ['bash', '-lc', `set -o pipefail\n${d.comando}`]
    let filho: ReturnType<typeof Bun.spawn>
    try {
      filho = Bun.spawn(cmd, {
        cwd: d.cwd ?? d.pasta,
        env: { ...this.o.ambiente?.(d.agente), ...d.env },
        stdin: 'ignore',
        stdout: fd,
        stderr: fd,
        // grupo próprio: parar derruba o comando e tudo o que ele abriu (npm → node → esbuild…)
        ...(process.platform !== 'win32' ? { detached: true } : {}),
      })
    } finally {
      closeSync(fd)
    }
    const p: Processo = {
      id,
      agente: d.agente,
      nome: (d.nome ?? d.comando).slice(0, 80),
      comando: d.comando.slice(0, 2000),
      pid: filho.pid,
      estado: 'rodando',
      inicio: Date.now(),
      fim: null,
      codigo: null,
      portas: [],
      ...(d.segredos?.length ? { segredos: d.segredos.slice(0, 20) } : {}),
      ...(d.github ? { github: true } : {}),
    }
    this.filhos.set(id, filho)
    this.gravaEstado(d.pasta, [...this.leEstado(d.pasta), p])
    void filho.exited.then((codigo) => {
      this.filhos.delete(id)
      this.atualiza(d.pasta, id, (x) => ({
        ...x,
        estado: x.estado === 'parado' ? 'parado' : 'terminou',
        fim: Date.now(),
        codigo: filho.signalCode ? 128 + 15 : codigo,
      }))
    })
    // saída que passa do limite para de ser gravada: o disco não enche com um log infinito
    const vigia = setInterval(() => {
      if (!this.filhos.has(id)) return clearInterval(vigia)
      try {
        if (statSync(log).size > LIMITE_LOG) {
          writeFileSync(log, '\n[broto] saída acima de 20 MB: o resto não foi gravado\n', { flag: 'a' })
          clearInterval(vigia)
        }
      } catch {
        clearInterval(vigia)
      }
    }, 5000)
    vigia.unref?.()
    return p
  }

  /** Estado e o fim da saída; as portas anunciadas ficam gravadas no estado. */
  ve(agente: string, pasta: string, id: string, linhas = 80): VistaProcesso {
    const p = this.lista(agente, pasta).find((x) => x.id === id)
    if (!p) throw new Error('esse processo não existe')
    const arquivo = join(this.pastaDe(pasta), `${id}.log`)
    const { texto, tamanho } = fimDoArquivo(arquivo, 64 * 1024)
    const saida = texto
      .split('\n')
      .slice(-Math.max(1, Math.min(linhas, 400)))
      .join('\n')
    const portas = portasDaSaida(fimDoArquivo(arquivo, 512 * 1024).texto)
    if (portas.join() !== p.portas.join()) this.atualiza(pasta, id, (x) => ({ ...x, portas }))
    return { ...p, portas, saida, bytes: tamanho }
  }

  /** Para o grupo inteiro: TERM e, 5 s depois, KILL no que sobrou. */
  async para(agente: string, pasta: string, id: string): Promise<Processo> {
    const p = this.lista(agente, pasta).find((x) => x.id === id)
    if (!p) throw new Error('esse processo não existe')
    if (p.estado !== 'rodando') return p
    this.atualiza(pasta, id, (x) => ({ ...x, estado: 'parado' }))
    const alvo = process.platform === 'win32' ? p.pid : -p.pid
    try {
      process.kill(alvo, 'SIGTERM')
    } catch {}
    for (let i = 0; i < 50 && vivo(p.pid); i++) await new Promise((r) => setTimeout(r, 100))
    if (vivo(p.pid))
      try {
        process.kill(alvo, 'SIGKILL')
      } catch {}
    if (!this.filhos.has(id)) this.atualiza(pasta, id, (x) => ({ ...x, fim: x.fim ?? Date.now() }))
    return this.lista(agente, pasta).find((x) => x.id === id) as Processo
  }

  /** O servidor ou a máquina vai sair: termina todos os grupos que este gerente abriu. */
  encerra() {
    for (const filho of this.filhos.values())
      try {
        process.kill(-filho.pid, 'SIGTERM')
      } catch {}
  }

  /** Para todos os processos de um agente (a máquina reinicia, o agente sai). */
  async paraTodos(agente: string, pasta: string) {
    for (const p of this.lista(agente, pasta))
      if (p.estado === 'rodando') await this.para(agente, pasta, p.id)
  }
}
