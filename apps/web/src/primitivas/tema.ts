export type Tema = 'sistema' | 'escuro' | 'claro'

export function aplicaTema(t: Tema) {
  if (t === 'sistema') document.documentElement.removeAttribute('data-tema')
  else document.documentElement.setAttribute('data-tema', t)
}

export const temaSalvo = (): Tema => {
  try {
    return (localStorage.getItem('broto-tema') as Tema | null) ?? 'escuro'
  } catch {
    return 'escuro'
  }
}

export function salvaTema(t: Tema) {
  aplicaTema(t)
  try {
    localStorage.setItem('broto-tema', t)
  } catch {}
}
