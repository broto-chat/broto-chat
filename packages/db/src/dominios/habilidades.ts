import type { Habilidade, Id, Memoria } from '@broto/tipos'
import { BaseBanco } from '../base'
import { novoId, paraHabilidade, paraMemoria } from '../linhas'

export class Habilidades extends BaseBanco {
  criaMemoria(
    d: Pick<Memoria, 'workspaceId' | 'agenteId' | 'texto' | 'origem'> & Partial<Pick<Memoria, 'estado'>>,
  ) {
    const id = novoId()
    this.roda(
      'INSERT INTO memorias (id, workspace_id, agente_id, texto, origem, estado, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.agenteId,
      d.texto.trim(),
      d.origem,
      d.estado ?? 'ativa',
      Date.now(),
    )
    return this.memoria(id) as Memoria
  }

  importados(workspaceId: Id, pessoaId: Id, app: string, ref: string) {
    const m = new Map<string, { alvoId: Id; impressao: string; adotado: boolean }>()
    for (const l of this.todos(
      'SELECT tipo, chave, alvo_id, impressao, adotado FROM importados WHERE workspace_id = ? AND pessoa_id = ? AND origem_app = ? AND origem_ref = ?',
      workspaceId,
      pessoaId,
      app,
      ref,
    ) as { tipo: string; chave: string; alvo_id: string; impressao: string; adotado: number }[])
      m.set(`${l.tipo}:${l.chave}`, { alvoId: l.alvo_id, impressao: l.impressao, adotado: l.adotado === 1 })
    return m
  }

  marcaImportado(d: {
    workspaceId: Id
    pessoaId: Id
    app: string
    ref: string
    tipo: string
    chave: string
    alvoId: Id
    impressao: string
    adotado?: boolean
  }) {
    this.roda(
      `INSERT INTO importados (workspace_id, pessoa_id, origem_app, origem_ref, tipo, chave, alvo_id, impressao, adotado, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, origem_app, origem_ref, tipo, chave)
       DO UPDATE SET alvo_id = excluded.alvo_id, impressao = excluded.impressao, adotado = excluded.adotado`,
      d.workspaceId,
      d.pessoaId,
      d.app,
      d.ref,
      d.tipo,
      d.chave,
      d.alvoId,
      d.impressao,
      d.adotado ? 1 : 0,
      Date.now(),
    )
  }

  pacotesImportados(workspaceId: Id) {
    return this.todos(
      `SELECT origem_app AS app, origem_ref AS ref, tipo, COUNT(*) AS n, MAX(criado_em) AS em
       FROM importados WHERE workspace_id = ? AND adotado = 0 GROUP BY origem_app, origem_ref, tipo`,
      workspaceId,
    ) as { app: string; ref: string; tipo: string; n: number; em: number }[]
  }

  memoria(id: Id): Memoria | null {
    const l = this.um('SELECT * FROM memorias WHERE id = ?', id)
    return l ? paraMemoria(l) : null
  }

  memorias(agenteId: Id, estado?: Memoria['estado']): Memoria[] {
    return this.todos(
      `SELECT * FROM memorias WHERE agente_id = ? ${estado ? 'AND estado = ?' : ''} ORDER BY criado_em`,
      ...(estado ? [agenteId, estado] : [agenteId]),
    ).map(paraMemoria)
  }

  memoriasSugeridas(workspaceId: Id): Memoria[] {
    return this.todos(
      "SELECT * FROM memorias WHERE workspace_id = ? AND estado = 'sugerida' ORDER BY criado_em",
      workspaceId,
    ).map(paraMemoria)
  }

  atualizaMemoria(id: Id, d: Partial<Pick<Memoria, 'texto' | 'estado'>>) {
    const m = this.memoria(id)
    if (!m) return null
    this.roda(
      'UPDATE memorias SET texto = ?, estado = ? WHERE id = ?',
      d.texto ?? m.texto,
      d.estado ?? m.estado,
      id,
    )
    return this.memoria(id)
  }

  apagaMemoria(id: Id) {
    this.roda('DELETE FROM memorias WHERE id = ?', id)
  }

  criaHabilidade(
    d: Pick<Habilidade, 'workspaceId' | 'nome' | 'titulo' | 'instrucao'> &
      Partial<Pick<Habilidade, 'agenteId' | 'descricao'>>,
  ) {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO habilidades (id, workspace_id, agente_id, nome, titulo, descricao, instrucao, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId ?? null,
      d.nome,
      d.titulo.trim(),
      d.descricao ?? '',
      d.instrucao,
      agora,
      agora,
    )
    return this.habilidade(id) as Habilidade
  }

  habilidade(id: Id): Habilidade | null {
    const l = this.um('SELECT * FROM habilidades WHERE id = ?', id)
    return l ? paraHabilidade(l) : null
  }

  habilidadePorNome(workspaceId: Id, nome: string, incluiPropostas = false): Habilidade | null {
    const l = this.um('SELECT * FROM habilidades WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
    const h = l ? paraHabilidade(l) : null
    return h && (incluiPropostas || h.estado !== 'proposta') ? h : null
  }

  habilidades(workspaceId: Id, incluiPropostas = false): Habilidade[] {
    return this.todos(
      'SELECT * FROM habilidades WHERE workspace_id = ? ORDER BY usos DESC, titulo',
      workspaceId,
    )
      .map(paraHabilidade)
      .filter((h) => incluiPropostas || h.estado !== 'proposta')
  }
}
