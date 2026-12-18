import { registra } from '../criadores'
import { ErroPedido, eu, ws } from '../estado'
import { type Pedido, painel, type Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case undefined:
      if (m === 'DELETE')
        throw new ErroPedido(409, 'Na demonstração não dá para apagar o workspace. Em um broto.chat seu, dá.')
      if (m === 'PATCH') {
        if (typeof b.nome === 'string') ws.nome = b.nome
        if (b.ajustes) Object.assign(ws.ajustes, b.ajustes)
        registra('workspace.alterado', 'Mudou os ajustes do workspace', { tipo: 'pessoa', id: eu.id })
        return [200, ws]
      }
      return [200, painel()]
  }
  return undefined
}
