/** Mensagens agendadas: agendar, cancelar, enviar no horário como a pessoa, e falhar com motivo. */
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import type { MensagemAgendada } from '@broto/tipos'
import { criaApp } from './app'
import { criaCifra } from './cifra'

setDefaultTimeout(30_000)

const dir = mkdtempSync(join(tmpdir(), 'broto-agendadas-'))
const banco = new Banco()
let app: ReturnType<typeof criaApp>
let cookie = ''
let ws = ''

beforeAll(async () => {
  app = criaApp({
    config: config({ DATA_DIR: dir, OLLAMA_URL: 'http://127.0.0.1:1', LIMITE_TENTATIVAS: '1000' }),
    db: banco,
    cifra: await criaCifra('a'.repeat(32)),
  })
  const r = await app.app.request('http://localhost/api/conta/cadastro', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nome: 'Ana', email: 'ana@ag.test', senha: 'senha-bem-longa-1' }),
  })
  cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  ws = ((await r.json()) as { workspaces: { id: string }[] }).workspaces[0]?.id ?? ''
})
afterAll(() => {
  app.motor.encerra()
  rmSync(dir, { recursive: true, force: true })
})

const pede = (metodo: string, caminho: string, corpo?: unknown) =>
  app.app.request(`http://localhost/api/w/${ws}${caminho}`, {
    method: metodo,
    headers: { cookie, 'content-type': 'application/json' },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  })

test('agenda, lista, cancela e envia no horário como a pessoa', async () => {
  const [seiva] = banco.agentes(ws)
  const ana = banco.pessoaPorEmail('ana@ag.test')
  if (!seiva || !ana) throw new Error('sem dados')
  const conv = banco.criaConversaRapida(ws, ana.id, seiva)
  const daqui = (ms: number) => Date.now() + ms

  expect(
    (await pede('POST', `/conversas/${conv.id}/agendadas`, { texto: 'cedo', quando: daqui(5_000) })).status,
  ).toBe(400)
  expect(
    (
      await pede('POST', `/conversas/${conv.id}/agendadas`, {
        texto: 'longe',
        quando: daqui(400 * 86_400_000),
      })
    ).status,
  ).toBe(400)

  const r = await pede('POST', `/conversas/${conv.id}/agendadas`, {
    texto: 'Bom dia, Seiva: pode começar.',
    quando: daqui(120_000),
  })
  expect(r.status).toBe(201)
  const a = (await r.json()) as MensagemAgendada & { onde: string }
  expect(a.estado).toBe('agendada')
  expect(a.onde).toBe(seiva.nome)

  const outra = (await (
    await pede('POST', `/conversas/${conv.id}/agendadas`, { texto: 'vou cancelar', quando: daqui(180_000) })
  ).json()) as MensagemAgendada
  expect((await pede('DELETE', `/agendadas/${outra.id}`)).status).toBe(200)
  expect((await pede('DELETE', `/agendadas/${outra.id}`)).status).toBe(409)

  const lista = (await (await pede('GET', '/agendadas')).json()) as MensagemAgendada[]
  expect(lista.map((x) => x.estado).sort()).toEqual(['agendada', 'cancelada'])

  // o horário chega: vence e sai como mensagem da Ana, uma vez só
  banco.mudaAgendada(a.id, 'agendada', { quando: Date.now() - 1 })
  await Promise.all([app.enviaAgendadas(), app.enviaAgendadas()])
  const enviada = banco.agendada(a.id)
  expect(enviada?.estado).toBe('enviada')
  const ms = banco.mensagens(conv.id).filter((m) => m.texto === 'Bom dia, Seiva: pode começar.')
  expect(ms.length).toBe(1)
  expect(ms[0]?.autorTipo).toBe('pessoa')
  expect(ms[0]?.autorId).toBe(ana.id)
  expect(enviada?.mensagemId).toBe(ms[0]?.id ?? '')
})

test('canal arquivado na hora de enviar: falha com o motivo, não envia', async () => {
  const ana = banco.pessoaPorEmail('ana@ag.test')
  if (!ana) throw new Error('sem dados')
  const canal = (await (await pede('POST', '/conversas', { nome: 'avisos' })).json()) as { id: string }
  const a = (await (
    await pede('POST', `/conversas/${canal.id}/agendadas`, { texto: 'aviso', quando: Date.now() + 120_000 })
  ).json()) as MensagemAgendada
  banco.atualizaConversa(canal.id, { arquivada: true })
  banco.mudaAgendada(a.id, 'agendada', { quando: Date.now() - 1 })
  await app.enviaAgendadas()
  const depois = banco.agendada(a.id)
  expect(depois?.estado).toBe('falhou')
  expect(depois?.motivo).toContain('arquivado')
  expect(banco.mensagens(canal.id).some((m) => m.texto === 'aviso')).toBe(false)
})

test('thread de outra conversa na hora de enviar: falha com o motivo, não envia', async () => {
  const [seiva] = banco.agentes(ws)
  const ana = banco.pessoaPorEmail('ana@ag.test')
  if (!seiva || !ana) throw new Error('sem dados')
  const conv = banco.criaConversaRapida(ws, ana.id, seiva)
  const outra = banco.criaConversaRapida(ws, ana.id, seiva)
  const raiz = banco.criaMensagem({
    conversaId: outra.id,
    threadId: null,
    autorTipo: 'pessoa',
    autorId: ana.id,
    texto: 'raiz de outra conversa',
  })
  const a = banco.criaAgendada({
    workspaceId: ws,
    conversaId: conv.id,
    threadId: raiz.id,
    pessoaId: ana.id,
    texto: 'na thread errada',
    quando: Date.now() - 1,
  })
  await app.enviaAgendadas()
  const depois = banco.agendada(a.id)
  expect(depois?.estado).toBe('falhou')
  expect(depois?.mensagemId).toBeFalsy()
  expect(banco.mensagens(conv.id).some((m) => m.texto === 'na thread errada')).toBe(false)
})

test('quem saiu do workspace antes do horário: falha, não envia', async () => {
  const [seiva] = banco.agentes(ws)
  const ana = banco.pessoaPorEmail('ana@ag.test')
  if (!seiva || !ana) throw new Error('sem dados')
  const r = await app.app.request('http://localhost/api/conta/cadastro', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nome: 'Beto', email: 'beto@ag.test', senha: 'senha-bem-longa-2' }),
  })
  expect(r.status).toBeLessThan(300)
  const beto = banco.pessoaPorEmail('beto@ag.test')
  if (!beto) throw new Error('sem Beto')
  banco.adicionaMembro(ws, beto.id, 'membro')
  const conv = banco.criaConversaRapida(ws, beto.id, seiva)
  const a = banco.criaAgendada({
    workspaceId: ws,
    conversaId: conv.id,
    threadId: null,
    pessoaId: beto.id,
    texto: 'de quem saiu',
    quando: Date.now() - 1,
  })
  banco.removeMembro(ws, beto.id)
  await app.enviaAgendadas()
  const depois = banco.agendada(a.id)
  expect(depois?.estado).toBe('falhou')
  expect(banco.mensagens(conv.id).some((m) => m.texto === 'de quem saiu')).toBe(false)
})

test('a que não saiu volta para a fila com tentar de novo, e também pode ser cancelada', async () => {
  const canal = (await (await pede('POST', '/conversas', { nome: 'retorno' })).json()) as { id: string }
  const criar = async () =>
    (await (
      await pede('POST', `/conversas/${canal.id}/agendadas`, { texto: 'volta', quando: Date.now() + 120_000 })
    ).json()) as MensagemAgendada
  const a = await criar()
  expect((await pede('POST', `/agendadas/${a.id}/tentar-de-novo`)).status).toBe(409)
  banco.mudaAgendada(a.id, 'agendada', { estado: 'falhou', motivo: 'O canal foi arquivado.' })
  const r = await pede('POST', `/agendadas/${a.id}/tentar-de-novo`)
  expect(r.status).toBe(200)
  const depois = banco.agendada(a.id)
  expect(depois?.estado).toBe('agendada')
  expect(depois?.motivo).toBeNull()
  expect(depois?.quando).toBeGreaterThan(Date.now())
  const b = await criar()
  banco.mudaAgendada(b.id, 'agendada', { estado: 'falhou', motivo: 'erro' })
  expect((await pede('DELETE', `/agendadas/${b.id}`)).status).toBe(200)
  expect(banco.agendada(b.id)?.estado).toBe('cancelada')
})
