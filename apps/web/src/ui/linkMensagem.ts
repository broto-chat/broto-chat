/** Endereço que abre a conversa já na mensagem: /w/<ws>/c/<conversa>?m=<mensagem>. */
export function linkDaMensagem(origem: string, ws: string, conversa: string, mensagem: string) {
  const e = encodeURIComponent
  return `${origem}/w/${e(ws)}/c/${e(conversa)}?m=${e(mensagem)}`
}

/** A mensagem que o endereço pede para mostrar, se pede. */
export function mensagemDoLink(busca: string): string | null {
  const m = new URLSearchParams(busca).get('m')
  return m?.trim() ? m.trim() : null
}

/** O mesmo endereço sem o ?m, para o link não voltar a rolar a conversa a cada recarga. */
export function semMensagem(caminho: string, busca: string) {
  const p = new URLSearchParams(busca)
  p.delete('m')
  const resto = p.toString()
  return resto ? `${caminho}?${resto}` : caminho
}
