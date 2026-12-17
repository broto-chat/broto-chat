export function tokenDoHash(hash: string): string | null {
  const m = /^#?(?:.*&)?t=([^&]+)/.exec(hash)
  if (!m?.[1]) return null
  try {
    return decodeURIComponent(m[1])
  } catch {
    return null
  }
}

export function textoDaEspera(segundos: number): string {
  if (segundos < 60)
    return `Muitas tentativas. Espere ${segundos} ${segundos === 1 ? 'segundo' : 'segundos'} e tente de novo.`
  const min = Math.ceil(segundos / 60)
  return `Muitas tentativas. Espere ${min} ${min === 1 ? 'minuto' : 'minutos'} e tente de novo.`
}

export function erroDaSenhaNova(senha: string, repete: string): string {
  if (senha.length < 8) return 'A senha precisa de pelo menos 8 caracteres.'
  if (senha !== repete) return 'As duas senhas não são iguais.'
  return ''
}

export const SEM_EMAIL =
  'Este servidor não envia e-mails. Peça a quem cuida do servidor para criar uma senha nova para você.'
