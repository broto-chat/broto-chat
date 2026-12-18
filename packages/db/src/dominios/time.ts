import type { CargoTime, Id, Setor } from '@broto/tipos'
import { BaseBanco } from '../base'
import type { Banco } from '../index'
import { json, n, novoId, paraCargoTime, paraSetor } from '../linhas'

export class Time extends BaseBanco {
  cargosTime(workspaceId: Id): CargoTime[] {
    return this.todos('SELECT * FROM cargos_time WHERE workspace_id = ? ORDER BY criado_em', workspaceId).map(
      paraCargoTime,
    )
  }

  cargoTime(id: Id): CargoTime | null {
    const l = this.um('SELECT * FROM cargos_time WHERE id = ?', id)
    return l ? paraCargoTime(l) : null
  }

  criaCargoTime(workspaceId: Id, d: Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>): CargoTime {
    const id = novoId()
    this.roda(
      'INSERT INTO cargos_time (id, workspace_id, nome, cor, descricao, permissoes, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      workspaceId,
      d.nome.trim(),
      d.cor,
      d.descricao,
      JSON.stringify(d.permissoes),
      Date.now(),
    )
    return this.cargoTime(id) as CargoTime
  }

  atualizaCargoTime(id: Id, d: Partial<Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>>) {
    const c = this.cargoTime(id)
    if (!c) return null
    this.roda(
      'UPDATE cargos_time SET nome = ?, cor = ?, descricao = ?, permissoes = ? WHERE id = ?',
      d.nome?.trim() || c.nome,
      d.cor ?? c.cor,
      d.descricao ?? c.descricao,
      JSON.stringify(d.permissoes ?? c.permissoes),
      id,
    )
    return this.cargoTime(id)
  }

  apagaCargoTime(this: Banco, workspaceId: Id, id: Id) {
    for (const m of this.membros(workspaceId))
      if (m.cargos.includes(id))
        this.mudaCargosDoMembro(
          workspaceId,
          m.id,
          m.cargos.filter((x) => x !== id),
        )
    this.roda('DELETE FROM cargos_time WHERE id = ?', id)
  }

  setores(workspaceId: Id): Setor[] {
    return this.todos(
      'SELECT * FROM setores WHERE workspace_id = ? ORDER BY ordem, criado_em',
      workspaceId,
    ).map(paraSetor)
  }

  setor(id: Id): Setor | null {
    const l = this.um('SELECT * FROM setores WHERE id = ?', id)
    return l ? paraSetor(l) : null
  }

  criaSetor(workspaceId: Id, d: Pick<Setor, 'nome' | 'cor'> & Partial<Pick<Setor, 'responsavelId'>>): Setor {
    const id = novoId()
    const ordem = n(
      this.um('SELECT coalesce(max(ordem), -1) + 1 AS o FROM setores WHERE workspace_id = ?', workspaceId)?.o,
    )
    this.roda(
      'INSERT INTO setores (id, workspace_id, nome, cor, responsavel_id, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      workspaceId,
      d.nome.trim(),
      d.cor,
      d.responsavelId ?? null,
      ordem,
      Date.now(),
    )
    return this.setor(id) as Setor
  }

  atualizaSetor(
    id: Id,
    d: Partial<
      Pick<Setor, 'nome' | 'cor' | 'responsavelId' | 'substitutoId' | 'supervisorId' | 'ordem' | 'autonomia'>
    >,
  ) {
    const st = this.setor(id)
    if (!st) return null
    const v = { ...st, ...d }
    this.roda(
      'UPDATE setores SET nome = ?, cor = ?, responsavel_id = ?, substituto_id = ?, supervisor_id = ?, ordem = ?, autonomia = ? WHERE id = ?',
      v.nome.trim() || st.nome,
      v.cor,
      v.responsavelId,
      v.substitutoId,
      v.supervisorId,
      v.ordem,
      JSON.stringify(v.autonomia),
      id,
    )
    return this.setor(id)
  }

  apagaSetor(id: Id) {
    this.roda('UPDATE agentes SET setor_id = NULL WHERE setor_id = ?', id)
    this.roda('DELETE FROM setores WHERE id = ?', id)
  }

  copia(destino: string) {
    this.sql.run(`VACUUM INTO '${destino.replaceAll("'", "''")}'`)
  }

  estadoServidor<T>(chave: string): { valor: T; em: number } | null {
    const l = this.um('SELECT valor, atualizado_em FROM servidor_estado WHERE chave = ?', chave)
    return l ? { valor: json<T>(l.valor, null as T), em: n(l.atualizado_em) } : null
  }

  defineEstadoServidor(chave: string, valor: unknown, em = Date.now()) {
    this.roda(
      `INSERT INTO servidor_estado (chave, valor, atualizado_em) VALUES (?, ?, ?)
       ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`,
      chave,
      JSON.stringify(valor),
      em,
    )
  }
}
