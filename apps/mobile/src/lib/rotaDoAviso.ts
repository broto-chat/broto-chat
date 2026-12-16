/** Para onde o toque no aviso leva no app, a partir do caminho da web que o servidor manda. */
export function rotaDoAviso(caminho: unknown): string {
  if (typeof caminho !== 'string') return '/'
  const conversa = caminho.match(/^\/w\/[\w-]+\/c\/([\w-]+)/)
  if (conversa) return `/conversa/${conversa[1]}`
  if (/^\/w\/[\w-]+\/caixa\b/.test(caminho)) return '/caixa'
  return '/'
}
