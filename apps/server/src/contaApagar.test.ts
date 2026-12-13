import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import { criaApp } from './app'
import { codigoTotp } from './auth'
import { criaCifra } from './cifra'

const dir = mkdtempSync(join(tmpdir(), 'broto-apagar-'))
const cfg = config({ DATA_DIR: dir, OLLAMA_URL: 'http://127.0.0.1:1' })
let app: ReturnType<typeof criaApp>
const banco = new Banco()

beforeAll(async () => {
  app = criaApp({ config: cfg, db: banco, cifra: await criaCifra('y'.repeat(32)) })
})
afterAll(() => {
  app.motor.encerra()
  rmSync(dir, { recursive: true, force: true })
})

// biome-ignore lint/suspicious/noExplicitAny: respostas de teste, conferidas com expect
type Json = any

const navegador = () => {
  let cookie = ''
  return async (
    metodo: string,
    caminho: string,
    corpo?: unknown,
  ): Promise<{ status: number; dados: Json }> => {
    const r = await app.app.request(caminho, {
      method: metodo,
      headers: { 'content-type': 'application/json', cookie, 'user-agent': 'Mozilla/5.0 Chrome/140' },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    })
    const sc = r.headers.get('set-cookie')
    if (sc) cookie = sc.split(';')[0] ?? ''
    const tipo = r.headers.get('content-type') ?? ''
    return { status: r.status, dados: tipo.includes('json') ? await r.json() : await r.text() }
  }
}

describe('apagar a própria conta (#635)', () => {
  test('pede senha, trava dono único com time e apaga o resto', async () => {
    const ana = navegador()
    const r = await ana('POST', '/api/conta/cadastro', {
      nome: 'Ana',
      email: 'ana@ex.com',
      senha: '12345678',
    })
    const ws = r.dados.workspaces[0].id
    const pessoaId = banco.pessoaPorEmail('ana@ex.com')?.id

    // sem confirmar ou com senha errada: nada acontece
    expect((await ana('DELETE', '/api/conta', { senha: '12345678' })).status).toBe(400)
    expect((await ana('DELETE', '/api/conta', { senha: 'errada123', confirma: true })).status).toBe(403)

    // dono único com mais gente no time: trava e diz qual workspace
    const bia = banco.criaPessoa('bia@ex.com', 'Bia', 'x')
    banco.adicionaMembro(ws, bia.id, 'membro')
    const trava = await ana('DELETE', '/api/conta', { senha: '12345678', confirma: true })
    expect(trava.status).toBe(409)
    expect(trava.dados.workspaces[0].id).toBe(ws)

    // passando a posse, a conta some e o workspace fica com a Bia
    banco.mudaCargo(ws, bia.id, 'dono')
    const ok = await ana('DELETE', '/api/conta', { senha: '12345678', confirma: true })
    expect(ok.status).toBe(200)
    expect(banco.workspace(ws)).not.toBeNull()
    expect(banco.membros(ws).map((m) => m.id)).toEqual([bia.id])
    expect((await ana('GET', '/api/conta')).dados.pessoa).toBeNull()
    expect((await ana('POST', '/api/conta/entrar', { email: 'ana@ex.com', senha: '12345678' })).status).toBe(
      401,
    )
    expect(banco.pessoa(pessoaId ?? '')).toBeNull()
  })

  test('dono único e só no time apaga o workspace junto', async () => {
    const leo = navegador()
    const r = await leo('POST', '/api/conta/cadastro', {
      nome: 'Leo',
      email: 'leo@ex.com',
      senha: '12345678',
    })
    const ws = r.dados.workspaces[0].id
    const ok = await leo('DELETE', '/api/conta', { senha: '12345678', confirma: true })
    expect(ok.status).toBe(200)
    expect(banco.workspace(ws)).toBeNull()
  })

  test('com 2FA ligado, só a senha não apaga; com o código apaga', async () => {
    const zeca = navegador()
    await zeca('POST', '/api/conta/cadastro', { nome: 'Zeca', email: 'zeca@ex.com', senha: '12345678' })
    const i = await zeca('POST', '/api/conta/dois-fatores/iniciar')
    await zeca('POST', '/api/conta/dois-fatores/ligar', {
      segredo: i.dados.segredo,
      codigo: codigoTotp(i.dados.segredo, Date.now() - 30_000),
    })
    const sem = await zeca('DELETE', '/api/conta', { senha: '12345678', confirma: true })
    expect(sem.status).toBe(401)
    expect(sem.dados.precisaCodigo).toBe(true)
    expect(banco.pessoaPorEmail('zeca@ex.com')).not.toBeNull()
    const com = await zeca('DELETE', '/api/conta', {
      senha: '12345678',
      confirma: true,
      codigo: codigoTotp(i.dados.segredo, Date.now() + 30_000),
    })
    expect(com.status).toBe(200)
    expect(banco.pessoaPorEmail('zeca@ex.com')).toBeNull()
  })
})
