import type { TrechoReuniao } from '@broto/tipos'

/** De onde veio uma linha do resumo: do que a pessoa anotou, ou o que a IA completou. */
export type Origem = 'pessoa' | 'ia'

export type BlocoDasNotas =
  | { tipo: 'titulo'; texto: string; linha: number }
  | {
      tipo: 'item' | 'paragrafo'
      /** a linha do resumo de onde veio: serve de chave estável na tela */
      linha: number
      texto: string
      /** recuo do tópico: 0, 1, 2… */
      nivel: number
      /** próximo passo: null quando não é tarefa */
      tarefa: boolean | null
      origem: Origem
      /** a fala da transcrição que mais sustenta a linha, para conferir */
      fonte: TrechoReuniao | null
      /** a IA disse de que momento veio ([12:30] no fim da linha); sem isso, a fonte é um palpite */
      citada: boolean
    }

const VAZIAS = new Set(
  'que para com uma por dos das nos nas pelo pela mas foi ser sao tem vai como mais isso esse essa este esta ate sobre entre quando onde ele ela eles elas voce nao sim ja so bem tambem ficou fica'.split(
    ' ',
  ),
)

/** As palavras que contam: sem acento, minúsculas, sem as curtas e as de ligação. */
export const palavrasQueContam = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((p) => p.length > 2 && !VAZIAS.has(p)),
  )

const comuns = (a: Set<string>, b: Set<string>) => {
  let n = 0
  for (const p of a) if (b.has(p)) n++
  return n
}

/**
 * O resumo da IA em blocos, cada linha marcada: veio das notas da pessoa (ela anotou quase tudo
 * aquilo) ou foi a IA que completou; e a fala que a sustenta, quando dá para achar.
 */
export function blocosDasNotas(resumo: string, notas: string, trechos: TrechoReuniao[]): BlocoDasNotas[] {
  const anotadas = notas
    .split('\n')
    .map((l) => palavrasQueContam(l))
    .filter((p) => p.size >= 1)
  const falas = trechos.map((t) => ({ t, p: palavrasQueContam(t.texto) }))
  const blocos: BlocoDasNotas[] = []
  for (const [n, linha] of resumo.replace(/\r/g, '').split('\n').entries()) {
    if (!linha.trim()) continue
    const titulo = linha.match(/^\s*#{1,6}\s+(.+)$/)
    if (titulo?.[1]) {
      blocos.push({ tipo: 'titulo', texto: titulo[1].trim(), linha: n })
      continue
    }
    const item = linha.match(/^(\s*)[-*•]\s+(?:\[( |x|X)\]\s+)?(.*)$/)
    let texto = (item ? (item[3] ?? '') : linha).trim()
    // "[12:30]" no fim: o momento que a IA citou; sai do texto e vira o link para a fala
    const marca = texto.match(/\s*\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*$/)
    let citado: number | null = null
    if (marca) {
      const [h, m, s] = marca[3] ? [marca[1], marca[2], marca[3]] : ['0', marca[1], marca[2]]
      citado = (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000
      texto = texto.slice(0, marca.index).trim()
    }
    if (!texto) continue
    const p = palavrasQueContam(texto)
    // da pessoa: uma nota dela cabe quase inteira nesta linha, e a linha não é só enfeite em volta
    const daPessoa = anotadas.some((n) => {
      const c = comuns(n, p)
      return c / n.size >= 0.6 && c / Math.max(1, p.size) >= 0.25
    })
    let fonte: TrechoReuniao | null = citado === null ? null : falaDoMomento(trechos, citado)
    let melhor = fonte ? 1 : 0
    for (const f of fonte ? [] : falas) {
      const c = comuns(p, f.p)
      const nota = c / Math.max(1, p.size)
      if (c >= 2 && nota >= 0.3 && nota > melhor) {
        melhor = nota
        fonte = f.t
      }
    }
    blocos.push({
      tipo: item ? 'item' : 'paragrafo',
      linha: n,
      texto,
      nivel: item ? Math.floor((item[1]?.replace(/\t/g, '  ').length ?? 0) / 2) : 0,
      tarefa: item?.[2] === undefined ? null : item[2].toLowerCase() === 'x',
      origem: daPessoa ? 'pessoa' : 'ia',
      fonte,
      citada: Boolean(fonte && citado !== null),
    })
  }
  return blocos
}

/** A fala do momento citado: a que contém o instante, ou a que começa mais perto dele (até 30 s). */
export function falaDoMomento(trechos: TrechoReuniao[], ms: number): TrechoReuniao | null {
  // a marca vem em segundos inteiros: 1 s de folga dos dois lados
  const dentro = trechos.find((t) => t.inicioMs - 1000 <= ms && ms <= t.fimMs + 1000)
  if (dentro) return dentro
  let melhor: TrechoReuniao | null = null
  for (const t of trechos)
    if (
      Math.abs(t.inicioMs - ms) <= 30_000 &&
      (!melhor || Math.abs(t.inicioMs - ms) < Math.abs(melhor.inicioMs - ms))
    )
      melhor = t
  return melhor
}
