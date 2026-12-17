import { useEffect, useEffectEvent } from 'react'

export const limpezaDe = (r: unknown) => (typeof r === 'function' ? () => void r() : undefined)

export function useAoMontar(f: () => unknown) {
  const roda = useEffectEvent(f)
  useEffect(() => limpezaDe(roda()), [])
}

export function useAoDesmontar(f: () => void) {
  const roda = useEffectEvent(f)
  useEffect(() => () => roda(), [])
}
