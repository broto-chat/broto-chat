import { expect, test } from 'bun:test'
import { primeiroLink } from './primeiroLink'

test('acha o primeiro link fora de código, sem a pontuação do fim', () => {
  expect(primeiroLink('Veja https://masp.org/acervo. E depois https://b.com')).toBe('https://masp.org/acervo')
  expect(primeiroLink('o PR [#512](https://github.com/o/r/pull/512) passou')).toBe(
    'https://github.com/o/r/pull/512',
  )
  expect(primeiroLink('rode `curl https://a.com` e\n```\nhttps://b.com\n```\nveja https://c.com!')).toBe(
    'https://c.com/',
  )
  expect(primeiroLink('sem link nenhum')).toBeNull()
})

test('link para o próprio broto não vira prévia', () => {
  expect(primeiroLink('olha https://broto.time/w/1/c/2?m=3', 'https://broto.time')).toBeNull()
  expect(primeiroLink('olha https://broto.time/w/1 e https://ex.com/x', 'https://broto.time')).toBe(
    'https://ex.com/x',
  )
})
