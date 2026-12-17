import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Banco } from './index'

// a cópia noturna da VPS roda um binário que pode ser mais novo que o servidor ligado (#456):
// ela não pode migrar nem criar o banco de origem.

test('copiaDe não migra nem muda a origem com versão antiga', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'broto-copiade-'))
  const origem = join(pasta, 'broto.db')
  const velho = new Database(origem, { create: true })
  velho.exec("CREATE TABLE t (x TEXT); INSERT INTO t VALUES ('oi'); PRAGMA user_version = 1;")
  velho.close()
  const antes = readFileSync(origem)

  const destino = join(pasta, 'copia.db')
  Banco.copiaDe(origem, destino)

  expect(readFileSync(origem).equals(antes)).toBe(true)
  const o = new Database(origem, { readonly: true })
  expect((o.query('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(1)
  o.close()
  const c = new Database(destino, { readonly: true })
  expect((c.query('SELECT x FROM t').get() as { x: string }).x).toBe('oi')
  expect((c.query('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(1)
  c.close()
})

test('copiaDe falha sem a origem e não cria banco vazio', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'broto-copiade-'))
  const origem = join(pasta, 'broto.db')
  expect(() => Banco.copiaDe(origem, join(pasta, 'copia.db'))).toThrow('banco não encontrado')
  expect(existsSync(origem)).toBe(false)
  expect(existsSync(join(pasta, 'copia.db'))).toBe(false)
})

test('a cópia da noite fica registrada no estado do servidor, sem migrar o banco', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'broto-copiade-'))
  const arquivo = join(pasta, 'broto.db')
  const b = new Banco(arquivo)
  const versao = (b as unknown as { sql: Database }).sql.query('PRAGMA user_version').get()
  b.fecha()
  expect(Banco.defineEstadoNoArquivo(arquivo, 'copia', { em: 123, destino: '/copias/a.db' }, 123)).toBe(true)
  const depois = new Banco(arquivo)
  expect(depois.estadoServidor('copia')?.valor).toEqual({ em: 123, destino: '/copias/a.db' })
  expect((depois as unknown as { sql: Database }).sql.query('PRAGMA user_version').get()).toEqual(versao)
  // banco antigo, sem a tabela: nada muda
  const velho = join(pasta, 'velho.db')
  const v = new Database(velho, { create: true })
  v.exec('PRAGMA user_version = 1;')
  v.close()
  expect(Banco.defineEstadoNoArquivo(velho, 'copia', { em: 1, destino: 'x' })).toBe(false)
})
