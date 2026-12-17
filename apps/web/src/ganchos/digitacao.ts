import { useMemo, useRef } from 'react'
import { useSincroniza } from './interno'
import { useDepois } from './tempo'

export const ESCREVENDO_MS = 1500

export function useAvisoDeDigitacao(texto: string, avisa: ((escrevendo: boolean) => void) | undefined) {
  const escrevendo = Boolean(texto.trim())
  useSincroniza(() => avisa?.(escrevendo), [texto])
  useDepois(() => avisa?.(false), escrevendo ? ESCREVENDO_MS : null, [texto])
}

export function useDigitacao<T extends { para: () => void }>(cria: () => T, chaves: readonly unknown[]) {
  const criaAgora = useRef(cria)
  criaAgora.current = cria
  const digitacao = useMemo(() => criaAgora.current(), [...chaves])
  useSincroniza(() => digitacao.para, [digitacao])
  return digitacao
}
