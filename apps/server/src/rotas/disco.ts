import { nivelDoDisco } from '@broto/tipos/versoes'
import { pessoaDoPedido } from '../auth'
import type { Contexto } from '../http/contexto'
import { ErroPedido } from '../http/pedido'
import { lerDisco } from '../saude'

export function rotas({ app, db, cfg }: Contexto, le: typeof lerDisco = lerDisco) {
  app.get('/api/servidor/disco/livre', (c) => {
    const p = pessoaDoPedido(c, db)
    if (!p) throw new ErroPedido(401, 'Entre na sua conta.')
    const primeiro = db.todosWorkspaces().sort((a, b) => a.criadoEm - b.criadoEm)[0]
    if (!primeiro || db.cargo(primeiro.id, p.id) !== 'dono')
      throw new ErroPedido(403, 'Só quem é dono deste servidor vê o disco.')
    const d = le(cfg.DATA_DIR)
    if (!d) return c.json(null)
    return c.json({ ...d, nivel: nivelDoDisco(d.livre, d.total) })
  })
}
