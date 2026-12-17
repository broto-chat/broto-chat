import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { comparaCatraca, contaAchados } from '../packages/tipos/src/contrato'
import { leCatraca, leContrato, provaRegras, rodaRegras } from './verificar'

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

test('toda regra do broto.json prova o que diz com os próprios exemplos', async () => {
  expect(await provaRegras(leContrato(RAIZ))).toEqual([])
})

test('a prova usa o git, com classe POSIX, e acusa exemplo que não se comporta', async () => {
  const regra = { id: 'junto', padrao: 'a[[:space:]]b', arquivos: ['*'], mensagem: 'm' }
  const contrato = (casa: string[], naoCasa: string[]) => ({
    versao: 1 as const,
    portoes: [],
    regras: [{ ...regra, exemplos: { casa, naoCasa } }],
  })
  expect(await provaRegras(contrato(['a b', 'a\tb'], ['a:b', 'ab']))).toEqual([])
  expect(await provaRegras(contrato(['ab'], ['a b']))).toEqual([
    'regra junto: o exemplo "ab" deveria ser pego e não é',
    'regra junto: o exemplo "a b" não deveria ser pego e é',
  ])
})

test('a prova da regra de caminho passa pelos mesmos pathspecs do git', async () => {
  const regra = {
    id: 'md-fora',
    tipo: 'arquivo' as const,
    padrao: '\\.md$',
    arquivos: ['*', ':(exclude)docs/*'],
    mensagem: 'm',
    exemplos: { casa: ['src/NOTAS.md', 'docs/a.md'], naoCasa: ['src/a.ts'] },
  }
  expect(await provaRegras({ versao: 1, portoes: [], regras: [regra] })).toEqual([
    'regra md-fora: o exemplo "docs/a.md" deveria ser pego e não é',
  ])
})

test('a prova da regra de tamanho conta as linhas com o git', async () => {
  const regra = (casa: number[], naoCasa: number[]) => ({
    id: 'grande',
    tipo: 'linhas' as const,
    limite: 10,
    arquivos: ['*.ts'],
    mensagem: 'm',
    exemplos: { casa, naoCasa },
  })
  expect(await provaRegras({ versao: 1, portoes: [], regras: [regra([11, 500], [10, 1])] })).toEqual([])
  expect(await provaRegras({ versao: 1, portoes: [], regras: [regra([10], [11])] })).toEqual([
    'regra grande: o exemplo "10 linhas" deveria ser pego e não é',
    'regra grande: o exemplo "11 linhas" não deveria ser pego e é',
  ])
})
