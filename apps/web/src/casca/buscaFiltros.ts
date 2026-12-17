export function filtrosDaBusca(q: string): { texto: string; de?: string; em?: string } {
  let de: string | undefined
  let em: string | undefined
  const texto = q
    .replace(/(^|\s)(de|em):(#?[\p{L}\p{N}._-]+)/giu, (_, ini: string, k: string, v: string) => {
      if (k.toLowerCase() === 'de') de = v.toLowerCase()
      else em = v.replace(/^#/, '').toLowerCase()
      return ini
    })
    .replace(/\s+/g, ' ')
    .trim()
  return { texto, ...(de ? { de } : {}), ...(em ? { em } : {}) }
}

export function porNome<T extends { nome: string }>(lista: T[], parte: string): T | undefined {
  const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const p = sem(parte)
  return lista.find((x) => sem(x.nome) === p) ?? lista.find((x) => sem(x.nome).startsWith(p))
}

const INICIO = String.fromCharCode(2)
const FIM = String.fromCharCode(3)

export function pedacosDoTrecho(trecho: string): { texto: string; achado: boolean }[] {
  const r: { texto: string; achado: boolean }[] = []
  for (const [i, parte] of trecho.split(new RegExp(`[${INICIO}${FIM}]`)).entries())
    if (parte) r.push({ texto: parte, achado: i % 2 === 1 })
  return r
}
