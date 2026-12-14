import { afterAll, expect, test } from 'bun:test'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import { aparenciaAutomatica, CHAPEUS_BROTO, CORES_BROTO } from '@broto/tipos'
import { criaApp } from './app'
import { criaCifra } from './cifra'

const { app, motor } = criaApp({
  config: config({
    DATA_DIR: '/tmp/broto-aparencia',
    OLLAMA_URL: 'http://127.0.0.1:1',
    CADASTRO_ABERTO: 'true',
  }),
  db: new Banco(),
  cifra: await criaCifra('q'.repeat(32)),
})
afterAll(() => motor.encerra())

// biome-ignore lint/suspicious/noExplicitAny: respostas de teste, conferidas com expect
type Json = any
let cookie = ''
const pede = async (metodo: string, caminho: string, corpo?: unknown) => {
  const r = await app.request(caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', cookie },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  })
  const sc = r.headers.get('set-cookie')
  if (sc) cookie = sc.split(';')[0] ?? ''
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as Json }
}

test('aparenciaAutomatica: não repete chapéu + cor e repete só quando acabam os pares', () => {
  const usados: { chapeu: string; cor: string }[] = []
  const pool = CHAPEUS_BROTO.filter((c) => c !== 'nenhum')
  const vistos = new Set<string>()
  for (let i = 0; i < pool.length * CORES_BROTO.length; i++) {
    const a = aparenciaAutomatica(usados)
    const chave = `${a.chapeu}|${a.cor}`
    expect(vistos.has(chave)).toBe(false)
    vistos.add(chave)
    usados.push(a)
  }
  expect(aparenciaAutomatica(usados).chapeu).toBe(pool[0] as never)
})

test('agente novo ganha chapéu e cor que ninguém usa; o que a pessoa escolhe vale', async () => {
  const ws = (
    await pede('POST', '/api/conta/cadastro', { nome: 'Rita', email: 'r@x.com', senha: 'senha-bem-longa-1' })
  ).dados.workspaces[0].id
  const a1 = (await pede('POST', `/api/w/${ws}/agentes`, { nome: 'Ana' })).dados.agente
  const a2 = (await pede('POST', `/api/w/${ws}/agentes`, { nome: 'Beto' })).dados.agente
  expect(a1.chapeu).not.toBe('nenhum')
  expect(`${a1.chapeu}|${a1.cor}`).not.toBe(`${a2.chapeu}|${a2.cor}`)
  expect(a1.corLivre).toBeNull()

  const livre = (await pede('POST', `/api/w/${ws}/agentes`, { nome: 'Caco', chapeu: 'nenhum', cor: 'rose' }))
    .dados.agente
  expect(livre.chapeu).toBe('nenhum')
  expect(livre.cor).toBe('rose')

  const mudou = await pede('PATCH', `/api/w/${ws}/agentes/${a1.id}`, {
    chapeu: 'bruxa',
    expressao: 'heureux',
    corLivre: '#aabbcc',
  })
  expect(mudou.status).toBe(200)
  expect(mudou.dados.chapeu).toBe('bruxa')
  expect(mudou.dados.corLivre).toBe('#aabbcc')
  // não mexe nos outros agentes
  const outro = (await pede('GET', `/api/w/${ws}/agentes/${a2.id}`)).dados.agente
  expect(outro.chapeu).toBe(a2.chapeu)
  expect(outro.corLivre).toBeNull()

  expect((await pede('PATCH', `/api/w/${ws}/agentes/${a1.id}`, { corLivre: 'vermelho' })).status).toBe(400)
  expect((await pede('PATCH', `/api/w/${ws}/agentes/${a1.id}`, { chapeu: '../x' })).status).toBe(400)
  // chapéus que o app não oferece (saíram do mascote do app) dão 400, um a um
  for (const fora of ['bone', 'gorro', 'cartola', 'palha', 'festa']) {
    expect((await pede('PATCH', `/api/w/${ws}/agentes/${a1.id}`, { chapeu: fora })).status).toBe(400)
  }
  const limpa = await pede('PATCH', `/api/w/${ws}/agentes/${a1.id}`, { corLivre: null })
  expect(limpa.dados.corLivre).toBeNull()
})
