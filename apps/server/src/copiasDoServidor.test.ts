import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apagaCopiasAntigas, listaCopias, nomeDaCopia, ocupacao, pastaDasCopias } from './copiasDoServidor'

test('o nome da cópia é o mesmo do timer da noite, em UTC', () => {
  expect(nomeDaCopia(Date.UTC(2026, 11, 17, 3, 4, 5))).toBe('broto-2026-12-17_03-04-05.db')
})

test('lista só as cópias, da mais nova; apagar as antigas deixa as mais novas', () => {
  const dados = mkdtempSync(join(tmpdir(), 'broto-copias-'))
  const pasta = pastaDasCopias(dados)
  mkdirSync(pasta)
  for (let i = 1; i <= 4; i++) {
    const f = join(pasta, nomeDaCopia(Date.UTC(2026, 11, i)))
    writeFileSync(f, 'x'.repeat(i * 10))
    utimesSync(f, new Date(Date.UTC(2026, 11, i)), new Date(Date.UTC(2026, 11, i)))
  }
  // outro arquivo na pasta não é cópia: fica
  writeFileSync(join(pasta, 'leia-me.txt'), 'oi')
  expect(listaCopias(pasta).map((c) => c.bytes)).toEqual([40, 30, 20, 10])
  expect(ocupacao(dados).copiasAntigas).toBe(30)
  expect(apagaCopiasAntigas(pasta, 2)).toEqual({ apagadas: 2, bytes: 30 })
  expect(listaCopias(pasta).map((c) => c.bytes)).toEqual([40, 30])
  // nunca apaga a última, nem pedindo para manter nenhuma
  apagaCopiasAntigas(pasta, 0)
  expect(listaCopias(pasta)).toHaveLength(1)
})

test('a ocupação separa banco, cópias, arquivos e o resto', () => {
  const dados = mkdtempSync(join(tmpdir(), 'broto-ocupa-'))
  writeFileSync(join(dados, 'broto.db'), 'b'.repeat(100))
  mkdirSync(join(dados, 'anexos', 'w1'), { recursive: true })
  writeFileSync(join(dados, 'anexos', 'w1', 'a.pdf'), 'a'.repeat(500))
  writeFileSync(join(dados, 'segredo'), 's'.repeat(7))
  const o = ocupacao(dados)
  expect(o.partes[0]).toEqual({ id: 'arquivos', nome: 'Arquivos das conversas', bytes: 500 })
  expect(o.partes.find((p) => p.id === 'banco')?.bytes).toBe(100)
  expect(o.partes.find((p) => p.id === 'outros')?.bytes).toBe(7)
  expect(o.completo).toBe(true)
})
