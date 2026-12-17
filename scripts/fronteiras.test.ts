import { describe, expect, test } from 'bun:test'
import { EXCECOES, type Excecao, excecoesVencidas } from './fronteiras'

const excecao = (ate: string): Excecao => ({
  de: 'apps/server/src/a.test.ts',
  para: 'apps/maquina/src/',
  motivo: 'teste de ponta a ponta',
  ate,
})

describe('exceções com validade', () => {
  test('vale até o dia da data, inclusive', () => {
    expect(excecoesVencidas([excecao('2027-01-10')], '2027-01-10')).toEqual([])
    expect(excecoesVencidas([excecao('2027-01-10')], '2026-12-17')).toEqual([])
  })

  test('vencida, diz qual é e o que fazer', () => {
    const [msg] = excecoesVencidas([excecao('2027-01-10')], '2027-01-11')
    expect(msg).toContain('vencida em 2027-01-10')
    expect(msg).toContain('apps/server/src/a.test.ts importa apps/maquina/src/')
    expect(msg).toContain('renove a data')
  })

  test('data que não é ISO conta como sem validade', () => {
    for (const ruim of ['', '30/06/2027', '2027-02-30', '2027-6-1'])
      expect(excecoesVencidas([excecao(ruim)], '2026-12-17')[0]).toContain('sem validade')
  })

  test('toda exceção da lista tem data ISO', () => {
    expect(excecoesVencidas(EXCECOES, '0000-01-01')).toEqual([])
  })
})
