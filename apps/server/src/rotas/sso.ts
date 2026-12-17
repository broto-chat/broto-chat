import { resolveTxt } from 'node:dns/promises'
import type { Workspace } from '@broto/tipos'
import { z } from 'zod'
import type { Contexto } from '../http/contexto'
import { corpo, ErroPedido } from '../http/pedido'
import { SEGREDO_SSO } from '../rotasSso'
import { aleatorio, descobre } from '../sso'

export function rotas({ w, cfg, db, cifra, relogios, txt, exige }: Contexto) {
  w.get('/sso', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    return c.json({
      segredoGuardado: Boolean(db.segredo(ws.id, SEGREDO_SSO)),
      volta: `${cfg.PUBLIC_URL}/api/sso/${ws.id}/volta`,
      entrar: `${cfg.PUBLIC_URL}/api/sso/${ws.id}/inicio`,
    })
  })

  const registroDoDominio = (dominio: string) => `_broto-chat.${dominio}`
  const valorDoDominio = (token: string) => `broto-chat-verificacao=${token}`
  const consultaTxt = txt ?? ((nome: string) => resolveTxt(nome))
  const dominiosDoSso = (ws: Workspace) =>
    ws.ajustes.sso.dominios.map((dominio) => {
      const x = db.dominioSso(ws.id, dominio, () => aleatorio(16))
      return {
        dominio: x.dominio,
        registro: registroDoDominio(x.dominio),
        valor: valorDoDominio(x.token),
        provado: x.provado,
      }
    })

  const faltas = new Map<string, number>()
  const reverificaDominiosSso = async () => {
    for (const x of db.dominiosProvadosSso()) {
      const chave = `${x.workspaceId}:${x.dominio}`
      let registros: string[][] | null = null
      try {
        registros = await consultaTxt(registroDoDominio(x.dominio))
      } catch (e) {
        const codigo = (e as { code?: string }).code
        if (codigo === 'ENOTFOUND' || codigo === 'ENODATA') registros = []
      }
      if (!registros) continue
      if (registros.some((partes) => partes.join('') === valorDoDominio(x.token))) {
        faltas.delete(chave)
        continue
      }
      const n = (faltas.get(chave) ?? 0) + 1
      if (n < 2) {
        faltas.set(chave, n)
        continue
      }
      faltas.delete(chave)
      db.soltaProvaDominioSso(x.workspaceId, x.dominio)
      db.registra({
        workspaceId: x.workspaceId,
        tipo: 'sso.dominio',
        atorTipo: 'sistema',
        atorId: null,
        resumo: `O registro TXT de ${x.dominio} sumiu: o domínio deixou de valer para o SSO`,
        dados: { dominio: x.dominio },
      })
    }
  }
  relogios.aCada(() => void reverificaDominiosSso(), 6 * 60 * 60_000)

  w.get('/sso/dominios', (c) => {
    exige(c, 'workspace.ajustes')
    return c.json(dominiosDoSso(c.get('workspace')))
  })

  w.post('/sso/dominios/provar', async (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ dominio: z.string().trim().toLowerCase().max(253) }))
    const x = dominiosDoSso(ws).find((y) => y.dominio === b.dominio)
    if (!x) throw new ErroPedido(404, 'Esse domínio não está no SSO deste workspace.')
    if (x.provado) return c.json(x)
    let registros: string[][] = []
    try {
      registros = await consultaTxt(x.registro)
    } catch {}
    if (!registros.some((partes) => partes.join('') === x.valor))
      throw new ErroPedido(
        400,
        `Não achei o registro TXT ${x.registro} com ${x.valor}. O DNS pode levar alguns minutos.`,
      )
    if (!db.provaDominioSso(ws.id, x.dominio))
      throw new ErroPedido(409, 'Outro workspace já provou esse domínio.')
    db.registra({
      workspaceId: ws.id,
      tipo: 'sso.dominio',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Provou o domínio ${x.dominio} para o SSO`,
      dados: { dominio: x.dominio },
    })
    return c.json({ ...x, provado: true })
  })

  w.put('/sso/segredo', async (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ valor: z.string().max(2000) }))
    if (b.valor) db.guardaSegredo(ws.id, SEGREDO_SSO, await cifra.cifra(b.valor))
    else db.apagaSegredo(ws.id, SEGREDO_SSO)
    db.registra({
      workspaceId: ws.id,
      tipo: 'sso.segredo',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: b.valor ? 'Guardou o segredo do SSO' : 'Apagou o segredo do SSO',
      dados: {},
    })
    return c.json({ segredoGuardado: Boolean(b.valor) })
  })

  w.post('/sso/testar', async (c) => {
    exige(c, 'workspace.ajustes')
    const b = await corpo(c, z.object({ emissor: z.url() }))
    try {
      const d = await descobre(b.emissor)
      return c.json({ ok: true, emissor: d.issuer, autorizacao: d.authorization_endpoint })
    } catch (e) {
      return c.json({ ok: false, erro: (e as Error).message })
    }
  })

  return { reverificaDominiosSso }
}
