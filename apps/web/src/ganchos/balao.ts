import { type RefObject, useCallback, useState } from 'react'
import { useEvento } from './evento'
import { useSincronizaAntesDePintar } from './interno'

export interface PosicaoDoBalao {
  top: number
  left: number
  minWidth: number
  acima: boolean
}

export function calculaPosicao(
  r: { top: number; bottom: number; left: number; width: number },
  balao: { alto: number; largo: number },
  janela: { altura: number; largura: number },
): PosicaoDoBalao {
  const embaixo = janela.altura - r.bottom
  const acima = embaixo < balao.alto + 12 && r.top > embaixo
  const left = Math.max(8, Math.min(r.left, janela.largura - balao.largo - 8))
  return { top: acima ? r.top - balao.alto - 6 : r.bottom + 6, left, minWidth: r.width, acima }
}

export function usePosicaoDoBalao(
  aberto: boolean,
  ancora: RefObject<HTMLElement | null>,
  balao: RefObject<HTMLElement | null>,
) {
  const [pos, setPos] = useState<PosicaoDoBalao | null>(null)
  const posiciona = useCallback(() => {
    const a = ancora.current
    const b = balao.current
    if (!a) return
    const r = a.getBoundingClientRect()
    setPos(
      calculaPosicao(
        r,
        { alto: b?.offsetHeight ?? 280, largo: b?.offsetWidth ?? r.width },
        { altura: window.innerHeight, largura: window.innerWidth },
      ),
    )
  }, [ancora, balao])
  useSincronizaAntesDePintar(() => {
    if (!aberto) {
      setPos(null)
      return
    }
    posiciona()
    const q = requestAnimationFrame(posiciona)
    return () => cancelAnimationFrame(q)
  }, [aberto, posiciona])
  useEvento(
    'janela',
    'scroll',
    (e) => {
      if (balao.current?.contains(e.target as Node)) return
      posiciona()
    },
    { captura: true, ligado: aberto },
  )
  useEvento('janela', 'resize', posiciona, { ligado: aberto })
  return pos
}
