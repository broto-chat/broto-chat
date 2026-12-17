import type { Aviso } from '@broto/tipos'
import { useEffect, useEffectEvent } from 'react'
import { ouveAvisos } from '../cliente/store'

export function useAvisos(f: (a: Aviso) => void, ligado = true) {
  const trata = useEffectEvent(f)
  useEffect(() => {
    if (!ligado) return
    return ouveAvisos((a) => trata(a))
  }, [ligado])
}
