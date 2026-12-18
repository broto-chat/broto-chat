import { expect, test } from 'bun:test'
import { instalaCodex, VERSAO_DO_CODEX } from './ferramentaCodex'

test('instala a versão fixa do Codex na pasta de dados, sem precisar de root', async () => {
  if (!Bun.which('npm')) return
  const chamadas: string[][] = []
  await instalaCodex('/dados', async (argv) => {
    chamadas.push(argv)
    return { codigo: 0, saida: '' }
  })
  expect(chamadas[0]?.slice(1)).toEqual([
    'install',
    '-g',
    '--prefix',
    '/dados/ferramentas/codex',
    '--no-fund',
    '--no-audit',
    `@openai/codex@${VERSAO_DO_CODEX}`,
  ])
})

test('npm que falha vira erro com o fim da saída', async () => {
  if (!Bun.which('npm')) return
  await expect(
    instalaCodex('/dados', async () => ({ codigo: 1, saida: 'npm ERR! sem espaço no disco' })),
  ).rejects.toThrow('sem espaço no disco')
})
