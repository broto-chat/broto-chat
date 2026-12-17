import type { Funcao } from '../funcao'
import { CaixaDeEntrada, Inicio } from './Caixa'

export const funcao: Funcao = {
  ids: ['inicio', 'caixa'],
  paginas: [{ nome: 'caixa', exatas: ['/caixa'] }],
  rotas: [
    { padrao: '/', tela: () => <Inicio /> },
    { padrao: '/caixa', tela: () => <CaixaDeEntrada /> },
  ],
}
