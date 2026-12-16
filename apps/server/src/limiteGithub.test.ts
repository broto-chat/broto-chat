import { expect, test } from 'bun:test'
import { LimiteHora } from './limiteGithub'

test('passou do teto na hora, o disparo é recusado; a hora seguinte libera', () => {
  const l = new LimiteHora(2)
  expect(l.tenta('r1', 0)).toBe(true)
  expect(l.tenta('r1', 1000)).toBe(true)
  expect(l.cortou('r1', 2000)).toBe(false)
  expect(l.tenta('r1', 2000)).toBe(false)
  expect(l.cortou('r1', 3000)).toBe(true)
  expect(l.tenta('r2', 3000)).toBe(true)
  expect(l.tenta('r1', 3_700_000)).toBe(true)
  expect(l.cortou('r1', 3_700_000)).toBe(false)
})
