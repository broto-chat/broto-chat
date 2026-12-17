import type { Funcao, RotaDaFuncao } from '../funcao'
import { Biblioteca } from './Biblioteca'

const tela: RotaDaFuncao['tela'] = (p) => <Biblioteca aba={p.aba ?? 'arquivos'} id={p.id} />

export const funcao: Funcao = {
  ids: ['biblioteca-arquivos', 'biblioteca-habilidades', 'biblioteca-wiki'],
  paginas: [{ nome: 'biblioteca', prefixos: ['/biblioteca'], exatas: ['/trabalho/entregas'] }],
  rotas: [
    { padrao: '/trabalho/entregas', tela: () => <Biblioteca aba="arquivos" /> },
    { padrao: '/biblioteca', tela },
    { padrao: '/biblioteca/:aba', tela },
    { padrao: '/biblioteca/:aba/:id', tela },
  ],
}
