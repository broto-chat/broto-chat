import type { RefObject } from 'react'
import { useAoMontar } from './interno'

export const PRIMEIRO_CAMPO = 'input, textarea, [role="combobox"], button:not(.botao-icone)'

export function useFocoDaJanela(caixa: RefObject<HTMLElement | null>) {
  useAoMontar(() => {
    const antes = document.activeElement as HTMLElement | null
    caixa.current?.querySelector<HTMLElement>(PRIMEIRO_CAMPO)?.focus()
    return () => antes?.focus?.()
  })
}
