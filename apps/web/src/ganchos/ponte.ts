import { useEffect, useLayoutEffect, useRef } from 'react'
import { useSincroniza } from './interno'

export const chaveDoValor = (v: unknown) => JSON.stringify(v) ?? 'undefined'

export function useMandaParaOApp<T>(valor: T, manda: (v: T) => void) {
  useSincroniza(() => manda(valor), [chaveDoValor(valor)])
}

type Acoes = Record<string, (...a: never[]) => unknown>

export function proxyDasAcoes(atual: () => Acoes | null, nomes: string[]) {
  return Object.fromEntries(nomes.map((n) => [n, (...a: never[]) => atual()?.[n]?.(...a)])) as Acoes
}

export function useAcoesNaJanela(nome: string, acoes: Acoes | null) {
  const atual = useRef(acoes)
  useLayoutEffect(() => {
    atual.current = acoes
  })
  const ligado = acoes !== null
  const nomes = Object.keys(acoes ?? {}).join(',')
  useEffect(() => {
    if (!ligado) return
    const janela = window as unknown as Record<string, unknown>
    janela[nome] = proxyDasAcoes(() => atual.current, nomes.split(','))
    return () => {
      delete janela[nome]
    }
  }, [nome, ligado, nomes])
}

export interface PonteQueAvisa {
  ouve(f: () => void): () => void
}

export function useMudancasDoComputador(pc: PonteQueAvisa | null | undefined, recarrega: () => void) {
  useSincroniza(() => {
    if (!pc) return
    recarrega()
    return pc.ouve(recarrega)
  }, [pc])
}

export function useRelataVoltaDaAtualizacao(deve: boolean, relata: () => void, chaves: readonly unknown[]) {
  useSincroniza(() => {
    if (deve) relata()
  }, [deve, ...chaves])
}
