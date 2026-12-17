/**
 * O texto que o motor de voz devolve, limpo antes de entrar na transcrição de uma reunião.
 *
 * - Frases que o Whisper inventa no silêncio ou na música ("Legendas pela comunidade Amara.org",
 *   "Obrigado por assistir") e laços em que repete a mesma coisa saem.
 * - O eco (sem fone, o microfone pega a voz dos outros saindo do alto-falante) sai palavra por
 *   palavra: só sequências de 2 ou mais palavras que aparecem, na mesma ordem, no som da chamada
 *   da mesma hora. Um "beleza" seu no meio do eco fica.
 */

/** Frases que o motor inventa quando não há fala: o trecho inteiro sendo só isso, sai. */
const INVENTADAS = [
  'legendas pela comunidade amara org',
  'legendas pela comunidade amara',
  'legenda adriana zanotto',
  'obrigado por assistir',
  'obrigada por assistir',
  'obrigado por assistirem',
  'inscreva se no canal',
  'se inscreva no canal',
  'ate a proxima',
  'transcricao e legendas',
  'thank you for watching',
  'thanks for watching',
  'please subscribe',
  'subtitles by the amara org community',
  'gracias por ver',
  'subtitulos realizados por la comunidad de amara org',
  'you',
  'thank you',
  'obrigado',
  'tchau',
]

const normaliza = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Tira o que o motor inventou: frase-fantasma sozinha, música e repetição em laço. */
export function limpaTranscricao(texto: string): string {
  let t = texto.replace(/[♪♫]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return ''
  if (INVENTADAS.includes(normaliza(t))) return ''
  // a mesma frase curta repetida em laço ("e aí e aí e aí e aí..."): fica uma vez
  t = t.replace(/(\b[^.!?]{1,40}?[.!?,]?\s)(?:\1){3,}/giu, '$1').trim()
  // frase-fantasma no fim de uma fala de verdade
  for (const f of INVENTADAS.slice(0, 15)) {
    const n = normaliza(t)
    if (n.endsWith(` ${f}`) && n.length > f.length + 10) {
      const palavrasDaFrase = f.split(' ').length
      t = t
        .split(/\s+/)
        .slice(0, -palavrasDaFrase)
        .join(' ')
        .replace(/[,;:]$/, '')
        .trim()
      break
    }
  }
  return t
}

/** O contexto para o motor de voz: o fim do que esse lado disse antes deste trecho. */
export function contextoDoLado(
  trechos: { quem: string; inicioMs: number; texto: string }[],
  quem: string,
  antesDe: number,
  limite = 220,
): string {
  const anteriores = trechos
    .filter((t) => t.quem === quem && t.inicioMs < antesDe)
    .sort((a, b) => a.inicioMs - b.inicioMs)
    .map((t) => t.texto)
    .join(' ')
  if (anteriores.length <= limite) return anteriores
  const corte = anteriores.slice(-limite)
  // começa numa palavra inteira
  return corte.slice(corte.indexOf(' ') + 1)
}

/**
 * O texto do microfone sem o eco do som da chamada: tira as sequências de 2 ou mais palavras que
 * aparecem na mesma ordem nele (o maior pedaço em comum, palavra a palavra). null quando quase
 * nada sobra: o trecho era só eco.
 */
export function tiraEco(microfone: string, sistema: string): string | null {
  // "quinta-feira" e "quinta feira" são as mesmas duas palavras
  const original = microfone.split(/[\s\-\u2013\u2014]+/).filter(Boolean)
  const a = original.map(normaliza)
  const b = sistema
    .split(/[\s\-\u2013\u2014]+/)
    .map(normaliza)
    .filter(Boolean)
  if (!a.length || !b.length) return microfone.trim() || null
  // maior subsequência comum, palavra a palavra
  const n = a.length
  const m = b.length
  const tab: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      tab[i]![j] =
        a[i] && a[i] === b[j]
          ? (tab[i + 1]![j + 1] ?? 0) + 1
          : Math.max(tab[i + 1]![j] ?? 0, tab[i]![j + 1] ?? 0)
  const casada = new Array<boolean>(n).fill(false)
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] && a[i] === b[j]) {
      casada[i] = true
      i++
      j++
    } else if ((tab[i + 1]![j] ?? 0) >= (tab[i]![j + 1] ?? 0)) i++
    else j++
  }
  // só sai o que vem em sequência (2 ou mais seguidas); palavra comum solta fica
  const sai = new Array<boolean>(n).fill(false)
  for (let i = 0; i < n; ) {
    if (!casada[i]) {
      i++
      continue
    }
    let f = i
    while (f + 1 < n && casada[f + 1]) f++
    if (f > i) for (let k = i; k <= f; k++) sai[k] = true
    i = f + 1
  }
  const resto = original.filter((_, i) => !sai[i])
  const comConteudo = resto.filter((p) => normaliza(p).length > 0)
  if (!comConteudo.length) return null
  // sobrou uma migalha de um trecho que era quase todo eco
  if (comConteudo.length < 2 && original.length >= 4) return null
  return (
    resto
      .join(' ')
      .replace(/^[,.;:!?\s]+/, '')
      .trim() || null
  )
}

/**
 * A transcrição refeita só substitui a antiga se não perder demais: menos da metade do texto e
 * 200 caracteres a menos é sinal de que o motor errou feio desta vez.
 */
export function valeTrocar(antiga: { texto: string }[], nova: { texto: string }[]): boolean {
  const a = antiga.reduce((n, t) => n + t.texto.length, 0)
  const b = nova.reduce((n, t) => n + t.texto.length, 0)
  return !(b < a * 0.5 && a - b >= 200)
}
