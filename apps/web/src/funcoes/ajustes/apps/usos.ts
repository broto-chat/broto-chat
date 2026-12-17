import type { ResumoDeUsos } from '@broto/tipos'

export function linhaDeUso(r: ResumoDeUsos | undefined, quando: (t: number) => string): string {
  if (!r?.ultimo) return 'Nenhum agente usou ainda'
  const partes = [`Usado ${quando(r.ultimo)}`]
  if (r.usos) partes.push(r.usos === 1 ? '1 chamada na semana' : `${r.usos} chamadas na semana`)
  if (r.falhas) partes.push(r.falhas === 1 ? '1 falhou' : `${r.falhas} falharam`)
  return partes.join(' · ')
}

export function falhandoMuito(r: ResumoDeUsos | undefined): boolean {
  return !!r && r.falhas >= 2 && r.falhas * 2 >= r.usos
}

export function duracao(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  if (ms < 10_000) return `${(ms / 1000).toFixed(1).replace('.', ',')} s`
  if (ms < 120_000) return `${Math.round(ms / 1000)} s`
  return `${Math.round(ms / 60_000)} min`
}
