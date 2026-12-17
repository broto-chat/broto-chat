import { useSincroniza } from './interno'

export function useCancelaEntradaAoSair(ws: string, cancela: (ws: string) => void) {
  useSincroniza(() => () => cancela(ws), [ws])
}
