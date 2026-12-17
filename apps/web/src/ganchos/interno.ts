import { useEffect, useEffectEvent, useLayoutEffect } from 'react'

export const limpezaDe = (r: unknown) => (typeof r === 'function' ? () => void r() : undefined)

export function useAoMontar(f: () => unknown) {
  const roda = useEffectEvent(f)
  useEffect(() => limpezaDe(roda()), [])
}

export function useAoDesmontar(f: () => void) {
  const roda = useEffectEvent(f)
  useEffect(() => () => roda(), [])
}

export function useSincroniza(f: () => unknown, chaves: readonly unknown[]) {
  const roda = useEffectEvent(f)
  useEffect(() => limpezaDe(roda()), [...chaves])
}

export function useSincronizaAntesDePintar(f: () => unknown, chaves: readonly unknown[]) {
  const roda = useEffectEvent(f)
  useLayoutEffect(() => limpezaDe(roda()), [...chaves])
}
