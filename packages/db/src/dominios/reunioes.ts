import type { AcaoDeReuniao, AudioDeReuniao, Id, ResumoDeReuniao, Reuniao, TrechoReuniao } from '@broto/tipos'
import { BaseBanco } from '../base'
import { n, novoId, paraAcao, paraAudioDeReuniao, paraReuniao, paraTrecho, s } from '../linhas'

export class Reunioes extends BaseBanco {
  criaReuniao(
    d: Pick<Reuniao, 'workspaceId' | 'pessoaId' | 'titulo' | 'inicio' | 'evento'> &
      Partial<Pick<Reuniao, 'modelo' | 'notas' | 'serie'>>,
  ): Reuniao {
    const id = novoId()
    const notas = d.notas ?? ''
    this.roda(
      `INSERT INTO reunioes (id, workspace_id, pessoa_id, titulo, inicio, evento, criada_em, modelo, notas,
        notas_inicio, serie) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.pessoaId,
      d.titulo,
      d.inicio,
      d.evento ? JSON.stringify(d.evento) : null,
      Date.now(),
      d.modelo ?? 'geral',
      notas,
      notas,
      d.serie ?? null,
    )
    return this.reuniao(id) as Reuniao
  }

  reuniao(id: Id): Reuniao | null {
    const l = this.um('SELECT * FROM reunioes WHERE id = ?', id)
    return l ? paraReuniao(l) : null
  }

  reunioesDa(workspaceId: Id, pessoaId: Id, limite = 200): Reuniao[] {
    return this.todos(
      'SELECT * FROM reunioes WHERE workspace_id = ? AND pessoa_id = ? ORDER BY inicio DESC LIMIT ?',
      workspaceId,
      pessoaId,
      limite,
    ).map(paraReuniao)
  }

  reunioesEm(estado: Reuniao['estado']): Reuniao[] {
    return this.todos('SELECT * FROM reunioes WHERE estado = ?', estado).map(paraReuniao)
  }

  mudaReuniao(
    id: Id,
    d: Partial<Pick<Reuniao, 'titulo' | 'fim' | 'estado' | 'notas' | 'resumo' | 'erro' | 'modelo'>>,
  ): Reuniao | null {
    const mapa = {
      titulo: 'titulo',
      fim: 'fim',
      estado: 'estado',
      notas: 'notas',
      resumo: 'resumo',
      erro: 'erro',
      modelo: 'modelo',
    } as const
    const campos: string[] = []
    const args: unknown[] = []
    for (const [k, col] of Object.entries(mapa)) {
      const v = d[k as keyof typeof d]
      if (v === undefined) continue
      campos.push(`${col} = ?`)
      args.push(v)
    }
    if (campos.length) this.roda(`UPDATE reunioes SET ${campos.join(', ')} WHERE id = ?`, ...args, id)
    return this.reuniao(id)
  }

  apagaReuniao(id: Id) {
    this.roda('DELETE FROM reunioes WHERE id = ?', id)
  }

  criaTrecho(d: Omit<TrechoReuniao, 'id'>): TrechoReuniao {
    const t = { id: novoId(), ...d }
    this.roda(
      'INSERT INTO reuniao_trechos (id, reuniao_id, quem, inicio_ms, fim_ms, texto) VALUES (?, ?, ?, ?, ?, ?)',
      t.id,
      t.reuniaoId,
      t.quem,
      t.inicioMs,
      t.fimMs,
      t.texto,
    )
    return t
  }

  trechosDa(reuniaoId: Id): TrechoReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_trechos WHERE reuniao_id = ? ORDER BY inicio_ms, quem',
      reuniaoId,
    ).map(paraTrecho)
  }

  apagaTrecho(id: Id) {
    this.roda('DELETE FROM reuniao_trechos WHERE id = ?', id)
  }

  mudaTextoDoTrecho(id: Id, texto: string) {
    this.roda('UPDATE reuniao_trechos SET texto = ? WHERE id = ?', texto, id)
  }

  trocaAcoesDaReuniao(
    r: Pick<Reuniao, 'id' | 'workspaceId' | 'pessoaId'>,
    acoes: { texto: string; dono: string | null; prazo: string | null; feita: boolean }[],
  ): AcaoDeReuniao[] {
    const antes = new Map(this.acoesDaReuniao(r.id).map((a) => [a.texto.toLowerCase(), a]))
    this.roda('DELETE FROM reuniao_acoes WHERE reuniao_id = ?', r.id)
    const agora = Date.now()
    for (const [ordem, a] of acoes.entries()) {
      const velha = antes.get(a.texto.toLowerCase())
      this.roda(
        `INSERT INTO reuniao_acoes (id, reuniao_id, workspace_id, pessoa_id, texto, dono, prazo, feita, tarefa_id,
          ordem, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        velha?.id ?? novoId(),
        r.id,
        r.workspaceId,
        r.pessoaId,
        a.texto.slice(0, 500),
        a.dono?.slice(0, 120) ?? null,
        a.prazo?.slice(0, 120) ?? null,
        velha?.feita || a.feita ? 1 : 0,
        velha?.tarefaId ?? null,
        ordem,
        velha?.criadaEm ?? agora,
      )
    }
    return this.acoesDaReuniao(r.id)
  }

  acoesDaReuniao(reuniaoId: Id): AcaoDeReuniao[] {
    return this.todos('SELECT * FROM reuniao_acoes WHERE reuniao_id = ? ORDER BY ordem', reuniaoId).map(
      paraAcao,
    )
  }

  acao(id: Id): (AcaoDeReuniao & { pessoaId: Id; workspaceId: Id }) | null {
    const l = this.um('SELECT * FROM reuniao_acoes WHERE id = ?', id)
    return l ? { ...paraAcao(l), pessoaId: s(l.pessoa_id), workspaceId: s(l.workspace_id) } : null
  }

  acoesAbertas(workspaceId: Id, pessoaId: Id, limite = 100): (AcaoDeReuniao & { titulo: string })[] {
    return this.todos(
      `SELECT a.*, r.titulo AS titulo FROM reuniao_acoes a JOIN reunioes r ON r.id = a.reuniao_id
       WHERE a.workspace_id = ? AND a.pessoa_id = ? AND a.feita = 0 ORDER BY r.inicio DESC, a.ordem LIMIT ?`,
      workspaceId,
      pessoaId,
      limite,
    ).map((l) => ({ ...paraAcao(l), titulo: s(l.titulo) }))
  }

  mudaAcao(id: Id, d: { feita?: boolean; tarefaId?: Id }) {
    if (d.feita !== undefined)
      this.roda('UPDATE reuniao_acoes SET feita = ? WHERE id = ?', d.feita ? 1 : 0, id)
    if (d.tarefaId !== undefined)
      this.roda('UPDATE reuniao_acoes SET tarefa_id = ? WHERE id = ?', d.tarefaId, id)
  }

  guardaResumo(reuniaoId: Id, modelo: string, texto: string) {
    this.roda('DELETE FROM reuniao_resumos WHERE reuniao_id = ? AND modelo = ?', reuniaoId, modelo)
    this.roda(
      'INSERT INTO reuniao_resumos (id, reuniao_id, modelo, texto, criado_em) VALUES (?, ?, ?, ?, ?)',
      novoId(),
      reuniaoId,
      modelo,
      texto,
      Date.now(),
    )
  }

  resumosDa(reuniaoId: Id): ResumoDeReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_resumos WHERE reuniao_id = ? ORDER BY criado_em DESC',
      reuniaoId,
    ).map((l) => ({
      id: s(l.id),
      modelo: s(l.modelo) as ResumoDeReuniao['modelo'],
      texto: s(l.texto),
      criadoEm: n(l.criado_em),
    }))
  }

  modeloDaSerie(workspaceId: Id, pessoaId: Id, serie: string): string | null {
    const l = this.um(
      'SELECT modelo FROM modelos_por_serie WHERE workspace_id = ? AND pessoa_id = ? AND serie = ?',
      workspaceId,
      pessoaId,
      serie,
    )
    return l ? s(l.modelo) : null
  }

  guardaModeloDaSerie(workspaceId: Id, pessoaId: Id, serie: string, modelo: string) {
    this.roda(
      `INSERT INTO modelos_por_serie (workspace_id, pessoa_id, serie, modelo) VALUES (?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, serie) DO UPDATE SET modelo = excluded.modelo`,
      workspaceId,
      pessoaId,
      serie,
      modelo,
    )
  }

  dicionarioDaVoz(workspaceId: Id): string[] {
    return this.todos(
      'SELECT termo FROM dicionario_voz WHERE workspace_id = ? ORDER BY termo',
      workspaceId,
    ).map((l) => s(l.termo))
  }

  poeNoDicionario(workspaceId: Id, termo: string) {
    const t = termo.trim().slice(0, 80)
    if (!t) return
    this.roda(
      'INSERT OR IGNORE INTO dicionario_voz (workspace_id, termo, criado_em) VALUES (?, ?, ?)',
      workspaceId,
      t,
      Date.now(),
    )
  }

  tiraDoDicionario(workspaceId: Id, termo: string) {
    this.roda('DELETE FROM dicionario_voz WHERE workspace_id = ? AND termo = ?', workspaceId, termo)
  }

  criaAudioDeReuniao(
    d: Pick<AudioDeReuniao, 'reuniaoId' | 'quem' | 'inicioMs' | 'fimMs' | 'tipo'>,
  ): AudioDeReuniao {
    const id = novoId()
    this.roda(
      `INSERT INTO reuniao_audios (id, reuniao_id, quem, inicio_ms, fim_ms, tipo, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.reuniaoId,
      d.quem,
      d.inicioMs,
      d.fimMs,
      d.tipo,
      Date.now(),
    )
    return this.audioDeReuniao(id) as AudioDeReuniao
  }

  audioDeReuniao(id: Id): AudioDeReuniao | null {
    const l = this.um('SELECT * FROM reuniao_audios WHERE id = ?', id)
    return l ? paraAudioDeReuniao(l) : null
  }

  audiosDaReuniao(reuniaoId: Id): AudioDeReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_audios WHERE reuniao_id = ? ORDER BY inicio_ms, quem',
      reuniaoId,
    ).map(paraAudioDeReuniao)
  }

  audiosPendentes(limite = 50): AudioDeReuniao[] {
    return this.todos(
      "SELECT * FROM reuniao_audios WHERE estado = 'pendente' ORDER BY criado_em LIMIT ?",
      limite,
    ).map(paraAudioDeReuniao)
  }

  mudaAudioDeReuniao(id: Id, d: Partial<Pick<AudioDeReuniao, 'estado' | 'tentativas' | 'erro'>>) {
    const atual = this.audioDeReuniao(id)
    if (!atual) return
    this.roda(
      'UPDATE reuniao_audios SET estado = ?, tentativas = ?, erro = ? WHERE id = ?',
      d.estado ?? atual.estado,
      d.tentativas ?? atual.tentativas,
      d.erro === undefined ? atual.erro : d.erro,
      id,
    )
  }

  reunioesComAudioAntigo(antes: number): Id[] {
    return this.todos(
      `SELECT DISTINCT a.reuniao_id AS id FROM reuniao_audios a JOIN reunioes r ON r.id = a.reuniao_id
       WHERE r.fim IS NOT NULL AND r.fim < ?`,
      antes,
    ).map((l) => s(l.id))
  }

  esqueceAudiosDaReuniao(reuniaoId: Id) {
    this.roda('DELETE FROM reuniao_audios WHERE reuniao_id = ?', reuniaoId)
  }
}
