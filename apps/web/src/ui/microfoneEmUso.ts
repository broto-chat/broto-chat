import { useSyncExternalStore } from 'react'

/**
 * Se esta página está com o microfone aberto (ditado, mensagem de voz): o app de computador usa
 * isso para não confundir o próprio broto com uma chamada de outro app.
 */
let abertos = 0
const ouvintes = new Set<() => void>()

/** Marca o microfone aberto; devolve como soltar (uma vez só). */
export function marcaMicrofone(): () => void {
  abertos++
  for (const f of ouvintes) f()
  let solto = false
  return () => {
    if (solto) return
    solto = true
    abertos--
    for (const f of ouvintes) f()
  }
}

export const microfoneAberto = () => abertos > 0

export function useMicrofoneAberto() {
  return useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => ouvintes.delete(f)
  }, microfoneAberto)
}
