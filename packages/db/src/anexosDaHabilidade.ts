import type { AnexoDaHabilidade, Id } from '@broto/tipos'
import type { Banco } from './index'

export const MIGRACAO_ANEXOS = `
  CREATE TABLE habilidade_anexos (
    habilidade_id TEXT NOT NULL REFERENCES habilidades(id) ON DELETE CASCADE,
    caminho TEXT NOT NULL,
    conteudo TEXT NOT NULL,
    PRIMARY KEY (habilidade_id, caminho)
  );
`

export class TabelaAnexos {
  constructor(private readonly banco: Banco) {}

  lista(habilidadeId: Id): AnexoDaHabilidade[] {
    return (
      this.banco.sql
        .query('SELECT caminho, conteudo FROM habilidade_anexos WHERE habilidade_id = ? ORDER BY caminho')
        .all(habilidadeId) as { caminho: string; conteudo: string }[]
    ).map((l) => ({ caminho: String(l.caminho), conteudo: String(l.conteudo) }))
  }

  quantos(habilidadeIds: Id[]): Map<Id, number> {
    const contagem = new Map<Id, number>()
    if (!habilidadeIds.length) return contagem
    const linhas = this.banco.sql
      .query(
        `SELECT habilidade_id, COUNT(*) AS n FROM habilidade_anexos WHERE habilidade_id IN (${habilidadeIds.map(() => '?').join(', ')}) GROUP BY habilidade_id`,
      )
      .all(...habilidadeIds) as { habilidade_id: string; n: number }[]
    for (const l of linhas) contagem.set(String(l.habilidade_id), Number(l.n))
    return contagem
  }

  troca(habilidadeId: Id, anexos: AnexoDaHabilidade[]) {
    this.banco.sql.transaction(() => {
      this.banco.sql.query('DELETE FROM habilidade_anexos WHERE habilidade_id = ?').run(habilidadeId)
      const insere = this.banco.sql.query(
        'INSERT INTO habilidade_anexos (habilidade_id, caminho, conteudo) VALUES (?, ?, ?)',
      )
      for (const a of anexos) insere.run(habilidadeId, a.caminho, a.conteudo)
    })()
  }
}
