export function linkDaMensagem(origem: string, ws: string, conversa: string, mensagem: string) {
  const e = encodeURIComponent
  return `${origem}/w/${e(ws)}/c/${e(conversa)}?m=${e(mensagem)}`
}

export function mensagemDoLink(busca: string): string | null {
  const m = new URLSearchParams(busca).get('m')
  return m?.trim() ? m.trim() : null
}

export function semMensagem(caminho: string, busca: string) {
  const p = new URLSearchParams(busca)
  p.delete('m')
  const resto = p.toString()
  return resto ? `${caminho}?${resto}` : caminho
}
