import { useEffect, useEffectEvent } from 'react'

export function comecaIntervalo(f: () => void, ms: number | null, imediato = false) {
  if (ms === null) return () => {}
  if (imediato) f()
  const t = setInterval(f, ms)
  return () => clearInterval(t)
}

export function comecaDepois(f: () => void, ms: number | null) {
  if (ms === null) return () => {}
  const t = setTimeout(f, ms)
  return () => clearTimeout(t)
}

export function comecaAte(f: () => void, quando: number | null, agora = Date.now()) {
  return comecaDepois(f, quando === null ? null : Math.max(0, quando - agora))
}

export function useIntervalo(f: () => void, ms: number | null, imediato = false) {
  const tique = useEffectEvent(f)
  useEffect(() => comecaIntervalo(() => tique(), ms, imediato), [ms, imediato])
}

export function useDepois(f: () => void, ms: number | null, chaves: readonly unknown[] = []) {
  const dispara = useEffectEvent(f)
  useEffect(() => comecaDepois(() => dispara(), ms), [ms, ...chaves])
}

export function useAte(f: () => void, quando: number | null) {
  const dispara = useEffectEvent(f)
  useEffect(() => comecaAte(() => dispara(), quando), [quando])
}
