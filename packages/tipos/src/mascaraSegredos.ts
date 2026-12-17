/**
 * Esconde valores do cofre num texto (saída de comando, página, processo) antes de ele chegar ao
 * modelo ou à tela. Além do valor cru, troca as formas comuns em que um programa o devolve:
 * escape de JSON, percent-encoding, hex e base64 (inteiro ou dentro de um base64 maior, como o
 * cabeçalho Basic). Função pura, sem Bun nem Node.
 */

const TROCA = '••••'
/** Menor valor que vale esconder por padrão: abaixo disso, trocaria letras soltas do texto. */
const MINIMO = 4
/** Menor trecho de base64 alinhado que vale esconder, para não acertar texto por acaso. */
const MINIMO_TRECHO = 12

const binario = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return s
}
const base64 = (bytes: Uint8Array) => btoa(binario(bytes))
const deUrl = (b: string) => b.replace(/\+/g, '-').replace(/\//g, '_')
const semPreenchimento = (b: string) => b.replace(/=+$/, '')

/** As formas em que o valor costuma aparecer numa saída. */
export function formasDoValor(valor: string): string[] {
  const formas = new Set<string>([valor])
  formas.add(JSON.stringify(valor).slice(1, -1))
  formas.add(encodeURIComponent(valor))
  const bytes = new TextEncoder().encode(valor)
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  formas.add(hex)
  formas.add(hex.toUpperCase())
  const inteiro = base64(bytes)
  for (const b of [inteiro, semPreenchimento(inteiro)]) {
    formas.add(b)
    formas.add(deUrl(b))
  }
  // dentro de um base64 maior, o valor começa em qualquer um dos três alinhamentos; o miolo de
  // cada um (grupos de 3 bytes só do valor) aparece igual no texto codificado
  for (let desvio = 0; desvio < 3; desvio++) {
    const fim = desvio + Math.floor((bytes.length - desvio) / 3) * 3
    if (fim <= desvio) continue
    const trecho = base64(bytes.subarray(desvio, fim))
    if (trecho.length < MINIMO_TRECHO) continue
    formas.add(trecho)
    formas.add(deUrl(trecho))
  }
  return [...formas]
}

/** Função que troca por •••• cada valor (e suas formas codificadas) num texto. */
export function mascaraValores(valores: readonly string[], minimo = MINIMO): (texto: string) => string {
  const formas = [...new Set(valores.filter((v) => v.length >= minimo).flatMap((v) => formasDoValor(v)))]
    .filter((f) => f.length >= minimo)
    // o maior primeiro: um valor que começa outro não deixa sobrar o resto do maior
    .sort((a, b) => b.length - a.length)
  if (!formas.length) return (t) => t
  return (texto) => {
    let r = texto
    for (const f of formas) if (r.includes(f)) r = r.split(f).join(TROCA)
    return r
  }
}
