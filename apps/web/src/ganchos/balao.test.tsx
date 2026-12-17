import { describe, expect, test } from 'bun:test'
import { useRef } from 'react'
import { renderToString } from 'react-dom/server'
import { calculaPosicao, usePosicaoDoBalao } from './balao'

function Tela() {
  const ancora = useRef<HTMLButtonElement>(null)
  const balao = useRef<HTMLDivElement>(null)
  const pos = usePosicaoDoBalao(true, ancora, balao)
  return <p>{pos ? 'posto' : 'sem'}</p>
}

const janela = { altura: 800, largura: 1200 }

describe('calculaPosicao', () => {
  test('com espaço, abre embaixo do botão', () => {
    const p = calculaPosicao(
      { top: 100, bottom: 130, left: 50, width: 120 },
      { alto: 200, largo: 120 },
      janela,
    )
    expect(p).toEqual({ top: 136, left: 50, minWidth: 120, acima: false })
  })

  test('sem espaço embaixo, vira para cima', () => {
    const p = calculaPosicao(
      { top: 700, bottom: 730, left: 50, width: 120 },
      { alto: 200, largo: 120 },
      janela,
    )
    expect(p.acima).toBe(true)
    expect(p.top).toBe(494)
  })

  test('não sai pela direita', () => {
    const p = calculaPosicao(
      { top: 100, bottom: 130, left: 1150, width: 40 },
      { alto: 100, largo: 300 },
      janela,
    )
    expect(p.left).toBe(892)
  })
})

describe('usePosicaoDoBalao', () => {
  test('não mede nada durante o render', () => {
    expect(renderToString(<Tela />)).toContain('sem')
  })
})
