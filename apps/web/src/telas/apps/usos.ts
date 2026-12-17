import type { ResumoDeUsos } from '@broto/tipos'

/** "Usado há 2 horas · 34 chamadas na semana · 2 falharam", ou que ainda não foi usado. */
export function linhaDeUso(r: ResumoDeUsos | undefined, quando: (t: number) => string): string {
  if (!r?.ultimo) return 'Nenhum agente usou ainda'
  const partes = [`Usado ${quando(r.ultimo)}`]
  if (r.usos) partes.push(r.usos === 1 ? '1 chamada na semana' : `${r.usos} chamadas na semana`)
  if (r.falhas) partes.push(r.falhas === 1 ? '1 falhou' : `${r.falhas} falharam`)
  return partes.join(' · ')
}

/** Metade ou mais das chamadas da semana falhou (e não foi uma só): vale olhar. */
export function falhandoMuito(r: ResumoDeUsos | undefined): boolean {
  return !!r && r.falhas >= 2 && r.falhas * 2 >= r.usos
}

/** "0,8 s", "12 s", "2 min". */
export function duracao(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  if (ms < 10_000) return `${(ms / 1000).toFixed(1).replace('.', ',')} s`
  if (ms < 120_000) return `${Math.round(ms / 1000)} s`
  return `${Math.round(ms / 60_000)} min`
}
