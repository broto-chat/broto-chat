import { describe, expect, test } from 'bun:test'
import { useRef } from 'react'
import { renderToString } from 'react-dom/server'
import {
  ajustaAltura,
  assinaMidia,
  casaMidia,
  useAlturaDoTexto,
  useAoRedimensionar,
  useFoco,
  useMidia,
  useRolaAte,
  useVisivel,
} from './dom'

function Tela() {
  const ref = useRef<HTMLTextAreaElement>(null)
  const largo = useMidia('(min-width: 900px)')
  const visivel = useVisivel(ref, false)
  useAoRedimensionar(ref, () => {}, [])
  useAlturaDoTexto(ref, 'oi', 240)
  useFoco(() => ref.current, [])
  useRolaAte(() => ref.current, [], { block: 'nearest' })
  return <textarea ref={ref} value={`${largo} ${visivel}`} readOnly />
}

describe('ajustaAltura', () => {
  const caixa = (altura: number) =>
    ({ style: { height: '' }, scrollHeight: altura }) as unknown as HTMLElement

  test('acompanha o conteúdo', () => {
    const el = caixa(90)
    ajustaAltura(el)
    expect(el.style.height).toBe('90px')
  })

  test('para no máximo', () => {
    const el = caixa(500)
    ajustaAltura(el, 240)
    expect(el.style.height).toBe('240px')
  })
})

describe('mídia sem navegador', () => {
  test('não casa e assinar não quebra', () => {
    expect(casaMidia('(min-width: 1px)')).toBe(false)
    expect(() => assinaMidia('(min-width: 1px)', () => {})()).not.toThrow()
  })
})

describe('ganchos de DOM no render', () => {
  test('devolvem o valor inicial sem tocar no DOM', () => {
    expect(renderToString(<Tela />)).toContain('false false')
  })
})
