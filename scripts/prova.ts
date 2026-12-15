// Provas: abre as telas do mapa de funções num Chrome sem tela, tira prints (claro e escuro,
// computador e celular) e junta os erros do console. A revisão olha as provas antes do diff.
// Uso:
//   bun run prova                    as funções de provas.funcoes do broto.json
//   bun run prova --todas            todas as funções do mapa
//   bun run prova --funcao caixa     só uma (repita para mais)
//   bun run prova --sem-construir    usa o build que já existe
// Sai com 1 se alguma tela teve erro no console ou não abriu. Prints e relatorio.json em prova/.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { enderecoDaRota, type FuncaoDoMapa, validaMapa } from '../packages/tipos/src/contrato'
import { leContrato } from './verificar'

const LARGURAS = [
  { nome: 'computador', largura: 1440, altura: 900, celular: false },
  { nome: 'celular', largura: 400, altura: 860, celular: true },
] as const
const TEMAS = ['claro', 'escuro'] as const

export interface Tiro {
  funcao: string
  tema: (typeof TEMAS)[number]
  tela: (typeof LARGURAS)[number]['nome']
  arquivo: string
  erros: string[]
}

/** Cliente mínimo do protocolo de depuração do Chrome, sobre o WebSocket do próprio Bun. */
class Cdp {
  private seq = 0
  private readonly pendentes = new Map<number, { ok: (v: unknown) => void; falha: (e: Error) => void }>()
  private readonly ouvintes = new Map<string, ((p: Record<string, unknown>) => void)[]>()
  private constructor(private readonly ws: WebSocket) {
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data)) as {
        id?: number
        result?: unknown
        error?: { message: string }
        method?: string
        params?: Record<string, unknown>
      }
      if (m.id !== undefined) {
        const p = this.pendentes.get(m.id)
        this.pendentes.delete(m.id)
        if (m.error) p?.falha(new Error(m.error.message))
        else p?.ok(m.result)
      } else if (m.method) for (const f of this.ouvintes.get(m.method) ?? []) f(m.params ?? {})
    })
  }

  static abre(url: string): Promise<Cdp> {
    return new Promise((ok, falha) => {
      const ws = new WebSocket(url)
      ws.addEventListener('open', () => ok(new Cdp(ws)))
      ws.addEventListener('error', () => falha(new Error(`não abriu ${url}`)))
    })
  }

  envia<T = Record<string, unknown>>(metodo: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.seq
    this.ws.send(JSON.stringify({ id, method: metodo, params }))
    return new Promise((ok, falha) => this.pendentes.set(id, { ok: ok as (v: unknown) => void, falha }))
  }

  em(evento: string, f: (p: Record<string, unknown>) => void) {
    this.ouvintes.set(evento, [...(this.ouvintes.get(evento) ?? []), f])
  }

  /** O próximo evento com esse nome, ou nada depois de ms. */
  proximo(evento: string, ms: number): Promise<void> {
    return new Promise((ok) => {
      const lista = this.ouvintes.get(evento) ?? []
      const f = () => {
        this.ouvintes.set(
          evento,
          (this.ouvintes.get(evento) ?? []).filter((x) => x !== f),
        )
        clearTimeout(t)
        ok()
      }
      const t = setTimeout(f, ms)
      this.ouvintes.set(evento, [...lista, f])
    })
  }

  fecha() {
    this.ws.close()
  }
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function achaChrome(): string {
  const candidatos = [
    process.env.CHROME,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean) as string[]
  const achado = candidatos.find((c) => existsSync(c))
  if (!achado)
    throw new Error('Não achei o Chrome. Instale o Chrome ou o Chromium, ou diga onde está em CHROME=.')
  return achado
}

async function abreChrome() {
  const dados = mkdtempSync(join(tmpdir(), 'prova-'))
  const proc = Bun.spawn(
    [
      achaChrome(),
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${dados}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--disable-background-networking',
      '--allow-file-access-from-files',
      // no CI do GitHub e como root, o Chrome não abre com o sandbox do sistema
      ...(process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      'about:blank',
    ],
    { stdout: 'ignore', stderr: 'pipe' },
  )
  const arquivoPorta = join(dados, 'DevToolsActivePort')
  for (let i = 0; i < 300 && !existsSync(arquivoPorta) && proc.exitCode === null; i++) await espera(100)
  if (!existsSync(arquivoPorta))
    throw new Error(`o Chrome não abriu: ${(await new Response(proc.stderr).text()).slice(-800)}`)
  const [porta] = readFileSync(arquivoPorta, 'utf8').split('\n')
  process.env.NO_PROXY = ['127.0.0.1', process.env.NO_PROXY].filter(Boolean).join(',')
  const alvos = (await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json()) as {
    type: string
    webSocketDebuggerUrl: string
  }[]
  const pagina = alvos.find((a) => a.type === 'page')
  if (!pagina) throw new Error('o Chrome abriu sem página')
  const cdp = await Cdp.abre(pagina.webSocketDebuggerUrl)
  const fecha = () => {
    cdp.fecha()
    proc.kill()
    rmSync(dados, { recursive: true, force: true })
  }
  return { cdp, fecha }
}

export async function tiraProvas(
  raiz: string,
  funcoes: FuncaoDoMapa[],
  endereco: string,
  saida: string,
  antesDeAbrir?: string,
): Promise<Tiro[]> {
  const base = /^[a-z]+:\/\//.test(endereco)
    ? endereco
    : `file://${isAbsolute(endereco) ? endereco : join(raiz, endereco)}`
  const { cdp, fecha } = await abreChrome()
  const tiros: Tiro[] = []
  try {
    let erros: string[] = []
    cdp.em('Runtime.exceptionThrown', (p) => {
      const d = p.exceptionDetails as { text?: string; exception?: { description?: string } }
      erros.push(
        `exceção: ${(d.exception?.description ?? d.text ?? '')
          .split('\n')
          .slice(0, process.env.PROVA_PILHA ? 40 : 1)
          .join('\n')}`,
      )
    })
    cdp.em('Runtime.consoleAPICalled', (p) => {
      if (p.type !== 'error') return
      const args = (p.args as { value?: unknown; description?: string }[]) ?? []
      erros.push(
        `console: ${args
          .map((a) => String(a.value ?? a.description ?? ''))
          .join(' ')
          .slice(0, process.env.PROVA_PILHA ? 4000 : 300)}`,
      )
    })
    cdp.em('Log.entryAdded', (p) => {
      const e = p.entry as { level: string; text: string; url?: string }
      if (e.level !== 'error') return
      // fonte ou recurso de outro endereço que não carregou é da rede de quem roda, não da tela
      if (e.url && /^https?:/.test(e.url) && !e.url.startsWith(base.split('#')[0] as string)) return
      erros.push(`log: ${e.text}${e.url ? ` (${e.url})` : ''}`.slice(0, 300))
    })
    await Promise.all([cdp.envia('Page.enable'), cdp.envia('Runtime.enable'), cdp.envia('Log.enable')])
    if (antesDeAbrir) await cdp.envia('Page.addScriptToEvaluateOnNewDocument', { source: antesDeAbrir })
    mkdirSync(saida, { recursive: true })
    for (const f of funcoes)
      for (const t of LARGURAS)
        for (const tema of TEMAS) {
          erros = []
          await cdp.envia('Emulation.setDeviceMetricsOverride', {
            width: t.largura,
            height: t.altura,
            deviceScaleFactor: 1,
            mobile: t.celular,
          })
          await cdp.envia('Emulation.setEmulatedMedia', {
            features: [
              { name: 'prefers-color-scheme', value: tema === 'escuro' ? 'dark' : 'light' },
              { name: 'prefers-reduced-motion', value: 'reduce' },
            ],
          })
          const branco = cdp.proximo('Page.loadEventFired', 5_000)
          await cdp.envia('Page.navigate', { url: 'about:blank' })
          await branco
          erros = []
          const carregou = cdp.proximo('Page.loadEventFired', 10_000)
          const nav = await cdp.envia<{ errorText?: string }>('Page.navigate', {
            url: enderecoDaRota(base, f.rota),
          })
          if (nav.errorText) erros.push(`não abriu: ${nav.errorText}`)
          await carregou
          await espera(1500)
          const { data } = await cdp.envia<{ data: string }>('Page.captureScreenshot', { format: 'png' })
          const arquivo = join(saida, `${f.id}-${t.nome}-${tema}.png`)
          writeFileSync(arquivo, Buffer.from(data, 'base64'))
          tiros.push({ funcao: f.id, tema, tela: t.nome, arquivo, erros: [...new Set(erros)] })
        }
  } finally {
    fecha()
  }
  return tiros
}

if (import.meta.main) {
  const { values: o } = parseArgs({
    options: {
      todas: { type: 'boolean' },
      funcao: { type: 'string', multiple: true },
      'sem-construir': { type: 'boolean' },
      saida: { type: 'string' },
      raiz: { type: 'string' },
    },
  })
  const raiz = resolve(o.raiz ?? join(import.meta.dir, '..'))
  const contrato = leContrato(raiz)
  if (!contrato.mapa || !contrato.provas) {
    console.error('O broto.json precisa de "mapa" e "provas" para tirar provas.')
    process.exit(2)
  }
  const v = validaMapa(JSON.parse(readFileSync(join(raiz, contrato.mapa), 'utf8')))
  if (!v.ok) {
    console.error(`Mapa de funções inválido:\n${v.erros.join('\n')}`)
    process.exit(2)
  }
  const escolhidas = o.funcao?.length ? o.funcao : o.todas ? [] : (contrato.provas.funcoes ?? [])
  const desconhecidas = escolhidas.filter((id) => !v.mapa.funcoes.some((f) => f.id === id))
  if (desconhecidas.length) {
    console.error(`Fora do mapa: ${desconhecidas.join(', ')}`)
    process.exit(2)
  }
  const funcoes = escolhidas.length ? v.mapa.funcoes.filter((f) => escolhidas.includes(f.id)) : v.mapa.funcoes
  if (contrato.provas.construir && !o['sem-construir']) {
    const b = Bun.spawnSync(['bash', '-lc', contrato.provas.construir], {
      cwd: raiz,
      stdout: 'ignore',
      stderr: 'inherit',
    })
    if (b.exitCode !== 0) process.exit(1)
  }
  const servidor = contrato.provas.iniciar
    ? Bun.spawn(['bash', '-lc', contrato.provas.iniciar], { cwd: raiz, stdout: 'ignore', stderr: 'ignore' })
    : null
  if (servidor) await espera(5000)
  const saida = resolve(raiz, o.saida ?? 'prova')
  try {
    const tiros = await tiraProvas(
      raiz,
      funcoes,
      contrato.provas.endereco,
      saida,
      contrato.provas.antesDeAbrir,
    )
    writeFileSync(join(saida, 'relatorio.json'), `${JSON.stringify(tiros, null, 2)}\n`)
    const comErro = tiros.filter((t) => t.erros.length)
    console.log(`${tiros.length} prints de ${funcoes.length} funções em ${saida}`)
    for (const t of comErro) console.error(`\n${t.funcao} (${t.tela}, ${t.tema}):\n  ${t.erros.join('\n  ')}`)
    process.exitCode = comErro.length ? 1 : 0
  } finally {
    servidor?.kill()
  }
}
