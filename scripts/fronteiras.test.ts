import { describe, expect, test } from 'bun:test'
import { EXCECOES, type Excecao, excecoesVencidas, verificar } from './fronteiras'

const excecao = (ate: string): Excecao => ({
  de: 'apps/server/src/a.test.ts',
  para: 'apps/maquina/src/',
  motivo: 'teste de ponta a ponta',
  ate,
})

describe('exceções com validade', () => {
  test('vale até o dia da data, inclusive', () => {
    expect(excecoesVencidas([excecao('2027-01-10')], '2027-01-10')).toEqual([])
    expect(excecoesVencidas([excecao('2027-01-10')], '2026-12-17')).toEqual([])
  })

  test('vencida, diz qual é e o que fazer', () => {
    const [msg] = excecoesVencidas([excecao('2027-01-10')], '2027-01-11')
    expect(msg).toContain('vencida em 2027-01-10')
    expect(msg).toContain('apps/server/src/a.test.ts importa apps/maquina/src/')
    expect(msg).toContain('renove a data')
  })

  test('data que não é ISO conta como sem validade', () => {
    for (const ruim of ['', '30/06/2027', '2027-02-30', '2027-6-1'])
      expect(excecoesVencidas([excecao(ruim)], '2026-12-17')[0]).toContain('sem validade')
  })

  test('toda exceção da lista tem data ISO', () => {
    expect(excecoesVencidas(EXCECOES, '0000-01-01')).toEqual([])
  })
})

describe('preload do app de computador', () => {
  const preload = 'apps/desktop/src/preloadNotch.ts'

  test('importa electron e @broto/tipos', () => {
    const texto = [
      "import { contextBridge, ipcRenderer } from 'electron'",
      "import type { Notch } from '@broto/tipos'",
      "import { voz } from '@broto/tipos/voz'",
    ].join('\n')
    expect(verificar(preload, texto)).toEqual([])
  })

  test('qualquer outra coisa é violação, mesmo o que o resto do app pode importar', () => {
    const texto = [
      "import { config } from '@broto/config'",
      "import { canais } from './canais'",
      "import { join } from 'node:path'",
      "const fs = require('node:fs')",
    ].join('\n')
    expect(verificar(preload, texto).map((v) => [v.linha, v.importa])).toEqual([
      [1, '@broto/config'],
      [2, './canais'],
      [3, 'node:path'],
      [4, 'node:fs'],
    ])
    expect(verificar(preload, "import { x } from './canais'")[0]?.destino).toContain(
      'preload do app de computador só importa electron e @broto/tipos',
    )
  })

  test('o resto do app de computador segue a tabela de sempre', () => {
    expect(verificar('apps/desktop/src/main.ts', "import { config } from '@broto/config'")).toEqual([])
    expect(verificar('apps/desktop/src/preloadNotch.test.ts', "import { x } from './canais'")).toEqual([])
  })
})
