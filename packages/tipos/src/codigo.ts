/**
 * Ler código gastando pouco contexto: busca no conteúdo, busca por nome e leitura por
 * trecho, cada uma com limite e com o jeito de continuar quando corta. O mesmo código serve à
 * máquina do agente e à pasta dele no servidor.
 */
import type { Dirent } from 'node:fs'
import { open, readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { pareceTexto } from './index'

/** Pastas que a busca não desce: dependências, caches e saída de build. */
const PASTAS_FORA = new Set(['node_modules', '__pycache__', 'dist', 'coverage', 'target', 'venv'])
/** Arquivo com cara de chave, senha ou login: nunca entra numa busca. */
const NOME_DE_SEGREDO =
  /^\.env|\.(pem|key|p12|pfx|keystore|jks)$|^id_(rsa|dsa|ecdsa|ed25519)|(^|[._-])(secrets?|segredos?|credentials?|credenciais)([._-]|$)/i

export const LIMITES_CODIGO = {
  /** resultados de uma busca no conteúdo */
  achados: 100,
  achadosMax: 200,
  /** caminhos de uma busca por nome */
  caminhos: 200,
  /** linhas de contexto em volta de cada achado */
  contexto: 5,
  /** uma linha mostrada passa disto: aparece só o pedaço em volta do achado */
  linha: 300,
  /** arquivo maior que isto fica fora da busca */
  arquivoBytes: 1024 * 1024,
  /** quantos arquivos uma busca olha antes de parar */
  arquivos: 20_000,
  /** quanto tempo uma busca roda antes de parar */
  ms: 10_000,
  /** linhas de um trecho lido */
  trechoLinhas: 2_000,
} as const

export const nomeDeSegredo = (nome: string) => NOME_DE_SEGREDO.test(nome)

/**
 * Um glob como o do terminal: `*` e `?` dentro de um nome, `**` atravessa pastas, `{a,b}` e
 * `[abc]`. Sem `/`, vale para o nome em qualquer pasta (`*.ts`).
 */
export function globParaRegex(glob: string): RegExp {
  let r = ''
  let chaves = 0
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i] as string
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++
        if (glob[i + 1] === '/') {
          i++
          r += '(?:.*/)?'
        } else r += '.*'
      } else r += '[^/]*'
    } else if (c === '?') r += '[^/]'
    else if (c === '{') {
      chaves++
      r += '(?:'
    } else if (c === '}' && chaves > 0) {
      chaves--
      r += ')'
    } else if (c === ',' && chaves > 0) r += '|'
    else if (c === '[') {
      const fim = glob.indexOf(']', i + 1)
      if (fim < 0) r += '\\['
      else {
        const dentro = glob.slice(i + 1, fim).replace(/\\/g, '\\\\')
        r += `[${dentro.startsWith('!') ? `^${dentro.slice(1)}` : dentro}]`
        i = fim
      }
    } else r += c.replace(/[.+^$()|\\/]/g, '\\$&')
  }
  return new RegExp(glob.includes('/') ? `^${r}$` : `(?:^|/)${r}$`)
}

interface Caminhada {
  /** caminhos relativos à pasta do agente, com `/` */
  arquivos: AsyncGenerator<{ rel: string; abs: string }>
  /** por que parou antes de olhar tudo, se parou */
  parou: () => string | null
}

/**
 * Os arquivos debaixo de `inicio`, em ordem de nome. Não segue links (a pasta compartilhada só
 * entra quando é o próprio início) e pula ocultos e pastas de dependência, a não ser que o início
 * já esteja numa delas.
 */
function caminha(pasta: string, inicio: string, ocultos: boolean): Caminhada {
  const comeco = Date.now()
  let vistos = 0
  let motivo: string | null = null
  async function* desce(dir: string): AsyncGenerator<{ rel: string; abs: string }> {
    let itens: Dirent[]
    try {
      itens = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    itens.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    for (const i of itens) {
      if (motivo) return
      if (i.name.startsWith('.') && !ocultos) continue
      const abs = join(dir, i.name)
      if (i.isDirectory()) {
        if (PASTAS_FORA.has(i.name)) continue
        yield* desce(abs)
      } else if (i.isFile()) {
        if (++vistos > LIMITES_CODIGO.arquivos) motivo = `olhei ${LIMITES_CODIGO.arquivos} arquivos`
        else if (Date.now() - comeco > LIMITES_CODIGO.ms) motivo = `passou de ${LIMITES_CODIGO.ms / 1000} s`
        if (motivo) return
        yield { rel: relative(pasta, abs).split(sep).join('/'), abs }
      }
    }
  }
  async function* todos() {
    const info = await stat(inicio)
    if (info.isFile()) {
      yield { rel: relative(pasta, inicio).split(sep).join('/'), abs: inicio }
      return
    }
    yield* desce(inicio)
  }
  return { arquivos: todos(), parou: () => motivo }
}

/** O caminho visto do início da busca: é contra ele que o glob casa. */
function relativoAoInicio(pasta: string, inicio: string) {
  const base = relative(pasta, inicio).split(sep).join('/')
  return (rel: string) => (base && rel.startsWith(`${base}/`) ? rel.slice(base.length + 1) : rel)
}

export interface OpcoesBusca {
  padrao: string
  /** o padrão é uma expressão regular (JavaScript) */
  regex?: boolean
  /** só arquivos cujo nome casa com este glob, como `*.ts` */
  arquivos?: string
  ignorarMaiusculas?: boolean
  /** linhas antes e depois de cada achado */
  contexto?: number
  max?: number
}

export interface Achado {
  caminho: string
  linha: number
  texto: string
  antes?: string[]
  depois?: string[]
}

export interface ResultadoBusca {
  achados: Achado[]
  /** havia mais achados que o máximo */
  cortado: boolean
  /** por que a busca parou antes de olhar tudo */
  parou: string | null
}

const corta = (linha: string, em: number) => {
  const max = LIMITES_CODIGO.linha
  if (linha.length <= max) return linha
  const de = Math.max(0, Math.min(em - max / 2, linha.length - max))
  return `${de > 0 ? '…' : ''}${linha.slice(de, de + max)}${de + max < linha.length ? '…' : ''}`
}

const inteiro = (v: number | undefined, padrao: number, max: number) =>
  Math.max(0, Math.min(Math.floor(Number.isFinite(v) ? (v as number) : padrao), max))

/** Procura `padrao` nos arquivos debaixo de `inicio` (já resolvido dentro da pasta do agente). */
export async function buscarNoCodigo(pasta: string, inicio: string, o: OpcoesBusca): Promise<ResultadoBusca> {
  if (!o.padrao) throw new Error('diga o que procurar')
  let casa: (linha: string) => number
  if (o.regex) {
    let re: RegExp
    try {
      re = new RegExp(o.padrao, o.ignorarMaiusculas ? 'i' : '')
    } catch (erro) {
      throw new Error(`expressão regular inválida: ${(erro as Error).message}`)
    }
    casa = (linha) => linha.search(re)
  } else if (o.ignorarMaiusculas) {
    const alvo = o.padrao.toLowerCase()
    casa = (linha) => linha.toLowerCase().indexOf(alvo)
  } else casa = (linha) => linha.indexOf(o.padrao)
  const filtro = o.arquivos ? globParaRegex(o.arquivos) : null
  const max = inteiro(o.max, LIMITES_CODIGO.achados, LIMITES_CODIGO.achadosMax) || 1
  const contexto = inteiro(o.contexto, 0, LIMITES_CODIGO.contexto)
  const achados: Achado[] = []
  const c = caminha(pasta, inicio, false)
  const doInicio = relativoAoInicio(pasta, inicio)
  for await (const { rel, abs } of c.arquivos) {
    const nome = rel.slice(rel.lastIndexOf('/') + 1)
    if (nomeDeSegredo(nome)) continue
    if (filtro && !filtro.test(doInicio(rel))) continue
    const texto = await textoDe(abs)
    if (texto === null) continue
    const linhas = texto.split(/\r?\n/)
    for (let n = 0; n < linhas.length; n++) {
      const em = casa(linhas[n] as string)
      if (em < 0) continue
      if (achados.length === max) return { achados, cortado: true, parou: null }
      const achado: Achado = { caminho: rel, linha: n + 1, texto: corta(linhas[n] as string, em) }
      if (contexto) {
        achado.antes = linhas.slice(Math.max(0, n - contexto), n).map((l) => corta(l, 0))
        achado.depois = linhas.slice(n + 1, n + 1 + contexto).map((l) => corta(l, 0))
      }
      achados.push(achado)
    }
  }
  return { achados, cortado: false, parou: c.parou() }
}

async function textoDe(abs: string): Promise<string | null> {
  const f = await open(abs, 'r').catch(() => null)
  if (!f) return null
  try {
    const { size } = await f.stat()
    if (size > LIMITES_CODIGO.arquivoBytes) return null
    const dados = Buffer.alloc(size)
    await f.read(dados, 0, size, 0)
    return pareceTexto(dados) ? dados.toString('utf8') : null
  } finally {
    await f.close()
  }
}

export interface ResultadoAchar {
  caminhos: string[]
  cortado: boolean
  parou: string | null
}

/** Os arquivos debaixo de `inicio` cujo caminho casa com o glob. */
export async function acharArquivos(pasta: string, inicio: string, glob: string): Promise<ResultadoAchar> {
  if (!glob) throw new Error('diga o padrão do nome, como **/*.ts')
  const re = globParaRegex(glob)
  const ocultos = /(^|\/)\./.test(glob)
  const caminhos: string[] = []
  const c = caminha(pasta, inicio, ocultos)
  const doInicio = relativoAoInicio(pasta, inicio)
  for await (const { rel } of c.arquivos) {
    if (!re.test(doInicio(rel))) continue
    if (caminhos.length === LIMITES_CODIGO.caminhos) return { caminhos, cortado: true, parou: null }
    caminhos.push(rel)
  }
  return { caminhos, cortado: false, parou: c.parou() }
}

/** Os achados como o modelo lê: o arquivo uma vez, depois `linha: texto` (contexto com `-`). */
export function mostraBusca(r: ResultadoBusca, padrao: string): string {
  if (!r.achados.length)
    return r.parou
      ? `Nada achado, mas a busca parou antes do fim (${r.parou}): diga uma pasta.`
      : 'Nada achado.'
  const linhas: string[] = []
  let atual = ''
  for (const a of r.achados) {
    if (a.caminho !== atual) {
      if (atual) linhas.push('')
      linhas.push(a.caminho)
      atual = a.caminho
    }
    a.antes?.forEach((t, i) => {
      linhas.push(`  ${a.linha - (a.antes?.length ?? 0) + i}- ${t}`)
    })
    linhas.push(`  ${a.linha}: ${a.texto}`)
    a.depois?.forEach((t, i) => {
      linhas.push(`  ${a.linha + 1 + i}- ${t}`)
    })
  }
  if (r.cortado)
    linhas.push(
      '',
      `Mostrei os primeiros ${r.achados.length} achados de "${padrao}". Afine com pasta, arquivos (como *.ts) ou um padrão mais exato.`,
    )
  else if (r.parou)
    linhas.push('', `A busca parou antes do fim (${r.parou}): diga uma pasta para olhar o resto.`)
  return linhas.join('\n')
}

export function mostraAchar(r: ResultadoAchar): string {
  if (!r.caminhos.length)
    return r.parou
      ? `Nenhum arquivo, mas a busca parou antes do fim (${r.parou}): diga uma pasta.`
      : 'Nenhum arquivo.'
  const fim = r.cortado
    ? `\n\nMostrei os primeiros ${r.caminhos.length}. Afine o padrão ou diga uma pasta.`
    : r.parou
      ? `\n\nA busca parou antes do fim (${r.parou}): diga uma pasta para olhar o resto.`
      : ''
  return r.caminhos.join('\n') + fim
}

/**
 * Um trecho de um texto, por linhas, até `maxChars`. O arquivo inteiro que cabe volta como está;
 * um trecho diz quais linhas são e como ler as seguintes.
 */
export function trecho(texto: string, maxChars: number, deLinha?: number, quantas?: number): string {
  const pediuTrecho = deLinha !== undefined || quantas !== undefined
  if (!pediuTrecho && texto.length <= maxChars) return texto
  const linhas = texto.split('\n')
  const total = linhas.length
  const de = Math.max(1, Math.floor(deLinha ?? 1))
  if (de > total) return `O arquivo tem ${total} linhas; não há linha ${de}.`
  const ate = Math.min(
    total,
    de -
      1 +
      Math.max(1, Math.min(Math.floor(quantas ?? LIMITES_CODIGO.trechoLinhas), LIMITES_CODIGO.trechoLinhas)),
  )
  const saida: string[] = []
  let usados = 0
  let ultima = de - 1
  for (let n = de; n <= ate; n++) {
    const linha = linhas[n - 1] as string
    if (usados + linha.length + 1 > maxChars) {
      if (n === de) {
        saida.push(`${linha.slice(0, maxChars)}…`)
        ultima = n
      }
      break
    }
    saida.push(linha)
    usados += linha.length + 1
    ultima = n
  }
  const cabeca = `[linhas ${de} a ${ultima} de ${total}]`
  const continua = ultima < total ? `\n[continua: ler_arquivo com de_linha ${ultima + 1}]` : ''
  return `${cabeca}\n${saida.join('\n')}${continua}`
}
