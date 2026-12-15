/** O primeiro endereço web de uma mensagem, fora de código, para mostrar a prévia (ADR 0063). */
export function primeiroLink(texto: string, origemPropria = ''): string | null {
  const limpo = texto.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' ')
  for (const m of limpo.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) {
    const url = m[0].replace(/[.,;:!?]+$/, '')
    try {
      const u = new URL(url)
      if (!u.hostname.includes('.') && u.hostname !== 'localhost') continue
      // link para o próprio broto (uma mensagem, uma conversa) não ganha cartão
      if (origemPropria && u.origin === origemPropria) continue
      return u.toString()
    } catch {}
  }
  return null
}
