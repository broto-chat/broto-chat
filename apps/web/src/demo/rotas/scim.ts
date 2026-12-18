import { agora, novoId, ws } from '../estado'
import type { Pedido, Resposta } from '../servidor'

let scimToken: { criadoEm: number; usadoEm: number | null } | null = null

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3] = p.partes
  const m = p.metodo
  switch (r2) {
    case 'scim': {
      const url = `https://broto.exemplo.com/scim/v2/${ws.id}`
      if (!r3 && m === 'GET') return [200, { url, token: scimToken }]
      if (r3 === 'token' && m === 'POST') {
        scimToken = { criadoEm: agora(), usadoEm: null }
        return [201, { token: `scim_demo_${novoId('t')}`, url }]
      }
      if (r3 === 'token' && m === 'DELETE') {
        scimToken = null
        return [200, { ok: true }]
      }
      break
    }
  }
  return undefined
}
