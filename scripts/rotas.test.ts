import { expect, test } from 'bun:test'
import {
  areasDaPasta,
  indiceDasRotas,
  indiceEsperado,
  indiceEsperadoDaDemo,
  indiceGravado,
  indiceGravadoDaDemo,
} from './gera-rotas'

test('a lista das áreas de rotas está em dia: rode bun run rotas', () => {
  expect(indiceGravado()).toBe(indiceEsperado())
})

test('a lista das áreas do servidor da demonstração está em dia: rode bun run rotas', () => {
  expect(indiceGravadoDaDemo()).toBe(indiceEsperadoDaDemo())
})

test('a lista pega só as áreas, em ordem alfabética', () => {
  expect(areasDaPasta(['wiki.ts', 'cofre.ts', 'indice.ts', 'cofre.test.ts', 'Leia.md', 'x.tsx'])).toEqual([
    'cofre',
    'wiki',
  ])
  expect(indiceDasRotas(['cofre', 'wiki'])).toContain(
    'export const AREAS = [cofre, wiki] as const satisfies readonly Area[]',
  )
})

test('lista longa sai uma área por linha, como o formatador deixa', () => {
  const areas = Array.from({ length: 12 }, (_, i) => `areaNumero${i}`)
  const indice = indiceDasRotas(areas)
  expect(indice).toContain('export const AREAS = [\n  areaNumero0,\n')
  expect(indice).toContain('  areaNumero11,\n] as const satisfies readonly Area[]\n')
  expect(indice.split('\n').every((l) => l.length <= 110)).toBe(true)
})
