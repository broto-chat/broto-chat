import type { Cargo, EstadoExecucao, Id } from '@broto/tipos'
import { BaseBanco } from '../base'
import { n, ou, s } from '../linhas'

export class Push extends BaseBanco {
  guardaPush(pessoaId: Id, i: { endpoint: string; p256dh: string; auth: string }) {
    this.roda(
      `INSERT INTO push_inscricoes (endpoint, pessoa_id, p256dh, auth, criado_em) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET pessoa_id = excluded.pessoa_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      i.endpoint,
      pessoaId,
      i.p256dh,
      i.auth,
      Date.now(),
    )
  }

  pushDe(pessoaId: Id): { endpoint: string; p256dh: string; auth: string }[] {
    return this.todos('SELECT endpoint, p256dh, auth FROM push_inscricoes WHERE pessoa_id = ?', pessoaId).map(
      (l) => ({
        endpoint: s(l.endpoint),
        p256dh: s(l.p256dh),
        auth: s(l.auth),
      }),
    )
  }

  apagaPush(endpoint: string, pessoaId?: Id) {
    if (pessoaId)
      this.roda('DELETE FROM push_inscricoes WHERE endpoint = ? AND pessoa_id = ?', endpoint, pessoaId)
    else this.roda('DELETE FROM push_inscricoes WHERE endpoint = ?', endpoint)
  }

  notasVistas(pessoaId: Id): string[] {
    return this.todos('SELECT versao FROM notas_vistas WHERE pessoa_id = ?', pessoaId).map((r) => s(r.versao))
  }

  marcaNotaVista(pessoaId: Id, versao: string, em = Date.now()) {
    this.roda(
      'INSERT INTO notas_vistas (pessoa_id, versao, visto_em) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
      pessoaId,
      versao,
      em,
    )
  }

  trabalhando(): number {
    return n(this.um("SELECT count(*) AS n FROM execucoes WHERE estado IN ('rodando', 'na_fila')")?.n)
  }

  execucoesDesde(workspaceId: Id, desde: number) {
    return this.todos(
      'SELECT agente_id, pessoa_id, estado, tokens_entrada, tokens_saida FROM execucoes WHERE workspace_id = ? AND criado_em >= ?',
      workspaceId,
      desde,
    ).map((l) => ({
      agenteId: s(l.agente_id),
      pessoaId: ou<Id>(l.pessoa_id),
      estado: s(l.estado) as EstadoExecucao,
      tokensEntrada: n(l.tokens_entrada),
      tokensSaida: n(l.tokens_saida),
    }))
  }

  adicionaMembro(workspaceId: Id, pessoaId: Id, cargo: Cargo) {
    this.roda(
      'INSERT OR IGNORE INTO membros (workspace_id, pessoa_id, cargo, criado_em) VALUES (?, ?, ?, ?)',
      workspaceId,
      pessoaId,
      cargo,
      Date.now(),
    )
  }

  mudaCargo(workspaceId: Id, pessoaId: Id, cargo: Cargo) {
    this.roda(
      'UPDATE membros SET cargo = ? WHERE workspace_id = ? AND pessoa_id = ?',
      cargo,
      workspaceId,
      pessoaId,
    )
  }

  removeMembro(workspaceId: Id, pessoaId: Id) {
    this.roda('DELETE FROM membros WHERE workspace_id = ? AND pessoa_id = ?', workspaceId, pessoaId)
  }

  defineTokenScim(workspaceId: Id, hash: string | null) {
    if (!hash) {
      this.roda('DELETE FROM scim_tokens WHERE workspace_id = ?', workspaceId)
      return
    }
    this.roda(
      'INSERT OR REPLACE INTO scim_tokens (workspace_id, hash, criado_em) VALUES (?, ?, ?)',
      workspaceId,
      hash,
      Date.now(),
    )
  }

  tokenScim(workspaceId: Id): { hash: string; criadoEm: number; usadoEm: number | null } | null {
    const l = this.um('SELECT * FROM scim_tokens WHERE workspace_id = ?', workspaceId)
    return l ? { hash: s(l.hash), criadoEm: n(l.criado_em), usadoEm: ou<number>(l.usado_em) } : null
  }

  usouTokenScim(workspaceId: Id) {
    this.roda('UPDATE scim_tokens SET usado_em = ? WHERE workspace_id = ?', Date.now(), workspaceId)
  }

  apagaPessoa(id: Id) {
    this.sql.transaction(() => {
      this.roda('DELETE FROM cartao_acoes WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM cartoes WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM gravacoes WHERE pessoa_id = ?', id)
      this.roda('UPDATE conversa_escopo SET pessoa_id = NULL WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM pessoas WHERE id = ?', id)
    })()
  }

  apagaWorkspace(id: Id) {
    this.roda('DELETE FROM workspaces WHERE id = ?', id)
  }
}
