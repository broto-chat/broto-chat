import { describe, expect, test } from 'bun:test'
import { erroDaSenhaNova, textoDaEspera, tokenDoHash } from './senhaEsquecida'

describe('senha esquecida (#717)', () => {
  test('o token sai do hash e hash sem token dá nulo', () => {
    expect(tokenDoHash('#t=abc123')).toBe('abc123')
    expect(tokenDoHash('#x=1&t=a%2Bb')).toBe('a+b')
    expect(tokenDoHash('')).toBeNull()
    expect(tokenDoHash('#t=')).toBeNull()
  })
  test('a espera do 429 fala em segundos ou minutos', () => {
    expect(textoDaEspera(1)).toContain('1 segundo ')
    expect(textoDaEspera(40)).toContain('40 segundos')
    expect(textoDaEspera(61)).toContain('2 minutos')
    expect(textoDaEspera(60)).toContain('1 minuto ')
  })
  test('senha nova: mínimo 8 e as duas iguais', () => {
    expect(erroDaSenhaNova('curta', 'curta')).toContain('8 caracteres')
    expect(erroDaSenhaNova('senhaboa123', 'outra12345')).toContain('não são iguais')
    expect(erroDaSenhaNova('senhaboa123', 'senhaboa123')).toBe('')
  })
})
