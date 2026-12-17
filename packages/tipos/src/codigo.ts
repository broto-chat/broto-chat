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

/** Um glob vira até tantas alternativas com `{a,b}`; passou disto, o padrão é recusado. */
const MAX_ALTERNATIVAS = 64

/** Expande `{a,b}` (inclusive dentro de outro) nas alternativas que ele descreve. */
function expandeChaves(glob: string): string[] {
  const abre = glob.indexOf('{')
  if (abre < 0) return [glob]
  let nivel = 0
  const cortes: number[] = []
  let fecha = -1
  for (let i = abre; i < glob.length; i++) {
    if (glob[i] === '{') nivel++
    else if (glob[i] === '}' && --nivel === 0) {
      fecha = i
      break
    } else if (glob[i] === ',' && nivel === 1) cortes.push(i)
  }
  if (fecha < 0) return [glob]
  const partes: string[] = []
  let de = abre + 1
  for (const c of [...cortes, fecha]) {
    partes.push(glob.slice(de, c))
    de = c + 1
  }
  const saida: string[] = []
  for (const parte of partes)
    for (const resto of expandeChaves(glob.slice(0, abre) + parte + glob.slice(fecha + 1))) {
      saida.push(resto)
      if (saida.length > MAX_ALTERNATIVAS) throw new Error('padrão com alternativas demais')
    }
  return saida
}

/** Um nome contra um pedaço do glob, com `*`, `?` e `[abc]` (`[!abc]` nega). */
function casaNome(padrao: string, nome: string): boolean {
  // programação dinâmica: tempo proporcional a padrão × nome, nunca exponencial
  let atual = new Array<boolean>(nome.length + 1).fill(false)
  atual[0] = true
  for (let p = 0; p < padrao.length; p++) {
    const c = padrao[p]
    const prox = new Array<boolean>(nome.length + 1).fill(false)
    if (c === '*') {
      let algum = false
      for (let n = 0; n <= nome.length; n++) {
        algum = algum || (atual[n] as boolean)
        prox[n] = algum
      }
    } else {
      let classe: ((x: string) => boolean) | null = null
      if (c === '[') {
        const fim = padrao.indexOf(']', p + 2)
        if (fim > 0) {
          const dentro = padrao.slice(p + 1, fim)
          const nega = dentro.startsWith('!') || dentro.startsWith('^')
          const corpo = nega ? dentro.slice(1) : dentro
          classe = (x) => {
            let tem = false
            for (let k = 0; k < corpo.length; k++) {
              if (corpo[k + 1] === '-' && k + 2 < corpo.length) {
                if (x >= (corpo[k] as string) && x <= (corpo[k + 2] as string)) tem = true
                k += 2
              } else if (corpo[k] === x) tem = true
            }
            return tem !== nega
          }
          p = fim
        }
      }
      for (let n = 0; n < nome.length; n++) {
        if (!atual[n]) continue
        const x = nome[n] as string
        if (classe ? classe(x) : c === '?' || c === x) prox[n + 1] = true
      }
    }
    atual = prox
  }
  return atual[nome.length] as boolean
}

/** Os segmentos de um caminho contra os do glob; `**` vale por zero ou mais pastas. */
function casaSegmentos(glob: string[], caminho: string[]): boolean {
  const memo = new Map<number, boolean>()
  const casa = (g: number, c: number): boolean => {
    const chave = g * (caminho.length + 1) + c
    const visto = memo.get(chave)
    if (visto !== undefined) return visto
    let r: boolean
    if (g === glob.length) r = c === caminho.length
    else if (glob[g] === '**') r = casa(g + 1, c) || (c < caminho.length && casa(g, c + 1))
    else r = c < caminho.length && casaNome(glob[g] as string, caminho[c] as string) && casa(g + 1, c + 1)
    memo.set(chave, r)
    return r
  }
  return casa(0, 0)
}

/**
 * Um glob como o do terminal: `*` e `?` dentro de um nome, `**` atravessa pastas, `{a,b}` e
 * `[abc]`. Sem `/`, vale para o nome em qualquer pasta (`*.ts`). Devolve quem confere um caminho.
 */
export function casadorDeGlob(glob: string): (caminho: string) => boolean {
  if (glob.length > 300) throw new Error('padrão de nome longo demais')
  const alternativas = expandeChaves(glob).map((g) => {
    const segs = g.split('/').filter((x, i, todos) => x !== '' && !(x === '**' && todos[i - 1] === '**'))
    return g.includes('/') ? segs : ['**', ...segs]
  })
  return (caminho) => {
    const partes = caminho.split('/')
    return alternativas.some((segs) => casaSegmentos(segs, partes))
  }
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
  const procura = o.regex ? await procuraPorRegex(o.padrao, o.ignorarMaiusculas === true) : procuraPorTexto(o)
  try {
    return await busca(pasta, inicio, o, procura.acha)
  } finally {
    procura.fecha()
  }
}

/** Onde, num arquivo já em linhas, o padrão aparece: `[linha, coluna]`, até `limite`. */
type Acha = (linhas: string[], limite: number, caminho: string) => Promise<[number, number][]>

function procuraPorTexto(o: OpcoesBusca): { acha: Acha; fecha: () => void } {
  const alvo = o.ignorarMaiusculas ? o.padrao.toLowerCase() : o.padrao
  const em = o.ignorarMaiusculas
    ? (l: string) => l.toLowerCase().indexOf(alvo)
    : (l: string) => l.indexOf(alvo)
  return {
    acha: async (linhas, limite) => {
      const saida: [number, number][] = []
      for (let n = 0; n < linhas.length && saida.length < limite; n++) {
        const c = em(linhas[n] as string)
        if (c >= 0) saida.push([n, c])
      }
      return saida
    },
    fecha: () => {},
  }
}

/** Quanto uma expressão regular pode levar num arquivo antes de ser parada. */
export const REGEX_MS_POR_ARQUIVO = 2_000

/**
 * A expressão regular vem do modelo e pode levar um tempo sem fim em certos textos. Ela roda num
 * worker à parte, parado quando passa do tempo, para nunca travar o processo dos agentes.
 */
const CODIGO_DO_WORKER = `let re
self.onmessage = (e) => {
  const d = e.data
  if (d.padrao !== undefined) {
    try { re = new RegExp(d.padrao, d.flags); postMessage({ ok: true }) } catch (x) { postMessage({ erro: String(x && x.message) }) }
    return
  }
  const saida = []
  for (let n = 0; n < d.linhas.length && saida.length < d.limite; n++) {
    const c = d.linhas[n].search(re)
    if (c >= 0) saida.push([n, c])
  }
  postMessage({ achados: saida })
}`

async function procuraPorRegex(
  padrao: string,
  ignorarMaiusculas: boolean,
): Promise<{ acha: Acha; fecha: () => void }> {
  if (typeof Worker === 'undefined')
    throw new Error('busca por expressão regular indisponível aqui: use o texto exato')
  const url = URL.createObjectURL(new Blob([CODIGO_DO_WORKER], { type: 'application/javascript' }))
  const worker = new Worker(url)
  const fecha = () => {
    worker.terminate()
    URL.revokeObjectURL(url)
  }
  const pede = <T>(msg: unknown, onde: string) =>
    new Promise<T>((ok, falha) => {
      const tempo = setTimeout(() => {
        fecha()
        falha(
          new Error(
            `a expressão regular levou mais de ${REGEX_MS_POR_ARQUIVO / 1000} s ${onde}: simplifique ou use o texto exato`,
          ),
        )
      }, REGEX_MS_POR_ARQUIVO)
      worker.onmessage = (e: MessageEvent) => {
        clearTimeout(tempo)
        ok(e.data as T)
      }
      worker.postMessage(msg)
    })
  try {
    const pronto = await pede<{ ok?: true; erro?: string }>(
      { padrao, flags: ignorarMaiusculas ? 'i' : '' },
      'para começar',
    )
    if (pronto.erro) throw new Error(`expressão regular inválida: ${pronto.erro}`)
  } catch (erro) {
    fecha()
    throw erro
  }
  return {
    acha: async (linhas, limite, caminho) =>
      (await pede<{ achados: [number, number][] }>({ linhas, limite }, `em ${caminho}`)).achados,
    fecha,
  }
}

async function busca(pasta: string, inicio: string, o: OpcoesBusca, acha: Acha): Promise<ResultadoBusca> {
  const filtro = o.arquivos ? casadorDeGlob(o.arquivos) : null
  const max = inteiro(o.max, LIMITES_CODIGO.achados, LIMITES_CODIGO.achadosMax) || 1
  const contexto = inteiro(o.contexto, 0, LIMITES_CODIGO.contexto)
  const achados: Achado[] = []
  const c = caminha(pasta, inicio, false)
  const doInicio = relativoAoInicio(pasta, inicio)
  for await (const { rel, abs } of c.arquivos) {
    const nome = rel.slice(rel.lastIndexOf('/') + 1)
    if (nomeDeSegredo(nome)) continue
    if (filtro && !filtro(doInicio(rel))) continue
    const texto = await textoDe(abs)
    if (texto === null) continue
    const linhas = texto.split(/\r?\n/)
    for (const [n, em] of await acha(linhas, max + 1 - achados.length, rel)) {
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
  const casa = casadorDeGlob(glob)
  const ocultos = /(^|\/)\./.test(glob)
  const caminhos: string[] = []
  const c = caminha(pasta, inicio, ocultos)
  const doInicio = relativoAoInicio(pasta, inicio)
  for await (const { rel } of c.arquivos) {
    if (!casa(doInicio(rel))) continue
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
