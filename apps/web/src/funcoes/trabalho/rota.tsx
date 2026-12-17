import type { Funcao, RotaDaFuncao } from '../funcao'
import { Trabalho } from './Trabalho'

const tela: RotaDaFuncao['tela'] = (p) => (
  <Trabalho
    aba={['rotinas', 'operacao', 'organizacao'].includes(p.aba ?? '') ? (p.aba as string) : 'tarefas'}
  />
)

export const funcao: Funcao = {
  ids: ['trabalho-tarefas', 'trabalho-rotinas', 'trabalho-operacao', 'trabalho-organizacao'],
  paginas: [{ nome: 'trabalho', prefixos: ['/trabalho'] }],
  rotas: [
    { padrao: '/trabalho', tela },
    { padrao: '/trabalho/:aba', tela },
  ],
}
