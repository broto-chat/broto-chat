/**
 * Habilidades por link do GitHub: leitura do link, busca dos SKILL.md (GitHub falso, sem rede),
 * prévia que marca o que já existe e importação só do que a pessoa escolheu.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import { criaApp } from './app'
import { criaCifra } from './cifra'
import { achaSkills, arquivosDoGithub, leLinkDoGithub } from './skillsDoGithub'

setDefaultTimeout(30_000)

const skill = (nome: string, descricao = 'Faz algo') =>
  `---\nname: ${nome}\ndescription: "${descricao}"\n---\n\n# ${nome}\n\nPasso 1. Passo 2.\n`

const pedidos: string[] = []
const falso = (async (url: string | URL | Request) => {
  const u = String(url)
  pedidos.push(u)
  const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status })
  if (u === 'https://api.github.com/repos/time/skills') return json({ default_branch: 'principal' })
  if (u === 'https://api.github.com/repos/time/skills/git/trees/principal?recursive=1')
    return json({
      tree: [
        { path: 'README.md', type: 'blob' },
        { path: 'skills/revisar-pr/SKILL.md', type: 'blob' },
        { path: 'skills/escrever-adr/SKILL.md', type: 'blob' },
        { path: 'skills/quebrada/SKILL.md', type: 'blob' },
        { path: 'outras/fora/SKILL.md', type: 'blob' },
        { path: 'skills', type: 'tree' },
      ],
    })
  if (u.endsWith('/principal/skills/revisar-pr/SKILL.md'))
    return new Response(skill('revisar-pr', 'Revisa PRs'))
  if (u.endsWith('/principal/skills/escrever-adr/SKILL.md')) return new Response(skill('escrever-adr'))
  if (u.endsWith('/principal/skills/quebrada/SKILL.md')) return new Response('---\nname: quebrada\n---\n')
  if (u.endsWith('/principal/outras/fora/SKILL.md')) return new Response(skill('fora'))
  if (u.endsWith('/v2/unica/SKILL.md')) return new Response(skill('unica'))
  return json({ message: 'Not Found' }, 404)
}) as typeof fetch

describe('link do GitHub', () => {
  test('repositório, pasta, arquivo e o link cru', () => {
    expect(leLinkDoGithub('https://github.com/time/skills')).toEqual({
      dono: 'time',
      repo: 'skills',
      ref: '',
      caminho: '',
    })
    expect(leLinkDoGithub('github.com/time/skills.git')?.repo).toBe('skills')
    expect(leLinkDoGithub('https://github.com/time/skills/tree/main/skills/revisar-pr')).toEqual({
      dono: 'time',
      repo: 'skills',
      ref: 'main',
      caminho: 'skills/revisar-pr',
    })
    expect(leLinkDoGithub('https://raw.githubusercontent.com/time/skills/v2/unica/SKILL.md')?.caminho).toBe(
      'unica/SKILL.md',
    )
  })

  test('recusa o que não é do GitHub ou foge do repositório', () => {
    expect(leLinkDoGithub('https://gitlab.com/time/skills')).toBeNull()
    expect(leLinkDoGithub('https://github.com.evil.com/time/skills')).toBeNull()
    expect(leLinkDoGithub('https://github.com/time')).toBeNull()
    expect(leLinkDoGithub('https://github.com/time/skills/issues')).toBeNull()
    expect(leLinkDoGithub('https://github.com/time/skills/tree/main/a%2F..%2F..%2Fx')).toBeNull()
    expect(leLinkDoGithub('não é link')).toBeNull()
  })

  test('acha os SKILL.md da pasta, lê cada um e separa o que falhou', async () => {
    const a = await achaSkills({ dono: 'time', repo: 'skills', ref: '', caminho: 'skills' }, falso)
    expect(a.skills.map((s) => s.nome)).toEqual(['escrever-adr', 'revisar-pr'])
    expect(a.falhas.map((f) => f.caminho)).toEqual(['skills/quebrada/SKILL.md'])
    expect(a.fonte).toBe('github.com/time/skills/skills')
    expect(pedidos.every((p) => /^https:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//.test(p))).toBe(
      true,
    )
  })

  test('um link para o arquivo traz só ele', async () => {
    const a = await achaSkills({ dono: 'time', repo: 'skills', ref: 'v2', caminho: 'unica/SKILL.md' }, falso)
    expect(a.skills.map((s) => s.nome)).toEqual(['unica'])
  })
})

describe('cota do GitHub', () => {
  const tree = {
    tree: [1, 2, 3, 4].map((n) => ({ path: `.claude/agents/a${n}.md`, type: 'blob' })),
  }
  const link = { dono: 'time', repo: 'x', ref: 'main', caminho: '' }
  const todos = () => true

  test('quando a cota acaba no meio, para de pedir e devolve o que leu', async () => {
    const pedidosCru: string[] = []
    const busca = (async (url: string | URL | Request) => {
      const u = String(url)
      if (u.includes('/git/trees/')) return new Response(JSON.stringify(tree))
      pedidosCru.push(u)
      return pedidosCru.length <= 2 ? new Response('oi') : new Response('', { status: 429 })
    }) as typeof fetch
    const r = await arquivosDoGithub(link, todos, 100, busca)
    expect(r.arquivos).toHaveLength(2)
    expect(r.falhas).toHaveLength(1)
    expect(pedidosCru).toHaveLength(3)
  })

  test('sem ler nada, o erro da cota sobe', async () => {
    const busca = (async (url: string | URL | Request) =>
      String(url).includes('/git/trees/')
        ? new Response(JSON.stringify(tree))
        : new Response('', { status: 403 })) as typeof fetch
    await expect(arquivosDoGithub(link, todos, 100, busca)).rejects.toThrow('limitou')
  })
})

describe('rotas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'broto-skills-github-'))
  let app: ReturnType<typeof criaApp>
  beforeAll(async () => {
    app = criaApp({
      config: config({
        DATA_DIR: dir,
        OLLAMA_URL: 'http://127.0.0.1:1',
        CADASTRO_ABERTO: 'true',
        LIMITE_TENTATIVAS: '1000',
      }),
      db: new Banco(),
      cifra: await criaCifra('s'.repeat(32)),
      buscaGithub: falso,
    })
  })
  afterAll(() => {
    app.motor.encerra()
    rmSync(dir, { recursive: true, force: true })
  })

  interface Resposta {
    status: number
    dados: {
      workspaces: { id: string }[]
      skills: { caminho: string; nome: string; existe: boolean }[]
      criadas: { nome: string }[]
      puladas: { nome: string }[]
      erro: string
    }
  }
  let cookie = ''
  const chama = async (metodo: string, caminho: string, corpo?: unknown): Promise<Resposta> => {
    const r = await app.app.request(`http://localhost${caminho}`, {
      method: metodo,
      headers: { 'content-type': 'application/json', cookie },
      ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
    })
    const sc = r.headers.get('set-cookie')
    if (sc) cookie = sc.split(';')[0] ?? ''
    return { status: r.status, dados: (await r.json().catch(() => ({}))) as Resposta['dados'] }
  }

  test('prévia marca o que já existe; importa só o escolhido e pula repetida', async () => {
    const ws = (
      await chama('POST', '/api/conta/cadastro', {
        nome: 'Dono',
        email: 'd@x.dev',
        senha: 'senha-bem-longa-1',
      })
    ).dados.workspaces[0]?.id
    const base = `/api/w/${ws}/habilidades`
    expect((await chama('POST', `${base}/importar`, { texto: skill('revisar-pr') })).status).toBe(201)

    const url = 'https://github.com/time/skills/tree/principal/skills'
    const p = await chama('POST', `${base}/github/previa`, { url })
    expect(p.status).toBe(200)
    expect(p.dados.skills.map((s) => [s.nome, s.existe])).toEqual([
      ['escrever-adr', false],
      ['revisar-pr', true],
    ])

    const i = await chama('POST', `${base}/github/importar`, {
      url,
      caminhos: ['skills/escrever-adr/SKILL.md', 'skills/revisar-pr/SKILL.md'],
    })
    expect(i.status).toBe(201)
    expect(i.dados.criadas.map((h) => h.nome)).toEqual(['escrever-adr'])
    expect(i.dados.puladas.map((h) => h.nome)).toEqual(['revisar-pr'])

    const ruim = await chama('POST', `${base}/github/previa`, { url: 'https://exemplo.com/time/skills' })
    expect(ruim.status).toBe(400)
    const sumiu = await chama('POST', `${base}/github/previa`, { url: 'https://github.com/time/nada' })
    expect(sumiu.status).toBe(502)
  })
})
