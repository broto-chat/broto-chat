import { avisa, entregas } from '../estado'
import { exige, type Pedido, type Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3, r4] = p.partes
  const b = p.corpo
  switch (r2) {
    case 'entregas':
      if (r3 && r4 === 'fixar') {
        const en = exige(entregas.find((x) => x.id === r3))
        en.fixada = Boolean(b.fixada)
        avisa({ tipo: 'entrega', entrega: en })
        return [200, en]
      }
      return [
        200,
        [...entregas]
          .sort((x, y) => Number(y.fixada) - Number(x.fixada) || y.criadoEm - x.criadoEm)
          .slice(0, 100),
      ]
  }
  return undefined
}
