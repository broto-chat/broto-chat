import { useEffect, useEffectEvent, useLayoutEffect } from 'react'
import { limpezaDe } from './ciclo'

export function useSincroniza(f: () => unknown, chaves: readonly unknown[]) {
  const roda = useEffectEvent(f)
  useEffect(() => limpezaDe(roda()), [...chaves])
}

export function useSincronizaAntesDePintar(f: () => unknown, chaves: readonly unknown[]) {
  const roda = useEffectEvent(f)
  useLayoutEffect(() => limpezaDe(roda()), [...chaves])
}
