/** A linha "0.3.0 · build a1b2c3d · 13/12 10:40" de Este computador (#862). */

const dois = (n: number) => String(n).padStart(2, '0')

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
    t && !Number.isNaN(t.getTime())
      ? `${dois(t.getDate())}/${dois(t.getMonth() + 1)} ${dois(t.getHours())}:${dois(t.getMinutes())}`
      : undefined
  if (!e.versao && !commit && !data) return null
  return { versao: e.versao ?? '', commit, data }
}

/** O que o botão Copiar leva: "0.3.0 build a1b2c3d". */
export function textoParaCopiar(p: PartesDoBuild): string {
  return [p.versao, p.commit && `build ${p.commit}`].filter(Boolean).join(' ')
}
