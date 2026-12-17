// Fronteiras entre pacotes: cada app e pacote só importa o que a tabela abaixo deixa.
// A regra está escrita no AGENTS.md ("Fronteiras entre pacotes"). Sem rede, sem dependência.
// Uso: bun scripts/fronteiras.ts   (sai com 1 se achar import fora da regra)
import { readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

// Quem pode importar quem, pelo diretório do workspace. O que não está na lista é proibido.
export const PERMITIDO: Record<string, string[]> = {
  'packages/tipos': [],
  'packages/tokens': [],
  'packages/config': ['packages/tipos'],
  'packages/db': ['packages/tipos', 'packages/config'],
  'packages/motor': ['packages/tipos', 'packages/config', 'packages/db'],
  'apps/server': ['packages/tipos', 'packages/config', 'packages/db', 'packages/motor', 'packages/tokens'],
  'apps/web': ['packages/tipos', 'packages/tokens', 'packages/mascote'],
  'apps/mobile': ['packages/tipos', 'packages/tokens', 'packages/mascote'],
  'packages/mascote': ['packages/tipos'],
  'apps/desktop': ['packages/tipos', 'packages/config'],
  'apps/maquina': ['packages/tipos', 'packages/config'],
  'apps/broto': ['apps/maquina', 'packages/tipos', 'packages/config'],
}

export const SO_IMPORTA: { arquivos: RegExp; pode: string[]; quem: string }[] = [
  {
    arquivos: /^apps\/desktop\/src\/preload[^/]*\.ts$/,
    pode: ['electron', '@broto/tipos'],
    quem: 'preload do app de computador',
  },
]

const restricaoDe = (arquivo: string) =>
  arquivo.endsWith('.test.ts') ? undefined : SO_IMPORTA.find((r) => r.arquivos.test(arquivo))

const podeImportar = (pode: string[], especificador: string) =>
  pode.some((p) => especificador === p || especificador.startsWith(`${p}/`))

// Exceções conhecidas, arquivo importado por arquivo. Cada uma precisa de motivo e de issue para sair.
export interface Excecao {
  de: string
  para: string
  motivo: string
  ate: string
}

export const EXCECOES: Excecao[] = [
  {
    de: 'apps/server/src/maquinas.test.ts',
    para: 'apps/maquina/src/',
    motivo: 'teste de ponta a ponta do servidor com o cliente da máquina de verdade',
    ate: '2027-06-30',
  },
]

const dataIso = (s: string) => {
  const t = Date.parse(`${s}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(t) && new Date(t).toISOString().startsWith(s)
}

export function excecoesVencidas(excecoes: Excecao[], hoje: string): string[] {
  return excecoes.flatMap((e) => {
    const qual = `${e.de} importa ${e.para} (${e.motivo})`
    if (!dataIso(e.ate)) return [`Exceção sem validade em data ISO (AAAA-MM-DD): ${qual}, ate "${e.ate}".`]
    if (e.ate < hoje)
      return [
        `Exceção vencida em ${e.ate}: ${qual}. Resolva o import ou, com motivo na issue, renove a data em EXCECOES.`,
      ]
    return []
  })
}

// `para` termina em / quando vale para a pasta inteira; senão é o arquivo, sem extensão.
const casa = (alvo: string, para: string) => (para.endsWith('/') ? alvo.startsWith(para) : alvo === para)

const NOMES: Record<string, string> = {
  '@broto/tipos': 'packages/tipos',
  '@broto/tokens': 'packages/tokens',
  '@broto/config': 'packages/config',
  '@broto/db': 'packages/db',
  '@broto/motor': 'packages/motor',
  '@broto/server': 'apps/server',
  '@broto/web': 'apps/web',
  '@broto/mobile': 'apps/mobile',
  '@broto/mascote': 'packages/mascote',
  '@broto/desktop': 'apps/desktop',
  '@broto/maquina': 'apps/maquina',
  '@broto/cli': 'apps/broto',
}

export type Violacao = { arquivo: string; linha: number; importa: string; destino: string }

export const workspaceDe = (arquivo: string): string | undefined => {
  const m = /^(apps|packages)\/[^/]+/.exec(arquivo)
  return m ? m[0] : undefined
}

// Só o que é import de verdade: import/export ... from '...' (também a linha "} from" de import
// em várias linhas), import '...', import('...') e require('...').
const IMPORT =
  /^\s*(?:import|export|\})[^'"]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]/

export function destinoDe(arquivo: string, especificador: string): string | undefined {
  if (especificador.startsWith('@broto/')) {
    const nome = especificador.split('/').slice(0, 2).join('/')
    return NOMES[nome] ?? nome
  }
  if (!especificador.startsWith('.')) return undefined
  return normalize(join(dirname(arquivo), especificador))
}

export function verificar(arquivo: string, texto: string): Violacao[] {
  const origem = workspaceDe(arquivo)
  if (!origem) return []
  const permitidos = PERMITIDO[origem]
  const restricao = restricaoDe(arquivo)
  const violacoes: Violacao[] = []
  texto.split('\n').forEach((linha, i) => {
    const m = IMPORT.exec(linha)
    const especificador = m?.[1] ?? m?.[2] ?? m?.[3]
    if (!especificador) return
    if (restricao) {
      if (!podeImportar(restricao.pode, especificador))
        violacoes.push({
          arquivo,
          linha: i + 1,
          importa: especificador,
          destino: `${restricao.quem} só importa ${restricao.pode.join(' e ')}`,
        })
      return
    }
    const caminho = destinoDe(arquivo, especificador)
    if (!caminho) return
    // package.json (versão) pode ser lido de qualquer lugar.
    if (caminho.endsWith('package.json')) return
    const destino = workspaceDe(caminho) ?? (especificador.startsWith('@broto/') ? caminho : undefined)
    if (!destino || destino === origem) return
    if (permitidos?.includes(destino)) return
    const alvo = caminho.replace(/\.tsx?$/, '')
    if (EXCECOES.some((e) => arquivo.startsWith(e.de) && casa(alvo, e.para))) return
    violacoes.push({ arquivo, linha: i + 1, importa: especificador, destino })
  })
  return violacoes
}

if (import.meta.main) {
  const lista = Bun.spawnSync(['git', 'ls-files', '-z', 'apps', 'packages'])
    .stdout.toString()
    .split('\0')
    .filter((f) => /\.(ts|tsx|mts|js|mjs)$/.test(f))
  const desconhecidos = new Set<string>()
  const violacoes: Violacao[] = []
  for (const f of lista) {
    const ws = workspaceDe(f)
    if (ws && !(ws in PERMITIDO)) desconhecidos.add(ws)
    violacoes.push(...verificar(f, readFileSync(f, 'utf8')))
  }
  const vencidas = excecoesVencidas(EXCECOES, new Date().toISOString().slice(0, 10))
  for (const ws of desconhecidos) console.error(`${ws}: pacote novo fora da tabela de fronteiras`)
  for (const v of vencidas) console.error(v)
  for (const v of violacoes) console.error(`${v.arquivo}:${v.linha} importa ${v.importa} (${v.destino})`)
  if (violacoes.length || desconhecidos.size || vencidas.length) {
    console.error(
      '\nFora da regra de fronteiras (AGENTS.md). Ajuste o import ou a tabela em scripts/fronteiras.ts.',
    )
    process.exit(1)
  }
  console.log(`Fronteiras ok em ${lista.length} arquivos.`)
}
