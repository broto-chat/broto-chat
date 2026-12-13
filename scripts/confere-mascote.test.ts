import { describe, expect, test } from 'bun:test'
import { CHAPEUS_BROTO, CORES_BROTO, EXPRESSOES_BROTO } from '../packages/tipos/src/index'
import { comparaIds } from './confere-mascote'

const igual = {
  cores: [...CORES_BROTO],
  chapeus: CHAPEUS_BROTO.filter((c) => c !== 'automatico'),
  chapeuCores: [],
  expressoes: [...EXPRESSOES_BROTO],
}

describe('confere-mascote', () => {
  test('ids iguais não dão diferença', () => {
    expect(comparaIds(igual)).toEqual([])
  })
  test('cor que só o mascote tem aparece como faltando', () => {
    const r = comparaIds({ ...igual, cores: [...igual.cores, 'cor-nova'] })
    expect(r.some((x) => x.includes('faltam no app: cor-nova'))).toBe(true)
  })
  test('id que só o app tem aparece como sobra', () => {
    const r = comparaIds({ ...igual, expressoes: igual.expressoes.slice(1) })
    expect(r.some((x) => x.includes('no app e não no mascote'))).toBe(true)
  })
})
