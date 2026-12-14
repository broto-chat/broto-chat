import { expect, test } from 'bun:test'
import { partesDoBuild, textoParaCopiar } from './linhaDoBuild'

test('commit e data viram partes curtas', () => {
  const d = new Date(2026, 11, 13, 10, 40)
  const p = partesDoBuild({
    versao: '0.2.0',
    build: { commit: 'a1b2c3d4e5f6', data: d.toISOString() },
  })
  expect(p).toEqual({ versao: '0.2.0', commit: 'a1b2c3d', data: '13/12 10:40' })
})
test('sem build, só a versão; nada de "indefinido"', () => {
  expect(partesDoBuild({ versao: '0.2.0' })).toEqual({ versao: '0.2.0', commit: undefined, data: undefined })
  expect(partesDoBuild({})).toBeNull()
})
test('valor estranho é escondido', () => {
  const p = partesDoBuild({ versao: '1', build: { commit: 'indefinido', data: 'x' } })
  expect(p?.commit).toBeUndefined()
  expect(p?.data).toBeUndefined()
})
test('o que o Copiar leva', () => {
  expect(textoParaCopiar({ versao: '0.3.0', commit: 'a1b2c3d', data: '13/12 10:40' })).toBe(
    '0.3.0 build a1b2c3d',
  )
  expect(textoParaCopiar({ versao: '0.3.0' })).toBe('0.3.0')
})
