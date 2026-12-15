/** Lógica pura de parear o celular por QR (#481), sem rota nem store. */

/** O bilhete vem no hash (`#bilhete=pc_…`), para nunca ir a log de servidor, proxy ou Referer. */
export function bilheteDoHash(hash: string): string | null {
  const m = /^#?(?:.*&)?bilhete=([^&]+)/.exec(hash)
  if (!m?.[1]) return null
  try {
    const b = decodeURIComponent(m[1])
    return /^pc_[A-Za-z0-9_-]{20,200}$/.test(b) ? b : null
  } catch {
    return null
  }
}

/** "1:45" para a contagem do QR na tela. */
export function contagem(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** O que a tela do link do QR mostra (#1049): confirmar antes de abrir a sessão. */
export function perguntaDoPareamento(nome: string, dispositivo: string): { titulo: string; detalhe: string } {
  return {
    titulo: `Entrar como ${nome}?`,
    detalhe: `Este aparelho (${dispositivo}) vai abrir a sessão de ${nome} por 30 dias. Só continue se o QR veio de você.`,
  }
}
