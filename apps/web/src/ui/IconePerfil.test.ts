import { expect, test } from 'bun:test'
import { codigoDoPerfil, lePerfil, PERFIL_PADRAO } from './IconePerfil'

test('o código do ícone vai e volta', () => {
  expect(lePerfil(codigoDoPerfil({ forma: 'estrela', cor: 'bleu' }))).toEqual({
    forma: 'estrela',
    cor: 'bleu',
  })
  expect(lePerfil(codigoDoPerfil(PERFIL_PADRAO))).toEqual(PERFIL_PADRAO)
})

test('foto, vazio ou forma que não existe não viram ícone', () => {
  expect(lePerfil('data:image/png;base64,abc')).toBeNull()
  expect(lePerfil(null)).toBeNull()
  expect(lePerfil('icone:dragao:bleu')).toBeNull()
  expect(lePerfil('icone:estrela:creme')).toBeNull()
})
