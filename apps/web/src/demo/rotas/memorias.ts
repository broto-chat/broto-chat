import { avisa, memorias } from '../estado'
import { exige, type Pedido, type Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case 'memorias': {
      const me = exige(memorias.find((x) => x.id === r3))
      if (m === 'DELETE') {
        memorias.splice(memorias.indexOf(me), 1)
        avisa({ tipo: 'memoria', memoria: me, removida: true })
        return [200, { ok: true }]
      }
      Object.assign(me, {
        ...(typeof b.texto === 'string' ? { texto: b.texto } : {}),
        ...(b.estado ? { estado: b.estado } : {}),
      })
      avisa({ tipo: 'memoria', memoria: me })
      return [200, me]
    }
  }
  return undefined
}
