const PRIMEIRA_MIN = 40
const PRIMEIRA_MAX = 120
const TETO = 400

function sentencas(texto: string): string[] {
  const s = new Intl.Segmenter('pt', { granularity: 'sentence' })
  return [...s.segment(texto)].map((x) => x.segment.trim()).filter(Boolean)
}

function cortaLonga(frase: string, max: number): string[] {
  if (frase.length <= max) return [frase]
  const partes: string[] = []
  let resto = frase
  while (resto.length > max) {
    const janela = resto.slice(0, max)
    const corte = Math.max(janela.lastIndexOf(', '), janela.lastIndexOf('; '), janela.lastIndexOf(' '))
    const ate = corte > max / 3 ? corte + 1 : max
    partes.push(resto.slice(0, ate).trim())
    resto = resto.slice(ate).trim()
  }
  if (resto) partes.push(resto)
  return partes
}

export function frasesParaFalar(texto: string): string[] {
  const pedacos: string[] = []
  let atual = ''
  let limite = PRIMEIRA_MAX
  const fecha = () => {
    if (!atual) return
    pedacos.push(atual)
    limite = Math.min(TETO, Math.max(limite, atual.length * 3))
    atual = ''
  }
  for (const frase of sentencas(texto).flatMap((f) => cortaLonga(f, TETO))) {
    const junto = atual ? `${atual} ${frase}` : frase
    if (atual && junto.length > limite) {
      fecha()
      atual = frase
    } else atual = junto
    if (pedacos.length === 0 && atual.length >= PRIMEIRA_MIN) fecha()
  }
  fecha()
  return pedacos
}
