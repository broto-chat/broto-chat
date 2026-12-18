import type { Aviso } from '@broto/tipos'
import { useEffect, useEffectEvent } from 'react'
import { ouveAvisos, ouveRecarga } from '../cliente/store'

export type Busca = (vivo: () => boolean) => unknown

export interface OpcoesDaCarga {
  aviso?: (a: Aviso) => boolean
  aCada?: number | null
  espera?: number
}

export interface Agenda {
  espera?: number
  aCada?: number | null
  ouve?: (recarrega: () => void) => () => void
}

export function comecaCarga(f: Busca, { espera = 0, aCada = null, ouve }: Agenda = {}) {
  let viva = true
  const vivo = () => viva
  const roda = () => {
    if (viva) void f(vivo)
  }
  const primeira = espera > 0 ? setTimeout(roda, espera) : undefined
  if (espera <= 0) roda()
  const intervalo = aCada ? setInterval(roda, aCada) : undefined
  const para = ouve?.(roda)
  return () => {
    viva = false
    clearTimeout(primeira)
    clearInterval(intervalo)
    para?.()
  }
}

type Ouve<T> = (f: (x: T) => void) => () => void

/**
 * O que faz a tela buscar de novo: o aviso que interessa e a recarga, quando o tempo real não
 * conseguiu retomar de onde parou e o que está na tela pode ter ficado para trás.
 */
export function ouveMudancas(
  interessa: ((a: Aviso) => boolean) | null,
  { avisos = ouveAvisos as Ouve<Aviso>, recargas = ouveRecarga as Ouve<unknown> } = {},
) {
  return (recarrega: () => void) => {
    const paraAvisos = interessa ? avisos((a) => interessa(a) && recarrega()) : undefined
    const paraRecarga = recargas(() => recarrega())
    return () => {
      paraAvisos?.()
      paraRecarga()
    }
  }
}

export function useCarrega(
  f: Busca,
  chaves: readonly unknown[],
  { aviso, aCada = null, espera = 0 }: OpcoesDaCarga = {},
) {
  const busca = useEffectEvent(f)
  const interessa = useEffectEvent((a: Aviso) => aviso?.(a) ?? false)
  const ouveAviso = aviso !== undefined
  useEffect(
    () =>
      comecaCarga((vivo) => busca(vivo), {
        espera,
        aCada,
        ouve: ouveMudancas(ouveAviso ? interessa : null),
      }),
    [espera, aCada, ouveAviso, ...chaves],
  )
}
