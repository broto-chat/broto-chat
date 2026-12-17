import { describe, expect, test } from 'bun:test'
import { contextoDoLado, limpaTranscricao, tiraEco, valeTrocar } from './transcricaoDaReuniao'

describe('limpaTranscricao', () => {
  test('frase-fantasma sozinha sai', () => {
    expect(limpaTranscricao('Legendas pela comunidade Amara.org')).toBe('')
    expect(limpaTranscricao('Obrigado por assistir!')).toBe('')
    expect(limpaTranscricao('♪ ♪')).toBe('')
    expect(limpaTranscricao('Thank you.')).toBe('')
  })
  test('fala de verdade fica, e o fantasma do fim sai', () => {
    expect(limpaTranscricao('Obrigado pela reunião, nos vemos amanhã.')).toBe(
      'Obrigado pela reunião, nos vemos amanhã.',
    )
    expect(limpaTranscricao('Vamos fechar o orçamento em março. Obrigado por assistir.')).toBe(
      'Vamos fechar o orçamento em março.',
    )
  })
  test('laço de repetição fica uma vez', () => {
    expect(limpaTranscricao('e aí, e aí, e aí, e aí, e aí, tudo certo')).toBe('e aí, tudo certo')
  })
})

describe('tiraEco', () => {
  const sistema = 'O relatório sai na sexta, combinado? Depois a gente revisa.'
  test('trecho que é só eco vira null', () => {
    expect(tiraEco('relatório sai na sexta combinado', sistema)).toBeNull()
  })
  test('a fala da pessoa no meio do eco fica', () => {
    expect(tiraEco('o relatório sai na sexta beleza pode ser', sistema)).toBe('beleza pode ser')
  })
  test('palavra comum solta não é eco', () => {
    expect(tiraEco('Combinado, eu reviso antes.', sistema)).toBe('Combinado, eu reviso antes.')
  })
})

test('o contexto é o fim do que o mesmo lado disse antes', () => {
  const trechos = [
    { quem: 'outros', inicioMs: 0, texto: 'Bom dia a todos.' },
    { quem: 'eu', inicioMs: 1000, texto: 'Oi.' },
    { quem: 'outros', inicioMs: 2000, texto: 'Vamos ao orçamento.' },
    { quem: 'outros', inicioMs: 9000, texto: 'Isto é depois.' },
  ]
  expect(contextoDoLado(trechos, 'outros', 5000)).toBe('Bom dia a todos. Vamos ao orçamento.')
  expect(contextoDoLado(trechos, 'outros', 5000, 15)).toBe('ao orçamento.')
})

test('a transcrição refeita não troca a antiga se perder demais', () => {
  const longa = [{ texto: 'x'.repeat(600) }]
  expect(valeTrocar(longa, [{ texto: 'x'.repeat(250) }])).toBe(false)
  expect(valeTrocar(longa, [{ texto: 'x'.repeat(400) }])).toBe(true)
  // curta: perder pouco não importa
  expect(valeTrocar([{ texto: 'x'.repeat(150) }], [{ texto: 'x'.repeat(20) }])).toBe(true)
})
