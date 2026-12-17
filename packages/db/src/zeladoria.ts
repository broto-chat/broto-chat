import { randomUUID } from 'node:crypto'
import type { AchadoZeladoria, DecisaoZeladoria, EstadoAchado, Execucao, Id, TipoAchado } from '@broto/tipos'
import type { Banco } from './index'

export const MIGRACAO_ZELADORIA = `
  CREATE TABLE zeladoria (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    chave TEXT NOT NULL,
    tarefa_id TEXT,
    agente_id TEXT,
    pasta TEXT,
    motivo TEXT NOT NULL,
    pergunta TEXT,
    estado TEXT NOT NULL DEFAULT 'aberto',
    decisao TEXT,
    ate INTEGER,
    criado_em INTEGER NOT NULL,
    atualizado_em INTEGER NOT NULL,
    UNIQUE (workspace_id, chave)
  );
  CREATE INDEX zeladoria_abertos ON zeladoria (workspace_id, estado) WHERE estado <> 'resolvido';
`

type Linha = Record<string, unknown>

const textoOuNulo = (v: unknown) => (v == null ? null : String(v))

const paraAchado = (l: Linha): AchadoZeladoria => ({
  id: String(l.id),
  workspaceId: String(l.workspace_id),
  tipo: String(l.tipo) as TipoAchado,
  chave: String(l.chave),
  tarefaId: textoOuNulo(l.tarefa_id),
  agenteId: textoOuNulo(l.agente_id),
  pasta: textoOuNulo(l.pasta),
  motivo: String(l.motivo),
  pergunta: textoOuNulo(l.pergunta),
  estado: String(l.estado) as EstadoAchado,
  decisao: textoOuNulo(l.decisao) as DecisaoZeladoria | null,
  ate: l.ate == null ? null : Number(l.ate),
  criadoEm: Number(l.criado_em),
  atualizadoEm: Number(l.atualizado_em),
})

export type NovoAchado = Pick<
  AchadoZeladoria,
  'workspaceId' | 'tipo' | 'chave' | 'tarefaId' | 'agenteId' | 'pasta' | 'motivo'
>

export type MudancaAchado = Partial<
  Pick<AchadoZeladoria, 'estado' | 'decisao' | 'ate' | 'motivo' | 'pergunta'>
>

export class TabelaZeladoria {
  constructor(private readonly banco: Banco) {}

  private um(q: string, ...p: unknown[]) {
    return this.banco.sql.query(q).get(...(p as never[])) as Linha | null
  }

  private todos(q: string, ...p: unknown[]) {
    return this.banco.sql.query(q).all(...(p as never[])) as Linha[]
  }

  achado(id: Id): AchadoZeladoria | null {
    const l = this.um('SELECT * FROM zeladoria WHERE id = ?', id)
    return l ? paraAchado(l) : null
  }

  porChave(workspaceId: Id, chave: string): AchadoZeladoria | null {
    const l = this.um('SELECT * FROM zeladoria WHERE workspace_id = ? AND chave = ?', workspaceId, chave)
    return l ? paraAchado(l) : null
  }

  abre(d: NovoAchado): AchadoZeladoria {
    const agora = Date.now()
    this.banco.sql
      .query(
        `INSERT INTO zeladoria (id, workspace_id, tipo, chave, tarefa_id, agente_id, pasta, motivo, estado, criado_em, atualizado_em)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'aberto', ?, ?)
          ON CONFLICT (workspace_id, chave) DO UPDATE SET tipo = excluded.tipo, motivo = excluded.motivo,
            agente_id = excluded.agente_id, estado = 'aberto', decisao = NULL, ate = NULL, pergunta = NULL,
            atualizado_em = excluded.atualizado_em`,
      )
      .run(
        randomUUID(),
        d.workspaceId,
        d.tipo,
        d.chave,
        d.tarefaId,
        d.agenteId,
        d.pasta,
        d.motivo.slice(0, 500),
        agora,
        agora,
      )
    return this.porChave(d.workspaceId, d.chave) as AchadoZeladoria
  }

  muda(id: Id, d: MudancaAchado): AchadoZeladoria | null {
    const a = this.achado(id)
    if (!a) return null
    this.banco.sql
      .query(
        'UPDATE zeladoria SET estado = ?, decisao = ?, ate = ?, motivo = ?, pergunta = ?, atualizado_em = ? WHERE id = ?',
      )
      .run(
        d.estado ?? a.estado,
        d.decisao === undefined ? a.decisao : d.decisao,
        d.ate === undefined ? a.ate : d.ate,
        (d.motivo ?? a.motivo).slice(0, 500),
        d.pergunta === undefined ? a.pergunta : d.pergunta,
        Date.now(),
        id,
      )
    return this.achado(id)
  }

  abertos(workspaceId: Id): AchadoZeladoria[] {
    return this.todos(
      "SELECT * FROM zeladoria WHERE workspace_id = ? AND estado <> 'resolvido' ORDER BY criado_em",
      workspaceId,
    ).map(paraAchado)
  }

  execucoesDaTarefa(tarefaId: Id, limite = 20): Execucao[] {
    return this.todos(
      'SELECT id FROM execucoes WHERE tarefa_id = ? ORDER BY criado_em DESC LIMIT ?',
      tarefaId,
      limite,
    )
      .map((l) => this.banco.execucao(String(l.id)))
      .filter((e): e is Execucao => e !== null)
  }

  execucaoPorPrefixo(agenteId: Id, prefixo: string): Execucao | null {
    if (!/^[A-Za-z0-9_-]{6,}$/.test(prefixo)) return null
    const l = this.um(
      'SELECT id FROM execucoes WHERE agente_id = ? AND substr(id, 1, ?) = ? ORDER BY criado_em DESC LIMIT 1',
      agenteId,
      prefixo.length,
      prefixo,
    )
    return l ? this.banco.execucao(String(l.id)) : null
  }
}
