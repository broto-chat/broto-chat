import { Equipe } from '../../telas/Equipe'
import type { Funcao } from '../funcao'

export const funcao: Funcao = {
  ids: ['equipe-lista', 'equipe-organograma', 'equipe-mapa'],
  paginas: [{ nome: 'equipe', prefixos: ['/equipe'], exatas: ['/agentes', '/trabalho/agentes'] }],
  rotas: [
    { padrao: '/agentes', tela: (_, casca) => <Equipe vista="lista" novoAgente={casca.novoAgente} /> },
    {
      padrao: '/trabalho/agentes',
      tela: (_, casca) => <Equipe vista="lista" novoAgente={casca.novoAgente} />,
    },
    {
      padrao: '/equipe',
      tela: (p, casca) => <Equipe vista={p.vista ?? 'lista'} novoAgente={casca.novoAgente} />,
    },
    {
      padrao: '/equipe/:vista',
      tela: (p, casca) => <Equipe vista={p.vista ?? 'lista'} novoAgente={casca.novoAgente} />,
    },
  ],
}
