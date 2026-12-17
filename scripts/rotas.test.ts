import { expect, test } from 'bun:test'
import { areasDaPasta, indiceDasRotas, indiceEsperado, indiceGravado } from './gera-rotas'

test('a lista das áreas de rotas está em dia: rode bun run rotas', () => {
  expect(indiceGravado()).toBe(indiceEsperado())
})

test('a lista pega só as áreas, em ordem alfabética', () => {
  expect(areasDaPasta(['wiki.ts', 'cofre.ts', 'indice.ts', 'cofre.test.ts', 'Leia.md', 'x.tsx'])).toEqual([
    'cofre',
    'wiki',
  ])
  expect(indiceDasRotas(['cofre', 'wiki'])).toContain('export const AREAS: Area[] = [cofre, wiki]')
})
