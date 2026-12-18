import { expect, test } from 'bun:test'
import { EXPRESSOES_BROTO, GESTOS_VIVO, gestosDoMapa } from '@broto/tipos'
import { REACAO_BY_ID } from '../motor/reacoes'

test('todo gesto do mapa do Broto vivo existe no catálogo do mascote', () => {
  const fora = gestosDoMapa().filter((id) => !REACAO_BY_ID.has(id))
  expect(fora).toEqual([])
})

test('toda expressão do mapa do Broto vivo é do mascote', () => {
  for (const g of Object.values(GESTOS_VIVO)) {
    expect((EXPRESSOES_BROTO as readonly string[]).includes(g.expressao)).toBe(true)
    if (g.expressaoPequena)
      expect((EXPRESSOES_BROTO as readonly string[]).includes(g.expressaoPequena)).toBe(true)
  }
})
