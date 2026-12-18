import type {
  Efeito,
  EventoEntrada,
  Id,
  Mudanca,
  Proposta,
  Provedor,
  ResumoDeUsos,
  UsoDeConexao,
} from '@broto/tipos'
import { BaseBanco } from '../base'
import {
  DIA_MS,
  n,
  novoId,
  ou,
  paraEfeito,
  paraEventoEntrada,
  paraMudanca,
  paraProposta,
  paraUsoDeConexao,
  s,
} from '../linhas'

export class Gestao extends BaseBanco {
  registraMudanca(d: Omit<Mudanca, 'id' | 'desfeitaEm' | 'desfeitaPor' | 'criadoEm'>): Mudanca {
    const id = novoId()
    this.roda(
      `INSERT INTO mudancas (id, workspace_id, alvo_tipo, alvo_id, alvo_nome, acao, antes, depois, autor_tipo, autor_id,
        em_nome_de, execucao_id, proposta_id, motivo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.alvoTipo,
      d.alvoId,
      d.alvoNome,
      d.acao,
      d.antes === null ? null : JSON.stringify(d.antes),
      JSON.stringify(d.depois),
      d.autorTipo,
      d.autorId,
      d.emNomeDe,
      d.execucaoId,
      d.propostaId,
      d.motivo.slice(0, 2000),
      Date.now(),
    )
    return this.mudanca(id) as Mudanca
  }

  mudanca(id: Id): Mudanca | null {
    const l = this.um('SELECT * FROM mudancas WHERE id = ?', id)
    return l ? paraMudanca(l) : null
  }

  mudancas(workspaceId: Id, f: { alvoId?: Id; alvoTipo?: string; limite?: number } = {}): Mudanca[] {
    const onde = ['workspace_id = ?']
    const vals: unknown[] = [workspaceId]
    if (f.alvoId) {
      onde.push('alvo_id = ?')
      vals.push(f.alvoId)
    }
    if (f.alvoTipo) {
      onde.push('alvo_tipo = ?')
      vals.push(f.alvoTipo)
    }
    vals.push(Math.min(f.limite ?? 100, 500))
    return this.todos(
      `SELECT * FROM mudancas WHERE ${onde.join(' AND ')} ORDER BY criado_em DESC LIMIT ?`,
      ...vals,
    ).map(paraMudanca)
  }

  marcaDesfeita(id: Id, pessoaId: Id | null) {
    this.roda(
      'UPDATE mudancas SET desfeita_em = ?, desfeita_por = ? WHERE id = ? AND desfeita_em IS NULL',
      Date.now(),
      pessoaId,
      id,
    )
  }

  criaProposta(
    d: Pick<
      Proposta,
      'workspaceId' | 'agenteId' | 'execucaoId' | 'conversaId' | 'titulo' | 'porque' | 'itens'
    >,
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO propostas (id, workspace_id, agente_id, execucao_id, conversa_id, titulo, porque, itens, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.execucaoId,
      d.conversaId,
      d.titulo.slice(0, 200),
      d.porque.slice(0, 4000),
      JSON.stringify(d.itens),
      Date.now(),
    )
    return this.proposta(id) as Proposta
  }

  proposta(id: Id): Proposta | null {
    const l = this.um('SELECT * FROM propostas WHERE id = ?', id)
    return l ? paraProposta(l) : null
  }

  propostas(workspaceId: Id, estado?: Proposta['estado']): Proposta[] {
    return (
      estado
        ? this.todos(
            'SELECT * FROM propostas WHERE workspace_id = ? AND estado = ? ORDER BY criado_em DESC',
            workspaceId,
            estado,
          )
        : this.todos(
            'SELECT * FROM propostas WHERE workspace_id = ? ORDER BY criado_em DESC LIMIT 100',
            workspaceId,
          )
    ).map(paraProposta)
  }

  decideProposta(
    id: Id,
    estado: 'aplicada' | 'recusada' | 'falhou',
    pessoaId: Id,
    erro: string | null = null,
  ) {
    return (
      this.roda(
        "UPDATE propostas SET estado = ?, decidida_por = ?, decidida_em = ?, erro = ? WHERE id = ? AND estado = 'aberta'",
        estado,
        pessoaId,
        Date.now(),
        erro,
        id,
      ).changes > 0
    )
  }

  anotaUsoDeConexao(d: Omit<UsoDeConexao, 'id' | 'em'> & { workspaceId: Id; em?: number }) {
    const em = d.em ?? Date.now()
    this.roda(
      `INSERT INTO conexao_usos (id, workspace_id, conexao_id, ferramenta, titulo, agente_id, execucao_id,
        conversa_id, nivel, ok, erro, duracao_ms, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      novoId(),
      d.workspaceId,
      d.conexaoId,
      d.ferramenta.slice(0, 200),
      d.titulo.slice(0, 300),
      d.agenteId,
      d.execucaoId,
      d.conversaId,
      d.nivel,
      d.ok ? 1 : 0,
      d.erro ? d.erro.slice(0, 500) : null,
      Math.max(0, Math.round(d.duracaoMs)),
      em,
    )
    this.roda('DELETE FROM conexao_usos WHERE conexao_id = ? AND em < ?', d.conexaoId, em - 90 * DIA_MS)
  }

  usosDaConexao(conexaoId: Id, limite = 50): UsoDeConexao[] {
    return this.todos(
      'SELECT * FROM conexao_usos WHERE conexao_id = ? ORDER BY em DESC LIMIT ?',
      conexaoId,
      Math.min(Math.max(1, limite), 200),
    ).map(paraUsoDeConexao)
  }

  resumoDeUsos(workspaceId: Id, desde: number): Record<Id, ResumoDeUsos> {
    const saida: Record<Id, ResumoDeUsos> = {}
    for (const l of this.todos(
      `SELECT conexao_id, MAX(em) AS ultimo, SUM(CASE WHEN em >= ? THEN 1 ELSE 0 END) AS usos,
        SUM(CASE WHEN em >= ? AND ok = 0 THEN 1 ELSE 0 END) AS falhas
        FROM conexao_usos WHERE workspace_id = ? GROUP BY conexao_id`,
      desde,
      desde,
      workspaceId,
    ))
      saida[s(l.conexao_id)] = { ultimo: n(l.ultimo), usos: n(l.usos ?? 0), falhas: n(l.falhas ?? 0) }
    return saida
  }

  comecaEfeito(d: {
    workspaceId: Id
    execucaoId: Id
    chamadaId: string
    ferramenta: string
    argumentos: unknown
  }) {
    const agora = Date.now()
    this.roda(
      `INSERT OR IGNORE INTO efeitos (id, workspace_id, execucao_id, chamada_id, ferramenta, argumentos, estado,
        criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, 'fazendo', ?, ?)`,
      novoId(),
      d.workspaceId,
      d.execucaoId,
      d.chamadaId,
      d.ferramenta,
      JSON.stringify(d.argumentos ?? {}).slice(0, 20_000),
      agora,
      agora,
    )
    return this.efeito(d.execucaoId, d.chamadaId) as Efeito
  }

  efeito(execucaoId: Id, chamadaId: string): Efeito | null {
    const l = this.um('SELECT * FROM efeitos WHERE execucao_id = ? AND chamada_id = ?', execucaoId, chamadaId)
    return l ? paraEfeito(l) : null
  }

  efeitosDaExecucao(execucaoId: Id): Efeito[] {
    return this.todos('SELECT * FROM efeitos WHERE execucao_id = ? ORDER BY criado_em', execucaoId).map(
      paraEfeito,
    )
  }

  fechaEfeito(id: Id, estado: 'feito' | 'falhou', resultado: string) {
    this.roda(
      'UPDATE efeitos SET estado = ?, resultado = ?, atualizado_em = ? WHERE id = ?',
      estado,
      resultado.slice(0, 20_000),
      Date.now(),
      id,
    )
  }

  eventosDaExecucao(execucaoId: Id): EventoEntrada[] {
    return this.todos(
      'SELECT * FROM eventos_entrada WHERE execucao_id = ? ORDER BY criado_em',
      execucaoId,
    ).map(paraEventoEntrada)
  }

  agentesComMemoria(minimo: number): Id[] {
    return this.todos(
      `SELECT m.agente_id FROM memorias m JOIN agentes a ON a.id = m.agente_id
       WHERE m.estado = 'ativa' AND a.arquivado = 0 GROUP BY m.agente_id HAVING count(*) >= ?`,
      minimo,
    ).map((l) => s(l.agente_id))
  }

  memoriaCuradaEm(agenteId: Id): number | null {
    const l = this.um('SELECT memoria_curada_em FROM agentes WHERE id = ?', agenteId)
    return l?.memoria_curada_em == null ? null : n(l.memoria_curada_em)
  }

  marcaMemoriaCurada(agenteId: Id, t = Date.now()) {
    this.roda('UPDATE agentes SET memoria_curada_em = ? WHERE id = ?', t, agenteId)
  }

  descartaEvento(id: Id) {
    this.roda("UPDATE eventos_entrada SET estado = 'descartado' WHERE id = ? AND estado = 'pendente'", id)
  }

  eventosProntos(t = Date.now(), limite = 500): EventoEntrada[] {
    return this.todos(
      "SELECT * FROM eventos_entrada WHERE estado = 'pendente' AND pronto_em <= ? ORDER BY criado_em LIMIT ?",
      t,
      limite,
    ).map(paraEventoEntrada)
  }

  temEventosPendentes() {
    return Boolean(this.um("SELECT 1 FROM eventos_entrada WHERE estado = 'pendente' LIMIT 1"))
  }

  ligaEventos(ids: Id[], execucaoId: Id): number {
    if (!ids.length) return 0
    return this.roda(
      `UPDATE eventos_entrada SET estado = 'processando', execucao_id = ? WHERE estado = 'pendente' AND id IN (${ids.map(() => '?').join(',')})`,
      execucaoId,
      ...ids,
    ).changes
  }

  fechaEventos(execucaoId: Id, estado: 'feito' | 'falhou') {
    this.roda(
      "UPDATE eventos_entrada SET estado = ? WHERE execucao_id = ? AND estado = 'processando'",
      estado,
      execucaoId,
    )
  }

  eventosEntrada(workspaceId: Id, opcoes: { agenteId?: Id; limite?: number } = {}): EventoEntrada[] {
    return this.todos(
      `SELECT * FROM eventos_entrada WHERE workspace_id = ? ${opcoes.agenteId ? 'AND agente_id = ?' : ''}
       ORDER BY criado_em DESC LIMIT ?`,
      workspaceId,
      ...(opcoes.agenteId ? [opcoes.agenteId] : []),
      opcoes.limite ?? 100,
    ).map(paraEventoEntrada)
  }

  avancaRotina(
    id: Id,
    esperado: number | null,
    d: { proximaEm: number | null; ativa?: boolean; ultimaEm: number },
  ) {
    return (
      this.roda(
        `UPDATE rotinas SET proxima_em = ?, ativa = coalesce(?, ativa), ultima_em = ?, ultimo_estado = 'na_fila'
         WHERE id = ? AND proxima_em IS ?`,
        d.proximaEm,
        d.ativa === undefined ? null : Number(d.ativa),
        d.ultimaEm,
        id,
        esperado,
      ).changes > 0
    )
  }

  uso(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT agente_id, count(*) AS execucoes, sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ? GROUP BY agente_id`,
      workspaceId,
      desde,
    ).map((l) => ({
      agenteId: s(l.agente_id),
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }

  usoAgregado(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT provedor, modelo, agente_id, conta_id, count(*) AS execucoes,
        sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ?
       GROUP BY provedor, modelo, agente_id, conta_id ORDER BY execucoes DESC`,
      workspaceId,
      desde,
    ).map((l) => ({
      provedor: ou(l.provedor) as Provedor | null,
      modelo: ou(l.modelo) as string | null,
      agenteId: s(l.agente_id),
      contaId: ou(l.conta_id) as Id | null,
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }

  usoDiario(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT date(criado_em / 1000, 'unixepoch', 'localtime') AS dia, agente_id, count(*) AS execucoes,
        sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ? GROUP BY dia, agente_id ORDER BY dia`,
      workspaceId,
      desde,
    ).map((l) => ({
      dia: s(l.dia),
      agenteId: s(l.agente_id),
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }
}
