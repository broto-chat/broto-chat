import { expect, test } from 'bun:test'
import { partesDoBuild } from './linhaDoBuild'

test('commit e data viram partes curtas', () => {
  const p = partesDoBuild({
    versao: '0.2.0',
    build: { commit: 'a1b2c3d4e5f6', data: '2026-12-12T15:00:00.000Z' },
  })
  expect(p).toEqual({ versao: '0.2.0', commit: 'a1b2c3d', data: '12 dez 2026' })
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
