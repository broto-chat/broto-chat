import { TabelaZeladoria } from '@broto/db/zeladoria'
import { decisaoDaResposta, GRUPO_ZELADORIA, OPCOES_ZELADORIA } from '@broto/tipos'
import { aplicaDecisao } from '../zeladoriaMotor'
import type { Contexto, Ferramenta } from './comum'

const txt = (v: unknown) => (typeof v === 'string' ? v : '')

function cartaoDoAchado(ctx: Contexto, pergunta: string) {
  const opcoes = JSON.stringify(OPCOES_ZELADORIA.map((o) => o.texto))
  return ctx.db
    .aprovacoesDaExecucao(ctx.execucao.id)
    .filter(
      (ap) =>
        ap.ferramenta === 'perguntar' &&
        ap.estado === 'aprovada' &&
        Boolean(ap.resposta) &&
        txt(ap.argumentos.pergunta).trim() === pergunta &&
        JSON.stringify(ap.argumentos.opcoes) === opcoes,
    )
    .at(-1)
}

export const ORDEM = 15

export const ferramentas: Ferramenta[] = [
  {
    nome: 'decidir_zeladoria',
    grupo: GRUPO_ZELADORIA,
    nivel: 'escrever',
    categoria: 'agentes',
    descricao:
      'Aplica a decisão da pessoa sobre um achado da zeladoria (continuar, descontinuar ou deixar para depois). ' +
      'Só depois de perguntar com o texto e as opções que o pedido deu: a decisão sai da resposta dela no cartão.',
    parametros: {
      type: 'object',
      properties: { achado: { type: 'string', description: 'o id do achado, como veio no pedido' } },
      required: ['achado'],
    },
    risco: () => 'baixo',
    titulo: () => 'Aplicar a decisão da zeladoria',
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws || ctx.agente.id !== ws.ajustes.zeladoria?.agenteId)
        throw new Error('só o zelador do time aplica decisões da zeladoria')
      const achado = new TabelaZeladoria(ctx.db).achado(txt(a.achado).trim())
      if (!achado || achado.workspaceId !== ws.id) throw new Error('não achei esse achado')
      if (achado.estado !== 'perguntado' || achado.decisao || !achado.pergunta)
        return 'Esse achado não espera decisão agora (já foi decidido ou mudou). Nada mudou.'
      const cartao = cartaoDoAchado(ctx, achado.pergunta)
      if (!cartao?.resposta)
        throw new Error(
          `ainda não há resposta: pergunte com perguntar, pergunta "${achado.pergunta}", opções ${JSON.stringify(
            OPCOES_ZELADORIA.map((o) => o.texto),
          )} e outra falsa`,
        )
      const decisao = decisaoDaResposta(cartao.resposta)
      if (!decisao)
        return `A pessoa respondeu "${cartao.resposta}", que não é uma das opções. Nada mudou; conte isso na conversa.`
      return aplicaDecisao({ db: ctx.db, recebe: (d) => ctx.recebe?.(d) }, achado, decisao, {
        pessoaId: cartao.decididaPor,
        agenteId: ctx.agente.id,
      })
    },
  },
]
