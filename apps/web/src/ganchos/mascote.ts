import { type RefObject, useRef } from 'react'
import { useAoMontar, useSincroniza } from './interno'
import { chaveDoValor } from './ponte'

export interface Vaga<P> {
  muda(p: Partial<P>): void
  sai(): void
}

export interface Orcamento<P> {
  entra(pedido: P, aoMudar: (vivo: boolean) => void): Vaga<P>
}

export function useVagaDoMascote<P>(orcamento: Orcamento<P>, pedido: P, aoMudar: (vivo: boolean) => void) {
  const vaga = useRef<Vaga<P> | null>(null)
  const inicial = useRef(pedido)
  useAoMontar(() => {
    const v = orcamento.entra(inicial.current, aoMudar)
    vaga.current = v
    return () => {
      v.sai()
      vaga.current = null
    }
  })
  useSincroniza(() => vaga.current?.muda(pedido), [chaveDoValor(pedido)])
}

export function useEntregaElemento<T>(
  ref: RefObject<T | null>,
  entrega: ((el: T | null) => void) | undefined,
) {
  useSincroniza(() => {
    entrega?.(ref.current)
    return () => entrega?.(null)
  }, [entrega])
}

export function useReacoesDoMascote<A>(
  reator: { registra(agenteId: string, alvo: A): () => void },
  agenteId: string | undefined,
  alvo: (agenteId: string) => A,
) {
  useSincroniza(() => (agenteId ? reator.registra(agenteId, alvo(agenteId)) : undefined), [agenteId])
}

export function useGestosDoMascote<A, V>(
  agendador: { registra(alvo: A): () => void },
  vivos: Set<V>,
  inscricao: (() => { vivo: V; alvo: A }) | null,
  chaves: readonly unknown[],
) {
  const ligado = inscricao !== null
  useSincroniza(() => {
    if (!inscricao) return
    const { vivo, alvo } = inscricao()
    vivos.add(vivo)
    const tira = agendador.registra(alvo)
    return () => {
      vivos.delete(vivo)
      tira()
    }
  }, [ligado, ...chaves])
}

export interface Ponteiro {
  entra: () => void
  mexe: (x: number, y: number) => void
  sai: () => void
}

export function usePonteiroNoElemento(
  ref: RefObject<HTMLElement | null>,
  cria: (el: HTMLElement) => Ponteiro | null,
  chaves: readonly unknown[],
) {
  useSincroniza(() => {
    const el = ref.current
    const p = el ? cria(el) : null
    if (!el || !p) return
    const move = (e: PointerEvent) => p.mexe(e.clientX, e.clientY)
    el.addEventListener('pointerenter', p.entra)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', p.sai)
    return () => {
      p.sai()
      el.removeEventListener('pointerenter', p.entra)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', p.sai)
    }
  }, [ref, ...chaves])
}

export const ESPERA_DO_ELEMENTO_MS = 120

export function useReacaoPedida(
  reacao: string | undefined,
  chegou: (reacao: string) => boolean,
  toca: (reacao: string) => void,
) {
  useSincroniza(() => {
    if (!reacao || !chegou(reacao)) return
    const t = setTimeout(() => toca(reacao), ESPERA_DO_ELEMENTO_MS)
    return () => clearTimeout(t)
  }, [reacao])
}
