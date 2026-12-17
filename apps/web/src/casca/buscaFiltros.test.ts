import { expect, test } from 'bun:test'
import { filtrosDaBusca, pedacosDoTrecho, porNome } from './buscaFiltros'

test('separa de: e em: do texto', () => {
  expect(filtrosDaBusca('migração de:Seiva em:#geral fatura')).toEqual({
    texto: 'migração fatura',
    de: 'seiva',
    em: 'geral',
  })
  expect(filtrosDaBusca('de:rui')).toEqual({ texto: '', de: 'rui' })
  expect(filtrosDaBusca('ideia de negócio')).toEqual({ texto: 'ideia de negócio' })
})

test('acha pelo começo do nome, sem acento, e o exato ganha', () => {
  const l = [{ nome: 'Joãozinho' }, { nome: 'João' }]
  expect(porNome(l, 'joao')?.nome).toBe('João')
  expect(porNome(l, 'joaoz')?.nome).toBe('Joãozinho')
  expect(porNome(l, 'x')).toBeUndefined()
})

test('o trecho vira pedaços com os achados marcados', () => {
  expect(pedacosDoTrecho('a \u0002migracao\u0003 do \u0002fatur\u0003amento')).toEqual([
    { texto: 'a ', achado: false },
    { texto: 'migracao', achado: true },
    { texto: ' do ', achado: false },
    { texto: 'fatur', achado: true },
    { texto: 'amento', achado: false },
  ])
})
