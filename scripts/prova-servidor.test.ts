import { expect, test } from 'bun:test'
import { esperaOServidor } from './prova-servidor'

test('espera o servidor das provas responder, sem sono fixo', async () => {
  const s = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('ok') })
  try {
    const t0 = performance.now()
    await esperaOServidor({ endereco: `http://127.0.0.1:${s.port}{rota}` })
    expect(performance.now() - t0).toBeLessThan(1000)
  } finally {
    s.stop(true)
  }
})

test('desiste quando o servidor sai antes de responder', async () => {
  const s = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('ok') })
  const porta = s.port
  s.stop(true)
  const servidor = Bun.spawn(['bash', '-c', 'exit 3'])
  await expect(
    esperaOServidor({ endereco: `http://127.0.0.1:${porta}{rota}`, servidor, intervaloMs: 20 }),
  ).rejects.toThrow('saiu com 3')
})

test('desiste no limite quando ninguém responde', async () => {
  const s = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('ok') })
  const porta = s.port
  s.stop(true)
  await expect(
    esperaOServidor({ endereco: `http://127.0.0.1:${porta}`, limiteMs: 150, intervaloMs: 20 }),
  ).rejects.toThrow('não respondeu')
})

test('endereço de arquivo não espera nada', async () => {
  await esperaOServidor({ endereco: 'apps/web/dist-demo/demo.html#{rota}', limiteMs: 1 })
})
