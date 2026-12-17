import type { Funcao, RotaDaFuncao } from '../funcao'
import { Trabalho } from './Trabalho'

const tela: RotaDaFuncao['tela'] = (p) => (
  <Trabalho aba={p.aba === 'rotinas' || p.aba === 'operacao' ? p.aba : 'tarefas'} />
)

export const funcao: Funcao = {
  ids: ['trabalho-tarefas', 'trabalho-rotinas', 'trabalho-operacao'],
  paginas: [{ nome: 'trabalho', prefixos: ['/trabalho'] }],
  rotas: [
    { padrao: '/trabalho', tela },
    { padrao: '/trabalho/:aba', tela },
  ],
}
