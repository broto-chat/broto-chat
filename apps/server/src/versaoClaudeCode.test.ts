import { expect, test } from 'bun:test'
import { VersoesClaudeCode, versaoDoTexto } from './versaoClaudeCode'

const resposta = (corpo: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(corpo) })

test('lê a versão do texto do claude --version', () => {
  expect(versaoDoTexto('2.1.348 (Claude Code)')).toBe('2.1.348')
  expect(versaoDoTexto('sem versão')).toBeNull()
})

test('instalada atrás da mais nova fica atrasada', async () => {
  const v = new VersoesClaudeCode(
    'claude',
    async () => ({ codigo: 0, saida: '2.1.348 (Claude Code)' }),
    () => resposta({ latest: '2.1.352' }),
  )
  expect(await v.estado()).toEqual({ instalada: '2.1.348', maisNova: '2.1.352', atrasada: true })
})

test('sem claude instalado, nada a atualizar', async () => {
  const v = new VersoesClaudeCode(
    'claude',
    async () => {
      throw new Error('não existe')
    },
    () => resposta({ latest: '2.1.352' }),
  )
  expect(await v.estado()).toEqual({ instalada: null, maisNova: '2.1.352', atrasada: false })
})

test('registro fora do ar guarda a última versão conhecida e consulta de novo só depois de 6 h', async () => {
  let agora = 0
  let buscas = 0
  let fora = false
  const v = new VersoesClaudeCode(
    'claude',
    async () => ({ codigo: 0, saida: '2.1.352' }),
    () => {
      buscas++
      return fora ? Promise.reject(new Error('offline')) : resposta({ latest: '2.1.352' })
    },
    () => agora,
  )
  await v.estado()
  await v.estado()
  expect(buscas).toBe(1)
  fora = true
  agora = 7 * 3_600_000
  expect((await v.estado()).maisNova).toBe('2.1.352')
  expect(buscas).toBe(2)
})

test('atualizar roda claude update e relê a versão', async () => {
  const comandos: string[][] = []
  let versao = '2.1.348'
  const v = new VersoesClaudeCode(
    'claude',
    async (argv) => {
      comandos.push(argv)
      if (argv[1] === 'update') versao = '2.1.352'
      return { codigo: 0, saida: versao }
    },
    () => resposta({ latest: '2.1.352' }),
  )
  expect((await v.estado()).atrasada).toBe(true)
  expect(await v.atualiza()).toMatchObject({ instalada: '2.1.352', atrasada: false })
  expect(comandos.map((c) => c[1])).toEqual(['--version', 'update', '--version'])
})

test('update que falha devolve o fim da saída como erro', async () => {
  const v = new VersoesClaudeCode(
    'claude',
    async (argv) =>
      argv[1] === 'update' ? { codigo: 1, saida: 'sem permissão na pasta' } : { codigo: 0, saida: '2.1.348' },
    () => resposta({ latest: '2.1.352' }),
  )
  await expect(v.atualiza()).rejects.toThrow('sem permissão na pasta')
})
