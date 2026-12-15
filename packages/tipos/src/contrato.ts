/**
 * Contrato do projeto: o `broto.json` na raiz de um repositório diz o que é "pronto" ali.
 * Portões são os comandos que precisam passar. Regras são padrões proibidos, conferidos com
 * `git grep`, com a mensagem de como corrigir. A catraca guarda quantas ocorrências cada
 * arquivo já tinha: o número só pode cair, e arquivo novo começa do zero.
 * Só lógica pura: quem roda os comandos é o script do repositório ou o motor, na pasta do agente.
 */

export interface PortaoContrato {
  nome: string
  comando: string
  /** limite de tempo; padrão 600 */
  segundos?: number
}

export interface RegraContrato {
  id: string
  /** expressão regular estendida (git grep -E) */
  padrao: string
  /** pathspecs do git; ':!caminho' tira da conta */
  arquivos: string[]
  /** como corrigir: aparece para quem quebrou a regra */
  mensagem: string
  /** 'conteudo' (padrão) confere as linhas; 'arquivo' confere o caminho dos arquivos versionados */
  tipo?: 'conteudo' | 'arquivo'
}

export interface ProvasContrato {
  /** comando que monta o app antes das provas e termina (um build) */
  construir?: string
  /** comando que sobe o app e fica rodando (um servidor); para no fim */
  iniciar?: string
  /** endereço de cada tela, com {rota} no lugar da rota: http://localhost:3000{rota} ou um arquivo#{rota} */
  endereco: string
  /** ids do mapa de funções que entram em toda prova; vazio: todas */
  funcoes?: string[]
  /** JavaScript que roda antes de cada tela abrir, como guardar uma preferência */
  antesDeAbrir?: string
}

/** Uma função do app vista por quem usa: o vocabulário comum entre pessoas e agentes. */
export interface FuncaoDoMapa {
  id: string
  nome: string
  /** rota concreta, que abre a tela */
  rota: string
  /** o que a pessoa faz ali, numa frase */
  oQue: string
}

export interface MapaFuncoes {
  versao: 1
  funcoes: FuncaoDoMapa[]
}

export function validaMapa(bruto: unknown): { ok: true; mapa: MapaFuncoes } | { ok: false; erros: string[] } {
  const erros: string[] = []
  const b = (bruto ?? {}) as Record<string, unknown>
  if (b.versao !== 1) erros.push('versao precisa ser 1')
  if (!Array.isArray(b.funcoes) || !b.funcoes.length)
    erros.push('funcoes precisa ser uma lista com ao menos uma')
  const ids = new Set<string>()
  for (const [i, f] of (Array.isArray(b.funcoes) ? b.funcoes : []).entries()) {
    const x = (f ?? {}) as Record<string, unknown>
    if (!ehTexto(x.id) || !ID.test(x.id)) erros.push(`funcoes[${i}]: id em minúsculas com hífen`)
    else if (ids.has(x.id)) erros.push(`funcoes[${i}]: id repetido "${x.id}"`)
    else ids.add(x.id)
    if (!ehTexto(x.nome)) erros.push(`funcoes[${i}]: falta o nome`)
    if (!ehTexto(x.rota) || !x.rota.startsWith('/')) erros.push(`funcoes[${i}]: rota começa com /`)
    if (!ehTexto(x.oQue)) erros.push(`funcoes[${i}]: falta o que a pessoa faz ali`)
  }
  if (erros.length) return { ok: false, erros }
  return { ok: true, mapa: b as unknown as MapaFuncoes }
}

/** O endereço de uma rota para as provas. */
export const enderecoDaRota = (endereco: string, rota: string) =>
  endereco.includes('{rota}') ? endereco.replace('{rota}', rota) : `${endereco.replace(/\/$/, '')}${rota}`

/** 0: pessoa revisa tudo. 1: revisa as provas. 2: junta sozinho com portões e provas. 3: junta sozinho. */
export type NivelConfianca = 0 | 1 | 2 | 3

export interface ContratoProjeto {
  versao: 1
  portoes: PortaoContrato[]
  regras: RegraContrato[]
  /** caminho do arquivo da catraca; padrão broto.catraca.json */
  catraca?: string
  /** caminho do mapa de funções */
  mapa?: string
  provas?: ProvasContrato
  confianca?: { nivel: NivelConfianca }
}

export const ARQUIVO_CONTRATO = 'broto.json'
export const CATRACA_PADRAO = 'broto.catraca.json'

/** Por regra, por arquivo: quantas ocorrências. */
export type Catraca = Record<string, Record<string, number>>

export interface Achado {
  regra: string
  arquivo: string
  /** 0 quando a regra confere o caminho */
  linha: number
  trecho: string
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/

const ehTexto = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/** Confere o JSON lido do broto.json. Devolve o contrato ou a lista do que está errado. */
export function validaContrato(
  bruto: unknown,
): { ok: true; contrato: ContratoProjeto } | { ok: false; erros: string[] } {
  const erros: string[] = []
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto))
    return { ok: false, erros: ['broto.json precisa ser um objeto'] }
  const b = bruto as Record<string, unknown>
  if (b.versao !== 1) erros.push('versao precisa ser 1')
  const portoes = Array.isArray(b.portoes) ? b.portoes : []
  if (b.portoes !== undefined && !Array.isArray(b.portoes)) erros.push('portoes precisa ser uma lista')
  const nomes = new Set<string>()
  portoes.forEach((p, i) => {
    const x = p as Record<string, unknown>
    if (!ehTexto(x?.nome)) erros.push(`portoes[${i}]: falta o nome`)
    else if (nomes.has(x.nome)) erros.push(`portoes[${i}]: nome repetido "${x.nome}"`)
    else nomes.add(x.nome)
    if (!ehTexto(x?.comando)) erros.push(`portoes[${i}]: falta o comando`)
    if (x?.segundos !== undefined && !(typeof x.segundos === 'number' && x.segundos > 0))
      erros.push(`portoes[${i}]: segundos precisa ser um número positivo`)
  })
  const regras = Array.isArray(b.regras) ? b.regras : []
  if (b.regras !== undefined && !Array.isArray(b.regras)) erros.push('regras precisa ser uma lista')
  const ids = new Set<string>()
  regras.forEach((r, i) => {
    const x = r as Record<string, unknown>
    if (!ehTexto(x?.id) || !ID.test(x.id))
      erros.push(`regras[${i}]: id em minúsculas com hífen, como "cor-so-por-token"`)
    else if (ids.has(x.id)) erros.push(`regras[${i}]: id repetido "${x.id}"`)
    else ids.add(x.id)
    if (!ehTexto(x?.padrao)) erros.push(`regras[${i}]: falta o padrao`)
    else {
      try {
        new RegExp(x.padrao)
      } catch {
        erros.push(`regras[${i}]: padrao inválido`)
      }
    }
    if (!Array.isArray(x?.arquivos) || !x.arquivos.length || !x.arquivos.every(ehTexto))
      erros.push(`regras[${i}]: arquivos precisa ser uma lista de caminhos`)
    if (!ehTexto(x?.mensagem)) erros.push(`regras[${i}]: falta a mensagem de como corrigir`)
    if (x?.tipo !== undefined && x.tipo !== 'conteudo' && x.tipo !== 'arquivo')
      erros.push(`regras[${i}]: tipo é "conteudo" ou "arquivo"`)
  })
  const nivel = (b.confianca as Record<string, unknown> | undefined)?.nivel
  if (b.confianca !== undefined && ![0, 1, 2, 3].includes(nivel as number))
    erros.push('confianca.nivel vai de 0 a 3')
  for (const k of ['catraca', 'mapa'] as const)
    if (b[k] !== undefined && !ehTexto(b[k])) erros.push(`${k} precisa ser um caminho`)
  const provas = b.provas as Record<string, unknown> | undefined
  if (provas !== undefined && !ehTexto(provas?.endereco))
    erros.push('provas.endereco precisa do endereço das telas')
  if (erros.length) return { ok: false, erros }
  return {
    ok: true,
    contrato: {
      ...(b as unknown as ContratoProjeto),
      portoes: portoes as PortaoContrato[],
      regras: regras as RegraContrato[],
    },
  }
}

/** Aspas simples para o bash, sem deixar nada escapar. */
export const aspas = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

/** O comando (argv) que lista as ocorrências de uma regra, inclusive em arquivo ainda fora do git. */
export function argvDaRegra(r: RegraContrato): string[] {
  if (r.tipo === 'arquivo')
    return ['git', 'ls-files', '--cached', '--others', '--exclude-standard', '--', ...r.arquivos]
  return ['git', 'grep', '--untracked', '-nIE', '-e', r.padrao, '--', ...r.arquivos]
}

/** O mesmo comando, numa linha para o bash. */
export const comandoDaRegra = (r: RegraContrato) => argvDaRegra(r).map(aspas).join(' ')

/** Lê a saída do comando da regra. git grep sai com 1 quando não acha nada: saída vazia. */
export function achadosDaSaida(r: RegraContrato, saida: string): Achado[] {
  const linhas = saida.split('\n').filter((l) => l.length)
  if (r.tipo === 'arquivo') {
    const re = new RegExp(r.padrao)
    return linhas
      .filter((l) => re.test(l))
      .map((arquivo) => ({ regra: r.id, arquivo, linha: 0, trecho: arquivo }))
  }
  const out: Achado[] = []
  for (const l of linhas) {
    const m = /^(.+?):(\d+):(.*)$/.exec(l)
    if (m)
      out.push({
        regra: r.id,
        arquivo: m[1] as string,
        linha: Number(m[2]),
        trecho: (m[3] as string).trim().slice(0, 160),
      })
  }
  return out
}

/** Conta as ocorrências por regra e arquivo. Toda regra aparece, mesmo sem ocorrência. */
export function contaAchados(regras: RegraContrato[], achados: Achado[]): Catraca {
  const c: Catraca = {}
  for (const r of regras) c[r.id] = {}
  for (const a of achados) {
    const porArquivo = c[a.regra] ?? {}
    porArquivo[a.arquivo] = (porArquivo[a.arquivo] ?? 0) + 1
    c[a.regra] = porArquivo
  }
  return c
}

export interface Mudanca {
  regra: string
  arquivo: string
  antes: number
  agora: number
}

export interface Comparacao {
  /** arquivos que ganharam ocorrências: quebram a verificação */
  piorou: Mudanca[]
  /** arquivos que perderam ocorrências: a catraca pode descer */
  melhorou: Mudanca[]
}

/** Compara a contagem de agora com a catraca guardada. Regra sem catraca conta como zero. */
export function comparaCatraca(guardada: Catraca, atual: Catraca): Comparacao {
  const piorou: Mudanca[] = []
  const melhorou: Mudanca[] = []
  const regras = new Set([...Object.keys(guardada), ...Object.keys(atual)])
  for (const regra of regras) {
    const g = guardada[regra] ?? {}
    const a = atual[regra] ?? {}
    for (const arquivo of new Set([...Object.keys(g), ...Object.keys(a)])) {
      const antes = g[arquivo] ?? 0
      const agora = a[arquivo] ?? 0
      if (agora > antes) piorou.push({ regra, arquivo, antes, agora })
      else if (agora < antes) melhorou.push({ regra, arquivo, antes, agora })
    }
  }
  const ordem = (x: Mudanca, y: Mudanca) =>
    x.regra.localeCompare(y.regra) || x.arquivo.localeCompare(y.arquivo)
  return { piorou: piorou.sort(ordem), melhorou: melhorou.sort(ordem) }
}

/**
 * Catraca nova depois de uma melhora: cada arquivo fica com o menor número entre o guardado e o
 * de agora. Nunca sobe; regras que saíram do contrato somem.
 */
export function desceCatraca(guardada: Catraca, atual: Catraca, regras: RegraContrato[]): Catraca {
  const c: Catraca = {}
  for (const { id } of regras) {
    const g = guardada[id] ?? {}
    const a = atual[id] ?? {}
    const porArquivo: Record<string, number> = {}
    for (const arquivo of Object.keys(g).sort()) {
      const n = Math.min(g[arquivo] as number, a[arquivo] ?? 0)
      if (n > 0) porArquivo[arquivo] = n
    }
    c[id] = porArquivo
  }
  return c
}

/** Catraca do zero, com o que existe hoje: para adotar uma regra nova num código que já tem casos. */
export function catracaInicial(atual: Catraca): Catraca {
  const c: Catraca = {}
  for (const regra of Object.keys(atual).sort()) {
    const porArquivo: Record<string, number> = {}
    for (const arquivo of Object.keys(atual[regra] ?? {}).sort())
      porArquivo[arquivo] = atual[regra]?.[arquivo] as number
    c[regra] = porArquivo
  }
  return c
}

export const totalDaCatraca = (c: Catraca) =>
  Object.values(c).reduce((s, porArquivo) => s + Object.values(porArquivo).reduce((x, n) => x + n, 0), 0)

/** Texto para quem quebrou a regra: onde, quantas, e como corrigir. Sem tabela, curto. */
export function relatorioDasRegras(regras: RegraContrato[], comp: Comparacao, achados: Achado[]): string {
  if (!comp.piorou.length) return ''
  const porId = new Map(regras.map((r) => [r.id, r]))
  const partes: string[] = []
  for (const id of [...new Set(comp.piorou.map((m) => m.regra))]) {
    const r = porId.get(id)
    partes.push(`Regra ${id}: ${r?.mensagem ?? ''}`)
    for (const m of comp.piorou.filter((x) => x.regra === id)) {
      partes.push(`  ${m.arquivo}: ${m.antes ? `tinha ${m.antes}, agora ${m.agora}` : `${m.agora} nova(s)`}`)
      for (const a of achados.filter((x) => x.regra === id && x.arquivo === m.arquivo).slice(0, 5))
        partes.push(a.linha ? `    linha ${a.linha}: ${a.trecho}` : `    ${a.trecho}`)
    }
  }
  return partes.join('\n')
}

/** O pedido que a pessoa manda ao agente quando quer que uma correção vire regra. */
export const pedidoDeRegra = (correcao: string) =>
  'Transforme esta minha correção numa regra do contrato do projeto, para eu não precisar repetir: ' +
  'use adicionar_regra (padrão, arquivos e a mensagem de como corrigir), corrija os casos que der e mande no PR. ' +
  `Se não der para conferir com um padrão, me diga e proponha uma mudança no código que torne o erro impossível.\n\n> ${correcao
    .trim()
    .split('\n')
    .join('\n> ')}`

/** O contrato com uma regra nova; a regra com o mesmo id é trocada. */
export function comRegra(contrato: ContratoProjeto | null, r: RegraContrato): ContratoProjeto {
  const base: ContratoProjeto = contrato ?? { versao: 1, portoes: [], regras: [] }
  return { ...base, regras: [...base.regras.filter((x) => x.id !== r.id), r] }
}
