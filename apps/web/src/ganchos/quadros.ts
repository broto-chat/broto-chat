import { useCallback, useRef } from 'react'
import { useAoDesmontar, useSincroniza } from './interno'

export function useQuadros(parado: boolean) {
  const id = useRef(0)
  const para = useCallback(() => {
    cancelAnimationFrame(id.current)
    id.current = 0
  }, [])
  const pede = useCallback((f: () => void) => {
    id.current = requestAnimationFrame(f)
  }, [])
  const andando = useCallback(() => id.current !== 0, [])
  useAoDesmontar(para)
  useSincroniza(() => {
    if (parado) para()
  }, [parado])
  return { pede, para, andando }
}
