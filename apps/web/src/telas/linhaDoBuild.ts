/** A linha discreta "Versão 0.2 · build a1b2c3d · 12 dez 2026" de Este computador (#862). */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export interface PartesDoBuild {
  versao: string
  commit?: string
  data?: string
}

export function partesDoBuild(e: {
  versao?: string
  build?: { commit?: string; data?: string }
}): PartesDoBuild | null {
  const commit = /^[0-9a-f]{4,40}$/i.test(e.build?.commit ?? '') ? e.build?.commit?.slice(0, 7) : undefined
  const t = e.build?.data ? new Date(e.build.data) : null
  const data =
    t && !Number.isNaN(t.getTime()) ? `${t.getDate()} ${MESES[t.getMonth()]} ${t.getFullYear()}` : undefined
  if (!e.versao && !commit && !data) return null
  return { versao: e.versao ?? '', commit, data }
}
