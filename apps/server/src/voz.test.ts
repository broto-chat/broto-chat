/** ADR 0077: mensagens de voz. Sem rede: o motor de transcrição é falso. */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { config } from '@broto/config'
import { Banco } from '@broto/db'
import { criaApp } from './app'
import { criaCifra } from './cifra'
import { motorDeVoz, transcreve } from './voz'

setDefaultTimeout(30_000)

describe('qual motor transcreve', () => {
  const de = (v: Record<string, string>) => (n: string) => v[n]
  test('o da voz vence; senão a conta OpenAI ou Groq; OpenRouter e nada não transcrevem', () => {
    expect(motorDeVoz(de({ VOZ_URL: 'http://whisper.local:8000/v1/', OPENAI_API_KEY: 'k' }))).toEqual({
      url: 'http://whisper.local:8000/v1',
      chave: '',
      modelo: 'whisper-1',
    })
    expect(motorDeVoz(de({ OPENAI_API_KEY: 'k' }))).toEqual({
      url: 'https://api.openai.com/v1',
      chave: 'k',
      modelo: 'whisper-1',
    })
    expect(
      motorDeVoz(de({ OPENAI_API_KEY: 'g', OPENAI_BASE_URL: 'https://api.groq.com/openai/v1' }))?.modelo,
    ).toBe('whisper-large-v3-turbo')
    expect(
      motorDeVoz(de({ OPENAI_API_KEY: 'o', OPENAI_BASE_URL: 'https://openrouter.ai/api/v1' })),
    ).toBeNull()
    expect(motorDeVoz(de({}))).toBeNull()
  })

  test('manda o áudio, o modelo e os nomes do time; texto vazio é nada', async () => {
    let form: FormData | null = null
    let auth = ''
    const busca = (async (_u: string, init: RequestInit) => {
      form = init.body as FormData
      auth = String((init.headers as Record<string, string>).authorization ?? '')
      return Response.json({ text: '  Resuma   o dia  ' })
    }) as unknown as typeof fetch
    const m = { url: 'https://api.openai.com/v1', chave: 'k', modelo: 'whisper-1' }
    expect(
      await transcreve(m, new Uint8Array([1, 2]), 'audio/webm', { nomes: ['Seiva', 'geral'], busca }),
    ).toBe('Resuma o dia')
    const f = form as unknown as FormData
    expect(f.get('model')).toBe('whisper-1')
    expect(f.get('prompt')).toBe('Seiva, geral')
    expect((f.get('file') as File).name).toBe('voz.webm')
    expect(auth).toBe('Bearer k')
    const vazio = (async () => Response.json({ text: '' })) as unknown as typeof fetch
    expect(await transcreve(m, new Uint8Array([1]), 'audio/mp4', { busca: vazio })).toBeNull()
  })
})

const dir = mkdtempSync(join(tmpdir(), 'broto-voz-'))
const banco = new Banco()
let app: ReturnType<typeof criaApp>
let cookie = ''
let ws = ''
let falha = false

beforeAll(async () => {
  const cfg = config({
    DATA_DIR: dir,
    OLLAMA_URL: 'http://127.0.0.1:1',
    LIMITE_TENTATIVAS: '1000',
    VOZ_URL: 'http://whisper.teste/v1',
  })
  const buscaVoz = (async () =>
    falha
      ? new Response('ocupado', { status: 503 })
      : Response.json({ text: 'Marque a reunião para amanhã' })) as unknown as typeof fetch
  app = criaApp({ config: cfg, db: banco, cifra: await criaCifra('s'.repeat(32)), buscaVoz })
  const r = await app.app.request('http://localhost/api/conta/cadastro', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nome: 'Ana', email: 'ana@voz.test', senha: 'senha-bem-longa-1' }),
  })
  cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  ws = ((await r.json()) as { workspaces: { id: string }[] }).workspaces[0]?.id ?? ''
})
afterAll(() => {
  app.motor.encerra()
  rmSync(dir, { recursive: true, force: true })
})

const sobe = async (conv: string) => {
  const r = await app.app.request(`http://localhost/api/w/${ws}/conversas/${conv}/anexos`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/octet-stream',
      'x-nome': 'voz.webm',
      'x-tipo': 'audio/webm',
    },
    body: new Uint8Array([26, 69, 223, 163, 1, 2, 3]),
  })
  return ((await r.json()) as { id: string }).id
}
const envia = (conv: string, corpo: unknown) =>
  app.app.request(`http://localhost/api/w/${ws}/conversas/${conv}/mensagens`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  })

test('a voz vira o texto da mensagem; sem transcrição, vai só o áudio e o agente sabe', async () => {
  const [seiva] = banco.agentes(ws)
  const ana = banco.pessoaPorEmail('ana@voz.test')
  if (!seiva || !ana) throw new Error('sem dados')
  const conv = banco.criaConversaRapida(ws, ana.id, seiva)

  const vz = await app.app.request(`http://localhost/api/w/${ws}/voz`, { headers: { cookie } })
  expect(await vz.json()).toEqual({ transcreve: true })

  const a1 = await sobe(conv.id)
  const r1 = await envia(conv.id, { texto: '', anexos: [a1], voz: { anexo: a1, duracaoMs: 4200 } })
  expect(r1.status).toBe(201)
  const m1 = (await r1.json()) as { texto: string; partes: unknown[] }
  expect(m1.texto).toBe('Marque a reunião para amanhã')
  expect(m1.partes[0]).toMatchObject({ tipo: 'anexo', id: a1, voz: { duracaoMs: 4200, transcrita: true } })

  falha = true
  const a2 = await sobe(conv.id)
  const r2 = await envia(conv.id, { texto: '', anexos: [a2], voz: { anexo: a2, duracaoMs: 1500 } })
  const m2 = (await r2.json()) as { texto: string; partes: unknown[] }
  expect(m2.texto).toBe('')
  expect(m2.partes[0]).toMatchObject({ voz: { duracaoMs: 1500, transcrita: false } })

  // voz que aponta para um anexo que não é áudio é recusada
  const doc = await app.app.request(`http://localhost/api/w/${ws}/conversas/${conv.id}/anexos`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/octet-stream',
      'x-nome': 'a.txt',
      'x-tipo': 'text/plain',
    },
    body: new TextEncoder().encode('oi'),
  })
  const d = ((await doc.json()) as { id: string }).id
  expect((await envia(conv.id, { texto: '', anexos: [d], voz: { anexo: d, duracaoMs: 1000 } })).status).toBe(
    400,
  )
})
