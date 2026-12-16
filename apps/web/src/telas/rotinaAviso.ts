/** O servidor devolve só o motivo; a tela monta a frase. */
export function fraseDoAviso(motivo: string): string {
  const m = motivo.trim().replace(/\.$/, '')
  if (!m) return ''
  const cap = m.charAt(0).toUpperCase() + m.slice(1)
  return /^repositório privado/i.test(m) ? `${cap} para esta rotina rodar.` : `${cap}.`
}
