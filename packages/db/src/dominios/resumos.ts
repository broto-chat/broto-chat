import type { EventoEntrada, Execucao, Id } from '@broto/tipos'
import { BaseBanco } from '../base'
import {
  type Linha,
  n,
  novoId,
  ORDEM_DA_FILA,
  paraEventoEntrada,
  paraExecucao,
  paraMensagem,
  s,
} from '../linhas'

export class Resumos extends BaseBanco {
  resumoConversa(conversaId: Id, threadId: Id | null) {
    const l = this.um(
      'SELECT * FROM resumos_conversa WHERE conversa_id = ? AND thread_id = ?',
      conversaId,
      threadId ?? '',
    )
    return l ? { texto: s(l.texto), ateEm: n(l.ate_em), ateId: s(l.ate_id), mensagens: n(l.mensagens) } : null
  }

  salvaResumoConversa(
    conversaId: Id,
    threadId: Id | null,
    texto: string,
    ate: { em: number; id: Id },
    mensagens: number,
  ) {
    this.roda(
      `INSERT INTO resumos_conversa (conversa_id, thread_id, texto, ate_em, ate_id, mensagens, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (conversa_id, thread_id) DO UPDATE SET texto = excluded.texto, ate_em = excluded.ate_em,
         ate_id = excluded.ate_id, mensagens = excluded.mensagens, atualizado_em = excluded.atualizado_em`,
      conversaId,
      threadId ?? '',
      texto,
      ate.em,
      ate.id,
      mensagens,
      Date.now(),
    )
  }

  buscaNaConversa(conversaId: Id, termo: string, limite = 8) {
    const palavras = termo
      .toLowerCase()
      .split(/\s+/)
      .filter((p) => p.length > 2)
      .slice(0, 5)
    if (!palavras.length) return []
    return this.todos(
      `SELECT * FROM mensagens WHERE conversa_id = ? AND ${palavras.map(() => 'lower(texto) LIKE ?').join(' AND ')}
       ORDER BY criado_em DESC LIMIT ?`,
      conversaId,
      ...palavras.map((p) => `%${p.replace(/[%_]/g, '')}%`),
      limite,
    ).map(paraMensagem)
  }

  pegaDaFila(dono: string, leaseMs: number): Execucao | null {
    const agora = Date.now()
    const l = this.um(
      `UPDATE execucoes SET estado = 'rodando', dono = ?, lease_ate = ?, atualizado_em = ?
       WHERE id = (
         SELECT e.id FROM execucoes e WHERE e.estado = 'na_fila' AND (e.tentar_em IS NULL OR e.tentar_em <= ?)
           AND NOT EXISTS (SELECT 1 FROM execucoes o WHERE o.agente_id = e.agente_id AND o.estado = 'rodando')
         ORDER BY ${ORDEM_DA_FILA} LIMIT 1
       ) AND estado = 'na_fila'
       RETURNING *`,
      dono,
      agora + leaseMs,
      agora,
      agora,
    )
    return l ? paraExecucao(l) : null
  }

  transacao<T>(fn: () => T): T {
    return this.sql.transaction(fn).immediate()
  }

  trabalhosDoAgente(agenteId: Id, limite = 10): Execucao[] {
    return this.todos(
      'SELECT * FROM execucoes WHERE agente_id = ? AND segundo_plano = 1 ORDER BY criado_em DESC LIMIT ?',
      agenteId,
      limite,
    ).map(paraExecucao)
  }

  agentesOcupados(): Set<Id> {
    return new Set(
      this.todos(
        "SELECT DISTINCT agente_id FROM execucoes WHERE estado IN ('na_fila', 'rodando') AND segundo_plano = 0",
      ).map((l) => String(l.agente_id)),
    )
  }

  renovaLeases(dono: string, ids: Id[], leaseMs: number) {
    if (!ids.length) return
    this.roda(
      `UPDATE execucoes SET lease_ate = ? WHERE dono = ? AND estado = 'rodando' AND id IN (${ids.map(() => '?').join(',')})`,
      Date.now() + leaseMs,
      dono,
      ...ids,
    )
  }

  execucoesSemDono(t = Date.now()): Execucao[] {
    return this.todos(
      `SELECT * FROM execucoes WHERE estado = 'rodando' AND (lease_ate IS NULL OR lease_ate < ?)`,
      t,
    ).map(paraExecucao)
  }

  devolveParaFila(ids: Id[]) {
    let n = 0
    for (const id of ids)
      n += this.roda(
        `UPDATE execucoes SET estado = 'na_fila', dono = NULL, lease_ate = NULL WHERE id = ? AND estado = 'rodando'`,
        id,
      ).changes
    return n
  }

  recuperaExecucoes(t = Date.now()) {
    return this.roda(
      `UPDATE execucoes SET estado = 'na_fila', dono = NULL WHERE estado = 'rodando' AND (lease_ate IS NULL OR lease_ate < ?)`,
      t,
    ).changes
  }

  criaEvento(
    d: Pick<EventoEntrada, 'workspaceId' | 'agenteId' | 'tipo' | 'texto'> &
      Partial<
        Pick<
          EventoEntrada,
          'chave' | 'conversaId' | 'threadId' | 'pessoaId' | 'tarefaId' | 'rotinaId' | 'titulo' | 'prontoEm'
        >
      >,
  ): { evento: EventoEntrada; novo: boolean } {
    const existente = () =>
      d.chave
        ? this.um(
            'SELECT * FROM eventos_entrada WHERE workspace_id = ? AND chave = ?',
            d.workspaceId,
            d.chave,
          )
        : null
    const ja = existente()
    if (ja) return { evento: paraEventoEntrada(ja), novo: false }
    const id = novoId()
    const agora = Date.now()
    const r = this.roda(
      `INSERT OR IGNORE INTO eventos_entrada (id, workspace_id, agente_id, tipo, chave, conversa_id, thread_id, pessoa_id,
        tarefa_id, rotina_id, texto, titulo, pronto_em, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.tipo,
      d.chave ?? null,
      d.conversaId ?? null,
      d.threadId ?? null,
      d.pessoaId ?? null,
      d.tarefaId ?? null,
      d.rotinaId ?? null,
      d.texto,
      d.titulo ?? '',
      d.prontoEm ?? agora,
      agora,
    )
    if (!r.changes) {
      const outro = existente()
      if (outro) return { evento: paraEventoEntrada(outro), novo: false }
    }
    return {
      evento: paraEventoEntrada(this.um('SELECT * FROM eventos_entrada WHERE id = ?', id) as Linha),
      novo: true,
    }
  }
}
