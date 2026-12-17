export function tempoDeEspera(segundos: number) {
  const s = Math.max(1, Math.ceil(segundos))
  if (s < 60) return `${s} s`
  return `${Math.ceil(s / 60)} min`
}

export function relogio(segundos: number) {
  const s = Math.max(0, Math.ceil(segundos))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function esperaDoErro(x: unknown) {
  const e = (x ?? {}) as ErroLike
  return e.status === 429 && e.espera && e.espera > 0 ? e.espera : 0
}

interface ErroLike {
  status?: number
  message?: string
  espera?: number
  dados?: Record<string, unknown>
}

export function mensagemDeErro(x: unknown) {
  const e = (x ?? {}) as ErroLike
  if (e.status === 429)
    return e.espera
      ? `Muitas tentativas. Tente de novo em ${tempoDeEspera(e.espera)}.`
      : 'Muitas tentativas. Espere um pouco e tente de novo.'
  return e.message || 'Não deu certo. Tente de novo.'
}

export const pedeCodigo = (x: unknown) =>
  Boolean((x as ErroLike | null)?.status === 401 && (x as ErroLike).dados?.precisaCodigo)

const tokens = (n: number) => (n === 1 ? '1 token pessoal' : `${n} tokens pessoais`)

export function avisoTokens(n: number) {
  if (n <= 0) return ''
  return n === 1
    ? '1 token pessoal continua valendo depois da troca.'
    : `${n} tokens pessoais continuam valendo depois da troca.`
}

export const rotuloApagar = (n: number) =>
  n === 1 ? 'Apagar o token também' : `Apagar os ${n} tokens também`

export function senhaTrocada(r: { tokensApagados?: number; tokensMantidos?: number }) {
  const partes = ['Senha trocada.']
  if (r.tokensApagados)
    partes.push(r.tokensApagados === 1 ? '1 token pessoal apagado.' : `${tokens(r.tokensApagados)} apagados.`)
  if (r.tokensMantidos)
    partes.push(
      r.tokensMantidos === 1
        ? '1 token pessoal continua valendo.'
        : `${tokens(r.tokensMantidos)} continuam valendo.`,
    )
  return partes.join(' ')
}
