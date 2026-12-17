import type { Id } from './id'
import type { PaginaWiki } from './index'

export const LIMITE_SEMPRE = 16_000

export function regrasSempre(
  notas: PaginaWiki[],
  setorId?: Id | null,
  limite = LIMITE_SEMPRE,
): { entram: PaginaWiki[]; cortadas: PaginaWiki[] } {
  const vale = notas
    .filter((n) => n.sempre && n.estado === 'ativa')
    .filter((n) => setorId === undefined || !n.setorId || n.setorId === setorId)
    .sort((a, b) => Number(Boolean(a.setorId)) - Number(Boolean(b.setorId)) || a.criadoEm - b.criadoEm)
  const entram: PaginaWiki[] = []
  const cortadas: PaginaWiki[] = []
  let usado = 0
  for (const n of vale) {
    const custo = n.titulo.length + n.corpo.length
    if (!cortadas.length && usado + custo <= limite) {
      entram.push(n)
      usado += custo
    } else cortadas.push(n)
  }
  return { entram, cortadas }
}
