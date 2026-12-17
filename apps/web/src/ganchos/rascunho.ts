import { useAoDesmontar, useSincroniza } from './interno'

export function useTrocaDeRascunho(chave: string, troca: () => void) {
  useSincroniza(troca, [chave])
}

export function useGuardaRascunhoAoSair(guarda: () => void) {
  useAoDesmontar(guarda)
}
