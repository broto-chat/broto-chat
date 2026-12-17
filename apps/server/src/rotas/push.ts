import { z } from 'zod'
import type { Contexto } from '../http/contexto'
import { corpo } from '../http/pedido'
import { PREFIXO_APP, tokenDoAppValido } from '../pushApp'
import { chavesVapid, cifraCorpo, endpointValido } from '../webpush'

export function rotas({ app, db, cifra, eu }: Contexto) {
  app.get('/api/push/chave', async (c) => {
    eu(c)
    return c.json({ chave: (await chavesVapid(db, cifra)).publica })
  })
  app.post('/api/push/inscricoes', async (c) => {
    const p = eu(c)
    const b = await corpo(
      c,
      z.object({
        endpoint: z.string().max(2048),
        keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
      }),
    )
    if (!endpointValido(b.endpoint))
      return c.json({ erro: 'Esse endereço de aviso não é de um navegador conhecido.' }, 400)
    try {
      cifraCorpo({ endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth }, Buffer.from('x'))
    } catch {
      return c.json({ erro: 'As chaves do aparelho não estão certas.' }, 400)
    }
    db.guardaPush(p.id, { endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth })
    return c.json({ ok: true })
  })
  app.post('/api/push/app', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ token: z.string().trim().max(300) }))
    if (!tokenDoAppValido(b.token)) return c.json({ erro: 'Esse não é um token de aviso do app.' }, 400)
    db.guardaPush(p.id, { endpoint: `${PREFIXO_APP}${b.token}`, p256dh: '', auth: '' })
    return c.json({ ok: true })
  })
  app.delete('/api/push/app', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ token: z.string().trim().max(300) }))
    db.apagaPush(`${PREFIXO_APP}${b.token}`, p.id)
    return c.json({ ok: true })
  })
  app.delete('/api/push/inscricoes', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ endpoint: z.string().max(2048) }))
    db.apagaPush(b.endpoint, p.id)
    return c.json({ ok: true })
  })
}
