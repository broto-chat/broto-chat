import { describe, expect, test } from 'bun:test'
import { leLinkDePareamento } from './link'

const B = `pc_${'a'.repeat(43)}`

describe('link de pareamento', () => {
  test('separa o endereço e o bilhete', () => {
    expect(leLinkDePareamento(`https://broto.exemplo.com/parear#bilhete=${B}`)).toEqual({
      base: 'https://broto.exemplo.com',
      bilhete: B,
    })
    expect(leLinkDePareamento(` https://ex.com/time/parear/#bilhete=${B} `)?.base).toBe('https://ex.com/time')
  })

  test('http só na rede de casa', () => {
    expect(leLinkDePareamento(`http://192.168.0.9:47821/parear#bilhete=${B}`)?.base).toBe(
      'http://192.168.0.9:47821',
    )
    expect(leLinkDePareamento(`http://broto.exemplo.com/parear#bilhete=${B}`)).toBeNull()
  })

  test('recusa o que não é o QR do broto', () => {
    expect(leLinkDePareamento('olá')).toBeNull()
    expect(leLinkDePareamento(`https://ex.com/entrar#bilhete=${B}`)).toBeNull()
    expect(leLinkDePareamento('https://ex.com/parear#bilhete=curto')).toBeNull()
    expect(leLinkDePareamento(`javascript:alert(1)//parear#bilhete=${B}`)).toBeNull()
  })
})
