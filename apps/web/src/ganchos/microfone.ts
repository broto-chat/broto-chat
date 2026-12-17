import { useAoDesmontar } from './interno'

export function useSoltaMicrofoneAoSair(solta: () => void) {
  useAoDesmontar(solta)
}
