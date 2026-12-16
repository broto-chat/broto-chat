/** Instalação guiada do servidor (#483): monta o comando do instalador da VPS (docs/vps.md). */
const INSTALADOR = 'curl -fsSL https://raw.githubusercontent.com/broto-chat/broto-chat/main/instalar.sh | sh'

export type ModoInstalacao = 'dominio' | 'tailscale'

/** Domínio como "broto.suaempresa.com": só letras, números e hífen, com pelo menos um ponto. */
export function dominioValido(d: string) {
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d.trim().toLowerCase())
}

/** Aceita "https://Broto.Exemplo.com/" e devolve "broto.exemplo.com". */
export function limpaDominio(d: string) {
  return d
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
}

/** O comando pronto, ou null enquanto o domínio não está certo. */
export function comandoDeInstalacao(modo: ModoInstalacao, dominio: string) {
  if (modo === 'tailscale') return `${INSTALADOR} -s -- --tailscale`
  const d = limpaDominio(dominio)
  return dominioValido(d) ? `${INSTALADOR} -s -- --dominio ${d}` : null
}
