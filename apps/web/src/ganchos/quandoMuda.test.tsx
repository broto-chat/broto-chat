import { describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import { mudou, useQuandoMuda } from './quandoMuda'

function Campo({ valor }: { valor: number }) {
  const [texto, setTexto] = useState('vazio')
  useQuandoMuda([valor], () => setTexto(String(valor)))
  return <p>{texto}</p>
}

describe('mudou', () => {
  test('a primeira vez conta como mudança', () => {
    expect(mudou(null, [1])).toBe(true)
  })

  test('compara valor a valor, não a lista', () => {
    expect(mudou([1, 'a'], [1, 'a'])).toBe(false)
    expect(mudou([1, 'a'], [1, 'b'])).toBe(true)
    expect(mudou([1], [1, 2])).toBe(true)
    expect(mudou([Number.NaN], [Number.NaN])).toBe(false)
  })
})

describe('useQuandoMuda', () => {
  test('ajusta o estado no mesmo render, sem efeito', () => {
    expect(renderToString(<Campo valor={7} />)).toContain('7')
  })
})
