import { describe, expect, test } from 'bun:test'
import { useRef } from 'react'
import { renderToString } from 'react-dom/server'
import {
  ajustaAltura,
  assinaMidia,
  casaMidia,
  listaDe,
  pertoDoFim,
  useAlturaDoTexto,
  useAoRedimensionar,
  useAtributo,
  useFoco,
  useMidia,
  useRolaAte,
  useSegueOFim,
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
  useRolaAte(() => [], [], { block: 'center' }, true)
  useAtributo(() => ref.current, 'aria-describedby', 'x', [])
  useSegueOFim(ref, 3)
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

describe('listaDe e pertoDoFim', () => {
  test('um ou vários alvos viram lista', () => {
    expect(listaDe(null)).toEqual([])
    expect(listaDe([])).toEqual([])
    const um = { scrollIntoView: () => {} } as unknown as Element
    expect(listaDe(um)).toEqual([um])
    expect(listaDe([um, um])).toHaveLength(2)
  })

  test('perto do fim é a folga que falta rolar', () => {
    expect(pertoDoFim({ scrollHeight: 1000, scrollTop: 700, clientHeight: 200 }, 160)).toBe(true)
    expect(pertoDoFim({ scrollHeight: 1000, scrollTop: 100, clientHeight: 200 }, 160)).toBe(false)
  })
})
