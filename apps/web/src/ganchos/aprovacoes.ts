import { useSincroniza } from './interno'

export function useLembraPendentes(aprovacoes: readonly { id: string }[], lembra: (id: string) => void) {
  useSincroniza(() => {
    for (const ap of aprovacoes) lembra(ap.id)
  }, [aprovacoes])
}
