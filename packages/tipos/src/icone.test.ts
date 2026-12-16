import { expect, test } from 'bun:test'
import { codigoDoIcone, leIcone, simboloAleatorio, simboloDeWorkspaceValido, simboloDoId } from './icone'

test('o código do ícone vai e volta', () => {
  expect(leIcone(codigoDoIcone({ forma: 'estrela', cor: 'bleu' }))).toEqual({ forma: 'estrela', cor: 'bleu' })
  expect(leIcone('data:image/png;base64,abc')).toBeNull()
  expect(leIcone('icone:dragao:bleu')).toBeNull()
  expect(leIcone('icone:estrela:creme')).toBeNull()
})

test('workspace nunca fica com o Broto', () => {
  for (let i = 0; i < 200; i++) expect(simboloDeWorkspaceValido(simboloAleatorio())).toBe(true)
  for (let i = 0; i < 200; i++) expect(simboloDoId(`ws-${i}`).forma).not.toBe('mascote')
  expect(simboloDeWorkspaceValido('icone:mascote:ouro')).toBe(false)
})

test('o sorteio cobre as pontas da lista sem sair dela', () => {
  expect(leIcone(simboloAleatorio(() => 0))).toEqual({ forma: 'folha', cor: 'vert' })
  expect(leIcone(simboloAleatorio(() => 0.9999))).toEqual({ forma: 'nuvem', cor: 'encre' })
})

test('o símbolo tirado do id é sempre o mesmo', () => {
  expect(simboloDoId('abc')).toEqual(simboloDoId('abc'))
})
