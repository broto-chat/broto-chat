import { existsSync, lstatSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** A pasta das cópias: a mesma da cópia da noite da VPS. */
export const pastaDasCopias = (dataDir: string) => join(dataDir, 'copias')

/** O nome de uma cópia, como o timer da noite usa: `broto-AAAA-MM-DD_HH-MM-SS.db`, hora UTC. */
export function nomeDaCopia(agora = Date.now()): string {
  const d = new Date(agora).toISOString()
  return `broto-${d.slice(0, 10)}_${d.slice(11, 19).replaceAll(':', '-')}.db`
}

const COPIA = /^broto-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.db$/

export interface CopiaNoServidor {
  nome: string
  bytes: number
  em: number
}

/** As cópias da pasta, da mais nova para a mais velha. Só os arquivos com o nome de cópia. */
export function listaCopias(pasta: string): CopiaNoServidor[] {
  if (!existsSync(pasta)) return []
  return readdirSync(pasta)
    .filter((n) => COPIA.test(n))
    .map((nome) => {
      const s = statSync(join(pasta, nome))
      return { nome, bytes: s.size, em: s.mtimeMs }
    })
    .sort((a, b) => b.em - a.em)
}

/** Apaga as cópias mais velhas, deixando as `manter` mais novas. Devolve quanto liberou. */
export function apagaCopiasAntigas(pasta: string, manter: number): { apagadas: number; bytes: number } {
  const velhas = listaCopias(pasta).slice(Math.max(1, manter))
  for (const c of velhas) rmSync(join(pasta, c.nome), { force: true })
  return { apagadas: velhas.length, bytes: velhas.reduce((n, c) => n + c.bytes, 0) }
}

/**
 * Quanto ocupa uma pasta, somando os arquivos (sem seguir atalhos). Para cedo depois de `limite`
 * entradas, para não travar o servidor numa pasta enorme: aí o número é "pelo menos".
 */
export function tamanhoDaPasta(pasta: string, limite = 200_000): { bytes: number; completo: boolean } {
  let bytes = 0
  let vistos = 0
  const pilha = [pasta]
  while (pilha.length) {
    const atual = pilha.pop() as string
    let nomes: string[]
    try {
      nomes = readdirSync(atual)
    } catch {
      continue
    }
    for (const n of nomes) {
      if (++vistos > limite) return { bytes, completo: false }
      const caminho = join(atual, n)
      try {
        const s = lstatSync(caminho)
        if (s.isDirectory()) pilha.push(caminho)
        else if (s.isFile()) bytes += s.size
      } catch {
        // apagado no meio da conta
      }
    }
  }
  return { bytes, completo: true }
}

export interface OcupacaoDoServidor {
  partes: {
    id: 'banco' | 'copias' | 'arquivos' | 'agentes' | 'voz' | 'outros'
    nome: string
    bytes: number
  }[]
  /** quanto apagar as cópias antigas (deixando as 2 mais novas) libera */
  copiasAntigas: number
  completo: boolean
}

/** O que ocupa a pasta de dados, por parte: o banco, as cópias, os arquivos, as pastas dos agentes e a voz. */
export function ocupacao(dataDir: string): OcupacaoDoServidor {
  const conhecidas: [OcupacaoDoServidor['partes'][number]['id'], string, string][] = [
    ['copias', 'Cópias do banco', 'copias'],
    ['arquivos', 'Arquivos das conversas', 'anexos'],
    ['agentes', 'Pastas dos agentes', 'agentes'],
    ['voz', 'Modelos de voz', 'voz'],
  ]
  let completo = true
  const partes: OcupacaoDoServidor['partes'] = []
  let banco = 0
  for (const f of ['broto.db', 'broto.db-wal', 'broto.db-shm'])
    try {
      banco += statSync(join(dataDir, f)).size
    } catch {
      // sem o arquivo
    }
  partes.push({ id: 'banco', nome: 'Banco', bytes: banco })
  for (const [id, nome, pasta] of conhecidas) {
    const t = tamanhoDaPasta(join(dataDir, pasta))
    completo &&= t.completo
    partes.push({ id, nome, bytes: t.bytes })
  }
  const total = tamanhoDaPasta(dataDir)
  completo &&= total.completo
  const somadas = partes.reduce((n, p) => n + p.bytes, 0)
  partes.push({ id: 'outros', nome: 'Outros', bytes: Math.max(0, total.bytes - somadas) })
  const copiasAntigas = listaCopias(pastaDasCopias(dataDir))
    .slice(2)
    .reduce((n, c) => n + c.bytes, 0)
  return { partes: partes.sort((a, b) => b.bytes - a.bytes), copiasAntigas, completo }
}
