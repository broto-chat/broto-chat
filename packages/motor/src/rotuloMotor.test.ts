import { expect, test } from 'bun:test'
import { rotuloMotor } from './motor/comum'

test('o rótulo traz o id da execução e a etapa', () => {
  expect(rotuloMotor('abc')).toBe('[motor exec=abc]')
  expect(rotuloMotor('abc', 'resumo')).toBe('[motor exec=abc] resumo')
})
