import { expect, test } from 'bun:test'
import { emailValido } from './confere'

test('emailValido aceita e recusa o mesmo que a conferência de antes', () => {
  const casos: [string, boolean][] = [
    ['ana@empresa.com', true],
    ['a@b.c', true],
    ['a@b.', false],
    ['a@.c', false],
    ['a@bc', false],
    ['@b.c', false],
    ['a@b@c.d', false],
    ['a b@c.d', false],
    ['a@b.c d', false],
    ['a@b..c', true],
    ['a@...', true],
    ['a@b.c.d', true],
    ['', false],
    ['a@', false],
    ['a\t@b.c', false],
    ['ana.maria+x@sub.empresa.com.br', true],
  ]
  for (const [email, valido] of casos) expect(emailValido(email)).toBe(valido)
})

test('emailValido não fica lento numa entrada longa', () => {
  const t0 = performance.now()
  emailValido(`!@!${'.'.repeat(50_000)}!`)
  expect(performance.now() - t0).toBeLessThan(100)
})
