import { describe, expect, test } from 'bun:test'
import { leLinkDePareamento, motivoDoLink } from './link'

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

  test('diz por que o link não serve', () => {
    expect(motivoDoLink('olá')).toContain('não é o link do QR')
    expect(motivoDoLink(`http://203.0.113.9:47821/parear#bilhete=${B}`)).toContain('HTTPS')
    expect(motivoDoLink('https://broto.exemplo.com')).toContain('endereço do broto')
    expect(motivoDoLink('https://broto.exemplo.com/parear#bilhete=curto')).toContain('Gere outro')
  })
})
