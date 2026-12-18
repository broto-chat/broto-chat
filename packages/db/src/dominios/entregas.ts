import type { Anexo, ChatTelegram, Conexao, Entrega, Id } from '@broto/tipos'
import { BaseBanco } from '../base'
import { n, novoId, ou, paraConexao, paraEntrega, s } from '../linhas'

export class Entregas extends BaseBanco {
  ligaTelegram(
    d: Omit<ChatTelegram, 'id' | 'criadoEm'> & { tokenCifrado: string; tokenHash: string },
  ): ChatTelegram {
    const id = novoId()
    this.roda('DELETE FROM telegram_chats WHERE workspace_id = ? AND chat_id = ?', d.workspaceId, d.chatId)
    this.roda(
      `INSERT INTO telegram_chats (id, workspace_id, pessoa_id, agente_id, conversa_id, chat_id, nome_chat, token_cifrado, token_hash, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.pessoaId,
      d.agenteId,
      d.conversaId,
      d.chatId,
      d.nomeChat,
      d.tokenCifrado,
      d.tokenHash,
      Date.now(),
    )
    return this.chatsTelegram(d.workspaceId).find((x) => x.id === id) as ChatTelegram
  }

  chatsTelegram(workspaceId: Id): (ChatTelegram & { tokenCifrado: string; tokenHash: string })[] {
    return this.todos(
      'SELECT * FROM telegram_chats WHERE workspace_id = ? ORDER BY criado_em',
      workspaceId,
    ).map((l) => ({
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      pessoaId: s(l.pessoa_id),
      agenteId: s(l.agente_id),
      conversaId: s(l.conversa_id),
      chatId: s(l.chat_id),
      nomeChat: s(l.nome_chat),
      tokenCifrado: s(l.token_cifrado),
      tokenHash: s(l.token_hash),
      criadoEm: n(l.criado_em),
    }))
  }

  desligaTelegram(id: Id) {
    this.roda('DELETE FROM telegram_chats WHERE id = ?', id)
  }

  criaAnexo(d: Omit<Anexo, 'id' | 'criadoEm' | 'mensagemId'>): Anexo {
    const id = novoId()
    this.roda(
      `INSERT INTO anexos (id, workspace_id, conversa_id, pessoa_id, nome, mime, tamanho, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.conversaId,
      d.pessoaId,
      d.nome,
      d.mime,
      d.tamanho,
      Date.now(),
    )
    return this.anexo(id) as Anexo
  }

  anexo(id: Id): Anexo | null {
    const l = this.um('SELECT * FROM anexos WHERE id = ?', id)
    return l
      ? {
          id: s(l.id),
          workspaceId: s(l.workspace_id),
          conversaId: s(l.conversa_id),
          pessoaId: s(l.pessoa_id),
          mensagemId: ou(l.mensagem_id),
          nome: s(l.nome),
          mime: s(l.mime),
          tamanho: n(l.tamanho),
          criadoEm: n(l.criado_em),
        }
      : null
  }

  usaAnexos(ids: Id[], mensagemId: Id) {
    for (const id of ids)
      this.roda('UPDATE anexos SET mensagem_id = ? WHERE id = ? AND mensagem_id IS NULL', mensagemId, id)
  }

  criaEntrega(d: Omit<Entrega, 'id' | 'criadoEm' | 'fixada'>): Entrega {
    const id = novoId()
    this.roda(
      `INSERT INTO entregas (id, workspace_id, agente_id, execucao_id, titulo, formato, caminho, tamanho, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.execucaoId,
      d.titulo,
      d.formato,
      d.caminho,
      d.tamanho,
      Date.now(),
    )
    return this.entrega(id) as Entrega
  }

  entrega(id: Id): Entrega | null {
    const l = this.um('SELECT * FROM entregas WHERE id = ?', id)
    return l ? paraEntrega(l) : null
  }

  entregas(workspaceId: Id, limite = 30): Entrega[] {
    return this.todos(
      'SELECT * FROM entregas WHERE workspace_id = ? ORDER BY fixada DESC, criado_em DESC LIMIT ?',
      workspaceId,
      limite,
    ).map(paraEntrega)
  }

  fixaEntrega(id: Id, fixada: boolean) {
    this.roda('UPDATE entregas SET fixada = ? WHERE id = ?', Number(fixada), id)
    return this.entrega(id)
  }

  criaConexao(
    d: Pick<
      Conexao,
      'workspaceId' | 'app' | 'nome' | 'slug' | 'transporte' | 'url' | 'args' | 'autenticacao'
    >,
  ): Conexao {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO conexoes (id, workspace_id, app, nome, slug, transporte, url, args, autenticacao, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.app,
      d.nome.trim(),
      d.slug,
      d.transporte,
      d.url.trim(),
      JSON.stringify(d.args),
      d.autenticacao,
      agora,
      agora,
    )
    return this.conexao(id) as Conexao
  }

  conexao(id: Id): Conexao | null {
    const l = this.um('SELECT * FROM conexoes WHERE id = ?', id)
    return l ? paraConexao(l) : null
  }

  conexoes(workspaceId: Id): Conexao[] {
    return this.todos('SELECT * FROM conexoes WHERE workspace_id = ? ORDER BY criado_em', workspaceId).map(
      paraConexao,
    )
  }

  slugLivre(workspaceId: Id, base: string) {
    const usados = new Set(this.conexoes(workspaceId).map((c) => c.slug))
    let slug = base || 'app'
    for (let i = 2; usados.has(slug); i++) slug = `${base}${i}`
    return slug
  }

  atualizaConexao(
    id: Id,
    d: Partial<
      Pick<
        Conexao,
        'nome' | 'url' | 'args' | 'estado' | 'erro' | 'ferramentas' | 'cabecalhos' | 'autenticacao'
      >
    > & {
      oauthEstado?: string | null
    },
  ) {
    const c = this.conexao(id)
    if (!c) return null
    const atual = this.um('SELECT oauth_estado FROM conexoes WHERE id = ?', id)
    this.roda(
      `UPDATE conexoes SET nome = ?, url = ?, args = ?, estado = ?, erro = ?, ferramentas = ?, oauth_estado = ?,
       cabecalhos = ?, autenticacao = ?, atualizado_em = ?
       WHERE id = ?`,
      d.nome ?? c.nome,
      d.url ?? c.url,
      JSON.stringify(d.args ?? c.args),
      d.estado ?? c.estado,
      d.erro === undefined ? c.erro : d.erro,
      JSON.stringify(d.ferramentas ?? c.ferramentas),
      d.oauthEstado === undefined ? (atual?.oauth_estado ?? null) : d.oauthEstado,
      JSON.stringify(d.cabecalhos ?? c.cabecalhos),
      d.autenticacao ?? c.autenticacao,
      Date.now(),
      id,
    )
    return this.conexao(id)
  }

  conexaoPorEstadoOAuth(estado: string): Conexao | null {
    const l = this.um('SELECT * FROM conexoes WHERE oauth_estado = ?', estado)
    return l ? paraConexao(l) : null
  }

  apagaConexao(id: Id) {
    this.roda('DELETE FROM conexoes WHERE id = ?', id)
    this.roda('DELETE FROM segredos WHERE nome LIKE ?', `conexao:${id}%`)
  }
}
