import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { poeEstilo, useEstiloNaPagina } from './estilo'

function Tela() {
  useEstiloNaPagina('acento', ':root { --x: 1 }')
  return <p>ok</p>
}

describe('poeEstilo', () => {
  test('sem css ou sem página, não faz nada e a limpeza não quebra', () => {
    expect(() => poeEstilo('acento', null)()).not.toThrow()
    expect(() => poeEstilo('acento', ':root {}')()).not.toThrow()
  })
})

describe('useEstiloNaPagina', () => {
  test('não mexe na página durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
  })
})
