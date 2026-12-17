import { expect, test } from 'bun:test'
import { diffLinhas } from './diffLinhas'

test('a diferença diz o que ficou, saiu e entrou, na ordem', () => {
  expect(diffLinhas('a\nb\nc', 'a\nc\nd')).toEqual([
    { tipo: 'igual', texto: 'a' },
    { tipo: 'saiu', texto: 'b' },
    { tipo: 'igual', texto: 'c' },
    { tipo: 'entrou', texto: 'd' },
  ])
  expect(diffLinhas('x', 'x').every((l) => l.tipo === 'igual')).toBe(true)
})
