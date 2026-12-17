import { describe, expect, test } from 'bun:test'
import { lembra, normaliza, servidoresConhecidos } from './servidores'

describe('servidores do app', () => {
  test('normaliza o endereço digitado', () => {
    expect(normaliza(' broto.masp.digital/ ')).toBe('https://broto.masp.digital')
    expect(normaliza('localhost:3000')).toBe('http://localhost:3000')
    expect(normaliza('192.168.0.10:8080')).toBe('http://192.168.0.10:8080')
    expect(normaliza('http://casa.ts.net')).toBe('http://casa.ts.net')
  })

  test('o usado agora vai para o começo, sem repetir, e a lista tem limite', () => {
    expect(lembra(['https://a', 'https://b'], 'https://b')).toEqual(['https://b', 'https://a'])
    const muitos = ['1', '2', '3', '4', '5', '6'].map((n) => `https://${n}`)
    expect(lembra(muitos, 'https://novo')).toHaveLength(6)
    expect(lembra(muitos, 'https://novo')[0]).toBe('https://novo')
  })

  test('quem já estava num servidor de fora o vê na lista', () => {
    expect(servidoresConhecidos({ modo: 'servidor', endereco: 'https://vps', servidores: [] })).toEqual([
      'https://vps',
    ])
    expect(
      servidoresConhecidos({ modo: 'local', endereco: 'https://vps', servidores: ['https://outro'] }),
    ).toEqual(['https://outro'])
  })
})
