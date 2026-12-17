import { Agente } from '../../telas/Agente'
import type { Funcao, RotaDaFuncao } from '../funcao'

const tela: RotaDaFuncao['tela'] = (p) => <Agente key={p.id} id={p.id as string} aba={p.aba ?? 'visao'} />

export const funcao: Funcao = {
  ids: [
    'agente-visao',
    'agente-instrucoes',
    'agente-aparencia',
    'agente-memoria',
    'agente-acesso',
    'agente-cerebro',
    'agente-computador',
    'agente-rotinas',
  ],
  paginas: [{ nome: 'agentes', prefixos: ['/a/'] }],
  rotas: [
    { padrao: '/a/:id', tela },
    { padrao: '/a/:id/:aba', tela },
  ],
}
