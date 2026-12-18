import type { Delegacao, EstadoExecucao, Execucao, Id } from '@broto/tipos'
import { BaseBanco } from '../base'
import { json, novoId, ou, paraDelegacao, paraExecucao } from '../linhas'

export class Execucoes extends BaseBanco {
  criaExecucao(
    d: Pick<Execucao, 'workspaceId' | 'agenteId' | 'pedido'> &
      Partial<
        Pick<
          Execucao,
          'conversaId' | 'threadId' | 'tarefaId' | 'rotinaId' | 'titulo' | 'pessoaId' | 'segundoPlano'
        >
      >,
  ): Execucao {
    const id = novoId()
    const agora = Date.now()
    const pessoaId =
      d.pessoaId ??
      (this.um('SELECT responsavel_id FROM agentes WHERE id = ?', d.agenteId)?.responsavel_id as Id | null) ??
      null
    const cerebro = this.um('SELECT provedor, modelo FROM agentes WHERE id = ?', d.agenteId)
    this.roda(
      `INSERT INTO execucoes (id, workspace_id, agente_id, conversa_id, thread_id, tarefa_id, rotina_id, pedido, titulo, estado, criado_em, atualizado_em, pessoa_id, provedor, modelo, segundo_plano)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'na_fila', ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.conversaId ?? null,
      d.threadId ?? null,
      d.tarefaId ?? null,
      d.rotinaId ?? null,
      d.pedido,
      d.titulo ?? d.pedido.slice(0, 80),
      agora,
      agora,
      pessoaId,
      ou(cerebro?.provedor),
      ou(cerebro?.modelo),
      d.segundoPlano ? 1 : 0,
    )
    return this.execucao(id) as Execucao
  }

  execucao(id: Id): Execucao | null {
    const l = this.um('SELECT * FROM execucoes WHERE id = ?', id)
    return l ? paraExecucao(l) : null
  }

  historico<T>(id: Id): T[] {
    return json<T[]>(this.um('SELECT historico FROM execucoes WHERE id = ?', id)?.historico, [])
  }

  atualizaExecucao(
    id: Id,
    d: Partial<
      Pick<
        Execucao,
        | 'estado'
        | 'passos'
        | 'titulo'
        | 'erro'
        | 'delegacaoId'
        | 'tentativas'
        | 'tentarEm'
        | 'contaId'
        | 'provedor'
        | 'modelo'
      >
    > & {
      historico?: unknown[]
      tokens?: { entrada: number; saida: number }
    },
  ) {
    const e = this.execucao(id)
    if (!e) return null
    this.roda(
      `UPDATE execucoes SET estado = ?, passos = ?, titulo = ?, erro = ?, delegacao_id = ?, tentativas = ?, tentar_em = ?,
        conta_id = ?, provedor = ?, modelo = ?, historico = coalesce(?, historico),
        tokens_entrada = tokens_entrada + ?, tokens_saida = tokens_saida + ?, atualizado_em = ? WHERE id = ?`,
      d.estado ?? e.estado,
      JSON.stringify(d.passos ?? e.passos),
      d.titulo ?? e.titulo,
      d.erro === undefined ? e.erro : d.erro,
      d.delegacaoId === undefined ? e.delegacaoId : d.delegacaoId,
      d.tentativas ?? e.tentativas,
      d.tentarEm === undefined ? e.tentarEm : d.tentarEm,
      d.contaId === undefined ? e.contaId : d.contaId,
      d.provedor === undefined ? e.provedor : d.provedor,
      d.modelo === undefined ? e.modelo : d.modelo,
      d.historico ? JSON.stringify(d.historico) : null,
      d.tokens?.entrada ?? 0,
      d.tokens?.saida ?? 0,
      Date.now(),
      id,
    )
    return this.execucao(id)
  }

  execucoes(
    workspaceId: Id,
    filtro: { estados?: EstadoExecucao[]; agenteId?: Id; rotinaId?: Id; limite?: number } = {},
  ): Execucao[] {
    const cond = ['workspace_id = ?']
    const p: unknown[] = [workspaceId]
    if (filtro.rotinaId) {
      cond.push('rotina_id = ?')
      p.push(filtro.rotinaId)
    }
    if (filtro.estados?.length) {
      cond.push(`estado IN (${filtro.estados.map(() => '?').join(', ')})`)
      p.push(...filtro.estados)
    }
    if (filtro.agenteId) {
      cond.push('agente_id = ?')
      p.push(filtro.agenteId)
    }
    return this.todos(
      `SELECT * FROM execucoes WHERE ${cond.join(' AND ')} ORDER BY criado_em DESC LIMIT ?`,
      ...p,
      filtro.limite ?? 50,
    ).map(paraExecucao)
  }

  proximaNaFila(): Execucao | null {
    const l = this.um(
      `SELECT * FROM execucoes e WHERE e.estado = 'na_fila' AND (e.tentar_em IS NULL OR e.tentar_em <= ?)
         AND NOT EXISTS (SELECT 1 FROM execucoes o WHERE o.agente_id = e.agente_id AND o.estado = 'rodando')
       ORDER BY e.criado_em LIMIT 1`,
      Date.now(),
    )
    return l ? paraExecucao(l) : null
  }

  criaDelegacao(
    d: Pick<
      Delegacao,
      | 'workspaceId'
      | 'deAgenteId'
      | 'paraAgenteId'
      | 'origemExecucaoId'
      | 'chamadaId'
      | 'conversaId'
      | 'pedido'
      | 'contexto'
      | 'espera'
      | 'profundidade'
      | 'cadeia'
      | 'prazoEm'
    >,
  ): Delegacao {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO delegacoes (id, workspace_id, de_agente_id, para_agente_id, origem_execucao_id, chamada_id, conversa_id,
        pedido, contexto, espera, estado, profundidade, cadeia, prazo_em, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enviada', ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.deAgenteId,
      d.paraAgenteId,
      d.origemExecucaoId,
      d.chamadaId,
      d.conversaId,
      d.pedido,
      d.contexto,
      Number(d.espera),
      d.profundidade,
      JSON.stringify(d.cadeia),
      d.prazoEm,
      agora,
      agora,
    )
    return this.delegacao(id) as Delegacao
  }

  delegacao(id: Id): Delegacao | null {
    const l = this.um('SELECT * FROM delegacoes WHERE id = ?', id)
    return l ? paraDelegacao(l) : null
  }

  delegacoesDaOrigem(execucaoId: Id): Delegacao[] {
    return this.todos(
      'SELECT * FROM delegacoes WHERE origem_execucao_id = ? ORDER BY criado_em',
      execucaoId,
    ).map(paraDelegacao)
  }

  delegacoes(workspaceId: Id, opcoes: { abertas?: boolean; limite?: number } = {}): Delegacao[] {
    return this.todos(
      `SELECT * FROM delegacoes WHERE workspace_id = ? ${
        opcoes.abertas ? "AND estado IN ('enviada', 'trabalhando', 'precisa_info')" : ''
      } ORDER BY criado_em DESC LIMIT ?`,
      workspaceId,
      opcoes.limite ?? 200,
    ).map(paraDelegacao)
  }

  delegacoesVencidas(t = Date.now()): Delegacao[] {
    return this.todos(
      `SELECT * FROM delegacoes WHERE estado IN ('enviada', 'trabalhando', 'precisa_info') AND prazo_em <= ?`,
      t,
    ).map(paraDelegacao)
  }

  atualizaDelegacao(
    id: Id,
    d: Partial<Pick<Delegacao, 'estado' | 'resultado' | 'erro' | 'execucaoId' | 'prazoEm'>>,
  ): Delegacao | null {
    const atual = this.delegacao(id)
    if (!atual) return null
    const v = { ...atual, ...d }
    this.roda(
      'UPDATE delegacoes SET estado = ?, resultado = ?, erro = ?, execucao_id = ?, prazo_em = ?, atualizado_em = ? WHERE id = ?',
      v.estado,
      v.resultado,
      v.erro,
      v.execucaoId,
      v.prazoEm,
      Date.now(),
      id,
    )
    return this.delegacao(id)
  }
}
