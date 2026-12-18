import type { Id, Mensagem, MensagemAgendada, Parte, Reacao } from '@broto/tipos'
import { BaseBanco } from '../base'
import { json, n, novoId, paraAgendada, paraMensagem, s } from '../linhas'

export class Agendadas extends BaseBanco {
  criaAgendada(
    d: Pick<MensagemAgendada, 'workspaceId' | 'conversaId' | 'threadId' | 'pessoaId' | 'texto' | 'quando'>,
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO mensagens_agendadas (id, workspace_id, conversa_id, thread_id, pessoa_id, texto, quando, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.conversaId,
      d.threadId,
      d.pessoaId,
      d.texto,
      d.quando,
      Date.now(),
    )
    return this.agendada(id) as MensagemAgendada
  }

  agendada(id: Id): MensagemAgendada | null {
    const l = this.um('SELECT * FROM mensagens_agendadas WHERE id = ?', id)
    return l ? paraAgendada(l) : null
  }

  agendadasDa(workspaceId: Id, pessoaId: Id, desde = Date.now() - 7 * 86_400_000): MensagemAgendada[] {
    return this.todos(
      `SELECT * FROM mensagens_agendadas WHERE workspace_id = ? AND pessoa_id = ?
       AND (estado = 'agendada' OR coalesce(enviada_em, criado_em) >= ?) ORDER BY quando LIMIT 200`,
      workspaceId,
      pessoaId,
      desde,
    ).map(paraAgendada)
  }

  agendadasVencidas(agora: number, limite = 50): MensagemAgendada[] {
    return this.todos(
      "SELECT * FROM mensagens_agendadas WHERE estado = 'agendada' AND quando <= ? ORDER BY quando LIMIT ?",
      agora,
      limite,
    ).map(paraAgendada)
  }

  mudaAgendada(
    id: Id,
    de: MensagemAgendada['estado'],
    para: Partial<
      Pick<MensagemAgendada, 'estado' | 'motivo' | 'mensagemId' | 'enviadaEm' | 'texto' | 'quando'>
    >,
  ) {
    const campos: string[] = []
    const args: unknown[] = []
    const mapa = {
      estado: 'estado',
      motivo: 'motivo',
      mensagemId: 'mensagem_id',
      enviadaEm: 'enviada_em',
      texto: 'texto',
      quando: 'quando',
    } as const
    for (const [k, col] of Object.entries(mapa)) {
      const v = para[k as keyof typeof para]
      if (v !== undefined) {
        campos.push(`${col} = ?`)
        args.push(v)
      }
    }
    if (!campos.length) return false
    const r = this.roda(
      `UPDATE mensagens_agendadas SET ${campos.join(', ')} WHERE id = ? AND estado = ?`,
      ...args,
      id,
      de,
    )
    return r.changes > 0
  }

  mensagem(id: Id): Mensagem | null {
    const l = this.um('SELECT * FROM mensagens WHERE id = ?', id)
    return l ? (this.comReacoes([paraMensagem(l)])[0] ?? null) : null
  }

  protected comReacoes(ms: Mensagem[]): Mensagem[] {
    if (ms.length === 0) return ms
    const por = new Map<Id, Reacao[]>()
    for (let i = 0; i < ms.length; i += 500) {
      const ids = ms.slice(i, i + 500).map((m) => m.id)
      const linhas = this.todos(
        `SELECT mensagem_id, autor_tipo, autor_id, emoji FROM reacoes
         WHERE mensagem_id IN (${ids.map(() => '?').join(',')}) ORDER BY criado_em, rowid`,
        ...ids,
      )
      for (const l of linhas) {
        const lista = por.get(s(l.mensagem_id)) ?? []
        const emoji = s(l.emoji) as Reacao['emoji']
        let r = lista.find((x) => x.emoji === emoji)
        if (!r) {
          r = { emoji, quem: [] }
          lista.push(r)
        }
        r.quem.push({ tipo: s(l.autor_tipo) as 'pessoa' | 'agente', id: s(l.autor_id) })
        por.set(s(l.mensagem_id), lista)
      }
    }
    return ms.map((m) => {
      const r = por.get(m.id)
      return r ? { ...m, reacoes: r } : m
    })
  }

  agenteReagiuDesde(agenteId: Id, conversaId: Id, desde: number) {
    return Boolean(
      this.um(
        `SELECT 1 AS x FROM reacoes r JOIN mensagens m ON m.id = r.mensagem_id
         WHERE r.autor_tipo = 'agente' AND r.autor_id = ? AND m.conversa_id = ? AND r.criado_em >= ? LIMIT 1`,
        agenteId,
        conversaId,
        desde,
      ),
    )
  }

  alternaReacao(mensagemId: Id, autor: { tipo: 'pessoa' | 'agente'; id: Id }, emoji: string, por?: boolean) {
    const tem = this.um(
      'SELECT 1 AS x FROM reacoes WHERE mensagem_id = ? AND autor_tipo = ? AND autor_id = ? AND emoji = ?',
      mensagemId,
      autor.tipo,
      autor.id,
      emoji,
    )
    const quer = por ?? !tem
    if (quer && !tem)
      this.roda(
        'INSERT INTO reacoes (mensagem_id, autor_tipo, autor_id, emoji, criado_em) VALUES (?, ?, ?, ?, ?)',
        mensagemId,
        autor.tipo,
        autor.id,
        emoji,
        Date.now(),
      )
    else if (!quer && tem)
      this.roda(
        'DELETE FROM reacoes WHERE mensagem_id = ? AND autor_tipo = ? AND autor_id = ? AND emoji = ?',
        mensagemId,
        autor.tipo,
        autor.id,
        emoji,
      )
    return quer
  }

  atualizaMensagem(id: Id, d: { texto?: string; partes?: Parte[] }) {
    const m = this.mensagem(id)
    if (!m) return null
    this.roda(
      'UPDATE mensagens SET texto = ?, partes = ? WHERE id = ?',
      d.texto ?? m.texto,
      JSON.stringify(d.partes ?? m.partes),
      id,
    )
    return this.mensagem(id)
  }

  mensagens(
    conversaId: Id,
    opcoes: { threadId?: Id | null; antes?: number; limite?: number } = {},
  ): Mensagem[] {
    const limite = opcoes.limite ?? 100
    const antes = opcoes.antes ?? Number.MAX_SAFE_INTEGER
    const linhas = opcoes.threadId
      ? this.todos(
          'SELECT * FROM mensagens WHERE conversa_id = ? AND (thread_id = ? OR id = ?) ORDER BY criado_em',
          conversaId,
          opcoes.threadId,
          opcoes.threadId,
        )
      : this.todos(
          `SELECT m.*, (SELECT count(*) FROM mensagens r WHERE r.thread_id = m.id) AS respostas
           FROM mensagens m WHERE m.conversa_id = ? AND m.thread_id IS NULL AND m.criado_em < ?
           ORDER BY m.criado_em DESC, m.rowid DESC LIMIT ?`,
          conversaId,
          antes,
          limite,
        ).reverse()
    return this.comReacoes(linhas.map(paraMensagem))
  }

  mensagensComMencao(workspaceId: Id, desde: number, limite = 400): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.criado_em >= ? AND m.texto LIKE '%@%'
       ORDER BY m.criado_em DESC, m.rowid DESC LIMIT ?`,
      workspaceId,
      desde,
      limite,
    ).map(paraMensagem)
  }

  mensagensComEscolhaAberta(workspaceId: Id, desde: number, limite = 100): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.criado_em >= ? AND m.autor_tipo = 'agente'
         AND m.partes LIKE '%"tipo":"escolhas"%' AND m.partes NOT LIKE '%"resposta":%'
         AND NOT EXISTS (SELECT 1 FROM mensagens x WHERE x.conversa_id = m.conversa_id
           AND coalesce(x.thread_id, '') = coalesce(m.thread_id, '') AND x.autor_tipo = 'pessoa'
           AND x.criado_em > m.criado_em)
       ORDER BY m.criado_em DESC LIMIT ?`,
      workspaceId,
      desde,
      limite,
    ).map(paraMensagem)
  }

  respostasNasThreadsDa(workspaceId: Id, pessoaId: Id, desde: number, limite = 300): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.thread_id IS NOT NULL AND m.criado_em >= ?
         AND NOT (m.autor_tipo = 'pessoa' AND m.autor_id = ?)
         AND EXISTS (SELECT 1 FROM mensagens x WHERE x.autor_tipo = 'pessoa' AND x.autor_id = ?
           AND (x.id = m.thread_id OR x.thread_id = m.thread_id))
       ORDER BY m.criado_em DESC LIMIT ?`,
      workspaceId,
      desde,
      pessoaId,
      pessoaId,
      limite,
    ).map(paraMensagem)
  }

  estadoCaixa(workspaceId: Id, pessoaId: Id): { vistaEm: number; arquivadas: string[] } {
    const l = this.um('SELECT * FROM caixas WHERE workspace_id = ? AND pessoa_id = ?', workspaceId, pessoaId)
    return l ? { vistaEm: n(l.vista_em), arquivadas: json(l.arquivadas, []) } : { vistaEm: 0, arquivadas: [] }
  }

  mudaCaixa(workspaceId: Id, pessoaId: Id, d: Partial<{ vistaEm: number; arquivadas: string[] }>) {
    const x = { ...this.estadoCaixa(workspaceId, pessoaId), ...d }
    this.roda(
      `INSERT INTO caixas (workspace_id, pessoa_id, vista_em, arquivadas) VALUES (?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET vista_em = excluded.vista_em, arquivadas = excluded.arquivadas`,
      workspaceId,
      pessoaId,
      x.vistaEm,
      JSON.stringify(x.arquivadas.slice(-500)),
    )
    return this.estadoCaixa(workspaceId, pessoaId)
  }

  visita(
    workspaceId: Id,
    pessoaId: Id,
    dispositivo: string,
  ): { ultimaVisita: number; dispensadoEm: number } | null {
    const l = this.um(
      'SELECT * FROM visitas WHERE workspace_id = ? AND pessoa_id = ? AND dispositivo = ?',
      workspaceId,
      pessoaId,
      dispositivo,
    )
    return l ? { ultimaVisita: n(l.ultima_visita), dispensadoEm: n(l.dispensado_em) } : null
  }

  marcaVisita(
    workspaceId: Id,
    pessoaId: Id,
    dispositivo: string,
    d: { ultimaVisita?: number; dispensadoEm?: number },
  ) {
    const x = { ultimaVisita: 0, dispensadoEm: 0, ...this.visita(workspaceId, pessoaId, dispositivo), ...d }
    this.roda(
      `INSERT INTO visitas (workspace_id, pessoa_id, dispositivo, ultima_visita, dispensado_em) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, dispositivo) DO UPDATE SET ultima_visita = excluded.ultima_visita, dispensado_em = excluded.dispensado_em`,
      workspaceId,
      pessoaId,
      dispositivo,
      x.ultimaVisita,
      x.dispensadoEm,
    )
  }
}
