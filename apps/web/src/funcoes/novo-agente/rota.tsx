import type { Funcao, RotaDaFuncao } from '../funcao'
import { NovoAgente } from './NovoAgente'

const tela: RotaDaFuncao['tela'] = (p) => <NovoAgente key={p.modelo ?? ''} modeloInicial={p.modelo} />

export const funcao: Funcao = {
  ids: ['novo-agente'],
  paginas: [{ nome: 'novo', prefixos: ['/novo'] }],
  rotas: [
    { padrao: '/novo', tela },
    { padrao: '/novo/:modelo', tela },
  ],
}
