import { Ajustes } from '../../telas/Ajustes'
import { FaixaAtualizacao } from '../../telas/servidor/Atualizacao'
import { Novidades } from '../../telas/servidor/Novidades'
import type { Funcao, RotaDaFuncao } from '../funcao'

const tela: RotaDaFuncao['tela'] = (p) => (
  <Ajustes secao={p.secao ?? 'inicio'} raiz={!p.secao} sub={p.sub} id={p.id} />
)

export const funcao: Funcao = {
  ids: [
    'ajustes-conta',
    'ajustes-notificacoes',
    'ajustes-claude',
    'ajustes-inicio',
    'ajustes-agentes',
    'ajustes-geral',
    'ajustes-autonomia',
    'ajustes-ia',
    'ajustes-ia-voz',
    'ajustes-apps',
    'ajustes-app-detalhe',
    'ajustes-maquinas',
    'ajustes-cofre',
    'ajustes-time',
    'ajustes-pessoas',
    'ajustes-cargos',
    'ajustes-sso',
    'ajustes-historico',
    'ajustes-auditoria',
    'ajustes-workspace',
    'ajustes-onde',
    'ajustes-computador',
    'ajustes-servidor',
    'uso',
  ],
  paginas: [{ nome: 'ajustes', prefixos: ['/ajustes'], exatas: ['/uso'] }],
  rotas: [
    { padrao: '/uso', tela: () => <Ajustes secao="uso" /> },
    { padrao: '/ajustes', tela },
    { padrao: '/ajustes/:secao', tela },
    { padrao: '/ajustes/:secao/:sub', tela },
    { padrao: '/ajustes/:secao/:sub/:id', tela },
  ],
  faixas: [FaixaAtualizacao],
  fundo: [Novidades],
}
