import { CaixaDeEntrada, Inicio } from '../../telas/Caixa'
import type { Funcao } from '../funcao'

export const funcao: Funcao = {
  ids: ['inicio', 'caixa'],
  paginas: [{ nome: 'caixa', exatas: ['/caixa'] }],
  rotas: [
    { padrao: '/', tela: () => <Inicio /> },
    { padrao: '/caixa', tela: () => <CaixaDeEntrada /> },
  ],
}
