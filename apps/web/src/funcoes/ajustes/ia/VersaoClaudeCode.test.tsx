import { expect, test } from 'bun:test'
import { textoDaVersao } from './VersaoClaudeCode'

test('o texto da versão diz o que fazer', () => {
  expect(textoDaVersao({ instalada: '2.1.348', maisNova: '2.1.352', atrasada: true })).toBe(
    'Versão 2.1.348. A 2.1.352 já saiu.',
  )
  expect(textoDaVersao({ instalada: '2.1.352', maisNova: '2.1.352', atrasada: false })).toBe(
    'Versão 2.1.352, a mais nova.',
  )
  expect(textoDaVersao({ instalada: '2.1.352', maisNova: null, atrasada: false })).toBe('Versão 2.1.352.')
  expect(textoDaVersao({ instalada: null, maisNova: '2.1.352', atrasada: false })).toBe(
    'Não deu para ler a versão do claude desta máquina.',
  )
})
