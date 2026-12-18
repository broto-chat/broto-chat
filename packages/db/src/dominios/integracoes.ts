import type { ContaIa, Id, Integracao } from '@broto/tipos'
import { BaseBanco } from '../base'
import type { Banco } from '../index'
import { n, novoId, paraContaIa, paraIntegracao, s } from '../linhas'

export class Integracoes extends BaseBanco {
  criaIntegracao(
    d: Pick<Integracao, 'workspaceId' | 'nome' | 'descricao' | 'canais' | 'prefixo' | 'criadoPor'>,
    tokenHash: string,
  ): Integracao {
    const id = novoId()
    this.roda(
      `INSERT INTO integracoes (id, workspace_id, nome, descricao, canais, token_hash, prefixo, criado_por, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.nome,
      d.descricao,
      JSON.stringify(d.canais),
      tokenHash,
      d.prefixo,
      d.criadoPor,
      Date.now(),
    )
    return this.integracao(id) as Integracao
  }

  integracao(id: Id): Integracao | null {
    const l = this.um('SELECT * FROM integracoes WHERE id = ?', id)
    return l ? paraIntegracao(l) : null
  }

  integracoes(workspaceId: Id): Integracao[] {
    return this.todos(
      'SELECT * FROM integracoes WHERE workspace_id = ? AND revogada_em IS NULL ORDER BY criado_em',
      workspaceId,
    ).map(paraIntegracao)
  }

  integracaoDoToken(tokenHash: string): Integracao | null {
    const l = this.um('SELECT * FROM integracoes WHERE token_hash = ? AND revogada_em IS NULL', tokenHash)
    return l ? paraIntegracao(l) : null
  }

  atualizaIntegracao(
    id: Id,
    d: Partial<Pick<Integracao, 'nome' | 'descricao' | 'canais'>>,
  ): Integracao | null {
    const c = this.integracao(id)
    if (!c) return null
    const x = { ...c, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      'UPDATE integracoes SET nome = ?, descricao = ?, canais = ? WHERE id = ?',
      x.nome,
      x.descricao,
      JSON.stringify(x.canais),
      id,
    )
    return this.integracao(id)
  }

  usouIntegracao(id: Id) {
    this.roda('UPDATE integracoes SET usada_em = ? WHERE id = ?', Date.now(), id)
  }

  revogaIntegracao(id: Id) {
    this.roda('UPDATE integracoes SET revogada_em = ? WHERE id = ? AND revogada_em IS NULL', Date.now(), id)
  }

  contasIa(workspaceId: Id): ContaIa[] {
    return this.todos(
      'SELECT * FROM contas_ia WHERE workspace_id = ? AND removida_em IS NULL ORDER BY ordem, criado_em',
      workspaceId,
    ).map(paraContaIa)
  }

  atualizaContaIa(
    this: Banco,
    id: Id,
    d: Partial<Pick<ContaIa, 'apelido' | 'email' | 'plano' | 'estado' | 'limiteAte' | 'motivo'>>,
  ): ContaIa | null {
    const c = this.contaIa(id)
    if (!c) return null
    const x = { ...c, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    const motivo =
      d.motivo !== undefined
        ? d.motivo
        : x.estado === 'ativa' || x.estado === 'desativada'
          ? null
          : (c.motivo ?? null)
    this.roda(
      'UPDATE contas_ia SET apelido = ?, email = ?, plano = ?, estado = ?, limite_ate = ?, motivo = ?, atualizado_em = ? WHERE id = ?',
      x.apelido,
      x.email,
      x.plano,
      x.estado,
      x.limiteAte,
      motivo,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  trocaCredencialContaIa(this: Banco, id: Id, ultimos4: string): ContaIa | null {
    this.roda(
      "UPDATE contas_ia SET ultimos4 = ?, estado = 'ativa', limite_ate = NULL, motivo = NULL, atualizado_em = ? WHERE id = ?",
      ultimos4,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  reordenaContasIa(workspaceId: Id, ids: Id[]): boolean {
    const atuais = this.contasIa(workspaceId).map((c) => c.id)
    if (
      ids.length !== atuais.length ||
      new Set(ids).size !== ids.length ||
      !ids.every((i) => atuais.includes(i))
    )
      return false
    ids.forEach((id, i) => {
      this.roda('UPDATE contas_ia SET ordem = ?, atualizado_em = ? WHERE id = ?', i, Date.now(), id)
    })
    return true
  }

  removeContaIa(id: Id) {
    this.roda('UPDATE contas_ia SET removida_em = ? WHERE id = ?', Date.now(), id)
  }

  restauraContaIa(this: Banco, id: Id): ContaIa | null {
    const c = this.contaIa(id)
    if (!c) return null
    const ordem = n(
      this.um(
        'SELECT COALESCE(MAX(ordem), -1) + 1 AS o FROM contas_ia WHERE workspace_id = ? AND removida_em IS NULL',
        c.workspaceId,
      )?.o ?? 0,
    )
    this.roda(
      'UPDATE contas_ia SET removida_em = NULL, ordem = ?, atualizado_em = ? WHERE id = ?',
      ordem,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  purgaContasIaRemovidas(antesDe: number): ContaIa[] {
    const velhas = this.todos(
      'SELECT * FROM contas_ia WHERE removida_em IS NOT NULL AND removida_em < ?',
      antesDe,
    ).map(paraContaIa)
    for (const c of velhas) this.roda('DELETE FROM contas_ia WHERE id = ?', c.id)
    return velhas
  }

  guardaSegredo(workspaceId: Id, nome: string, valorCifrado: string) {
    this.roda(
      'INSERT INTO segredos VALUES (?, ?, ?, ?) ON CONFLICT (workspace_id, nome) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em',
      workspaceId,
      nome,
      valorCifrado,
      Date.now(),
    )
  }

  segredo(workspaceId: Id, nome: string): string | null {
    const l = this.um('SELECT valor FROM segredos WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
    return l ? s(l.valor) : null
  }

  nomesDeSegredos(workspaceId: Id): string[] {
    return this.todos('SELECT nome FROM segredos WHERE workspace_id = ?', workspaceId).map((l) => s(l.nome))
  }

  apagaSegredo(workspaceId: Id, nome: string) {
    this.roda('DELETE FROM segredos WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
  }
}
