/** ADR 0063: prévia de link nas mensagens. Sem rede: o fetch e o resolvedor são trocados. */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import { criaApp } from './app'
import { criaCifra } from './cifra'
import { extraiPrevia, PreviasDeLink } from './previaLink'

setDefaultTimeout(30_000)

const PAGINA = `<!doctype html><html><head>
<title>Título da aba</title>
<meta property="og:title" content="MASP &amp; tickets: o painel">
<meta name="description" content='Descrição   com
quebra'>
<meta property="og:site_name" content="MASP">
<meta property="og:image" content="https://cdn.exemplo/x.png">
</head><body>${'x'.repeat(1000)}</body></html>`

describe('extraiPrevia', () => {
  test('Open Graph primeiro, entidades decodificadas, sem imagem', () => {
    expect(extraiPrevia(PAGINA, 'https://www.masp.org/a')).toEqual({
      url: 'https://www.masp.org/a',
      site: 'MASP',
      titulo: 'MASP & tickets: o painel',
      descricao: 'Descrição com quebra',
    })
  })
  test('sem Open Graph usa <title> e o nome do host', () => {
    expect(extraiPrevia('<head><title>Olá &#233;</title></head>', 'https://www.ex.com/')).toEqual({
      url: 'https://www.ex.com/',
      site: 'ex.com',
      titulo: 'Olá é',
    })
  })
  test('sem título não há prévia', () => {
    expect(extraiPrevia('<head></head><body><h1>x</h1></body>', 'https://ex.com')).toBeNull()
  })
  test('ignora meta do corpo e corta texto longo', () => {
    const p = extraiPrevia(
      `<head><title>${'a'.repeat(300)}</title></head><meta property="og:title" content="corpo">`,
      'https://e.x',
    )
    expect(p?.titulo.length).toBe(140)
    expect(p?.titulo.endsWith('…')).toBe(true)
  })
})

const resolver = async (h: string) => (h === 'interno.test' ? ['10.0.0.5'] : ['93.184.216.34'])

describe('PreviasDeLink', () => {
  test('busca uma vez, guarda, e recusa esquema, credencial e rede interna', async () => {
    let chamadas = 0
    const p = new PreviasDeLink({
      resolver,
      fetch: async () => {
        chamadas++
        return new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8' } })
      },
    })
    const [a, b] = await Promise.all([p.previa('https://masp.org/a#x'), p.previa('https://masp.org/a')])
    expect(a?.titulo).toBe('MASP & tickets: o painel')
    expect(b).toEqual(a)
    await p.previa('https://masp.org/a')
    expect(chamadas).toBe(1)
    expect(await p.previa('javascript:alert(1)')).toBeNull()
    expect(await p.previa('https://u:s@masp.org/')).toBeNull()
    expect(await p.previa('não é url')).toBeNull()
    expect(await p.previa('https://interno.test/')).toBeNull()
    expect(chamadas).toBe(1)
  })
  test('o que não é HTML não vira prévia, e a falha também fica guardada por um tempo', async () => {
    let agora = 0
    let chamadas = 0
    const p = new PreviasDeLink(
      {
        resolver,
        fetch: async () => {
          chamadas++
          return new Response('%PDF', { headers: { 'content-type': 'application/pdf' } })
        },
      },
      () => agora,
    )
    expect(await p.previa('https://ex.com/a.pdf')).toBeNull()
    expect(await p.previa('https://ex.com/a.pdf')).toBeNull()
    expect(chamadas).toBe(1)
    agora += 16 * 60_000
    await p.previa('https://ex.com/a.pdf')
    expect(chamadas).toBe(2)
  })
})

describe('rota /previa', () => {
  const dir = mkdtempSync(join(tmpdir(), 'broto-previa-'))
  let app: ReturnType<typeof criaApp>
  let cookie = ''
  let ws = ''
  beforeAll(async () => {
    const cfg = config({ DATA_DIR: dir, OLLAMA_URL: 'http://127.0.0.1:1', LIMITE_TENTATIVAS: '1000' })
    const previas = new PreviasDeLink({
      resolver,
      fetch: async () => new Response(PAGINA, { headers: { 'content-type': 'text/html' } }),
    })
    app = criaApp({ config: cfg, db: new Banco(), cifra: await criaCifra('s'.repeat(32)), previas })
    const r = await app.app.request('http://localhost/api/conta/cadastro', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nome: 'Ana', email: 'ana@previa.test', senha: 'senha-bem-longa-1' }),
    })
    cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
    ws = ((await r.json()) as { workspaces: { id: string }[] }).workspaces[0]?.id ?? ''
  })
  afterAll(() => {
    app.motor.encerra()
    rmSync(dir, { recursive: true, force: true })
  })

  test('quem é do workspace recebe a prévia; quem não entrou, não', async () => {
    const url = encodeURIComponent('https://masp.org/a')
    const r = await app.app.request(`http://localhost/api/w/${ws}/previa?url=${url}`, { headers: { cookie } })
    expect(r.status).toBe(200)
    expect(((await r.json()) as { previa: { titulo: string } }).previa.titulo).toBe(
      'MASP & tickets: o painel',
    )
    const fora = await app.app.request(`http://localhost/api/w/${ws}/previa?url=${url}`)
    expect(fora.status).toBe(401)
  })
})
