import { useSincroniza, useSincronizaAntesDePintar } from './interno'

export function useAoAbrirConversa(ws: string, id: string, abre: () => () => void) {
  useSincroniza(abre, [ws, id])
}

export function useRolagemDaConversa(rola: () => void, chaves: readonly unknown[]) {
  useSincronizaAntesDePintar(rola, chaves)
}
