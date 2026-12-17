import type { Contexto } from '../http/contexto'
import { hashTokenScim, novoTokenScim } from '../scim'

export function rotas({ w, cfg, db, exige }: Contexto) {
  w.get('/scim', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const t = db.tokenScim(ws.id)
    return c.json({
      url: `${cfg.PUBLIC_URL}/scim/v2/${ws.id}`,
      token: t ? { criadoEm: t.criadoEm, usadoEm: t.usadoEm } : null,
    })
  })

  w.post('/scim/token', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const token = novoTokenScim()
    db.defineTokenScim(ws.id, hashTokenScim(token))
    db.registra({
      workspaceId: ws.id,
      tipo: 'scim.token',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Gerou um novo token SCIM (o anterior parou de valer)',
      dados: {},
    })
    return c.json({ token, url: `${cfg.PUBLIC_URL}/scim/v2/${ws.id}` }, 201)
  })

  w.delete('/scim/token', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    db.defineTokenScim(ws.id, null)
    db.registra({
      workspaceId: ws.id,
      tipo: 'scim.token',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Revogou o token SCIM',
      dados: {},
    })
    return c.json({ ok: true })
  })
}
