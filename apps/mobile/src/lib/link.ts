/**
 * O QR de Ajustes leva o endereço do broto e um bilhete de uso único no fragmento:
 * https://broto.exemplo.com/parear#bilhete=pc_... . O app separa os dois para entrar.
 */
export interface Pareamento {
  base: string
  bilhete: string
}

export function leLinkDePareamento(texto: string): Pareamento | null {
  let u: URL
  try {
    u = new URL(texto.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && enderecoLocal(u.hostname))) return null
  if (!/\/parear\/?$/.test(u.pathname)) return null
  const bilhete = new URLSearchParams(u.hash.replace(/^#/, '')).get('bilhete') ?? ''
  if (!/^pc_[\w-]{20,}$/.test(bilhete)) return null
  const base = `${u.origin}${u.pathname.replace(/\/parear\/?$/, '')}`
  return { base, bilhete }
}

/** http só vale em casa: o próprio aparelho ou a rede local (para testar o servidor do Mac). */
function enderecoLocal(host: string) {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  )
}
