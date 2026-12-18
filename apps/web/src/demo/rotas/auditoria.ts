import { eventos } from '../estado'
import type { Pedido, Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2] = p.partes
  switch (r2) {
    case 'auditoria': {
      const desde = Number(p.busca.get('desde')) || 0
      const ate = Number(p.busca.get('ate')) || Number.POSITIVE_INFINITY
      const ator = p.busca.get('ator')
      return [
        200,
        eventos
          .filter((e) => e.criadoEm >= desde && e.criadoEm < ate && (!ator || e.atorId === ator))
          .slice(0, 300),
      ]
    }
  }
  return undefined
}
