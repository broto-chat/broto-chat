import { useSincroniza } from './interno'

export function poeEstilo(id: string, css: string | null) {
  if (!css || typeof document === 'undefined') return () => {}
  const el = document.createElement('style')
  el.id = id
  el.textContent = css
  document.head.appendChild(el)
  return () => el.remove()
}

export function useEstiloNaPagina(id: string, css: string | null) {
  useSincroniza(() => poeEstilo(id, css), [id, css])
}
