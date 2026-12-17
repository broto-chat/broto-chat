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

const ehLista = (x: Element | Iterable<Element>): x is Iterable<Element> => Symbol.iterator in x

export const listaDe = (x: Element | Iterable<Element> | null | undefined): Element[] =>
  !x ? [] : ehLista(x) ? [...x] : [x]

export function useRolaAte(
  alvo: Alvo<Element | Iterable<Element>>,
  chaves: readonly unknown[],
  opcoes?: ScrollIntoViewOptions,
  noProximoQuadro = false,
) {
  const acha = useEffectEvent(alvo)
  const como = useEffectEvent(() => opcoes)
  useEffect(() => {
    const rola = () => {
      for (const el of listaDe(acha())) el.scrollIntoView(como())
    }
    if (!noProximoQuadro) return rola()
    const q = requestAnimationFrame(rola)
    return () => cancelAnimationFrame(q)
  }, [noProximoQuadro, ...chaves])
}

export function useAtributo(
  alvo: Alvo<Element>,
  nome: string,
  valor: string | null,
  chaves: readonly unknown[],
) {
  const acha = useEffectEvent(alvo)
  useEffect(() => {
    const el = acha()
    if (!el) return
    if (valor === null) el.removeAttribute(nome)
    else el.setAttribute(nome, valor)
  }, [nome, valor, ...chaves])
}

export const pertoDoFim = (
  el: { scrollHeight: number; scrollTop: number; clientHeight: number },
  folga: number,
) => el.scrollHeight - el.scrollTop - el.clientHeight < folga

export function useSegueOFim(ref: RefObject<HTMLElement | null>, total: number, folga = 160) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !total) return
    if (pertoDoFim(el, folga)) el.scrollTop = el.scrollHeight
  }, [ref, total, folga])
}
