import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react'

export function assinaMidia(q: string, avisa: () => void) {
  if (typeof matchMedia !== 'function') return () => {}
  const m = matchMedia(q)
  m.addEventListener('change', avisa)
  return () => m.removeEventListener('change', avisa)
}

export const casaMidia = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches

export function useMidia(q: string) {
  const assina = useCallback((avisa: () => void) => assinaMidia(q, avisa), [q])
  return useSyncExternalStore(
    assina,
    () => casaMidia(q),
    () => false,
  )
}

export function useVisivel(
  ref: RefObject<Element | null>,
  inicial = true,
  aoMudar?: (visivel: boolean) => void,
) {
  const [visivel, setVisivel] = useState(inicial)
  const avisa = useEffectEvent((v: boolean) => {
    setVisivel(v)
    aoMudar?.(v)
  })
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((es) => {
      for (const e of es) avisa(e.isIntersecting)
    })
    o.observe(el)
    return () => o.disconnect()
  }, [ref])
  return visivel
}

export function useAoRedimensionar(
  ref: RefObject<Element | null>,
  f: () => void,
  chaves: readonly unknown[],
) {
  const mede = useEffectEvent(f)
  useLayoutEffect(() => {
    mede()
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(() => mede())
    o.observe(el)
    return () => o.disconnect()
  }, [ref, ...chaves])
}

export function ajustaAltura(el: HTMLElement | null, maximo?: number) {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${maximo === undefined ? el.scrollHeight : Math.min(el.scrollHeight, maximo)}px`
}

export function useAlturaDoTexto(ref: RefObject<HTMLElement | null>, valor: unknown, maximo?: number) {
  useLayoutEffect(() => {
    void valor
    ajustaAltura(ref.current, maximo)
  }, [ref, valor, maximo])
}

type Alvo<T> = () => T | null | undefined

export function useFoco(alvo: Alvo<HTMLElement>, chaves: readonly unknown[]) {
  const acha = useEffectEvent(alvo)
  useEffect(() => {
    acha()?.focus()
  }, [...chaves])
}

export function useRolaAte(alvo: Alvo<Element>, chaves: readonly unknown[], opcoes?: ScrollIntoViewOptions) {
  const acha = useEffectEvent(alvo)
  const como = useEffectEvent(() => opcoes)
  useEffect(() => {
    acha()?.scrollIntoView(como())
  }, [...chaves])
}
