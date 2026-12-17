import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  acharArquivos,
  buscarNoCodigo,
  globParaRegex,
  LIMITES_CODIGO,
  mostraAchar,
  mostraBusca,
  nomeDeSegredo,
  trecho,
} from './codigo'

let pasta = ''
let comum = ''
const escreve = (caminho: string, conteudo: string | Buffer) => {
  const alvo = join(pasta, caminho)
  mkdirSync(join(alvo, '..'), { recursive: true })
  writeFileSync(alvo, conteudo)
}

beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), 'codigo-'))
  escreve('projeto/src/conta.ts', 'export function soma(a: number, b: number) {\n  return a + b\n}\n')
  escreve('projeto/src/conta.test.ts', "import { soma } from './conta'\ntest('soma', () => soma(1, 2))\n")
  escreve('projeto/src/ui/Botao.tsx', 'export const Botao = () => <button>Soma</button>\n')
  escreve('projeto/README.md', '# Projeto\n\nUsa soma.\n')
  escreve('projeto/.env', 'CHAVE=soma-secreta\n')
  escreve('projeto/credentials.json', '{"soma": "secreta"}\n')
  escreve('projeto/node_modules/lib/index.js', 'module.exports = soma\n')
  escreve('projeto/dist/conta.js', 'function soma(){}\n')
  escreve('projeto/.github/workflows/ci.yml', 'run: bun test # soma\n')
  escreve('projeto/logo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0x73, 0x6f, 0x6d, 0x61]))
  comum = mkdtempSync(join(tmpdir(), 'comum-'))
  writeFileSync(join(comum, 'outro.ts'), 'soma()\n')
  symlinkSync(comum, join(pasta, 'compartilhada'), 'dir')
})
afterAll(() => {
  rmSync(pasta, { recursive: true, force: true })
  rmSync(comum, { recursive: true, force: true })
})

describe('glob', () => {
  test('sem barra casa o nome em qualquer pasta', () => {
    const re = globParaRegex('*.ts')
    expect(re.test('src/conta.ts')).toBe(true)
    expect(re.test('conta.ts')).toBe(true)
    expect(re.test('conta.tsx')).toBe(false)
  })
  test('** atravessa pastas, {a,b} escolhe, [] é classe', () => {
    expect(globParaRegex('src/**/*.ts').test('src/conta.ts')).toBe(true)
    expect(globParaRegex('src/**/*.ts').test('src/a/b/c.ts')).toBe(true)
    expect(globParaRegex('src/**/*.ts').test('lib/c.ts')).toBe(false)
    expect(globParaRegex('*.{ts,tsx}').test('ui/Botao.tsx')).toBe(true)
    expect(globParaRegex('arquivo[0-9].txt').test('arquivo7.txt')).toBe(true)
    expect(globParaRegex('a.b').test('axb')).toBe(false)
  })
})

describe('segredo pelo nome', () => {
  test('chaves, env e credenciais ficam de fora', () => {
    for (const n of [
      '.env',
      '.env.local',
      'id_rsa',
      'servidor.pem',
      'credentials.json',
      'app.secret.yml',
      'segredos.txt',
    ])
      expect(nomeDeSegredo(n)).toBe(true)
    for (const n of ['conta.ts', 'secretaria.ts', 'README.md', 'keyboard.ts'])
      expect(nomeDeSegredo(n)).toBe(false)
  })
})

describe('buscar no código', () => {
  test('acha nas fontes e pula dependências, build, ocultos, segredos, binários e links', async () => {
    const r = await buscarNoCodigo(pasta, pasta, { padrao: 'soma' })
    expect(r.achados.map((a) => a.caminho)).toEqual([
      'projeto/README.md',
      'projeto/src/conta.test.ts',
      'projeto/src/conta.test.ts',
      'projeto/src/conta.ts',
    ])
    expect(r.achados[3]).toEqual({
      caminho: 'projeto/src/conta.ts',
      linha: 1,
      texto: expect.stringContaining('soma'),
    })
    expect(r.cortado).toBe(false)
  })

  test('maiúsculas, regex e filtro por nome', async () => {
    const inicio = join(pasta, 'projeto')
    const semCaixa = await buscarNoCodigo(pasta, inicio, {
      padrao: 'SOMA',
      ignorarMaiusculas: true,
      arquivos: '*.tsx',
    })
    expect(semCaixa.achados).toEqual([
      { caminho: 'projeto/src/ui/Botao.tsx', linha: 1, texto: expect.any(String) },
    ])
    const re = await buscarNoCodigo(pasta, inicio, { padrao: '^export (function|const)', regex: true })
    expect(re.achados.map((a) => a.caminho)).toEqual(['projeto/src/conta.ts', 'projeto/src/ui/Botao.tsx'])
    const doInicio = await buscarNoCodigo(pasta, inicio, { padrao: 'soma', arquivos: 'src/*.ts' })
    expect(doInicio.achados.map((a) => a.caminho)).toEqual([
      'projeto/src/conta.test.ts',
      'projeto/src/conta.test.ts',
      'projeto/src/conta.ts',
    ])
    await expect(buscarNoCodigo(pasta, inicio, { padrao: '(', regex: true })).rejects.toThrow(
      'expressão regular inválida',
    )
  })

  test('a pasta pedida entra mesmo sendo link ou oculta', async () => {
    const link = await buscarNoCodigo(pasta, join(pasta, 'compartilhada'), { padrao: 'soma' })
    expect(link.achados.map((a) => a.caminho)).toEqual(['compartilhada/outro.ts'])
    const oculta = await buscarNoCodigo(pasta, join(pasta, 'projeto/.github'), { padrao: 'soma' })
    expect(oculta.achados.map((a) => a.caminho)).toEqual(['projeto/.github/workflows/ci.yml'])
  })

  test('contexto em volta e corte com aviso', async () => {
    const r = await buscarNoCodigo(pasta, join(pasta, 'projeto/src/conta.ts'), {
      padrao: 'return',
      contexto: 1,
    })
    expect(r.achados[0]?.linha).toBe(2)
    expect(r.achados[0]?.depois).toEqual(['}'])
    expect(mostraBusca(r, 'return')).toBe(
      'projeto/src/conta.ts\n  1- export function soma(a: number, b: number) {\n  2:   return a + b\n  3- }',
    )
    const cortada = await buscarNoCodigo(pasta, pasta, { padrao: 'soma', max: 2 })
    expect(cortada).toMatchObject({ cortado: true })
    expect(cortada.achados).toHaveLength(2)
    expect(mostraBusca(cortada, 'soma')).toContain('Mostrei os primeiros 2 achados de "soma". Afine')
    expect(mostraBusca({ achados: [], cortado: false, parou: null }, 'x')).toBe('Nada achado.')
  })

  test('linha enorme aparece só em volta do achado', async () => {
    escreve('min/app.js', `${'a'.repeat(5000)}soma${'b'.repeat(5000)}`)
    const r = await buscarNoCodigo(pasta, join(pasta, 'min'), { padrao: 'soma' })
    expect(r.achados[0]?.texto.length).toBeLessThanOrEqual(LIMITES_CODIGO.linha + 2)
    expect(r.achados[0]?.texto).toContain('soma')
  })
})

describe('achar arquivos', () => {
  test('pelo nome, a partir da pasta pedida, sem dependências', async () => {
    const r = await acharArquivos(pasta, join(pasta, 'projeto'), '**/*.test.ts')
    expect(r.caminhos).toEqual(['projeto/src/conta.test.ts'])
    const ts = await acharArquivos(pasta, pasta, '*.{ts,tsx}')
    expect(ts.caminhos).toEqual([
      'projeto/src/conta.test.ts',
      'projeto/src/conta.ts',
      'projeto/src/ui/Botao.tsx',
    ])
    expect(mostraAchar(ts)).toBe(ts.caminhos.join('\n'))
  })
  test('ocultos só quando o padrão pede', async () => {
    expect((await acharArquivos(pasta, pasta, '*.yml')).caminhos).toEqual([])
    expect((await acharArquivos(pasta, pasta, '.github/**/*.yml')).caminhos).toEqual([])
    expect((await acharArquivos(pasta, join(pasta, 'projeto'), '.github/**/*.yml')).caminhos).toEqual([
      'projeto/.github/workflows/ci.yml',
    ])
  })
})

describe('trecho', () => {
  const texto = Array.from({ length: 10 }, (_, i) => `linha ${i + 1}`).join('\n')

  test('arquivo que cabe volta como está', () => {
    expect(trecho(texto, 1000)).toBe(texto)
  })
  test('trecho pedido diz as linhas e como seguir', () => {
    expect(trecho(texto, 1000, 3, 2)).toBe(
      '[linhas 3 a 4 de 10]\nlinha 3\nlinha 4\n[continua: ler_arquivo com de_linha 5]',
    )
    expect(trecho(texto, 1000, 9)).toBe('[linhas 9 a 10 de 10]\nlinha 9\nlinha 10')
    expect(trecho(texto, 1000, 20)).toBe('O arquivo tem 10 linhas; não há linha 20.')
  })
  test('arquivo grande corta numa linha inteira', () => {
    expect(trecho(texto, 30)).toBe(
      '[linhas 1 a 3 de 10]\nlinha 1\nlinha 2\nlinha 3\n[continua: ler_arquivo com de_linha 4]',
    )
  })
  test('uma linha só maior que o limite sai cortada, e o trecho segue', () => {
    expect(trecho(`${'x'.repeat(50)}\nfim`, 10)).toBe(
      `[linhas 1 a 1 de 2]\n${'x'.repeat(10)}…\n[continua: ler_arquivo com de_linha 2]`,
    )
  })
})
