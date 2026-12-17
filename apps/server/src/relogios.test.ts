import { describe, expect, test } from 'bun:test'
import { criaRelogios, encerraTudo } from './relogios'

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('relógios do app', () => {
  test('intervalo e espera rodam até parar', async () => {
    const r = criaRelogios()
    let tiques = 0
    let depois = 0
    r.aCada(() => tiques++, 5)
    r.depois(() => depois++, 5)
    await espera(30)
    expect(tiques).toBeGreaterThan(1)
    expect(depois).toBe(1)
  })

  test('parar cancela o que falta e nada novo começa depois', async () => {
    const r = criaRelogios()
    let vezes = 0
    r.aCada(() => vezes++, 5)
    r.depois(() => vezes++, 5)
    r.para()
    r.aCada(() => vezes++, 5)
    r.depois(() => vezes++, 5)
    await espera(30)
    expect(vezes).toBe(0)
  })
})

describe('encerrar o app', () => {
  test('para os relógios antes e encerra cada parte, esperando as que demoram', async () => {
    const r = criaRelogios()
    const ordem: string[] = []
    r.aCada(() => ordem.push('tique'), 5)
    await encerraTudo(r, [
      { encerra: () => ordem.push('motor') },
      { encerra: async () => ordem.push('apps') },
    ])
    await espera(20)
    expect(ordem).toEqual(['motor', 'apps'])
  })
})
