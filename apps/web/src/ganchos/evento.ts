import { type RefObject, useEffect, useEffectEvent } from 'react'

export type AlvoDoEvento = 'janela' | 'documento' | RefObject<EventTarget | null>

export interface OpcoesDoEvento {
  captura?: boolean
  ligado?: boolean
}

export function alvoDe(alvo: AlvoDoEvento): EventTarget | null {
  if (alvo === 'janela') return typeof window === 'undefined' ? null : window
  if (alvo === 'documento') return typeof document === 'undefined' ? null : document
  return alvo.current
}

export function assina(alvo: EventTarget | null, tipo: string, f: (e: Event) => void, captura = false) {
  if (!alvo) return () => {}
  alvo.addEventListener(tipo, f, captura)
  return () => alvo.removeEventListener(tipo, f, captura)
}

export function useEvento<K extends keyof WindowEventMap>(
  alvo: 'janela',
  tipo: K,
  f: (e: WindowEventMap[K]) => void,
  opcoes?: OpcoesDoEvento,
): void
export function useEvento<K extends keyof DocumentEventMap>(
  alvo: 'documento',
  tipo: K,
  f: (e: DocumentEventMap[K]) => void,
  opcoes?: OpcoesDoEvento,
): void
export function useEvento<K extends keyof HTMLElementEventMap>(
  alvo: RefObject<HTMLElement | null>,
  tipo: K,
  f: (e: HTMLElementEventMap[K]) => void,
  opcoes?: OpcoesDoEvento,
): void
export function useEvento(
  alvo: AlvoDoEvento,
  tipo: string,
  f: (e: Event) => void,
  opcoes?: OpcoesDoEvento,
): void
export function useEvento(
  alvo: AlvoDoEvento,
  tipo: string,
  f: (e: Event) => void,
  { captura = false, ligado = true }: OpcoesDoEvento = {},
) {
  const trata = useEffectEvent((e: Event) => f(e))
  useEffect(() => {
    if (!ligado) return
    return assina(alvoDe(alvo), tipo, (e) => trata(e), captura)
  }, [alvo, tipo, captura, ligado])
}
