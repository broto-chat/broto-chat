import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENTRADAS_DO_APP } from './entradas'

const src = join(import.meta.dir, '..', 'src')

test('cada entrada do app existe em src', () => {
  for (const [entrada] of ENTRADAS_DO_APP) expect(existsSync(join(src, `${entrada}.ts`))).toBe(true)
})

test('o main carrega cada preload pelo nome que o empacotamento gera', () => {
  const main = readFileSync(join(src, 'principal', 'inicio', 'main.ts'), 'utf8')
  for (const [entrada, saida] of ENTRADAS_DO_APP)
    if (entrada.startsWith('preload/')) expect(main).toContain(`'${saida}.cjs'`)
})

test('o package.json aponta para o main gerado', () => {
  const pkg = JSON.parse(readFileSync(join(import.meta.dir, '..', 'package.json'), 'utf8')) as {
    main: string
  }
  const main = ENTRADAS_DO_APP.find(([entrada]) => entrada.endsWith('/main'))
  expect(pkg.main).toBe(`dist/${main?.[1]}.cjs`)
})

test('todo preload em src/preload é uma entrada do app', () => {
  const preloads = new Bun.Glob('*.ts').scanSync(join(src, 'preload'))
  const entradas = ENTRADAS_DO_APP.map(([e]) => e)
  for (const f of preloads)
    if (!f.endsWith('.test.ts')) expect(entradas).toContain(`preload/${f.replace(/\.ts$/, '')}`)
})
