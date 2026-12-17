import { useCallback, useRef } from 'react'
import { useAoDesmontar, useSincroniza } from './interno'

export function useEspera(parado: boolean) {
  const id = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const para = useCallback(() => {
    clearTimeout(id.current)
    id.current = undefined
  }, [])
  const agenda = useCallback(
    (f: () => void, ms: number) => {
      para()
      id.current = setTimeout(() => {
        id.current = undefined
        f()
      }, ms)
    },
    [para],
  )
  const andando = useCallback(() => id.current !== undefined, [])
  useAoDesmontar(para)
  useSincroniza(() => {
    if (parado) para()
  }, [parado])
  return { agenda, para, andando }
}
