import { describe, expect, test } from 'bun:test'
import fc from 'fast-check'
import { valida } from './cron'
import { argsSemSegredo, descreveErro, redige, urlSemSegredo } from './logSeguro'

const token = fc.stringMatching(/^[A-Za-z0-9_-]{8,40}$/)
const senha = fc.stringMatching(/^[0-9]{12,30}$/)
const usuario = fc.stringMatching(/^[a-z]{1,12}$/)

describe('fuzz do log seguro', () => {
  test('redige e descreveErro nunca quebram, com qualquer texto', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 2000 }), (texto) => {
        expect(typeof redige(texto)).toBe('string')
        expect(typeof descreveErro(texto)).toBe('string')
        expect(typeof urlSemSegredo(texto)).toBe('string')
      }),
    )
  })

  test('token do broto.chat some em qualquer lugar do texto', () => {
    fc.assert(
      fc.property(fc.string(), token, fc.string(), (antes, t, depois) => {
        expect(redige(`${antes}brt_${t}${depois}`)).not.toContain(`brt_${t}`)
      }),
    )
  })

  test('senha de endereço nunca chega ao log', () => {
    fc.assert(
      fc.property(usuario, senha, (u, s) => {
        expect(urlSemSegredo(`https://${u}:${s}@exemplo.com/caminho`)).not.toContain(s)
        expect(redige(`falhou postgres://${u}:${s}@banco:5432/app`)).not.toContain(s)
      }),
    )
  })

  test('valor de opção sensível vira oculto e a lista mantém o tamanho', () => {
    fc.assert(
      fc.property(fc.array(fc.string()), senha, (resto, s) => {
        const saida = argsSemSegredo(['--token', s, ...resto])
        expect(saida).toHaveLength(resto.length + 2)
        expect(saida[1]).toBe('[oculto]')
      }),
    )
  })
})

describe('fuzz do cron', () => {
  test('valida nunca quebra, com qualquer texto', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (expr) => {
        const r = valida(expr)
        expect(r === null || typeof r === 'string').toBe(true)
      }),
    )
  })

  test('aceita toda expressão de valores dentro dos limites', () => {
    const campos = fc.tuple(
      fc.integer({ min: 0, max: 59 }),
      fc.integer({ min: 0, max: 23 }),
      fc.integer({ min: 1, max: 31 }),
      fc.integer({ min: 1, max: 12 }),
      fc.integer({ min: 0, max: 6 }),
    )
    fc.assert(fc.property(campos, (c) => expect(valida(c.join(' '))).toBeNull()))
  })
})
