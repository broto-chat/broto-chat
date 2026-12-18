import type { ItemCofre } from '@broto/tipos'
import { criaItemCofreDemo, registra } from '../criadores'
import { agora, avisa, cofre, ErroPedido, eu, eventos } from '../estado'
import { exige, type Pedido, type Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3, r4] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case 'cofre': {
      if (!r3) {
        if (m === 'POST') {
          const nome = String(b.nome ?? '').trim()
          if (!nome) throw new ErroPedido(400, 'Dê um nome.')
          if (b.tipo === 'chave' && !/^[A-Z][A-Z0-9_]{0,63}$/.test(nome))
            throw new ErroPedido(400, 'Nome de chave em MAIÚSCULAS_COM_SUBLINHADO.')
          if (cofre.some((x) => x.nome.toLowerCase() === nome.toLowerCase()))
            throw new ErroPedido(409, `Já existe ${nome} no cofre.`)
          const it = criaItemCofreDemo({
            ...(b as Partial<ItemCofre>),
            tipo: b.tipo === 'login' ? 'login' : 'chave',
            nome,
          })
          return [201, it]
        }
        return [200, [...cofre].sort((x, y) => x.nome.localeCompare(y.nome))]
      }
      const it = exige(cofre.find((x) => x.id === r3))
      if (r4 === 'historico')
        return [200, eventos.filter((e) => e.tipo.startsWith('cofre.') && e.dados.itemId === it.id)]
      if (m === 'PATCH') {
        const { valor, ...resto } = b as Partial<ItemCofre> & { valor?: string }
        Object.assign(it, resto, { atualizadoEm: agora() })
        registra(
          'cofre.alterado',
          valor ? `Trocou o valor de ${it.nome}` : `Mudou ${Object.keys(resto).join(', ')} de ${it.nome}`,
          { tipo: 'pessoa', id: eu.id },
          { itemId: it.id },
        )
        avisa({ tipo: 'cofre', item: it })
        return [200, it]
      }
      if (m === 'DELETE') {
        cofre.splice(cofre.indexOf(it), 1)
        return [200, { ok: true }]
      }
      return [200, it]
    }
  }
  return undefined
}
