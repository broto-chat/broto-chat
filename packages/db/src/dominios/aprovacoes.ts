import type {
  Aprovacao,
  ComentarioTarefa,
  Id,
  LugarDecisao,
  MetodoDecisao,
  Rotina,
  Tarefa,
} from '@broto/tipos'
import { BaseBanco } from '../base'
import type { Banco } from '../index'
import { hashDoGatilho, n, novoId, paraAprovacao, paraRotina, paraTarefa } from '../linhas'

export class Aprovacoes extends BaseBanco {
  criaAprovacao(
    d: Omit<Aprovacao, 'id' | 'estado' | 'decididaPor' | 'decididaEm' | 'criadoEm'> & { chamadaId: string },
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO aprovacoes (id, workspace_id, execucao_id, agente_id, conversa_id, ferramenta, argumentos, chamada_id,
        titulo, resumo, risco, motivo, liberavel, irreversivel, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.execucaoId,
      d.agenteId,
      d.conversaId,
      d.ferramenta,
      JSON.stringify(d.argumentos),
      d.chamadaId,
      d.titulo,
      d.resumo,
      d.risco,
      d.motivo,
      Number(d.liberavel),
      Number(d.irreversivel ?? false),
      Date.now(),
    )
    return this.aprovacao(id) as Aprovacao & { chamadaId: string }
  }

  aprovacao(id: Id) {
    const l = this.um('SELECT * FROM aprovacoes WHERE id = ?', id)
    return l ? paraAprovacao(l) : null
  }

  aprovacaoDaChamada(execucaoId: Id, chamadaId: string) {
    const l = this.um(
      'SELECT * FROM aprovacoes WHERE execucao_id = ? AND chamada_id = ? ORDER BY criado_em DESC LIMIT 1',
      execucaoId,
      chamadaId,
    )
    return l ? paraAprovacao(l) : null
  }

  respondeAprovacao(id: Id, resposta: string) {
    this.roda("UPDATE aprovacoes SET resposta = ? WHERE id = ? AND estado = 'pendente'", resposta, id)
    return this.aprovacao(id)
  }

  aprovacoes(workspaceId: Id, estado?: Aprovacao['estado']) {
    return (
      estado
        ? this.todos(
            'SELECT * FROM aprovacoes WHERE workspace_id = ? AND estado = ? ORDER BY criado_em DESC',
            workspaceId,
            estado,
          )
        : this.todos(
            'SELECT * FROM aprovacoes WHERE workspace_id = ? ORDER BY criado_em DESC LIMIT 100',
            workspaceId,
          )
    ).map(paraAprovacao)
  }

  aprovacoesPendentes() {
    return this.todos("SELECT * FROM aprovacoes WHERE estado = 'pendente' ORDER BY criado_em LIMIT 500").map(
      paraAprovacao,
    )
  }

  aprovacoesDaExecucao(execucaoId: Id) {
    return this.todos('SELECT * FROM aprovacoes WHERE execucao_id = ? ORDER BY criado_em', execucaoId).map(
      paraAprovacao,
    )
  }

  decide(
    id: Id,
    estado: 'aprovada' | 'recusada',
    pessoaId: Id,
    onde?: LugarDecisao,
    como?: { metodo?: MetodoDecisao; segurouMs?: number },
  ) {
    const r = this.roda(
      `UPDATE aprovacoes SET estado = ?, decidida_por = ?, decidida_em = ?, decidida_onde = ?, decidida_metodo = ?, segurou_ms = ? WHERE id = ? AND estado = 'pendente'`,
      estado,
      pessoaId,
      Date.now(),
      onde ?? null,
      como?.metodo ?? null,
      como?.segurouMs ?? null,
      id,
    )
    return r.changes > 0 ? this.aprovacao(id) : null
  }

  retomaExecucao(this: Banco, id: Id) {
    const r = this.roda(
      `UPDATE execucoes SET estado = 'na_fila', atualizado_em = ? WHERE id = ? AND estado = 'esperando'`,
      Date.now(),
      id,
    )
    return r.changes > 0 ? this.execucao(id) : null
  }

  expiraAprovacao(id: Id, t = Date.now()) {
    const r = this.roda(
      `UPDATE aprovacoes SET estado = 'expirada', decidida_por = NULL, decidida_em = ? WHERE id = ? AND estado = 'pendente'`,
      t,
      id,
    )
    return r.changes > 0 ? this.aprovacao(id) : null
  }

  criaTarefa(
    d: Pick<Tarefa, 'workspaceId' | 'titulo'> &
      Partial<
        Pick<
          Tarefa,
          'descricao' | 'agenteId' | 'criadaPor' | 'conversaId' | 'estado' | 'prazo' | 'prioridade'
        >
      >,
  ): Tarefa {
    const id = novoId()
    const agora = Date.now()
    const numero = n(
      this.um('SELECT coalesce(max(numero), 0) + 1 AS n FROM tarefas WHERE workspace_id = ?', d.workspaceId)
        ?.n,
    )
    this.roda(
      `INSERT INTO tarefas (id, workspace_id, numero, titulo, descricao, estado, agente_id, criada_por, conversa_id,
        criado_em, atualizado_em, prazo, prioridade) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      numero,
      d.titulo.trim(),
      d.descricao ?? '',
      d.estado ?? 'a_fazer',
      d.agenteId ?? null,
      d.criadaPor ?? null,
      d.conversaId ?? null,
      agora,
      agora,
      d.prazo ?? null,
      d.prioridade ?? 'normal',
    )
    return this.tarefa(id) as Tarefa
  }

  tarefa(id: Id): Tarefa | null {
    const l = this.um('SELECT * FROM tarefas WHERE id = ?', id)
    return l ? paraTarefa(l) : null
  }

  tarefas(workspaceId: Id): Tarefa[] {
    return this.todos('SELECT * FROM tarefas WHERE workspace_id = ? ORDER BY numero DESC', workspaceId).map(
      paraTarefa,
    )
  }

  atualizaTarefa(
    id: Id,
    d: Partial<
      Pick<
        Tarefa,
        | 'titulo'
        | 'descricao'
        | 'estado'
        | 'agenteId'
        | 'prazo'
        | 'prioridade'
        | 'arquivada'
        | 'comentarios'
        | 'plano'
        | 'progresso'
        | 'provas'
        | 'continuar'
        | 'voltas'
      >
    >,
  ) {
    const t = this.tarefa(id)
    if (!t) return null
    this.roda(
      `UPDATE tarefas SET titulo = ?, descricao = ?, estado = ?, agente_id = ?, prazo = ?, prioridade = ?,
        arquivada = ?, comentarios = ?, plano = ?, progresso = ?, provas = ?, continuar = ?, voltas = ?, atualizado_em = ?
        WHERE id = ?`,
      d.titulo ?? t.titulo,
      d.descricao ?? t.descricao,
      d.estado ?? t.estado,
      d.agenteId === undefined ? t.agenteId : d.agenteId,
      d.prazo === undefined ? t.prazo : d.prazo,
      d.prioridade ?? t.prioridade,
      Number(d.arquivada ?? t.arquivada),
      JSON.stringify(d.comentarios ?? t.comentarios),
      JSON.stringify(d.plano ?? t.plano),
      JSON.stringify((d.progresso ?? t.progresso).slice(-200)),
      JSON.stringify((d.provas ?? t.provas).slice(-40)),
      Number(d.continuar ?? t.continuar),
      d.voltas ?? t.voltas,
      Date.now(),
      id,
    )
    return this.tarefa(id)
  }

  comentaTarefa(id: Id, c: Omit<ComentarioTarefa, 'id' | 'em'>) {
    const t = this.tarefa(id)
    if (!t) return null
    const novo: ComentarioTarefa = { ...c, id: novoId(), em: Date.now() }
    return this.atualizaTarefa(id, { comentarios: [...t.comentarios, novo] })
  }

  apagaTarefa(id: Id) {
    this.roda('DELETE FROM tarefas WHERE id = ?', id)
  }

  criaRotina(
    d: Pick<Rotina, 'workspaceId' | 'agenteId' | 'nome' | 'quando' | 'instrucao'> &
      Partial<Pick<Rotina, 'conversaId' | 'proximaEm' | 'gatilho' | 'token'>>,
  ): Rotina {
    const id = novoId()
    this.roda(
      `INSERT INTO rotinas (id, workspace_id, agente_id, nome, quando, instrucao, conversa_id, ativa, proxima_em, criado_em, gatilho, token_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.nome.trim(),
      d.quando.trim(),
      d.instrucao,
      d.conversaId ?? null,
      d.proximaEm ?? null,
      Date.now(),
      d.gatilho ?? 'agenda',
      d.token ? hashDoGatilho(d.token) : null,
    )
    return { ...(this.rotina(id) as Rotina), token: d.token ?? null }
  }

  trocaTokenDaRotina(id: Id, token: string): Rotina | null {
    const r = this.um("SELECT id FROM rotinas WHERE id = ? AND gatilho = 'webhook'", id)
    if (!r) return null
    this.roda('UPDATE rotinas SET token_hash = ?, token = NULL WHERE id = ?', hashDoGatilho(token), id)
    return { ...(this.rotina(id) as Rotina), token }
  }

  rotinaPorToken(token: string): Rotina | null {
    const l = this.um(
      "SELECT * FROM rotinas WHERE token_hash = ? AND gatilho = 'webhook'",
      hashDoGatilho(token),
    )
    return l ? paraRotina(l) : null
  }

  rotina(id: Id): Rotina | null {
    const l = this.um('SELECT * FROM rotinas WHERE id = ?', id)
    return l ? paraRotina(l) : null
  }

  rotinas(workspaceId: Id): Rotina[] {
    return this.todos('SELECT * FROM rotinas WHERE workspace_id = ? ORDER BY proxima_em', workspaceId).map(
      paraRotina,
    )
  }

  rotinasGithubAtivas(): Rotina[] {
    return this.todos("SELECT * FROM rotinas WHERE gatilho = 'github' AND ativa = 1").map(paraRotina)
  }

  rotinasVencidas(agora: number): Rotina[] {
    return this.todos(
      'SELECT * FROM rotinas WHERE ativa = 1 AND proxima_em IS NOT NULL AND proxima_em <= ?',
      agora,
    ).map(paraRotina)
  }

  atualizaRotina(
    id: Id,
    d: Partial<
      Pick<
        Rotina,
        'nome' | 'quando' | 'instrucao' | 'ativa' | 'proximaEm' | 'ultimaEm' | 'ultimoEstado' | 'conversaId'
      >
    >,
  ) {
    const r = this.rotina(id)
    if (!r) return null
    const x = { ...r, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      `UPDATE rotinas SET nome = ?, quando = ?, instrucao = ?, ativa = ?, proxima_em = ?, ultima_em = ?, ultimo_estado = ?, conversa_id = ?
       WHERE id = ?`,
      x.nome,
      x.quando,
      x.instrucao,
      Number(x.ativa),
      x.proximaEm,
      x.ultimaEm,
      x.ultimoEstado,
      x.conversaId,
      id,
    )
    return this.rotina(id)
  }

  apagaRotina(id: Id) {
    this.roda('DELETE FROM rotinas WHERE id = ?', id)
  }
}
