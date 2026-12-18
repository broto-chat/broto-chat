import { expect, test } from 'bun:test'
import { gruposDaPasta, indiceDasFerramentas, indiceEsperado, indiceGravado } from './gera-ferramentas'

test('a lista dos grupos de ferramentas está em dia: rode bun run ferramentas', () => {
  expect(indiceGravado()).toBe(indiceEsperado())
})

test('a lista pega só os grupos, na ORDEM de cada arquivo', () => {
  const arquivos = [
    { nome: 'web.ts', conteudo: 'export const ORDEM = 2\n' },
    { nome: 'arquivos.ts', conteudo: 'export const ORDEM = 1\n' },
    { nome: 'comum.ts', conteudo: '' },
    { nome: 'comumGestao.ts', conteudo: '' },
    { nome: 'indice.ts', conteudo: '' },
    { nome: 'web.test.ts', conteudo: '' },
  ]
  expect(gruposDaPasta(arquivos)).toEqual(['arquivos', 'web'])
  expect(indiceDasFerramentas(['arquivos', 'web'])).toContain(
    'export const GRUPOS: readonly (readonly Ferramenta[])[] = [arquivos, web]',
  )
})

test('grupo sem ORDEM não entra calado', () => {
  expect(() => gruposDaPasta([{ nome: 'novo.ts', conteudo: 'export const ferramentas = []\n' }])).toThrow(
    'não exporta ORDEM',
  )
})

test('lista longa sai um grupo por linha, como o formatador deixa', () => {
  const grupos = Array.from({ length: 12 }, (_, i) => `grupoNumero${i}`)
  const indice = indiceDasFerramentas(grupos)
  expect(indice).toContain('  grupoNumero11,\n]\n')
  expect(indice.split('\n').every((l) => l.length <= 110)).toBe(true)
})
