import type { Escopo } from '@broto/tipos'
import { registra } from '../criadores'
import {
  avisa,
  cargosTime,
  convites,
  ErroPedido,
  eu,
  membrosDemo,
  type PessoaD,
  pessoas,
  setores,
} from '../estado'
import { exige, type Pedido, type Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case 'pessoas':
      return [
        200,
        {
          membros: membrosDemo(),
          convites: convites.filter((x) => !x.aceitoEm),
          email: false,
        },
      ]
    case 'membros': {
      const alvo = exige(
        pessoas.find((x) => x.id === r3),
        'Essa pessoa não está no time.',
      )
      const donos = pessoas.filter((x) => x.cargo === 'dono').length
      if (m === 'PATCH') {
        if (Array.isArray(b.setores) || b.escopo !== undefined) {
          if (Array.isArray(b.setores))
            alvo.setores = (b.setores as string[]).filter((id) => setores.some((s) => s.id === id))
          if (b.escopo !== undefined) alvo.escopo = (b.escopo as Escopo | null) ?? null
          registra('pessoa.visao', `Mudou o que ${alvo.nome} vê`, { tipo: 'pessoa', id: eu.id })
          avisa({ tipo: 'membros' })
        }
        if (Array.isArray(b.cargos)) {
          alvo.cargos = (b.cargos as string[]).filter((id) => cargosTime.some((c) => c.id === id))
          registra('pessoa.cargo', `Mudou os cargos de ${alvo.nome}`, { tipo: 'pessoa', id: eu.id })
          avisa({ tipo: 'membros' })
        }
        const cargo = b.cargo as PessoaD['cargo'] | undefined
        if (cargo && cargo !== alvo.cargo) {
          if (alvo.cargo === 'dono' && cargo !== 'dono' && donos < 2)
            throw new ErroPedido(409, 'O time precisa de pelo menos um dono.')
          alvo.cargo = cargo
          registra('pessoa.cargo', `Mudou ${alvo.nome} para ${cargo}`, { tipo: 'pessoa', id: eu.id })
          avisa({ tipo: 'membros' })
        }
        return [200, membrosDemo()]
      }
      if (m === 'DELETE') {
        if (alvo.cargo === 'dono' && donos < 2)
          throw new ErroPedido(409, 'O time precisa de pelo menos um dono. Passe a posse antes de sair.')
        pessoas.splice(pessoas.indexOf(alvo), 1)
        registra('pessoa.saiu', `Tirou ${alvo.nome} do time`, { tipo: 'pessoa', id: eu.id })
        return [200, { ok: true }]
      }
      break
    }
  }
  return undefined
}
