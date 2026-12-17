import { useSyncExternalStore } from 'react'

let abertos = 0
const ouvintes = new Set<() => void>()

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
