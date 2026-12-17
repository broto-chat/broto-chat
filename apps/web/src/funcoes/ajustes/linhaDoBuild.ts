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

export function textoParaCopiar(p: PartesDoBuild): string {
  return [p.versao, p.commit && `build ${p.commit}`].filter(Boolean).join(' ')
}
