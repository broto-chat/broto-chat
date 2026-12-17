/** Os servidores que este app já usou, para trocar entre eles sem passar pelas boas-vindas. */

const MAXIMO = 6

/** "broto.x.dev" vira "https://broto.x.dev"; endereço local ou IP fica em http. */
export function normaliza(e: string) {
  let t = e.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//.test(t))
    t = /^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/.test(t) ? `http://${t}` : `https://${t}`
  return t
}

/** O servidor usado agora vai para o começo; os mais antigos saem do fim. */
export function lembra(lista: readonly string[], endereco: string): string[] {
  return [endereco, ...lista.filter((x) => x !== endereco)].slice(0, MAXIMO)
}

/** A lista que o login mostra: o servidor de fora atual (quem já usava antes da lista) e os lembrados. */
export function servidoresConhecidos(c: {
  modo: string | null
  endereco: string
  servidores: readonly string[]
}): string[] {
  const atual = c.modo === 'servidor' && c.endereco ? [c.endereco] : []
  return [...new Set([...atual, ...c.servidores])].slice(0, MAXIMO)
}
