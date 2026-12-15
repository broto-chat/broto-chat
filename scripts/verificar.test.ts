import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { comparaCatraca, contaAchados } from '../packages/tipos/src/contrato'
import { leCatraca, leContrato, rodaRegras } from './verificar'

const RAIZ = join(import.meta.dir, '..')

test('o broto.json do repositório é válido e tem portões e regras', () => {
  const c = leContrato(RAIZ)
  expect(c.portoes.map((p) => p.nome)).toEqual(expect.arrayContaining(['lint', 'typecheck', 'testes']))
  expect(c.regras.length).toBeGreaterThan(0)
})

test('o código não passa da catraca, e a catraca não fica acima do código', () => {
  const c = leContrato(RAIZ)
  const achados = rodaRegras(RAIZ, c)
  const comp = comparaCatraca(leCatraca(RAIZ, c), contaAchados(c.regras, achados))
  expect(comp.piorou).toEqual([])
  expect(comp.melhorou).toEqual([])
})
