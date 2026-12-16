/** ADR 0083: as ferramentas de arquivo trabalham na máquina do agente, onde rodam os comandos. Sem rede. */
import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FERRAMENTAS } from './ferramentas'
import { ligaCompartilhada } from './motor'

const pastas: string[] = []
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true })
})

/** Uma máquina de mentira: um mapa de arquivos e as ordens que recebeu. */
function cena(ligada = true) {
  const pasta = mkdtempSync(join(tmpdir(), 'broto-am-'))
  pastas.push(pasta)
  const naMaquina = new Map<string, Buffer>([['projeto/README.md', Buffer.from('# Projeto')]])
  const ordens: Record<string, unknown>[] = []
  const central = {
    ligada: () => ligada,
    assumidaPor: () => null,
    async pede(_id: string, o: Record<string, unknown>) {
      ordens.push(o)
      const c = String(o.caminho)
      if (o.acao === 'listar') return { itens: [{ nome: 'projeto', pasta: true }] }
      if (o.acao === 'ler') {
        const d = naMaquina.get(c)
        if (!d) throw new Error('ENOENT')
        return { base64: d.toString('base64'), tamanho: d.length }
      }
      if (o.acao === 'escrever') {
        naMaquina.set(c, Buffer.from(String(o.base64), 'base64'))
        return { tamanho: 1 }
      }
      throw new Error('ordem inesperada')
    },
  }
  const partes: unknown[] = []
  const entregas: Record<string, unknown>[] = []
  const ctx = {
    pasta,
    agente: { id: 'a1', workspaceId: 'w1' },
    execucao: { id: 'e1' },
    maquina: { id: 'm1', central },
    partes,
    avisa: () => {},
    db: {
      criaEntrega: (e: Record<string, unknown>) => {
        const x = { id: `en${entregas.length}`, ...e }
        entregas.push(x)
        return x
      },
    },
  }
  return { pasta, naMaquina, ordens, ctx, entregas }
}
const roda = (nome: string, ctx: unknown, a: Record<string, unknown>) =>
  // biome-ignore lint/suspicious/noExplicitAny: contexto mínimo, só o que as ferramentas usam
  (FERRAMENTAS.find((f) => f.nome === nome) as any).executa(ctx, a)

describe('ferramentas de arquivo com máquina', () => {
  test('listar, ler e escrever vão para a máquina', async () => {
    const c = cena()
    expect(await roda('listar_arquivos', c.ctx, {})).toBe('projeto/')
    expect(await roda('ler_arquivo', c.ctx, { caminho: 'projeto/README.md' })).toBe('# Projeto')
    await roda('escrever_arquivo', c.ctx, { caminho: 'notas.md', conteudo: 'oi' })
    expect(c.naMaquina.get('notas.md')?.toString()).toBe('oi')
    expect(existsSync(join(c.pasta, 'notas.md'))).toBe(false)
    expect(c.ordens.every((o) => o.tipo === 'arquivo' && o.agente === 'a1')).toBe(true)
  })

  test('o que não está na máquina é lido do servidor (anexo que não chegou lá)', async () => {
    const c = cena()
    mkdirSync(join(c.pasta, 'recebidos'), { recursive: true })
    writeFileSync(join(c.pasta, 'recebidos', 'pedido.txt'), 'do servidor')
    expect(await roda('ler_arquivo', c.ctx, { caminho: 'recebidos/pedido.txt' })).toBe('do servidor')
    await expect(roda('ler_arquivo', c.ctx, { caminho: 'nao/existe' })).rejects.toThrow('ENOENT')
  })

  test('entregar traz o arquivo da máquina para a pasta do servidor', async () => {
    const c = cena()
    c.naMaquina.set('saida/relatorio.csv', Buffer.from('a,b\n1,2'))
    await roda('entregar', c.ctx, { caminho: 'saida/relatorio.csv', titulo: 'Relatório' })
    expect(readFileSync(join(c.pasta, 'saida/relatorio.csv'), 'utf8')).toBe('a,b\n1,2')
    expect(c.entregas[0]?.formato).toBe('csv')
  })

  test('caminho de fora é recusado antes de ir à máquina; máquina desligada avisa', async () => {
    const c = cena()
    await expect(roda('ler_arquivo', c.ctx, { caminho: '../outro/x' })).rejects.toThrow('fora da pasta')
    expect(c.ordens).toHaveLength(0)
    const d = cena(false)
    await expect(roda('escrever_arquivo', d.ctx, { caminho: 'x', conteudo: 'y' })).rejects.toThrow(
      'desligada',
    )
  })
})

test('pasta compartilhada no servidor: o mesmo lugar para os agentes do time', () => {
  const r = mkdtempSync(join(tmpdir(), 'broto-comp-'))
  pastas.push(r)
  const comum = join(r, 'compartilhadas', 'w1')
  const a = join(r, 'agentes', 'a1')
  const b = join(r, 'agentes', 'b1')
  mkdirSync(a, { recursive: true })
  mkdirSync(b, { recursive: true })
  ligaCompartilhada(comum, a)
  ligaCompartilhada(comum, b)
  writeFileSync(join(a, 'compartilhada', 'dados.csv'), 'x')
  expect(readFileSync(join(b, 'compartilhada', 'dados.csv'), 'utf8')).toBe('x')
})

describe('máquina fora do ar', () => {
  test('a ferramenta espera a máquina e, sem ela, falha com o motivo sem mandar a ordem', async () => {
    const c = cena(false)
    const motivo = 'O computador do agente está fora do ar desde 09:12. Tentei por 2 minutos.'
    const esperas: string[] = []
    Object.assign(c.ctx.maquina.central, {
      async espera(id: string) {
        esperas.push(id)
        throw new Error(motivo)
      },
    })
    await expect(roda('listar_arquivos', c.ctx, {})).rejects.toThrow(motivo)
    expect(esperas).toEqual(['m1'])
    expect(c.ordens).toEqual([])
  })

  test('a máquina que volta durante a espera recebe a ordem', async () => {
    const c = cena(false)
    Object.assign(c.ctx.maquina.central, { espera: async () => {} })
    expect(await roda('listar_arquivos', c.ctx, {})).toBe('projeto/')
  })
})
