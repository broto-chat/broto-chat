import { agentes } from '../estado'
import type { Pedido, Resposta } from '../servidor'
import { zeladoriaDeExemplo } from '../zeladoria'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case 'zeladoria':
      return [200, zeladoriaDeExemplo(m, b, agentes)]
  }
  return undefined
}
