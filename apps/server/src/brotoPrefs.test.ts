import { afterAll, expect, test } from 'bun:test'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import {
  type Aviso,
  BROTO_PREFS_PADRAO,
  CHAPEU_CORES_BROTO,
  CHAPEUS_BROTO,
  CORES_BROTO,
  EXPRESSOES_BROTO,
} from '@broto/tipos'
import { CHAPEU_CORES, CHAPEUS, CORES, ROSTOS } from '../../web/public/reacoes.js'
import { criaApp } from './app'
import { avisoVisivel, type VisaoDoAviso } from './avisoVisivel'
import { criaCifra } from './cifra'

const { app, motor } = criaApp({
  config: config({ DATA_DIR: '/tmp/broto-prefs', OLLAMA_URL: 'http://127.0.0.1:1', CADASTRO_ABERTO: 'true' }),
  db: new Banco(),
  cifra: await criaCifra('p'.repeat(32)),
})
afterAll(() => motor.encerra())

const pede = (caminho: string, cookie = '', metodo = 'GET', corpo?: unknown) =>
  app.request(caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', cookie },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  })
const cadastra = async (email: string) =>
  (
    (
      await pede('/api/conta/cadastro', '', 'POST', { nome: 'Pessoa', email, senha: 'senha-bem-longa-1' })
    ).headers.get('set-cookie') ?? ''
  ).split(';')[0] as string

const novo = {
  ...BROTO_PREFS_PADRAO,
  tamanho: 'grande',
  reacoes: 'poucas',
  chapeu: 'cartola',
  cor: '#aabbcc',
}

test('preferências do Broto: login obrigatório, padrão, gravar e isolar por pessoa', async () => {
  expect((await pede('/api/broto/prefs')).status).toBe(401)
  expect((await pede('/api/broto/prefs', '', 'PUT', novo)).status).toBe(401)
  const ana = await cadastra('ana@x.com')
  const bia = await cadastra('bia@x.com')
  const padrao = (await (await pede('/api/broto/prefs', ana)).json()) as Json
  expect(padrao).toEqual({ versao: 1, prefs: BROTO_PREFS_PADRAO })
  const r = await pede('/api/broto/prefs', ana, 'PUT', novo)
  expect(r.status).toBe(200)
  expect(((await r.json()) as Json).prefs).toEqual(novo)
  expect(((await (await pede('/api/broto/prefs', ana)).json()) as Json).prefs).toEqual(novo)
  // a outra pessoa continua no padrão
  expect(((await (await pede('/api/broto/prefs', bia)).json()) as Json).prefs).toEqual(BROTO_PREFS_PADRAO)
}, 30_000)

test('preferências do Broto: valor fora do formato é recusado e não grava', async () => {
  const ana = await cadastra('ana2@x.com')
  for (const ruim of [
    { ...novo, tamanho: 'gigante' },
    { ...novo, reacoes: 'sempre' },
    { ...novo, olhosSeguem: 'sim' },
    { ...novo, chapeu: '../etc' },
    { ...novo, chapeu: 'coelho' },
    { ...novo, chapeuCor: 'roxo' },
    { ...novo, rosto: 'inventado' },
    { ...novo, cor: 'magenta' },
    { ...novo, chapeu: 'A'.repeat(40) },
    { ...novo, cor: 'vermelho escuro' },
    { ...novo, cor: '#12345' },
    { ...novo, extra: 1 },
    { tamanho: 'medio' },
  ]) {
    expect((await pede('/api/broto/prefs', ana, 'PUT', ruim)).status).toBe(400)
  }
  expect(((await (await pede('/api/broto/prefs', ana)).json()) as Json).prefs).toEqual(BROTO_PREFS_PADRAO)
}, 30_000)

test('preferências do Broto: ids exatos do mascote (cores, rostos, chapéus, cor do chapéu)', async () => {
  const ana = await cadastra('ana3@x.com')
  const tudo = { ...novo, chapeu: 'festa', chapeuCor: 'grafite', rosto: 'colere', cor: 'encre' }
  const r = await pede('/api/broto/prefs', ana, 'PUT', tudo)
  expect(r.status).toBe(200)
  expect(((await r.json()) as Json).prefs).toEqual(tudo)
  for (const cor of CORES_BROTO)
    expect((await pede('/api/broto/prefs', ana, 'PUT', { ...tudo, cor })).status).toBe(200)
  for (const rosto of EXPRESSOES_BROTO)
    expect((await pede('/api/broto/prefs', ana, 'PUT', { ...tudo, rosto })).status).toBe(200)
  for (const chapeu of CHAPEUS_BROTO)
    expect((await pede('/api/broto/prefs', ana, 'PUT', { ...tudo, chapeu })).status).toBe(200)
  for (const chapeuCor of CHAPEU_CORES_BROTO)
    expect((await pede('/api/broto/prefs', ana, 'PUT', { ...tudo, chapeuCor })).status).toBe(200)
  // sem chapeuCor (cliente antigo): vale o padrão
  const { chapeuCor: _, ...semCor } = tudo
  expect(((await (await pede('/api/broto/prefs', ana, 'PUT', semCor)).json()) as Json).prefs.chapeuCor).toBe(
    'natural',
  )
  // rosto antigo vira a expressão do mascote, no PUT e no que já estava gravado
  const velho = await pede('/api/broto/prefs', ana, 'PUT', { ...tudo, rosto: 'feliz' })
  expect(((await velho.json()) as Json).prefs.rosto).toBe('heureux')
}, 30_000)

test('o catálogo reacoes.js usa os mesmos ids de packages/tipos (que são os do mascote)', () => {
  const ids = (l: { id: string }[]) => l.map((x) => x.id)
  expect(ids(CHAPEUS)).toEqual([...CHAPEUS_BROTO])
  expect(ids(CHAPEU_CORES)).toEqual([...CHAPEU_CORES_BROTO])
  expect(ids(ROSTOS)).toEqual(['padrao', ...EXPRESSOES_BROTO])
  expect(ids(CORES)).toEqual(['padrao', ...CORES_BROTO])
  expect(CORES_BROTO).toHaveLength(13)
  expect(EXPRESSOES_BROTO).toHaveLength(16)
})

test('o aviso broto-prefs só chega à própria pessoa', () => {
  const v = (pessoaId: string) =>
    ({
      pessoaId,
      tudo: true,
      ve: () => true,
      setores: new Set(),
      auditoria: true,
      decide: () => true,
    }) as VisaoDoAviso
  const a: Aviso = { tipo: 'broto-prefs', pessoaId: 'p1', prefs: BROTO_PREFS_PADRAO }
  expect(
    avisoVisivel(
      a,
      v('p1'),
      () => true,
      () => null,
    ),
  ).toEqual(a)
  expect(
    avisoVisivel(
      a,
      v('p2'),
      () => true,
      () => null,
    ),
  ).toBeNull()
})

// biome-ignore lint/suspicious/noExplicitAny: respostas de teste, conferidas com expect
type Json = any
