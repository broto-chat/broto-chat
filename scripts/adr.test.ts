import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Dois ADRs com o mesmo número já entraram na main (0131), e um ficou fora da tabela.
const pasta = join(import.meta.dir, '..', 'docs', 'adr')
const arquivos = readdirSync(pasta).filter((a) => /^\d{4}-.+\.md$/.test(a))
const tabela = readFileSync(join(pasta, 'README.md'), 'utf8')

test('cada número de ADR é usado uma vez só', () => {
  const porNumero = new Map<string, string[]>()
  for (const a of arquivos) porNumero.set(a.slice(0, 4), [...(porNumero.get(a.slice(0, 4)) ?? []), a])
  const repetidos = [...porNumero.values()].filter((l) => l.length > 1)
  expect(repetidos).toEqual([])
})

test('todo ADR está na tabela do README, e a tabela só aponta para arquivos que existem', () => {
  expect(arquivos.filter((a) => !tabela.includes(`](${a})`))).toEqual([])
  const citados = [...tabela.matchAll(/\]\((\d{4}-[^)]+\.md)\)/g)].map((m) => m[1] as string)
  expect(citados.filter((c) => !arquivos.includes(c))).toEqual([])
})
