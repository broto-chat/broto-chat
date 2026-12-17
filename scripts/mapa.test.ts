import { expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validaMapa } from '../packages/tipos/src/contrato'
import { leContrato } from './verificar'

const RAIZ = join(import.meta.dir, '..')
const le = (c: string) => readFileSync(join(RAIZ, c), 'utf8')
const contrato = leContrato(RAIZ)
const v = validaMapa(JSON.parse(le(contrato.mapa ?? '')))
const mapa = v.ok ? v.mapa : { versao: 1, funcoes: [] }
const rotas = mapa.funcoes.map((f) => f.rota)

const casa = (padrao: string, caminho: string) => {
  const p = padrao.split('/').filter(Boolean)
  const c = caminho.split('/').filter(Boolean)
  return p.length === c.length && p.every((x, i) => x.startsWith(':') || x === c[i])
}

test('o mapa de funções é válido e as provas só pedem funções dele', () => {
  expect(v.ok ? [] : v.erros).toEqual([])
  for (const id of contrato.provas?.funcoes ?? []) expect(mapa.funcoes.map((f) => f.id)).toContain(id)
})

test('toda rota do mapa abre a tela de uma função', () => {
  const pastas = readdirSync(join(RAIZ, 'apps/web/src/funcoes'), { withFileTypes: true }).filter((d) =>
    d.isDirectory(),
  )
  const padroes = pastas.flatMap((d) => {
    const c = join(RAIZ, 'apps/web/src/funcoes', d.name, 'rota.tsx')
    return existsSync(c)
      ? [...readFileSync(c, 'utf8').matchAll(/padrao: '(\/[^']*)'/g)].map((m) => m[1] as string)
      : []
  })
  for (const r of rotas) expect({ r, abre: padroes.some((p) => casa(p, r)) }).toEqual({ r, abre: true })
})

test('toda seção dos ajustes e toda aba do agente estão no mapa', () => {
  const ajustes = le('apps/web/src/funcoes/ajustes/Ajustes.tsx')
  const bloco = ajustes.slice(0, ajustes.indexOf('export type Tema'))
  for (const [, k] of bloco.matchAll(/\['([a-z]+)', '[^']+', '[a-z]+'\]/g))
    expect(rotas).toContain(`/ajustes/${k}`)
  const agente = le('apps/web/src/funcoes/agente/Agente.tsx')
  const abas = agente.slice(
    agente.indexOf('const ABAS'),
    agente.indexOf(']\n\n', agente.indexOf('const ABAS')),
  )
  for (const [, k] of abas.matchAll(/\['([a-z]+)', '[^']+'\]/g))
    expect(rotas.some((r) => casa('/a/:id/:aba', r) && r.endsWith(`/${k}`))).toBe(true)
})
