import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { limpezaDe, useAoDesmontar, useAoMontar } from './ciclo'
import { useSincroniza, useSincronizaAntesDePintar } from './sincroniza'

let vezes = 0
function Tela() {
  useAoMontar(() => vezes++)
  useAoDesmontar(() => {
    vezes++
  })
  useSincroniza(() => vezes++, ['a'])
  useSincronizaAntesDePintar(() => vezes++, ['a'])
  return <p>ok</p>
}

describe('limpezaDe', () => {
  test('só devolve limpeza quando recebe função', () => {
    let limpou = 0
    limpezaDe(() => limpou++)?.()
    expect(limpou).toBe(1)
    expect(limpezaDe(3)).toBeUndefined()
  })
})

describe('ganchos de ciclo e sincronia', () => {
  test('nada roda durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
    expect(vezes).toBe(0)
  })
})
