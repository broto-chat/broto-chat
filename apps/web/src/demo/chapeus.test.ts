import { expect, test } from 'bun:test'
import { ehChapeuDoBroto, semChapeu } from './chapeus'

test('a demonstração responde os chapéus do Broto sem ir ao disco', async () => {
  expect(ehChapeuDoBroto('file:///pasta/dist-demo/broto/chapeus/natal.json')).toBe(true)
  expect(ehChapeuDoBroto('https://broto.chat/chapeus/bruxa.json?v=2')).toBe(true)
  expect(ehChapeuDoBroto('/api/painel')).toBe(false)
  expect(ehChapeuDoBroto('/chapeus/natal.malha')).toBe(false)
  expect((await semChapeu()).status).toBe(404)
})
