import type { AjustesWorkspace, Cargo, Escopo, Id, MembroEquipe, Workspace } from '@broto/tipos'
import { BaseBanco } from '../base'
import type { Banco } from '../index'
import { json, n, ou, paraWorkspace, s } from '../linhas'

export class Sso extends BaseBanco {
  contaSso(workspaceId: Id, pessoaId: Id) {
    const l = this.um(
      'SELECT * FROM sso_contas WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    return l ? { origem: s(l.origem), sujeito: s(l.sujeito), dona: n(l.dona) === 1 } : null
  }

  pessoaDoSso(workspaceId: Id, origem: string, sujeito: string): Id | null {
    if (!origem || !sujeito) return null
    const l = this.um(
      'SELECT pessoa_id FROM sso_contas WHERE workspace_id = ? AND origem = ? AND sujeito = ?',
      workspaceId,
      origem,
      sujeito,
    )
    return l ? s(l.pessoa_id) : null
  }

  ligaSso(workspaceId: Id, pessoaId: Id, d: { origem: string; sujeito: string; dona: boolean }) {
    this.sql.transaction(() => {
      this.roda(
        "UPDATE sso_contas SET origem = '', sujeito = '' WHERE workspace_id = ? AND origem = ? AND sujeito = ? AND pessoa_id <> ?",
        workspaceId,
        d.origem,
        d.sujeito,
        pessoaId,
      )
      this.roda(
        `INSERT INTO sso_contas (workspace_id, pessoa_id, origem, sujeito, dona, criado_em) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET origem = excluded.origem,
          sujeito = excluded.sujeito, dona = max(dona, excluded.dona)`,
        workspaceId,
        pessoaId,
        d.origem,
        d.sujeito,
        d.dona ? 1 : 0,
        Date.now(),
      )
    })()
  }

  dominioSso(workspaceId: Id, dominio: string, tokenNovo: () => string) {
    const d = dominio.trim().toLowerCase()
    let l = this.um('SELECT * FROM sso_dominios WHERE workspace_id = ? AND dominio = ?', workspaceId, d)
    if (!l) {
      this.roda('INSERT INTO sso_dominios VALUES (?, ?, ?, NULL)', workspaceId, d, tokenNovo())
      l = this.um('SELECT * FROM sso_dominios WHERE workspace_id = ? AND dominio = ?', workspaceId, d)
    }
    return { dominio: d, token: s(l?.token), provado: ou<number>(l?.provado_em) !== null }
  }

  provaDominioSso(workspaceId: Id, dominio: string): boolean {
    const d = dominio.trim().toLowerCase()
    const dono = this.donoDoDominioSso(d)
    if (dono && dono !== workspaceId) return false
    try {
      this.roda(
        'UPDATE sso_dominios SET provado_em = coalesce(provado_em, ?) WHERE workspace_id = ? AND dominio = ?',
        Date.now(),
        workspaceId,
        d,
      )
    } catch {
      return false
    }
    return this.donoDoDominioSso(d) === workspaceId
  }

  dominiosProvadosSso(): { workspaceId: Id; dominio: string; token: string }[] {
    return this.todos(
      'SELECT workspace_id, dominio, token FROM sso_dominios WHERE provado_em IS NOT NULL',
    ).map((l) => ({ workspaceId: s(l.workspace_id), dominio: s(l.dominio), token: s(l.token) }))
  }

  soltaProvaDominioSso(workspaceId: Id, dominio: string) {
    this.roda(
      'UPDATE sso_dominios SET provado_em = NULL WHERE workspace_id = ? AND dominio = ?',
      workspaceId,
      dominio.trim().toLowerCase(),
    )
  }

  donoDoDominioSso(dominio: string): Id | null {
    const l = this.um(
      'SELECT workspace_id FROM sso_dominios WHERE dominio = ? AND provado_em IS NOT NULL',
      dominio.trim().toLowerCase(),
    )
    return l ? s(l.workspace_id) : null
  }

  soltaDominiosSso(workspaceId: Id, ficam: string[]) {
    const manter = new Set(ficam.map((x) => x.trim().toLowerCase()))
    for (const l of this.todos('SELECT dominio FROM sso_dominios WHERE workspace_id = ?', workspaceId))
      if (!manter.has(s(l.dominio)))
        this.roda(
          'DELETE FROM sso_dominios WHERE workspace_id = ? AND dominio = ?',
          workspaceId,
          s(l.dominio),
        )
  }

  workspacesComSso(): Workspace[] {
    return this.todos("SELECT * FROM workspaces WHERE json_extract(ajustes, '$.sso.ativo') = 1").map(
      paraWorkspace,
    )
  }

  workspacesDe(pessoaId: Id): (Workspace & { cargo: Cargo })[] {
    return this.todos(
      'SELECT w.*, m.cargo FROM workspaces w JOIN membros m ON m.workspace_id = w.id WHERE m.pessoa_id = ? ORDER BY w.criado_em',
      pessoaId,
    ).map((l) => ({ ...paraWorkspace(l), cargo: s(l.cargo) as Cargo }))
  }

  todosWorkspaces(): Workspace[] {
    return this.todos('SELECT * FROM workspaces').map(paraWorkspace)
  }

  cargo(workspaceId: Id, pessoaId: Id): Cargo | null {
    const l = this.um(
      'SELECT cargo FROM membros WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    return l ? (s(l.cargo) as Cargo) : null
  }

  atualizaWorkspace(this: Banco, id: Id, dados: { nome?: string; ajustes?: Partial<AjustesWorkspace> }) {
    const w = this.workspace(id)
    if (!w) return null
    const nome = dados.nome?.trim() || w.nome
    const ajustes = { ...w.ajustes, ...dados.ajustes }
    this.roda('UPDATE workspaces SET nome = ?, ajustes = ? WHERE id = ?', nome, JSON.stringify(ajustes), id)
    return this.workspace(id)
  }

  membros(workspaceId: Id): MembroEquipe[] {
    return this.todos(
      'SELECT p.id, p.nome, p.email, m.cargo, m.cargos, m.setores, m.escopo FROM membros m JOIN pessoas p ON p.id = m.pessoa_id WHERE m.workspace_id = ? ORDER BY p.nome',
      workspaceId,
    ).map((l) => ({
      id: s(l.id),
      nome: s(l.nome),
      email: s(l.email),
      cargo: s(l.cargo) as Cargo,
      cargos: json<Id[]>(l.cargos, []),
      setores: json<Id[]>(l.setores, []),
      escopo: (ou(l.escopo) as Escopo | null) ?? null,
    }))
  }

  membro(workspaceId: Id, pessoaId: Id): MembroEquipe | null {
    return this.membros(workspaceId).find((m) => m.id === pessoaId) ?? null
  }

  mudaVisaoDoMembro(workspaceId: Id, pessoaId: Id, d: { setores?: Id[]; escopo?: Escopo | null }) {
    const m = this.membro(workspaceId, pessoaId)
    if (!m) return null
    this.roda(
      'UPDATE membros SET setores = ?, escopo = ? WHERE workspace_id = ? AND pessoa_id = ?',
      JSON.stringify([...new Set(d.setores ?? m.setores)]),
      d.escopo === undefined ? m.escopo : d.escopo,
      workspaceId,
      pessoaId,
    )
    return this.membro(workspaceId, pessoaId)
  }

  mudaCargosDoMembro(workspaceId: Id, pessoaId: Id, cargos: Id[]) {
    this.roda(
      'UPDATE membros SET cargos = ? WHERE workspace_id = ? AND pessoa_id = ?',
      JSON.stringify([...new Set(cargos)]),
      workspaceId,
      pessoaId,
    )
  }
}
