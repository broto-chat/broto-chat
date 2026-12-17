import { NovoAgente } from '../../telas/NovoAgente'
import type { Funcao, RotaDaFuncao } from '../funcao'

const tela: RotaDaFuncao['tela'] = (p) => <NovoAgente key={p.modelo ?? ''} modeloInicial={p.modelo} />

export const funcao: Funcao = {
  ids: ['novo-agente'],
  paginas: [{ nome: 'novo', prefixos: ['/novo'] }],
  rotas: [
    { padrao: '/novo', tela },
    { padrao: '/novo/:modelo', tela },
  ],
}
