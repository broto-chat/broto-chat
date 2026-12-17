import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pastaTemporaria } from '../packages/tipos/src/temporaria'
import { abreRodada, PREFIXO_DA_RODADA, rodadasMortas } from './rodada-de-testes'

test('pasta temporária de teste nasce dentro da pasta da rodada', () => {
  const pasta = pastaTemporaria('broto-rodada-')
  expect(pasta.startsWith(tmpdir())).toBe(true)
  expect(tmpdir()).toContain(PREFIXO_DA_RODADA)
})

test('só a rodada de processo morto é apagada', () => {
  const nomes = [`${PREFIXO_DA_RODADA}10-abc`, `${PREFIXO_DA_RODADA}20-def`, 'broto-outra-30-x', 'instalar-1']
  expect(rodadasMortas(nomes, (pid) => pid === 20)).toEqual([`${PREFIXO_DA_RODADA}10-abc`])
})

test('a rodada aponta o temporário para a pasta dela e apaga tudo ao fechar', () => {
  const base = pastaTemporaria('broto-base-')
  mkdirSync(join(base, `${PREFIXO_DA_RODADA}999999-velha`))
  const antes = tmpdir()
  const { pasta, fecha } = abreRodada(base, () => false)
  expect(readdirSync(base)).toEqual([pasta.slice(base.length + 1)])
  expect(tmpdir()).toBe(pasta)
  pastaTemporaria('broto-dentro-')
  fecha()
  expect(tmpdir()).toBe(antes)
  expect(existsSync(pasta)).toBe(false)
  expect(readdirSync(base)).toEqual([])
})
