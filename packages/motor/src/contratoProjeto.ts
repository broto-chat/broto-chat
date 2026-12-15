/**
 * O contrato do projeto na pasta do agente: o broto confere regras, catraca e portões do
 * broto.json do repositório e guarda o resultado, para o agente corrigir sozinho antes de abrir
 * PR. A verificação roda com os mesmos comandos do agente, na máquina dele quando tiver.
 */
import {
  ARQUIVO_CONTRATO,
  achadosDaSaida,
  aspas,
  CATRACA_PADRAO,
  type Catraca,
  type ContratoProjeto,
  comandoDaRegra,
  comparaCatraca,
  contaAchados,
  type Mudanca,
  relatorioDasRegras,
  validaContrato,
} from '@broto/tipos/contrato'

export type Rodar = (
  comando: string,
  segundos?: number,
) => Promise<{ codigo: number; saida: string; estouro: 'tempo' | 'saida' | null }>

export interface PortaoRodado {
  nome: string
  ok: boolean
  saida: string
}

export interface Verificacao {
  raiz: string
  sha: string
  /** dono/repositório do remoto origin, quando é do GitHub */
  repositorio: string | null
  ramo: string
  contrato: ContratoProjeto | null
  errosDoContrato: string[]
  piorou: Mudanca[]
  melhorou: Mudanca[]
  relatorioRegras: string
  portoes: PortaoRodado[]
  ok: boolean
}

/** Tentativas de verificação que falharam no mesmo repositório antes de chamar a pessoa. */
export const MAX_TENTATIVAS = 3
const VALIDADE_MS = 6 * 3_600_000
const MARCA = '@@broto-regra '

/** dono/repositório de um endereço do GitHub (https ou ssh). */
export function repositorioDoRemoto(url: string): string | null {
  const m = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url.trim())
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null
}

/** A pasta do comando: o primeiro `cd x &&` (ou `;`), senão a pasta do agente. */
export function pastaDoComando(comando: string): string {
  const m = /^\s*cd\s+("[^"]+"|'[^']+'|[^\s&;|]+)\s*(?:&&|;)/.exec(comando)
  if (!m) return '.'
  return (m[1] as string).replace(/^["']|["']$/g, '')
}

/** Comando que junta um PR pelo gh. */
export const juntaPeloGh = (comando: string) => /(^|[\s;&|(])gh\s+pr\s+merge\b/.test(comando)

/** Ferramenta de app do GitHub que junta PR. */
export const juntaPeloApp = (nome: string) => /(^|__|_)merge_pull_request$/.test(nome)

/**
 * O contrato que vale para juntar é o do ramo principal do remoto, não o da pasta: o agente não
 * sobe o próprio nível de confiança editando o broto.json do ramo dele.
 */
export async function contratoDoPrincipal(rodar: Rodar, raiz: string): Promise<ContratoProjeto | null> {
  const r = await rodar(
    `cd ${aspas(raiz)} && git fetch -q origin 2>/dev/null; for ref in origin/HEAD origin/main origin/master; do git show "$ref:${ARQUIVO_CONTRATO}" 2>/dev/null && break; done`,
    90,
  )
  if (!r.saida.trim()) return null
  try {
    const v = validaContrato(JSON.parse(r.saida))
    return v.ok ? v.contrato : null
  } catch {
    return null
  }
}

/** Entregas e reversões no ramo principal nos últimos 30 dias, pelo histórico do git. */
export async function historicoDoPrincipal(
  rodar: Rodar,
  raiz: string,
): Promise<{ entregas: number; reversoes: number }> {
  const r = await rodar(
    `cd ${aspas(raiz)} && for ref in origin/HEAD origin/main origin/master; do git log "$ref" --since=30.days --no-merges --format=%s 2>/dev/null && break; done`,
  )
  const linhas = r.saida.split('\n').filter((l) => l.trim())
  return { entregas: linhas.length, reversoes: linhas.filter((l) => /^Revert\b|^reverte?\b/i.test(l)).length }
}

/** Comando que abre, deixa pronto ou junta um PR pelo gh. */
export const abrePrPeloGh = (comando: string) => /(^|[\s;&|(])gh\s+pr\s+(create|ready|merge)\b/.test(comando)

/** Ferramenta de app do GitHub que abre ou junta PR. */
export const abrePrPeloApp = (nome: string) => /(^|__|_)(create_pull_request|merge_pull_request)$/.test(nome)

/** Confere o contrato do repositório em `pasta`. Sem broto.json, devolve contrato nulo e ok. */
export async function verificaProjeto(
  rodar: Rodar,
  pasta: string,
  comPortoes: boolean,
): Promise<Verificacao> {
  const cd = `cd ${aspas(pasta)} && `
  const git = await rodar(
    `${cd}git rev-parse --show-toplevel && git rev-parse HEAD && git rev-parse --abbrev-ref HEAD && (git remote get-url origin 2>/dev/null || echo)`,
  )
  if (git.codigo !== 0) throw new Error(`${pasta} não é um repositório git`)
  const [raiz = '', sha = '', ramo = '', remoto = ''] = git.saida.split('\n').map((l) => l.trim())
  const base: Verificacao = {
    raiz,
    sha,
    ramo,
    repositorio: repositorioDoRemoto(remoto),
    contrato: null,
    errosDoContrato: [],
    piorou: [],
    melhorou: [],
    relatorioRegras: '',
    portoes: [],
    ok: true,
  }
  const naRaiz = `cd ${aspas(raiz)} && `
  const lido = await rodar(`${naRaiz}cat ${ARQUIVO_CONTRATO} 2>/dev/null`)
  if (lido.codigo !== 0 || !lido.saida.trim()) return base
  let bruto: unknown
  try {
    bruto = JSON.parse(lido.saida)
  } catch {
    return { ...base, errosDoContrato: ['broto.json não é JSON válido'], ok: false }
  }
  const v = validaContrato(bruto)
  if (!v.ok) return { ...base, errosDoContrato: v.erros, ok: false }
  const contrato = v.contrato

  const regras = contrato.regras.length
    ? await rodar(
        `${naRaiz}${contrato.regras.map((r) => `echo ${aspas(MARCA + r.id)}; ${comandoDaRegra(r)} || true`).join('; ')}`,
        120,
      )
    : { codigo: 0, saida: '', estouro: null }
  const porRegra = new Map<string, string[]>()
  let atual: string | null = null
  for (const linha of regras.saida.split('\n')) {
    if (linha.startsWith(MARCA)) {
      atual = linha.slice(MARCA.length).trim()
      porRegra.set(atual, [])
    } else if (atual) porRegra.get(atual)?.push(linha)
  }
  const achados = contrato.regras.flatMap((r) => achadosDaSaida(r, (porRegra.get(r.id) ?? []).join('\n')))
  const lidaCatraca = await rodar(`${naRaiz}cat ${aspas(contrato.catraca ?? CATRACA_PADRAO)} 2>/dev/null`)
  let guardada: Catraca = {}
  try {
    if (lidaCatraca.codigo === 0 && lidaCatraca.saida.trim())
      guardada = JSON.parse(lidaCatraca.saida) as Catraca
  } catch {
    guardada = {}
  }
  const comp = comparaCatraca(guardada, contaAchados(contrato.regras, achados))

  const portoes: PortaoRodado[] = []
  if (comPortoes)
    for (const p of contrato.portoes) {
      const r = await rodar(`${naRaiz}${p.comando}`, p.segundos ?? 600)
      portoes.push({
        nome: p.nome,
        ok: r.codigo === 0 && !r.estouro,
        saida:
          (r.estouro === 'tempo' ? `passou do limite de ${p.segundos ?? 600} s\n` : '') +
          r.saida.slice(-3000),
      })
    }
  return {
    ...base,
    contrato,
    piorou: comp.piorou,
    melhorou: comp.melhorou,
    relatorioRegras: relatorioDasRegras(contrato.regras, comp, achados),
    portoes,
    ok: !comp.piorou.length && portoes.every((p) => p.ok),
  }
}

/** Texto para o agente: o que passou, o que falhou e o que fazer. */
export function textoDaVerificacao(v: Verificacao, tentativa: number): string {
  if (v.errosDoContrato.length)
    return `O broto.json de ${v.raiz} está inválido:\n${v.errosDoContrato.map((e) => `- ${e}`).join('\n')}\nCorrija o contrato antes de seguir.`
  if (!v.contrato)
    return `${v.raiz} não tem broto.json: não há portões para conferir. Rode os testes do projeto antes de abrir o PR.`
  const partes: string[] = []
  if (v.ok) {
    partes.push(
      `Contrato em dia em ${v.raiz} (${v.ramo}, ${v.sha.slice(0, 7)}): ${v.contrato.regras.length} regras` +
        (v.portoes.length
          ? ` e ${v.portoes.length} portões passaram.`
          : '. Os portões não rodaram desta vez.'),
    )
    if (v.melhorou.length)
      partes.push(
        `Você limpou casos antigos em ${v.melhorou.length} arquivo(s): desça a catraca no mesmo PR (bun run verificar --descer, ou atualize ${v.contrato.catraca ?? CATRACA_PADRAO}).`,
      )
    return partes.join('\n')
  }
  partes.push(`O contrato de ${v.raiz} não passou (tentativa ${tentativa} de ${MAX_TENTATIVAS}).`)
  if (v.relatorioRegras) partes.push(`\nRegras quebradas:\n${v.relatorioRegras}`)
  for (const p of v.portoes.filter((x) => !x.ok)) partes.push(`\nPortão ${p.nome} falhou:\n${p.saida}`)
  partes.push(
    tentativa >= MAX_TENTATIVAS
      ? '\nJá foram as tentativas deste trabalho. Pare aqui: conte à pessoa o que falha, o que você tentou e pergunte como seguir. Não contorne a regra nem desligue o portão.'
      : '\nCorrija a causa (não desligue a checagem nem contorne a regra) e rode verificar_projeto de novo antes de abrir o PR.',
  )
  return partes.join('\n')
}

interface Registro {
  ok: boolean
  em: number
  execucaoId: string
  raiz: string
}

/** O que cada agente já verificou: por commit e por repositório e ramo, nesta vida do servidor. */
export class RegistroVerificacoes {
  private readonly porCommit = new Map<string, Registro>()
  private readonly porRamo = new Map<string, Registro>()
  private readonly falhas = new Map<string, number>()
  private readonly comContrato = new Set<string>()

  constructor(private readonly agora: () => number = Date.now) {}

  anota(agenteId: string, execucaoId: string, v: Verificacao) {
    const r: Registro = { ok: v.ok, em: this.agora(), execucaoId, raiz: v.raiz }
    this.porCommit.set(`${agenteId}|${v.raiz}|${v.sha}`, r)
    if (v.repositorio) {
      this.porRamo.set(`${agenteId}|${v.repositorio}|${v.ramo}`, r)
      if (v.contrato) this.comContrato.add(v.repositorio)
    }
    const chave = `${execucaoId}|${v.raiz}`
    if (v.ok) this.falhas.delete(chave)
    else this.falhas.set(chave, (this.falhas.get(chave) ?? 0) + 1)
    return this.falhas.get(chave) ?? 0
  }

  tentativas(execucaoId: string, raiz: string) {
    return this.falhas.get(`${execucaoId}|${raiz}`) ?? 0
  }

  passouNoCommit(agenteId: string, raiz: string, sha: string) {
    const r = this.porCommit.get(`${agenteId}|${raiz}|${sha}`)
    return !!r && r.ok && this.agora() - r.em < VALIDADE_MS
  }

  /** Para o PR aberto pelo app, que não vê a pasta: vale a verificação do mesmo ramo. */
  passouNoRamo(agenteId: string, repositorio: string, ramo: string) {
    const r = this.porRamo.get(`${agenteId}|${repositorio.toLowerCase()}|${ramo}`)
    return !!r && r.ok && this.agora() - r.em < VALIDADE_MS
  }

  /** A pasta do repositório da última verificação deste ramo. */
  raizDoRamo(agenteId: string, repositorio: string, ramo: string) {
    return this.porRamo.get(`${agenteId}|${repositorio.toLowerCase()}|${ramo}`)?.raiz ?? null
  }

  temContrato(repositorio: string) {
    return this.comContrato.has(repositorio.toLowerCase())
  }
}

export const verificacoes = new RegistroVerificacoes()
