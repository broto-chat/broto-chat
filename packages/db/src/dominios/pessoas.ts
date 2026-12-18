import {
  AJUSTES_PADRAO,
  type Cargo,
  type Convite,
  type Id,
  type Idioma,
  type Pessoa,
  PREFERENCIAS_PADRAO,
  type Preferencias,
  type Sessao,
  simboloAleatorio,
  type Workspace,
} from '@broto/tipos'
import { BaseBanco } from '../base'
import type { Banco } from '../index'
import { json, type Linha, n, novoId, ou, paraWorkspace, s } from '../linhas'

export class Pessoas extends BaseBanco {
  criaPessoa(email: string, nome: string, senhaHash: string): Pessoa {
    const p = { id: novoId(), email: email.trim().toLowerCase(), nome: nome.trim(), criadoEm: Date.now() }
    this.roda(
      'INSERT INTO pessoas (id, email, nome, senha_hash, criado_em) VALUES (?, ?, ?, ?, ?)',
      p.id,
      p.email,
      p.nome,
      senhaHash,
      p.criadoEm,
    )
    return this.paraPessoa({ ...p, criado_em: p.criadoEm, idioma: 'pt-BR' })
  }

  pessoaPorEmail(email: string) {
    const l = this.um('SELECT * FROM pessoas WHERE email = ?', email.trim().toLowerCase())
    return l
      ? {
          ...this.paraPessoa(l),
          senhaHash: s(l.senha_hash),
          totp: ou<string>(l.totp),
          totpUltimoPasso: ou<number>(l.totp_ultimo_passo),
        }
      : null
  }

  pessoaMaisAntiga(): Pessoa | null {
    const l = this.um('SELECT * FROM pessoas ORDER BY criado_em ASC, id ASC LIMIT 1')
    return l ? this.paraPessoa(l) : null
  }

  credenciais(id: Id) {
    const l = this.um('SELECT * FROM pessoas WHERE id = ?', id)
    return l
      ? {
          ...this.paraPessoa(l),
          senhaHash: s(l.senha_hash),
          totp: ou<string>(l.totp),
          totpUltimoPasso: ou<number>(l.totp_ultimo_passo),
        }
      : null
  }

  atualizaPessoa(
    id: Id,
    d: { nome?: string; foto?: string | null; idioma?: Idioma; senhaHash?: string; totp?: string | null },
  ) {
    const sets: string[] = []
    const vals: unknown[] = []
    const col: Record<string, string> = {
      nome: 'nome',
      foto: 'foto',
      idioma: 'idioma',
      senhaHash: 'senha_hash',
      totp: 'totp',
    }
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined || !col[k]) continue
      sets.push(`${col[k]} = ?`)
      vals.push(v)
    }
    if (d.totp !== undefined) sets.push('totp_ultimo_passo = NULL')
    if (sets.length) this.roda(`UPDATE pessoas SET ${sets.join(', ')} WHERE id = ?`, ...vals, id)
    return this.pessoa(id)
  }

  gastaPassoTotp(id: Id, passo: number): boolean {
    const r = this.roda(
      'UPDATE pessoas SET totp_ultimo_passo = ? WHERE id = ? AND (totp_ultimo_passo IS NULL OR totp_ultimo_passo < ?)',
      passo,
      id,
      passo,
    )
    return r.changes > 0
  }

  pessoa(id: Id): Pessoa | null {
    const l = this.um('SELECT * FROM pessoas WHERE id = ?', id)
    return l ? this.paraPessoa(l) : null
  }

  protected paraPessoa(l: Linha): Pessoa {
    return {
      id: s(l.id),
      email: s(l.email),
      nome: s(l.nome),
      foto: ou<string>(l.foto),
      idioma: (ou<string>(l.idioma) ?? 'pt-BR') as Idioma,
      doisFatores: Boolean(l.totp),
      criadoEm: n(l.criado_em),
    }
  }

  contaPessoas() {
    return n(this.um('SELECT count(*) AS c FROM pessoas')?.c)
  }

  criaSessao(
    tokenHash: string,
    pessoaId: Id,
    duracaoMs: number,
    tipo: 'navegador' | 'token' = 'navegador',
    nome = '',
  ) {
    const agora = Date.now()
    this.roda(
      'INSERT INTO sessoes (token_hash, pessoa_id, expira_em, criado_em, tipo, nome, usado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      tokenHash,
      pessoaId,
      agora + duracaoMs,
      agora,
      tipo,
      nome.slice(0, 120),
      agora,
    )
  }

  pessoaDaSessao(tokenHash: string, tipo: 'navegador' | 'token' = 'navegador'): Pessoa | null {
    const agora = Date.now()
    const l = this.um(
      `SELECT p.*, s.usado_em AS s_usado FROM sessoes s JOIN pessoas p ON p.id = s.pessoa_id
        WHERE s.token_hash = ? AND s.tipo = ? AND s.expira_em > ?`,
      tokenHash,
      tipo,
      agora,
    )
    if (!l) return null
    if (n(l.s_usado) < agora - 60_000)
      this.roda('UPDATE sessoes SET usado_em = ? WHERE token_hash = ?', agora, tokenHash)
    return this.paraPessoa(l)
  }

  apagaSessao(tokenHash: string) {
    this.roda('DELETE FROM sessoes WHERE token_hash = ?', tokenHash)
  }

  sessoesDe(pessoaId: Id, atualHash: string | null): Sessao[] {
    return this.todos(
      'SELECT * FROM sessoes WHERE pessoa_id = ? AND expira_em > ? ORDER BY coalesce(usado_em, criado_em) DESC',
      pessoaId,
      Date.now(),
    ).map((l) => ({
      id: s(l.token_hash).slice(0, 16),
      tipo: (s(l.tipo) || 'navegador') as Sessao['tipo'],
      nome: s(l.nome),
      criadoEm: n(l.criado_em),
      usadoEm: l.usado_em === null || l.usado_em === undefined ? null : n(l.usado_em),
      expiraEm: s(l.tipo) === 'token' ? null : n(l.expira_em),
      atual: s(l.token_hash) === atualHash,
    }))
  }

  fechaSessaoPorId(pessoaId: Id, id: string) {
    const r = this.sql
      .query('DELETE FROM sessoes WHERE pessoa_id = ? AND substr(token_hash, 1, 16) = ?')
      .run(pessoaId, id)
    return r.changes > 0
  }

  apagaTokens(pessoaId: Id): number {
    return this.roda("DELETE FROM sessoes WHERE pessoa_id = ? AND tipo = 'token'", pessoaId).changes
  }

  contaTokens(pessoaId: Id): number {
    return n(
      this.um(
        "SELECT count(*) AS c FROM sessoes WHERE pessoa_id = ? AND tipo = 'token' AND expira_em > ?",
        pessoaId,
        Date.now(),
      )?.c,
    )
  }

  fechaOutrasSessoes(pessoaId: Id, manterHash: string | null) {
    this.roda(
      "DELETE FROM sessoes WHERE pessoa_id = ? AND tipo = 'navegador' AND token_hash != ?",
      pessoaId,
      manterHash ?? '',
    )
  }

  criaConvite(d: Pick<Convite, 'workspaceId' | 'email' | 'cargo' | 'criadoPor'>): Convite {
    const c: Convite = {
      ...d,
      email: d.email.trim().toLowerCase(),
      id: novoId(),
      token: Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64url'),
      criadoEm: Date.now(),
      aceitoEm: null,
    }
    this.roda(
      'INSERT INTO convites VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      c.id,
      c.workspaceId,
      c.email,
      c.cargo,
      c.token,
      c.criadoPor,
      c.criadoEm,
      null,
    )
    return c
  }

  protected paraConvite(l: Linha): Convite {
    return {
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      email: s(l.email),
      cargo: s(l.cargo) as Cargo,
      token: s(l.token),
      criadoPor: ou(l.criado_por),
      criadoEm: n(l.criado_em),
      aceitoEm: l.aceito_em === null || l.aceito_em === undefined ? null : n(l.aceito_em),
    }
  }

  convites(workspaceId: Id): Convite[] {
    return this.todos(
      'SELECT * FROM convites WHERE workspace_id = ? AND aceito_em IS NULL ORDER BY criado_em DESC',
      workspaceId,
    ).map((l) => this.paraConvite(l))
  }

  convitePorToken(token: string): Convite | null {
    const l = this.um('SELECT * FROM convites WHERE token = ? AND aceito_em IS NULL', token)
    return l ? this.paraConvite(l) : null
  }

  aceitaConvite(this: Banco, token: string, pessoaId: Id) {
    const c = this.convitePorToken(token)
    if (!c) return null
    this.adicionaMembro(c.workspaceId, pessoaId, c.cargo)
    this.roda('UPDATE convites SET aceito_em = ? WHERE id = ?', Date.now(), c.id)
    return c
  }

  apagaConvite(workspaceId: Id, id: Id) {
    this.roda('DELETE FROM convites WHERE workspace_id = ? AND id = ?', workspaceId, id)
  }

  preferencias(workspaceId: Id, pessoaId: Id): Preferencias {
    const l = this.um(
      'SELECT dados FROM preferencias WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    const d = json<Partial<Preferencias>>(l?.dados, {})
    return {
      notificacoes: {
        ...PREFERENCIAS_PADRAO.notificacoes,
        ...d.notificacoes,
        tipos: { ...PREFERENCIAS_PADRAO.notificacoes.tipos, ...d.notificacoes?.tipos },
      },
      conversas: { ...PREFERENCIAS_PADRAO.conversas, ...d.conversas },
    }
  }

  definePreferencias(workspaceId: Id, pessoaId: Id, p: Preferencias) {
    this.roda(
      `INSERT INTO preferencias VALUES (?, ?, ?)
        ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET dados = excluded.dados`,
      workspaceId,
      pessoaId,
      JSON.stringify(p),
    )
    return p
  }

  quemQuerAviso(this: Banco, workspaceId: Id, tipo: keyof Preferencias['notificacoes']['tipos']) {
    return this.membros(workspaceId).filter((m) => {
      const p = this.preferencias(workspaceId, m.id)
      return p.notificacoes.email && p.notificacoes.tipos[tipo]
    })
  }

  criaWorkspace(nome: string, donoId: Id): Workspace {
    const w: Workspace = {
      id: novoId(),
      nome: nome.trim(),
      criadoEm: Date.now(),
      ajustes: { ...AJUSTES_PADRAO, simbolo: simboloAleatorio() },
    }
    this.sql.transaction(() => {
      this.roda(
        'INSERT INTO workspaces VALUES (?, ?, ?, ?)',
        w.id,
        w.nome,
        JSON.stringify(w.ajustes),
        w.criadoEm,
      )
      this.roda(
        'INSERT INTO membros (workspace_id, pessoa_id, cargo, criado_em) VALUES (?, ?, ?, ?)',
        w.id,
        donoId,
        'dono',
        w.criadoEm,
      )
    })()
    return w
  }

  workspace(id: Id): Workspace | null {
    const l = this.um('SELECT * FROM workspaces WHERE id = ?', id)
    return l ? paraWorkspace(l) : null
  }
}
