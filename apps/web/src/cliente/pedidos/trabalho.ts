import type {
  Aprovacao,
  ContaIa,
  Delegacao,
  Entrega,
  Execucao,
  Integracao,
  Rotina,
  Tarefa,
} from '@broto/tipos'
import { type EstadoGithubApp, pede, type RotinaD, w } from '../api'

export const apiTrabalho = {
  execucoes: (ws: string, estados?: string) =>
    pede<Execucao[]>('GET', w(ws, `/execucoes${estados ? `?estados=${estados}` : ''}`)),
  para: (ws: string, id: string) => pede<Execucao>('POST', w(ws, `/execucoes/${id}/parar`)),
  delegacoes: (ws: string, abertas = false) =>
    pede<Delegacao[]>('GET', w(ws, `/delegacoes${abertas ? '?abertas=1' : ''}`)),
  cancelaDelegacao: (ws: string, id: string) => pede<Delegacao>('POST', w(ws, `/delegacoes/${id}/cancelar`)),
  aprovacoes: (ws: string, estado?: string) =>
    pede<Aprovacao[]>('GET', w(ws, `/aprovacoes${estado ? `?estado=${estado}` : ''}`)),
  responde: (ws: string, id: string, resposta: string, versao?: string) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao: 'aprovada',
      resposta,
      ...(versao ? { versao } : {}),
    }),
  decide: (
    ws: string,
    id: string,
    decisao: 'aprovada' | 'recusada',
    sempre = false,
    como?: { metodo: 'toque' | 'segurar' | 'segurar_teclado'; segurouMs?: number },
    versao?: string,
    trabalho = false,
  ) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao,
      sempre,
      ...(trabalho ? { trabalho } : {}),
      ...(como ?? {}),
      ...(versao ? { versao } : {}),
    }),
  guardaSegredo: (ws: string, id: string, valor: string, usuario?: string, versao?: string) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao: 'aprovada',
      valor,
      ...(usuario ? { usuario } : {}),
      ...(versao ? { versao } : {}),
    }),

  tarefas: (ws: string) => pede<Tarefa[]>('GET', w(ws, '/tarefas')),
  criaTarefa: (
    ws: string,
    d: {
      titulo: string
      descricao?: string
      agenteId?: string | null
      prazo?: number | null
      prioridade?: Tarefa['prioridade']
    },
  ) => pede<Tarefa>('POST', w(ws, '/tarefas'), d),
  comentaTarefa: (ws: string, id: string, texto: string) =>
    pede<Tarefa>('POST', w(ws, `/tarefas/${id}/comentarios`), { texto }),
  arquivaFeitas: (ws: string) => pede('POST', w(ws, '/tarefas/arquivar-feitas')),
  mudaTarefa: (ws: string, id: string, d: Partial<Tarefa>) =>
    pede<Tarefa>('PATCH', w(ws, `/tarefas/${id}`), d),
  apagaTarefa: (ws: string, id: string) => pede('DELETE', w(ws, `/tarefas/${id}`)),
  comecaTarefa: (ws: string, id: string) => pede<Execucao>('POST', w(ws, `/tarefas/${id}/comecar`)),

  rotinas: (ws: string) => pede<RotinaD[]>('GET', w(ws, '/rotinas')),
  criaRotina: (
    ws: string,
    d: {
      agenteId: string
      nome: string
      quando?: string
      gatilho?: 'agenda' | 'webhook' | 'github'
      evento?: string
      repo?: string
      instrucao: string
      conversaId?: string | null
    },
  ) => pede<RotinaD & { url?: string | null }>('POST', w(ws, '/rotinas'), d),
  novaUrlRotina: (ws: string, id: string) =>
    pede<RotinaD & { url: string }>('POST', w(ws, `/rotinas/${id}/nova-url`)),
  mudaRotina: (ws: string, id: string, d: Partial<Rotina>) =>
    pede<RotinaD>('PATCH', w(ws, `/rotinas/${id}`), d),
  rodaRotina: (ws: string, id: string) => pede('POST', w(ws, `/rotinas/${id}/rodar`)),
  execucoesDaRotina: (ws: string, id: string) => pede<Execucao[]>('GET', w(ws, `/rotinas/${id}/execucoes`)),
  apagaRotina: (ws: string, id: string) => pede('DELETE', w(ws, `/rotinas/${id}`)),

  entregas: (ws: string) => pede<Entrega[]>('GET', w(ws, '/entregas')),
  urlEntrega: (ws: string, id: string) => `/api${w(ws, `/entregas/${id}/arquivo`)}`,

  modelosLocais: (ws: string) =>
    pede<import('../respostas').ResultadoModelosLocais>('GET', w(ws, '/contas-ia/locais')),
  testaModeloLocal: (ws: string, base: string, modelo: string) =>
    pede<{ capacidade: import('../respostas').CapacidadeLocal }>('POST', w(ws, '/contas-ia/locais/testar'), {
      base,
      modelo,
    }).then((r) => r.capacidade),
  contasIa: (ws: string) => pede<ContaIa[]>('GET', w(ws, '/contas-ia')),
  mudaContaIa: (
    ws: string,
    id: string,
    d: { apelido?: string; email?: string; plano?: string; estado?: 'ativa' | 'desativada' },
  ) => pede<ContaIa>('PATCH', w(ws, `/contas-ia/${id}`), d),
  removeContaIa: (ws: string, id: string) =>
    pede<{ ok: true; voltaAte: number }>('DELETE', w(ws, `/contas-ia/${id}`)),
  restauraContaIa: (ws: string, id: string) => pede<ContaIa>('POST', w(ws, `/contas-ia/${id}/restaurar`)),
  criaContaIa: (
    ws: string,
    d: {
      provedor: 'anthropic' | 'openai' | 'ollama'
      apelido: string
      credencial?: string
      enderecoBase?: string
      runtime?: 'ollama' | 'lmstudio' | 'outro'
      modelo?: string
    },
  ) => pede<ContaIa>('POST', w(ws, '/contas-ia'), d),
  reordenaContasIa: (ws: string, ids: string[]) =>
    pede<unknown>('PATCH', w(ws, '/contas-ia/reordenar'), { ids }),
  entraClaude: (ws: string, contaId?: string) =>
    pede<{ id: string; url: string; estado: string }>(
      'POST',
      w(ws, '/contas-ia/claude/entrar'),
      contaId ? { contaId } : {},
    ),
  codigoClaude: (ws: string, entrada: string, codigo: string, apelido?: string) =>
    pede<ContaIa>('POST', w(ws, `/contas-ia/claude/entradas/${entrada}/codigo`), {
      codigo,
      ...(apelido ? { apelido } : {}),
    }),
  cancelaEntradaClaude: (ws: string, entrada: string) =>
    pede<unknown>('DELETE', w(ws, `/contas-ia/claude/entradas/${entrada}`)),

  githubApp: (ws: string) => pede<EstadoGithubApp>('GET', w(ws, '/github-app')),
  githubManifest: (ws: string, organizacao?: string) =>
    pede<{ acao: string; manifest: unknown }>(
      'POST',
      w(ws, '/github-app/manifest'),
      organizacao ? { organizacao } : {},
    ),
  githubInstalar: (ws: string) => pede<{ acao: string }>('POST', w(ws, '/github-app/instalar')),
  githubTestar: (ws: string) => pede<{ repositorios: string[] }>('POST', w(ws, '/github-app/testar')),
  githubDesconecta: (ws: string) => pede<unknown>('DELETE', w(ws, '/github-app')),
  integracoes: (ws: string) => pede<Integracao[]>('GET', w(ws, '/integracoes')),
  criaIntegracao: (ws: string, d: { nome: string; descricao?: string; canais: string[] }) =>
    pede<{ integracao: Integracao; token: string; endereco: string }>('POST', w(ws, '/integracoes'), d),
  mudaIntegracao: (ws: string, id: string, d: { nome?: string; canais?: string[] }) =>
    pede<Integracao>('PATCH', w(ws, `/integracoes/${id}`), d),
  removeIntegracao: (ws: string, id: string) => pede<unknown>('DELETE', w(ws, `/integracoes/${id}`)),
}
