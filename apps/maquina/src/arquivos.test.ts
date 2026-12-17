/** ADR 0083: arquivos do agente na máquina e a pasta compartilhada. */

import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readlinkSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pastaTemporaria } from '@broto/tipos/temporaria'
import { arquivo, dentroDaPasta, ligaCompartilhada } from './arquivos'

const pastas: string[] = []
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true })
})
function raiz() {
  const r = pastaTemporaria('broto-arquivos-')
  pastas.push(r)
  const a = join(r, 'agentes', 'a1')
  const b = join(r, 'agentes', 'b2')
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })
  return { r, a, b }
}

describe('dentroDaPasta', () => {
  test('recusa sair da pasta', () => {
    expect(dentroDaPasta('/x/a', 'sub/arq.txt')).toBe('/x/a/sub/arq.txt')
    expect(() => dentroDaPasta('/x/a', '../b/segredo')).toThrow('fora da pasta')
    expect(() => dentroDaPasta('/x/a', 'compartilhada/../../b')).toThrow('fora da pasta')
    expect(() => dentroDaPasta('/x/a', '/etc/passwd')).toThrow('fora da pasta')
  })
})

describe('pasta compartilhada', () => {
  test('dois agentes veem a mesma pasta; um nome que já existe fica', async () => {
    const { r, a, b } = raiz()
    ligaCompartilhada(r, a)
    ligaCompartilhada(r, b)
    ligaCompartilhada(r, a)
    expect(readlinkSync(join(a, 'compartilhada'))).toBe(join(r, 'compartilhada'))
    await arquivo(a, {
      acao: 'escrever',
      caminho: 'compartilhada/repo/LEIAME',
      base64: Buffer.from('oi').toString('base64'),
    })
    const lido = await arquivo(b, { acao: 'ler', caminho: 'compartilhada/repo/LEIAME' })
    expect(Buffer.from((lido as { base64: string }).base64, 'base64').toString()).toBe('oi')
    const lista = (await arquivo(b, { acao: 'listar', caminho: '.' })) as {
      itens: { nome: string; pasta: boolean }[]
    }
    expect(lista.itens).toContainEqual({ nome: 'compartilhada', pasta: true })

    const c = join(r, 'agentes', 'c3')
    mkdirSync(join(c, 'compartilhada'), { recursive: true })
    writeFileSync(join(c, 'compartilhada', 'meu'), 'x')
    ligaCompartilhada(r, c)
    expect(existsSync(join(c, 'compartilhada', 'meu'))).toBe(true)
  })
})

describe('arquivo', () => {
  test('escreve, confere e lê; recusa pasta e caminho de fora', async () => {
    const { a } = raiz()
    expect(await arquivo(a, { acao: 'existe', caminho: 'x/y.txt' })).toEqual({ existe: false })
    expect(
      await arquivo(a, {
        acao: 'escrever',
        caminho: 'x/y.txt',
        base64: Buffer.from('olá').toString('base64'),
      }),
    ).toEqual({
      tamanho: 4,
    })
    expect(await arquivo(a, { acao: 'existe', caminho: 'x/y.txt' })).toEqual({ existe: true })
    expect(await arquivo(a, { acao: 'ler', caminho: 'x/y.txt' })).toEqual({
      base64: Buffer.from('olá').toString('base64'),
      tamanho: 4,
    })
    await expect(arquivo(a, { acao: 'ler', caminho: 'x' })).rejects.toThrow('não é um arquivo')
    await expect(arquivo(a, { acao: 'ler', caminho: '../b2/z' })).rejects.toThrow('fora da pasta')
  })
})
