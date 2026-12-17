import { describe, expect, test } from 'bun:test'
import { duracao, falhandoMuito, linhaDeUso } from './usos'

const q = () => 'há 2 horas'

describe('linhaDeUso', () => {
  test('sem uso diz que nenhum agente usou', () => {
    expect(linhaDeUso(undefined, q)).toBe('Nenhum agente usou ainda')
    expect(linhaDeUso({ ultimo: null, usos: 0, falhas: 0 }, q)).toBe('Nenhum agente usou ainda')
  })
  test('diz quando, quantas e quantas falharam', () => {
    expect(linhaDeUso({ ultimo: 1, usos: 34, falhas: 2 }, q)).toBe(
      'Usado há 2 horas · 34 chamadas na semana · 2 falharam',
    )
    expect(linhaDeUso({ ultimo: 1, usos: 1, falhas: 1 }, q)).toBe(
      'Usado há 2 horas · 1 chamada na semana · 1 falhou',
    )
  })
  test('uso antigo, nada na semana: só quando', () => {
    expect(linhaDeUso({ ultimo: 1, usos: 0, falhas: 0 }, q)).toBe('Usado há 2 horas')
  })
})

describe('falhandoMuito', () => {
  test('metade ou mais, com ao menos duas falhas', () => {
    expect(falhandoMuito({ ultimo: 1, usos: 4, falhas: 2 })).toBe(true)
    expect(falhandoMuito({ ultimo: 1, usos: 1, falhas: 1 })).toBe(false)
    expect(falhandoMuito({ ultimo: 1, usos: 10, falhas: 2 })).toBe(false)
    expect(falhandoMuito(undefined)).toBe(false)
  })
})

test('duracao', () => {
  expect(duracao(420)).toBe('420 ms')
  expect(duracao(1500)).toBe('1,5 s')
  expect(duracao(42_000)).toBe('42 s')
  expect(duracao(300_000)).toBe('5 min')
})
