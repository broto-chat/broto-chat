import { expect, test } from 'bun:test'
import { frasesParaFalar } from './frases'

test('a primeira frase sai sozinha e curta, para a voz começar logo', () => {
  const f = frasesParaFalar(
    'Pronto, olhei o código todo do login de vocês. Achei dois problemas. O primeiro é a sessão que não expira. O segundo é o token que vai no endereço.',
  )
  expect(f[0]).toBe('Pronto, olhei o código todo do login de vocês.')
  expect(f.slice(1).join(' ')).toBe(
    'Achei dois problemas. O primeiro é a sessão que não expira. O segundo é o token que vai no endereço.',
  )
})

test('frases curtas no começo se juntam até ficar boa para falar', () => {
  expect(frasesParaFalar('Oi. Tudo bem? Já vi o seu pedido e vou começar agora mesmo.')[0]).toBe(
    'Oi. Tudo bem? Já vi o seu pedido e vou começar agora mesmo.',
  )
})

test('frase enorme é cortada numa vírgula ou num espaço, nunca no meio da palavra', () => {
  const longa = `${'palavra, '.repeat(80)}fim.`
  const f = frasesParaFalar(longa)
  expect(f.every((p) => p.length <= 400)).toBe(true)
  expect(f.join(' ').replace(/\s+/g, ' ')).toBe(longa.replace(/\s+/g, ' ').trim())
})

test('texto vazio não fala nada', () => {
  expect(frasesParaFalar('   ')).toEqual([])
})
